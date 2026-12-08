import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import * as turf from '@turf/turf';
import { FilePlus2, History, UserCircle } from 'lucide-react';
import { useHomeMotion, useHeroMap } from './motion';
import { useHomeFx } from './Homefx';
import { useAuth, AuthModal, AccountModal, apiFetch, PAID_FEATURES_ENABLED } from './auth';
import {
  type CustomLayerItem, WARN_FEATURE_COUNT, parseVectorFile,
  getCustomLayerBbox, syncCustomLayersToMap,
} from './customLayers';
import {
  API, type AoiItem, AVAILABLE_KEYS, BASEMAP_GROUPS, BASEMAP_TILES, BASE_LAYER, BASE_SRC,
  CALLOUT_FRAME_CSS, CARTO_KEY, COMPASS_CHOICES, type CompassStyle, DEFAULT_AOI_ICON,
  DEFAULT_INSET_BASEMAP, DIM_LAYER, EMPTY_FC, GEE_GROUPS, GEE_LAYERS, GEE_LAYERS_ENABLED,
  INSET_CHOICES, INSET_SYNC, LAYOUT_CHOICES, LINE_TONES, type LayoutMode, type Penandatangan,
  addGeeLayer, bendHandlePos, buildCalloutHtml, buildPinHtml, escapeHtml, expandBbox,
  geeLayerId, getFeatureName, hasBend, hasCallout, isBasemapAvailable, leaderCoords,
  rasterSource, readIconFile, removeGeeLayer, runWhenReady, sheetSize, swapBasemap, toDMS, toneOf,
  updateDimMask,
} from './mapConfig';
import { EXPORT_DPI_OPTIONS, canvasToPngBlob, ensureScript, renderSheetCanvas } from './mapExport';
import { ColorField, CompassRose, Icon, RangeField, SearchSelect, SheetSkeleton, SideSkeleton, Section, Toggle } from './components/UiPrimitives';
import { HomePage } from './components/HomePage';
import { CustomLayersSection } from './components/CustomLayersSection';
import { AoiSection } from './components/AoiSection';
import { DrawSection } from './components/DrawSection';
import { type DrawKind, type DrawnItem, drawnBbox, syncDrawnToMap } from './geoDraw';
import { MapSheet } from './components/MapSheet';
import { HistoryModal } from './components/HistoryModal';
import {
  DEFAULT_PROJECT_DATA, type ProjectData, type ProjectSnapshot,
  clearAllHistory, deleteProjectSnapshot, getActiveProjectId, loadHistory,
  newProjectId, saveProjectSnapshot, setActiveProjectId,
} from './projectStorage';
import './app.css';

maplibregl.setWorkerUrl(workerUrl);

export default function App() {
  const [activePage, setActivePage] = useState<'home' | 'admin-map'>(() =>
    window.location.hash === '#/peta' ? 'admin-map' : 'home'
  );
  useEffect(() => {
    const want = activePage === 'admin-map' ? '#/peta' : '';
    if (window.location.hash !== want) window.history.pushState(null, '', window.location.pathname + window.location.search + want);
  }, [activePage]);
  useEffect(() => {
    const onPop = () => setActivePage(window.location.hash === '#/peta' ? 'admin-map' : 'home');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const auth = useAuth();
  const [showAuth, setShowAuth] = useState(false);
  const [showAccount, setShowAccount] = useState(false);

  useEffect(() => {
    document.title = 'Peta Kilat ';
    let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
    if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
    link.type = 'image/png';
    link.href = `${import.meta.env.BASE_URL}logo1.png`;
  }, []);

  useEffect(() => {
    if (!auth.loading && !auth.user && activePage === 'admin-map') {
      setActivePage('home');
      setShowAuth(true);
    }
  }, [auth.loading, auth.user, activePage]);

  const [openSec, setOpenSec] = useState<Record<string, boolean>>({
    lokasi: true, custom: false, dasar: false, simbol: false, gee: false, aoi: false, draw: false, identitas: false, layout: false,
  });
  const toggleSec = (k: string) => setOpenSec((p) => ({ ...p, [k]: !p[k] }));

  // --- RIWAYAT & LOCAL STORAGE ---
  const [showHistory, setShowHistory] = useState(false);
  const [historyList, setHistoryList] = useState<ProjectSnapshot[]>(() => loadHistory());
  const [currentProjectId, setCurrentProjectId] = useState<string>(() => getActiveProjectId() || newProjectId());
  const currentProjectIdRef = useRef(currentProjectId); currentProjectIdRef.current = currentProjectId;
  const restoringRef = useRef(false);
  const didAutoRestoreRef = useRef(false);
  const [mapView, setMapView] = useState<{ center: [number, number] | null; zoom: number | null }>({ center: null, zoom: null });

  // --- LAYER KUSTOM (SHP / GEOJSON) ---
  const [customLayers, setCustomLayers] = useState<CustomLayerItem[]>([]);
  const [customBusy, setCustomBusy] = useState(false);
  const [customErr, setCustomErr] = useState('');
  const [customWarn, setCustomWarn] = useState('');
  const [editingCustomId, setEditingCustomId] = useState<string | null>(null);
  const customLayersRef = useRef<CustomLayerItem[]>([]);
  customLayersRef.current = customLayers;

  const [exporting, setExporting] = useState<'' | 'png' | 'pdf'>('');
  const [exportDpi, setExportDpi] = useState(300);
  const [apiError, setApiError] = useState('');
  const [loadingKab, setLoadingKab] = useState(false);
  const [loadingProv, setLoadingProv] = useState(true);
  const [loadingKabList, setLoadingKabList] = useState(false);
  const [sheetScale, setSheetScale] = useState(1);

  // --- IDENTITAS & LAYOUT ---
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('landscape');
  const [bigFaceMode, setBigFaceMode] = useState(false);
  const layoutModeRef = useRef(layoutMode); layoutModeRef.current = layoutMode;
  const { w: activeSheetW, h: activeSheetH, pdfOrient } = sheetSize(layoutMode);
  const [judulUtama, setJudulUtama] = useState('PETA ADMINISTRASI DESA');
  const [namaWilayahJudul, setNamaWilayahJudul] = useState('');
  const [subJudul, setSubJudul] = useState('KABUPATEN BENGKULU UTARA - PROVINSI BENGKULU');
  const [sumberData, setSumberData] = useState('Badan Informasi Geospasial (BIG) Edisi Juni 2026 & WebGIS');
  const [pembuatPeta, setPembuatPeta] = useState('Laboratorium SIG & Informatika');
  const [tahunPeta, setTahunPeta] = useState('2026');
  const [nomorLembar, setNomorLembar] = useState('1101-01');
  const [edisiPeta, setEdisiPeta] = useState('Edisi 1 - 2026');
  const [alamatInstansi, setAlamatInstansi] = useState('');
  const [riwayatPeta, setRiwayatPeta] = useState('Kompilasi Batas Desa BIG 1:10.000 Edisi Juni 2026');
  const [catatanPeta, setCatatanPeta] = useState('');
  const [hakCipta, setHakCipta] = useState(true);
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const [logoInstansi, setLogoInstansi] = useState('');
  const [logoMitra, setLogoMitra] = useState('');
  const [showTtd, setShowTtd] = useState(false);
  const [ttdTempatTanggal, setTtdTempatTanggal] = useState('');
  const [penandatangan, setPenandatangan] = useState<Penandatangan[]>([{ id: 'ttd-1', jabatan: 'Mengetahui', nama: '', nip: '' }]);

  // --- SIMBOLOGI, SKALA, GEE ---
  const [basemapKey, setBasemapKey] = useState('citra');
  const [insetBasemapKey, setInsetBasemapKey] = useState(DEFAULT_INSET_BASEMAP);
  const [showInsetContext, setShowInsetContext] = useState(true);
  const [showInset2, setShowInset2] = useState(false);
  const [compassStyle, setCompassStyle] = useState<CompassStyle>('klasik');
  const [scaleMode, setScaleMode] = useState<'auto' | 'manual'>('auto');
  const [manualScale, setManualScale] = useState(25000);
  const [scaleInput, setScaleInput] = useState('25.000');
  const [scaleError, setScaleError] = useState('');
  const scaleModeRef = useRef(scaleMode); scaleModeRef.current = scaleMode;
  const manualScaleRef = useRef(manualScale); manualScaleRef.current = manualScale;
  const applyScaleRef = useRef<(force?: boolean) => void>(() => { });

  const [geeActive, setGeeActive] = useState<Record<string, boolean>>({});
  const [geeLoading, setGeeLoading] = useState<Record<string, boolean>>({});
  const [geeOpacity, setGeeOpacity] = useState(0.8);
  const [geeMask, setGeeMask] = useState(true);
  const [dimOn, setDimOn] = useState(false);
  const [dimLevel, setDimLevel] = useState(0.6);
  const [geeMsg, setGeeMsg] = useState('');
  const [geeErr, setGeeErr] = useState(false);
  const geeActiveRef = useRef(geeActive); geeActiveRef.current = geeActive;
  const geeOpacityRef = useRef(geeOpacity); geeOpacityRef.current = geeOpacity;
  const geeTileUrlRef = useRef<Record<string, string>>({});
  const geeMaskRef = useRef(geeMask); geeMaskRef.current = geeMask;
  const geeReqRef = useRef<Record<string, number>>({});

  const [fillColor, setFillColor] = useState('#38bdf8');
  const [opacityVal, setOpacityVal] = useState(0.45);
  const [strokeColor, setStrokeColor] = useState('#dc2626');
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [showNeighbors, setShowNeighbors] = useState(true);
  const [neighborStrokeColor, setNeighborStrokeColor] = useState('#475569');
  const [showLabels, setShowLabels] = useState(true);
  const [labelPos, setLabelPos] = useState<[number, number] | null>(null);
  const labelPosRef = useRef(labelPos); labelPosRef.current = labelPos;
  const [showCoordinateGrid, setShowCoordinateGrid] = useState(true);
  const symbologyRef = useRef({
    fillColor, opacityVal, strokeColor, strokeWidth,
    showNeighbors, neighborStrokeColor, showLabels, bigFaceMode,
  });
  symbologyRef.current = {
    fillColor, opacityVal, strokeColor, strokeWidth,
    showNeighbors, neighborStrokeColor, showLabels, bigFaceMode,
  };

  // --- WILAYAH BERTINGKAT ---
  const [listProvinsi, setListProvinsi] = useState<string[]>([]);
  const [selectedProv, setSelectedProv] = useState('');
  const [listKabupaten, setListKabupaten] = useState<string[]>([]);
  const [selectedKab, setSelectedKab] = useState('');
  const [listDesa, setListDesa] = useState<string[]>([]);
  const [selectedDesa, setSelectedDesa] = useState('');
  const [selectedProps, setSelectedProps] = useState<any>(null);

  const [zoom, setZoom] = useState(13);
  const [mapScale, setMapScale] = useState(25000);
  const [scaleBarMeters, setScaleBarMeters] = useState(1000);
  const [coordsDMS, setCoordsDMS] = useState({
    west: '102° 08\' 00" BT', east: '102° 11\' 00" BT',
    north: '3° 25\' 00" LS', south: '3° 28\' 00" LS',
    centerLng: '102° 09\' 30" BT', centerLat: '3° 26\' 30" LS',
  });

  const mapContainer = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<maplibregl.Map | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const scalerRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const homeRef = useRef<HTMLDivElement>(null);
  useHomeMotion(homeRef, activePage === 'home');
  useHeroMap(homeRef, activePage === 'home');
  useHomeFx(homeRef, activePage === 'home');

  const currentGeoJsonRef = useRef<any>(null);
  const selectedFeatureRef = useRef<any>(null);
  const labelMarkerRef = useRef<maplibregl.Marker | null>(null);

  const [aoiList, setAoiList] = useState<AoiItem[]>([]);
  const [isAddingAoi, setIsAddingAoi] = useState(false);
  const [selectedAoiId, setSelectedAoiId] = useState<string | null>(null);
  const [showLegendBasemap, setShowLegendBasemap] = useState(true);

  const insetContainer = useRef<HTMLDivElement>(null);
  const insetInstance = useRef<maplibregl.Map | null>(null);
  const insetReadyRef = useRef(false);
  const inset2Container = useRef<HTMLDivElement>(null);
  const inset2Instance = useRef<maplibregl.Map | null>(null);
  const inset2ReadyRef = useRef(false);
  const refreshInsetRef = useRef<(fit?: boolean) => void>(() => { });

  const selectedDesaRef = useRef(selectedDesa); selectedDesaRef.current = selectedDesa;
  const selectedKabRef = useRef(selectedKab); selectedKabRef.current = selectedKab;
  const fillColorRef = useRef(fillColor); fillColorRef.current = fillColor;
  const strokeColorRef = useRef(strokeColor); strokeColorRef.current = strokeColor;
  const basemapKeyRef = useRef(basemapKey); basemapKeyRef.current = basemapKey;
  const insetKey = insetBasemapKey === INSET_SYNC ? basemapKey : insetBasemapKey;
  const insetKeyRef = useRef(insetKey); insetKeyRef.current = insetKey;
  const showInsetContextRef = useRef(showInsetContext); showInsetContextRef.current = showInsetContext;
  const aoiListRef = useRef<AoiItem[]>([]); aoiListRef.current = aoiList;
  const isAddingAoiRef = useRef(false); isAddingAoiRef.current = isAddingAoi;
  const aoiMarkersMapRef = useRef<Map<string, { pointMarker: maplibregl.Marker; calloutMarker?: maplibregl.Marker; bendMarker?: maplibregl.Marker }>>(new Map());
  const [drawnItems, setDrawnItems] = useState<DrawnItem[]>([]);
  const [drawMode, setDrawMode] = useState<DrawKind | null>(null);
  const [draftCoords, setDraftCoords] = useState<[number, number][]>([]);
  const drawModeRef = useRef<DrawKind | null>(null); drawModeRef.current = drawMode;
  const draftCoordsRef = useRef<[number, number][]>([]); draftCoordsRef.current = draftCoords;
  const drawnItemsRef = useRef<DrawnItem[]>([]); drawnItemsRef.current = drawnItems;
  const finishDrawRef = useRef<() => void>(() => {});
  const addAoiAtRef = useRef<(lng: number, lat: number, opts?: { title?: string; imageUrl?: string }) => void>(() => {});

  const addAoiAt = (lng: number, lat: number, opts?: { title?: string; imageUrl?: string }, pan = false) => {
    const newAoi: AoiItem = {
      id: 'aoi-' + Date.now(), title: opts?.title || `AOI ${aoiListRef.current.length + 1}`, lng, lat,
      color: '#dc2626', icon: DEFAULT_AOI_ICON, imageUrl: opts?.imageUrl || '', imageCaption: '',
      calloutLng: Number((lng + 0.0035).toFixed(6)), calloutLat: Number((lat + 0.0025).toFixed(6)),
      showCallout: true, showInLegend: true, legendLabel: '', iconImageUrl: '',
      lineTone: 'white', bendLng: null, bendLat: null,
    };
    setAoiList((prev) => [...prev, newAoi]);
    setSelectedAoiId(newAoi.id);
    setOpenSec((p) => ({ ...p, aoi: true }));
    if (pan && mapInstance.current) mapInstance.current.flyTo({ center: [lng, lat], zoom: Math.max(mapInstance.current.getZoom(), 15), duration: 600 });
  };
  addAoiAtRef.current = (lng, lat, opts) => addAoiAt(lng, lat, opts, true);

  const finishDraw = () => {
    const kind = drawModeRef.current;
    const pts = draftCoordsRef.current;
    if (!kind || pts.length < (kind === 'line' ? 2 : 3)) return;
    const item: DrawnItem = {
      id: 'drw-' + Date.now(),
      name: `${kind === 'line' ? 'Garis' : 'Poligon'} ${drawnItemsRef.current.length + 1}`,
      kind, coords: pts, color: kind === 'line' ? '#2563eb' : '#0b7a56',
      strokeWidth: kind === 'line' ? 3 : 2, fillOpacity: 0.35, showInLegend: true,
    };
    setDrawnItems((prev) => [...prev, item]);
    setDrawMode(null);
    setDraftCoords([]);
  };
  finishDrawRef.current = finishDraw;

  const hasCustomData = customLayers.length > 0;
  const wilayahSiap = (!!selectedKab && !loadingKab && listDesa.length > 0) || hasCustomData;
  const patchAoi = (id: string, patch: Partial<AoiItem>) => setAoiList((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));

  // --- SKALA MANUAL ---
  const zoomForScale = (scale: number, lat: number) =>
    Math.log2((156543.03392 * Math.cos((lat * Math.PI) / 180)) / (scale * 0.000264583));

  const applyManualScale = (force = false) => {
    const map = mapInstance.current;
    if (!map) return;
    if (scaleModeRef.current !== 'manual') {
      if (force) { map.setMinZoom(0); map.setMaxZoom(22); }
      return;
    }
    const z = zoomForScale(manualScaleRef.current, map.getCenter().lat);
    if (!isFinite(z) || (!force && Math.abs(map.getZoom() - z) < 0.02)) return;
    map.setMinZoom(0); map.setMaxZoom(22); map.jumpTo({ zoom: z }); map.setMinZoom(z); map.setMaxZoom(z);
  };
  applyScaleRef.current = applyManualScale;

  const parseScaleInput = (raw: string) => {
    const d = raw.replace(/[^0-9]/g, '');
    return d ? parseInt(d, 10) : NaN;
  };

  const commitManualScale = (value: number) => {
    const map = mapInstance.current;
    if (!isFinite(value) || value < 100) { setScaleError('Masukkan angka skala, misalnya 25.000.'); return; }
    const z = map ? zoomForScale(value, map.getCenter().lat) : 12;
    if (z < 1 || z > 21) { setScaleError('Skala ini di luar jangkauan peta. Coba antara 1.000 dan 10.000.000.'); return; }
    setScaleError('');
    manualScaleRef.current = value; scaleModeRef.current = 'manual';
    setManualScale(value); setScaleMode('manual'); setScaleInput(value.toLocaleString('id-ID'));
    applyManualScale(true);
  };

  const chooseScaleMode = (mode: 'auto' | 'manual') => {
    if (mode === 'auto') {
      scaleModeRef.current = 'auto'; setScaleMode('auto'); setScaleError(''); applyManualScale(true);
      return;
    }
    commitManualScale(Math.max(100, Math.round(mapScale / 100) * 100));
  };

  const displayScale = scaleMode === 'manual' ? manualScale : mapScale;

  // --- GEE & DIM MASK ---
  const muatGeeLayer = async (key: string) => {
    const map = mapInstance.current;
    if (!map) { setGeeErr(true); setGeeMsg('Peta belum siap. Coba lagi sebentar.'); return; }
    const reqId = (geeReqRef.current[key] = (geeReqRef.current[key] || 0) + 1);
    setGeeLoading((p) => ({ ...p, [key]: true })); setGeeMsg(''); setGeeErr(false);
    try {
      let clipGeom: any = null;
      if (geeMaskRef.current && selectedFeatureRef.current) {
        try { clipGeom = (turf.simplify(turf.truncate(selectedFeatureRef.current, { precision: 5 }), { tolerance: 0.00003, highQuality: false }) as any).geometry; }
        catch { clipGeom = selectedFeatureRef.current.geometry; }
      }
      const res = await apiFetch(`/api/gee-tiles?layer=${encodeURIComponent(key)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ geometry: clipGeom }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      if (!data.tileUrl) throw new Error('tileUrl kosong');
      if (reqId !== geeReqRef.current[key] || !geeActiveRef.current[key]) return;
      geeTileUrlRef.current[key] = data.tileUrl;
      runWhenReady(map, () => addGeeLayer(map, key, data.tileUrl, geeOpacityRef.current));
    } catch (e) {
      console.error('Gagal memuat layer Earth Engine:', key, e);
      if (reqId === geeReqRef.current[key]) {
        setGeeActive((p) => ({ ...p, [key]: false })); delete geeTileUrlRef.current[key]; removeGeeLayer(map, key);
        setGeeErr(true); setGeeMsg(`Gagal memuat layer "${GEE_LAYERS.find((l) => l.key === key)?.label || key}".`);
      }
    } finally {
      if (reqId === geeReqRef.current[key]) setGeeLoading((p) => ({ ...p, [key]: false }));
    }
  };

  const toggleGeeLayer = async (key: string, on: boolean) => {
    const map = mapInstance.current;
    if (!on) {
      geeReqRef.current[key] = (geeReqRef.current[key] || 0) + 1;
      setGeeActive((p) => ({ ...p, [key]: false })); delete geeTileUrlRef.current[key]; removeGeeLayer(map, key);
      return;
    }
    geeActiveRef.current = { ...geeActiveRef.current, [key]: true };
    setGeeActive((p) => ({ ...p, [key]: true }));
    await muatGeeLayer(key);
  };

  useEffect(() => {
    const map = mapInstance.current;
    if (!map) return;
    GEE_LAYERS.forEach((l) => { if (map.getLayer(geeLayerId(l.key))) map.setPaintProperty(geeLayerId(l.key), 'raster-opacity', geeOpacity); });
  }, [geeOpacity]);

  useEffect(() => {
    Object.keys(geeActiveRef.current).filter((k) => geeActiveRef.current[k]).forEach((k) => { void muatGeeLayer(k); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDesa, geeMask]);

  useEffect(() => {
    const tone = (BASEMAP_TILES[basemapKey] || BASEMAP_TILES.citra).tone;
    const maskOn = dimOn || bigFaceMode;
    const maskLevel = dimOn ? dimLevel : 0.5;
    const maskColor = dimOn ? '#000000' : (tone === 'dark' ? '#0f172a' : '#ffffff');
    updateDimMask(mapInstance.current, selectedFeatureRef.current, maskOn, maskLevel, maskColor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dimOn, bigFaceMode, basemapKey, selectedDesa]);

  useEffect(() => {
    const map = mapInstance.current;
    if (map && map.getLayer(DIM_LAYER)) map.setPaintProperty(DIM_LAYER, 'fill-opacity', dimOn ? dimLevel : 0.5);
  }, [dimLevel, dimOn]);

  // --- METRIK PETA ---
  const updateMapMetrics = (map: maplibregl.Map) => {
    const z = map.getZoom(), center = map.getCenter(), bounds = map.getBounds();
    setZoom(Number(z.toFixed(1)));
    const mpp = (156543.03392 * Math.cos((center.lat * Math.PI) / 180)) / Math.pow(2, z);
    setMapScale(Math.round(mpp / 0.000264583));
    const raw = mpp * 120;
    const nice = [100, 500, 1000, 2000, 5000, 10000, 25000].find((_, i) => raw < [300, 700, 1500, 3500, 7500, 15000, 35000][i]) ?? 50000;
    setScaleBarMeters(nice);
    setCoordsDMS({
      west: toDMS(bounds.getWest(), false), east: toDMS(bounds.getEast(), false),
      north: toDMS(bounds.getNorth(), true), south: toDMS(bounds.getSouth(), true),
      centerLng: toDMS(center.lng, false), centerLat: toDMS(center.lat, true),
    });
  };

  // --- LEADER LINES & AOI MARKERS ---
  const updateLeaderLinesGeoJson = (items: AoiItem[]) => {
    const map = mapInstance.current;
    if (!map) return;
    const active = items.filter(hasCallout);
    const fc = {
      type: 'FeatureCollection' as const,
      features: active.map((a) => {
        const tone = LINE_TONES[toneOf(a)];
        return { type: 'Feature' as const, properties: { id: a.id, color: tone.main, casing: tone.casing }, geometry: { type: 'LineString' as const, coordinates: leaderCoords(a) } };
      }),
    };
    active.forEach((a) => aoiMarkersMapRef.current.get(a.id)?.bendMarker?.setLngLat(bendHandlePos(a)));
    if (map.getSource('aoi-leader-lines-source')) {
      (map.getSource('aoi-leader-lines-source') as maplibregl.GeoJSONSource).setData(fc as any);
    } else if (map.isStyleLoaded()) {
      map.addSource('aoi-leader-lines-source', { type: 'geojson', data: fc as any });
      if (!map.getLayer('aoi-leader-lines-casing')) {
        map.addLayer({ id: 'aoi-leader-lines-casing', type: 'line', source: 'aoi-leader-lines-source', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['coalesce', ['get', 'casing'], '#0f172a'], 'line-width': 4.5, 'line-opacity': 0.55 } });
      }
      if (!map.getLayer('aoi-leader-lines-layer')) {
        map.addLayer({ id: 'aoi-leader-lines-layer', type: 'line', source: 'aoi-leader-lines-source', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['coalesce', ['get', 'color'], '#ffffff'], 'line-width': 2.2 } });
      }
    }
  };

  // --- LOAD PROVINSI & LIFECYCLE PETA ---
  const loadProvinsi = () => {
    setApiError(''); setLoadingProv(true);
    fetch(`${API}/api/get-wilayah`)
      .then((res) => { if (!res.ok) throw new Error(String(res.status)); return res.json(); })
      .then((provs) => { if (Array.isArray(provs)) setListProvinsi(provs); })
      .catch(() => setApiError('Server data wilayah tidak dapat dihubungi.'))
      .finally(() => setLoadingProv(false));
  };
  useEffect(() => { if (activePage === 'admin-map' && listProvinsi.length === 0) loadProvinsi(); }, [activePage]);

  useEffect(() => () => {
    insetReadyRef.current = false;
    try { inset2Instance.current?.remove(); } catch { }
    try { insetInstance.current?.remove(); } catch { }
    try { mapInstance.current?.remove(); } catch { }
    inset2ReadyRef.current = false;
    inset2Instance.current = null;
    insetInstance.current = null; mapInstance.current = null;
    aoiMarkersMapRef.current.clear();
  }, []);

  useEffect(() => {
    if (activePage !== 'admin-map' || !mapContainer.current || mapInstance.current) return;
    const map = new maplibregl.Map({
      container: mapContainer.current,
      canvasContextAttributes: { preserveDrawingBuffer: true },
      preserveDrawingBuffer: true,
      style: { version: 8, sources: { [BASE_SRC]: rasterSource(basemapKeyRef.current) }, layers: [{ id: BASE_LAYER, type: 'raster', source: BASE_SRC, minzoom: 0, maxzoom: 22 }] },
      center: [102.148, -3.447],
      zoom,
      bearing: 0,
      pitch: 0,
      maxPitch: 0,
      dragRotate: false,
      touchPitch: false,
      pitchWithRotate: false,
      attributionControl: false,
    } as any);

    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    map.addControl(new maplibregl.ScaleControl(), 'bottom-left');
    map.on('move', () => { updateMapMetrics(map); refreshInsetRef.current(false); });
    map.on('moveend', () => {
      applyScaleRef.current();
      refreshInsetRef.current(true);
      if (!restoringRef.current) {
        const c = map.getCenter();
        setMapView({ center: [Number(c.lng.toFixed(6)), Number(c.lat.toFixed(6))], zoom: Number(map.getZoom().toFixed(3)) });
      }
    });
    map.on('load', () => {
      map.resize();
      updateMapMetrics(map);
      updateLeaderLinesGeoJson(aoiListRef.current);
      syncCustomLayersToMap(map, customLayersRef.current);
      syncDrawnToMap(map, drawnItemsRef.current, drawModeRef.current, draftCoordsRef.current);
    });
    map.on('click', (e) => {
      const lng = Number(e.lngLat.lng.toFixed(6)), lat = Number(e.lngLat.lat.toFixed(6));
      if (drawModeRef.current) { setDraftCoords((prev) => [...prev, [lng, lat]]); return; }
      if (!isAddingAoiRef.current) return;
      addAoiAtRef.current(lng, lat);
      setIsAddingAoi(false);
    });
    map.on('dblclick', (e) => {
      if (!drawModeRef.current) return;
      e.preventDefault();
      finishDrawRef.current();
    });
    mapInstance.current = map;
    (window as any).mapInstance = map;
  }, [activePage]);

  useEffect(() => {
    if (activePage !== 'admin-map') return;
    const id = requestAnimationFrame(() => { mapInstance.current?.resize(); insetInstance.current?.resize(); });
    return () => cancelAnimationFrame(id);
  }, [activePage]);

  useEffect(() => {
    const el = paperRef.current;
    if (!el) return;
    const calc = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      const sz = sheetSize(layoutModeRef.current);
      const mobile = window.matchMedia('(max-width: 900px)').matches;
      // Mobile: lembar peta mengikuti lebar layar (dibatasi maks. 50% tinggi layar) dan kontainer
      // menyesuaikan tinggi lembar, sehingga peta tetap di atas dan panel di bawah bisa digulir.
      const fit = mobile
        ? Math.min(1, (w - 24) / sz.w, (window.innerHeight * 0.5 - 24) / sz.h)
        : Math.min(1, (w - (w < 640 ? 24 : 40)) / sz.w, (h - (w < 640 ? 24 : 40)) / sz.h);
      setSheetScale(Math.max(0.2, Number(fit.toFixed(3))));
    };
    calc();
    let lastW = window.innerWidth;
    const onResize = () => { if (window.innerWidth !== lastW) { lastW = window.innerWidth; calc(); } };
    window.addEventListener('resize', onResize);
    const id = requestAnimationFrame(() => { mapInstance.current?.resize(); insetInstance.current?.resize(); refreshInset(); });
    const ro = new ResizeObserver(calc);
    ro.observe(el);
    return () => { cancelAnimationFrame(id); ro.disconnect(); window.removeEventListener('resize', onResize); };
  }, [layoutMode]);

  // --- PETA INSET (1: LINGKUP KABUPATEN/KOTA, 2: LINGKUP PULAU) ---
  const islandBbox = (prov: string, bb: [number, number, number, number]): [number, number, number, number] => {
    const p = prov.toLowerCase();
    if (/aceh|sumatera|riau|jambi|bengkulu|lampung|bangka/.test(p)) return [95.0, -6.0, 106.5, 6.0];
    if (/jakarta|jawa|banten|yogyakarta/.test(p)) return [105.0, -8.9, 114.6, -5.8];
    if (/kalimantan/.test(p)) return [108.5, -4.3, 119.0, 4.5];
    if (/sulawesi|gorontalo/.test(p)) return [118.5, -6.0, 125.5, 2.0];
    if (/bali|nusa tenggara/.test(p)) return [114.4, -11.1, 125.2, -7.8];
    if (/maluku/.test(p)) return [124.2, -8.4, 135.0, 2.8];
    if (/papua/.test(p)) return [129.0, -9.2, 141.1, 0.5];
    const cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2;
    if (cx < 105.5) return [95.0, -6.0, 106.5, 6.0];
    if (cx < 114.8 && cy < -5.5) return [105.0, -8.9, 114.6, -5.8];
    if (cx < 119.0 && cy >= -4.5) return [108.5, -4.3, 119.0, 4.5];
    if (cx < 125.6 && cy < -7.5) return [114.4, -11.1, 125.2, -7.8];
    if (cx < 126.0) return [118.5, -6.0, 125.5, 2.0];
    if (cx < 131.5) return [124.2, -8.4, 135.0, 2.8];
    return [129.0, -9.2, 141.1, 0.5];
  };

  const boundsInfo = (m: maplibregl.Map | null) => {
    if (!m) return null;
    const b = m.getBounds();
    const bb: [number, number, number, number] = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
    return { bb, fc: turf.featureCollection([turf.bboxPolygon(bb)]) };
  };

  const syncInset = (
    inset: maplibregl.Map | null, ready: boolean, targetMap: maplibregl.Map | null,
    fitBb: [number, number, number, number] | null, maxZ: number, fit: boolean, kabFc: any,
  ) => {
    if (!inset || !ready) return;
    const info = boundsInfo(targetMap);
    (inset.getSource('inset-context-src') as maplibregl.GeoJSONSource | undefined)?.setData((kabFc || EMPTY_FC) as any);
    (inset.getSource('inset-selected-src') as maplibregl.GeoJSONSource | undefined)?.setData((info?.fc || EMPTY_FC) as any);

    const tone = (BASEMAP_TILES[insetKeyRef.current] || BASEMAP_TILES.citra).tone;
    const ctxColor = tone === 'sat' ? '#ffffff' : tone === 'dark' ? '#94a3b8' : '#64748b';
    const ctxVis = showInsetContextRef.current ? 'visible' : 'none';
    if (inset.getLayer('inset-context-line')) { inset.setPaintProperty('inset-context-line', 'line-color', ctxColor); inset.setLayoutProperty('inset-context-line', 'visibility', ctxVis); }
    if (inset.getLayer('inset-context-fill')) { inset.setPaintProperty('inset-context-fill', 'fill-color', ctxColor); inset.setLayoutProperty('inset-context-fill', 'visibility', ctxVis); }
    if (inset.getLayer('inset-selected-fill')) inset.setPaintProperty('inset-selected-fill', 'fill-color', strokeColorRef.current);
    if (inset.getLayer('inset-selected-line')) inset.setPaintProperty('inset-selected-line', 'line-color', strokeColorRef.current);

    if (fit && fitBb) {
      try {
        inset.resize();
        inset.fitBounds(fitBb, { padding: 6, maxZoom: maxZ, animate: false });
      } catch { }
    }
  };

  const refreshInset = (fit = true) => {
    const kabFc = selectedKabRef.current && currentGeoJsonRef.current?.features?.length ? currentGeoJsonRef.current : null;
    const mainInfo = boundsInfo(mapInstance.current);
    let inset1Fit: [number, number, number, number] | null = mainInfo ? expandBbox(mainInfo.bb, 4.0) : null;
    if (kabFc) {
      try { inset1Fit = expandBbox(turf.bbox(kabFc as any), 0.12); } catch { }
    }
    syncInset(insetInstance.current, insetReadyRef.current, mapInstance.current, inset1Fit, 13, fit, kabFc);

    const refBb = inset1Fit || mainInfo?.bb || null;
    const inset2Fit = refBb ? islandBbox(selectedProv, refBb) : null;
    syncInset(inset2Instance.current, inset2ReadyRef.current, insetInstance.current, inset2Fit, 7, fit, null);
  };
  refreshInsetRef.current = refreshInset;

  const initInsetMap = (
    el: HTMLDivElement | null,
    instRef: { current: maplibregl.Map | null },
    readyRef: { current: boolean },
  ) => {
    if (activePage !== 'admin-map' || !el) return;
    if (instRef.current && instRef.current.getContainer() === el) return;
    readyRef.current = false;
    try { instRef.current?.remove(); } catch { }
    instRef.current = null;
    const inset = new maplibregl.Map({
      container: el,
      style: { version: 8, sources: { [BASE_SRC]: rasterSource(insetKeyRef.current) }, layers: [{ id: BASE_LAYER, type: 'raster', source: BASE_SRC }] },
      center: [102.148, -3.447], zoom: 8, interactive: false, attributionControl: false,
      canvasContextAttributes: { preserveDrawingBuffer: true }, preserveDrawingBuffer: true,
    } as any);
    inset.on('load', () => {
      inset.addSource('inset-context-src', { type: 'geojson', data: EMPTY_FC as any });
      inset.addSource('inset-selected-src', { type: 'geojson', data: EMPTY_FC as any });
      inset.addLayer({ id: 'inset-context-fill', type: 'fill', source: 'inset-context-src', paint: { 'fill-color': '#ffffff', 'fill-opacity': 0.06 } });
      inset.addLayer({ id: 'inset-context-line', type: 'line', source: 'inset-context-src', paint: { 'line-color': '#ffffff', 'line-width': 0.8, 'line-opacity': 0.75 } });
      inset.addLayer({ id: 'inset-selected-fill', type: 'fill', source: 'inset-selected-src', paint: { 'fill-color': strokeColorRef.current, 'fill-opacity': 0.14 } });
      inset.addLayer({ id: 'inset-selected-line', type: 'line', source: 'inset-selected-src', paint: { 'line-color': strokeColorRef.current, 'line-width': 2.2 } });
      readyRef.current = true;
      refreshInset(true);
    });
    instRef.current = inset;
  };

  useEffect(() => {
    initInsetMap(insetContainer.current, insetInstance, insetReadyRef);
    if (showInset2) {
      initInsetMap(inset2Container.current, inset2Instance, inset2ReadyRef);
    } else {
      inset2ReadyRef.current = false;
      try { inset2Instance.current?.remove(); } catch { }
      inset2Instance.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePage, layoutMode, showInset2]);

  useEffect(() => { refreshInset(true); }, [listDesa, selectedDesa, selectedKab, fillColor, strokeColor, activePage, showInsetContext, showInset2]);
  useEffect(() => {
    if (insetInstance.current && insetReadyRef.current) swapBasemap(insetInstance.current, insetKey);
    if (inset2Instance.current && inset2ReadyRef.current) swapBasemap(inset2Instance.current, insetKey);
    refreshInset(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [insetKey]);

  // --- SIMBOLOGI & CUSTOM LAYERS ---
  useEffect(() => {
    const map = mapInstance.current;
    if (!map) return;
    if (map.getLayer('selected-desa-layer')) { map.setPaintProperty('selected-desa-layer', 'fill-color', fillColor); map.setPaintProperty('selected-desa-layer', 'fill-opacity', bigFaceMode ? 0 : Number(opacityVal)); }
    if (map.getLayer('selected-desa-outline')) { map.setPaintProperty('selected-desa-outline', 'line-color', strokeColor); map.setPaintProperty('selected-desa-outline', 'line-width', Number(strokeWidth)); }
    if (map.getLayer('neighbor-desa-outline')) { map.setPaintProperty('neighbor-desa-outline', 'line-color', neighborStrokeColor); map.setLayoutProperty('neighbor-desa-outline', 'visibility', showNeighbors ? 'visible' : 'none'); }
    if (map.getLayer('neighbor-desa-layer')) {
      map.setPaintProperty('neighbor-desa-layer', 'fill-color', '#64748b');
      map.setPaintProperty('neighbor-desa-layer', 'fill-opacity', bigFaceMode ? 0 : 0.1);
      map.setLayoutProperty('neighbor-desa-layer', 'visibility', showNeighbors ? 'visible' : 'none');
    }
    if (labelMarkerRef.current) { const el = labelMarkerRef.current.getElement(); if (el) el.style.display = showLabels ? 'inline-flex' : 'none'; }
  }, [fillColor, opacityVal, strokeColor, strokeWidth, showNeighbors, neighborStrokeColor, showLabels, bigFaceMode]);

  useEffect(() => {
    if (mapInstance.current) syncCustomLayersToMap(mapInstance.current, customLayers);
  }, [customLayers]);

  const handleUploadCustomFile = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setCustomErr(''); setCustomWarn(''); setCustomBusy(true);
    try {
      const added: CustomLayerItem[] = [];
      for (let i = 0; i < files.length; i++) added.push(await parseVectorFile(files[i], customLayers.length + i));
      setCustomLayers([...customLayers, ...added]);
      setEditingCustomId(added[0].id);
      setOpenSec((p) => ({ ...p, custom: true }));
      const total = added.reduce((s, x) => s + x.featureCount, 0);
      if (total > WARN_FEATURE_COUNT) setCustomWarn(`Data memiliki ${total.toLocaleString('id-ID')} fitur. Jika terasa berat saat ekspor, sederhanakan geometri di QGIS terlebih dahulu.`);
      if (!selectedKab) {
        setJudulUtama('PETA HASIL ANALISA');
        setNamaWilayahJudul(added[0].name.toUpperCase());
        setSubJudul(`SUMBER DATA: ${added[0].fileName.toUpperCase()}`);
        setSumberData(`Data Pengguna (${added[0].fileName})`);
      }
      const bb = getCustomLayerBbox(added);
      if (bb && mapInstance.current) mapInstance.current.fitBounds(bb, { padding: 48, maxZoom: 17, duration: 700 });
    } catch (ex: any) {
      setCustomErr(ex?.message || 'Gagal membaca file.');
    } finally { setCustomBusy(false); }
  };

  // --- SINKRONISASI MARKER AOI & GAMBAR ---
  useEffect(() => {
    const map = mapInstance.current;
    if (!map) return;
    try { map.getCanvas().style.cursor = (isAddingAoi || drawMode) ? 'crosshair' : ''; } catch { }
  }, [isAddingAoi, drawMode]);

  useEffect(() => {
    if (mapInstance.current) syncDrawnToMap(mapInstance.current, drawnItems, drawMode, draftCoords);
  }, [drawnItems, drawMode, draftCoords]);

  useEffect(() => {
    const map = mapInstance.current;
    if (!map || activePage !== 'admin-map') return;
    const ids = new Set(aoiList.map((a) => a.id));
    aoiMarkersMapRef.current.forEach((obj, id) => {
      if (!ids.has(id)) { obj.pointMarker.remove(); obj.calloutMarker?.remove(); obj.bendMarker?.remove(); aoiMarkersMapRef.current.delete(id); }
    });
    aoiList.forEach((aoi) => {
      let m = aoiMarkersMapRef.current.get(aoi.id);
      if (!m) {
        const pinEl = document.createElement('div');
        pinEl.style.cssText = 'display:flex;flex-direction:column;align-items:center;cursor:grab;user-select:none;';
        pinEl.innerHTML = buildPinHtml(aoi);
        const pointMarker = new maplibregl.Marker({ element: pinEl, draggable: true, anchor: 'bottom' }).setLngLat([aoi.lng, aoi.lat]).addTo(map);
        pointMarker.on('dragstart', () => { pinEl.style.cursor = 'grabbing'; });
        pointMarker.on('drag', () => {
          const pos = pointMarker.getLngLat();
          aoiListRef.current = aoiListRef.current.map((it) => (it.id === aoi.id ? { ...it, lng: pos.lng, lat: pos.lat } : it));
          updateLeaderLinesGeoJson(aoiListRef.current);
        });
        pointMarker.on('dragend', () => { pinEl.style.cursor = 'grab'; const p = pointMarker.getLngLat(); patchAoi(aoi.id, { lng: p.lng, lat: p.lat }); });
        m = { pointMarker };
        aoiMarkersMapRef.current.set(aoi.id, m);
      } else {
        m.pointMarker.setLngLat([aoi.lng, aoi.lat]);
        m.pointMarker.getElement().innerHTML = buildPinHtml(aoi);
      }
      if (hasCallout(aoi)) {
        if (!m.calloutMarker) {
          const cardEl = document.createElement('div');
          cardEl.style.cssText = CALLOUT_FRAME_CSS(aoi);
          cardEl.innerHTML = buildCalloutHtml(aoi);
          const cm = new maplibregl.Marker({ element: cardEl, draggable: true }).setLngLat([aoi.calloutLng, aoi.calloutLat]).addTo(map);
          cm.on('dragstart', () => { cardEl.style.cursor = 'grabbing'; });
          cm.on('drag', () => {
            const p = cm.getLngLat();
            aoiListRef.current = aoiListRef.current.map((it) => (it.id === aoi.id ? { ...it, calloutLng: p.lng, calloutLat: p.lat } : it));
            updateLeaderLinesGeoJson(aoiListRef.current);
          });
          cm.on('dragend', () => { cardEl.style.cursor = 'grab'; const p = cm.getLngLat(); patchAoi(aoi.id, { calloutLng: p.lng, calloutLat: p.lat }); });
          m.calloutMarker = cm;
        } else {
          m.calloutMarker.setLngLat([aoi.calloutLng, aoi.calloutLat]);
          const cardEl = m.calloutMarker.getElement();
          const t = LINE_TONES[toneOf(aoi)];
          cardEl.style.background = t.main;
          cardEl.style.boxShadow = `0 0 0 1px ${t.casing}99, 0 6px 18px rgba(0,0,0,.28)`;
          cardEl.innerHTML = buildCalloutHtml(aoi);
        }
        if (!m.bendMarker) {
          const hEl = document.createElement('div');
          hEl.setAttribute('data-export-hide', 'true');
          hEl.title = 'Geser untuk membelokkan garis. Klik dua kali untuk meluruskan.';
          hEl.style.cssText = 'width:12px;height:12px;border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,.5);cursor:move;border:2px solid #0f172a;background:#fff;';
          const bm = new maplibregl.Marker({ element: hEl, draggable: true }).setLngLat(bendHandlePos(aoi)).addTo(map);
          bm.on('drag', () => {
            const p = bm.getLngLat();
            aoiListRef.current = aoiListRef.current.map((it) => (it.id === aoi.id ? { ...it, bendLng: p.lng, bendLat: p.lat } : it));
            updateLeaderLinesGeoJson(aoiListRef.current);
          });
          bm.on('dragend', () => { const p = bm.getLngLat(); patchAoi(aoi.id, { bendLng: p.lng, bendLat: p.lat }); });
          hEl.addEventListener('dblclick', (ev) => { ev.stopPropagation(); patchAoi(aoi.id, { bendLng: null, bendLat: null }); });
          m.bendMarker = bm;
        } else {
          m.bendMarker.setLngLat(bendHandlePos(aoi));
        }
        const hEl = m.bendMarker.getElement();
        hEl.style.background = hasBend(aoi) ? '#0f172a' : '#ffffff';
        hEl.style.borderColor = hasBend(aoi) ? '#ffffff' : '#0f172a';
      } else {
        m.calloutMarker?.remove(); m.calloutMarker = undefined;
        m.bendMarker?.remove(); m.bendMarker = undefined;
      }
    });
    updateLeaderLinesGeoJson(aoiList);
  }, [aoiList, activePage]);

  // --- PILIH WILAYAH ---
  const cekKreditProvinsi = async (): Promise<boolean> => {
    if (!PAID_FEATURES_ENABLED) return true;
    try {
      const res = await apiFetch('/api/me');
      if (res.ok) {
        const me = await res.json();
        if (me.role === 'admin' || me.kredit > 0) { setApiError(''); return true; }
        setApiError('Kredit Anda habis. Silakan beli kredit lewat admin (WhatsApp) untuk mengakses peta.');
        setShowAccount(true); auth.refreshUser(); return false;
      }
      if (res.status === 401) return false;
    } catch { }
    setApiError('Tidak dapat memeriksa kredit. Periksa koneksi lalu coba lagi.');
    return false;
  };

  const handleSelectProvinsi = (prov: string) => {
    setSelectedProv(prov); setSelectedKab(''); setSelectedDesa(''); setSelectedProps(null);
    setListKabupaten([]); setListDesa([]);
    if (!prov) return;
    setLoadingKabList(true);
    fetch(`${API}/api/get-wilayah?provinsi=${encodeURIComponent(prov)}`)
      .then((res) => res.json())
      .then((kabs) => { if (Array.isArray(kabs)) setListKabupaten(kabs); })
      .catch(() => setApiError('Gagal memuat daftar kabupaten/kota.'))
      .finally(() => setLoadingKabList(false));
  };

  const handleSelectKabupaten = (kab: string) => {
    setSelectedKab(kab); setSelectedDesa(''); setSelectedProps(null); setListDesa([]);
    selectedFeatureRef.current = null;
    if (!kab) return;
    setApiError(''); setLoadingKab(true);
    apiFetch(`/api/get-desa?kabupaten=${encodeURIComponent(kab)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) { setApiError(data?.error || 'Gagal memuat data desa.'); if (res.status === 402) setShowAccount(true); return null; }
        return data;
      })
      .then((geoJsonData) => {
        if (!geoJsonData?.features) return;
        auth.refreshUser();
        currentGeoJsonRef.current = JSON.parse(JSON.stringify(geoJsonData));
        const desaSet = new Set<string>();
        geoJsonData.features.forEach((f: any) => { const d = getFeatureName(f.properties); if (d) desaSet.add(d); });
        setListDesa(Array.from(desaSet).sort());
        setSubJudul(`KABUPATEN ${kab.toUpperCase()} - PROVINSI ${(selectedProv || '').toUpperCase()}`);
        const map = mapInstance.current;
        if (!map) return;
        runWhenReady(map, () => {
          ['selected-desa-layer', 'selected-desa-outline', 'neighbor-desa-layer', 'neighbor-desa-outline'].forEach((id) => {
            if (map.getLayer(id)) map.removeLayer(id);
          });
          labelMarkerRef.current?.remove(); labelMarkerRef.current = null;
          if (map.getSource('aiven-batas')) (map.getSource('aiven-batas') as maplibregl.GeoJSONSource).setData(geoJsonData);
          else map.addSource('aiven-batas', { type: 'geojson', data: geoJsonData });
          if (!map.getLayer('wilayah-fill')) map.addLayer({ id: 'wilayah-fill', type: 'fill', source: 'aiven-batas', paint: { 'fill-color': fillColor, 'fill-opacity': Number(opacityVal) * 0.7 } });
          if (!map.getLayer('wilayah-outline')) map.addLayer({ id: 'wilayah-outline', type: 'line', source: 'aiven-batas', paint: { 'line-color': '#1e293b', 'line-width': 1.2 } });
          try {
            map.fitBounds(turf.bbox(geoJsonData) as [number, number, number, number], { padding: 40, maxZoom: 12 });
            setTimeout(() => updateMapMetrics(map), 500);
          } catch { }
        });
      })
      .catch(() => setApiError('Gagal memuat data desa. Periksa server API lalu coba lagi.'))
      .finally(() => setLoadingKab(false));
  };

  const applyDesaToMap = (
    desa: string,
    opts?: { preserveMeta?: boolean; preserveView?: boolean; kab?: string; prov?: string; labelPos?: [number, number] | null },
  ) => {
    setSelectedDesa(desa);
    if (!desa || !mapInstance.current || !currentGeoJsonRef.current) return;
    const map = mapInstance.current;
    const sym = symbologyRef.current;
    const all = currentGeoJsonRef.current.features;
    const matched = all.filter((f: any) => getFeatureName(f.properties).toLowerCase() === desa.toLowerCase());
    const others = all.filter((f: any) => getFeatureName(f.properties).toLowerCase() !== desa.toLowerCase());
    if (matched.length === 0) return;

    const feat = matched[0];
    selectedFeatureRef.current = feat;
    const props = feat.properties || {};
    setSelectedProps(props);
    if (!opts?.preserveMeta) {
      const kabName = opts?.kab ?? selectedKab;
      const provName = opts?.prov ?? selectedProv;
      setJudulUtama('PETA ADMINISTRASI DESA');
      setNamaWilayahJudul(desa.toUpperCase());
      const kec = props.WADMKC || props.wadmkc || props.KECAMATAN || '';
      setSubJudul(`KECAMATAN ${kec ? kec.toUpperCase() + ' - ' : ''}KABUPATEN ${(kabName || '').toUpperCase()} - PROVINSI ${(provName || '').toUpperCase()}`);
    }

    if (map.getLayer('wilayah-fill')) map.removeLayer('wilayah-fill');
    if (map.getLayer('wilayah-outline')) map.removeLayer('wilayah-outline');

    const neighborVis = sym.showNeighbors ? 'visible' : 'none';
    const otherFc = turf.featureCollection(others);
    if (map.getSource('neighbor-desa-source')) (map.getSource('neighbor-desa-source') as maplibregl.GeoJSONSource).setData(otherFc);
    else map.addSource('neighbor-desa-source', { type: 'geojson', data: otherFc });
    if (!map.getLayer('neighbor-desa-layer')) map.addLayer({ id: 'neighbor-desa-layer', type: 'fill', source: 'neighbor-desa-source', layout: { visibility: neighborVis }, paint: { 'fill-color': '#64748b', 'fill-opacity': sym.bigFaceMode ? 0 : 0.1 } });
    if (!map.getLayer('neighbor-desa-outline')) map.addLayer({ id: 'neighbor-desa-outline', type: 'line', source: 'neighbor-desa-source', layout: { visibility: neighborVis }, paint: { 'line-color': sym.neighborStrokeColor, 'line-width': 1.2, 'line-dasharray': [3, 2] } });

    const selectedFc = turf.featureCollection(matched);
    if (map.getSource('selected-desa-source')) (map.getSource('selected-desa-source') as maplibregl.GeoJSONSource).setData(selectedFc);
    else map.addSource('selected-desa-source', { type: 'geojson', data: selectedFc });
    if (map.getLayer('selected-desa-layer')) map.removeLayer('selected-desa-layer');
    if (map.getLayer('selected-desa-outline')) map.removeLayer('selected-desa-outline');
    map.addLayer({ id: 'selected-desa-layer', type: 'fill', source: 'selected-desa-source', paint: { 'fill-color': sym.fillColor, 'fill-opacity': sym.bigFaceMode ? 0 : Number(sym.opacityVal) } });
    map.addLayer({ id: 'selected-desa-outline', type: 'line', source: 'selected-desa-source', paint: { 'line-color': sym.strokeColor, 'line-width': Number(sym.strokeWidth) } });

    try {
      const centerCoords = turf.centroid(feat).geometry.coordinates as [number, number];
      const pos = opts?.labelPos ?? labelPosRef.current ?? centerCoords;
      labelMarkerRef.current?.remove();
      const el = document.createElement('div');
      el.className = 'qgis-minimal-desa-label';
      el.style.cssText = 'display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,.94);backdrop-filter:blur(6px);padding:5px 13px;border-radius:20px;border:1px solid rgba(15,23,42,.2);box-shadow:0 2px 10px rgba(0,0,0,.18);cursor:grab;user-select:none;white-space:nowrap;transform:translateX(-50%);';
      el.title = 'Geser untuk memindahkan label desa';
      el.innerHTML = `<span style="color:#94a3b8;font-size:10px;pointer-events:none;">⠿⠿</span><span style="font-size:11px;font-weight:800;color:#0f172a;letter-spacing:1px;text-transform:uppercase;font-family:'Inter',system-ui,sans-serif;pointer-events:none;">${escapeHtml(desa)}</span>`;
      const marker = new maplibregl.Marker({ element: el, draggable: true, anchor: 'top-left', offset: [0, 0] }).setLngLat(pos).addTo(map);
      marker.on('dragstart', () => { el.style.cursor = 'grabbing'; });
      marker.on('dragend', () => {
        el.style.cursor = 'grab';
        const ll = marker.getLngLat();
        setLabelPos([Number(ll.lng.toFixed(6)), Number(ll.lat.toFixed(6))]);
      });
      labelMarkerRef.current = marker;
      if (!sym.showLabels) el.style.display = 'none';
    } catch { }

    if (!opts?.preserveView) {
      try {
        map.resize();
        map.fitBounds(turf.bbox(selectedFc) as [number, number, number, number], { padding: 70, maxZoom: 15 });
        setTimeout(() => updateMapMetrics(map), 600);
      } catch { }
    }
  };

  const handleSelectDesa = (desa: string) => {
    setLabelPos(null);
    labelPosRef.current = null;
    applyDesaToMap(desa);
  };

  // --- LOCAL STORAGE: SIMPAN, PULIHKAN, MULAI BARU ---
  const isWorkMeaningful = () =>
    !!selectedKab || customLayers.length > 0 || aoiList.length > 0 || drawnItems.length > 0 ||
    !!namaWilayahJudul || !!logoInstansi || !!logoMitra;

  const buildCurrentSnapshot = (id = currentProjectIdRef.current): ProjectSnapshot => {
    const map = mapInstance.current;
    const c = map ? map.getCenter() : null;
    const data: ProjectData = {
      selectedProv, selectedKab, selectedDesa, labelPos,
      mapCenter: c ? [Number(c.lng.toFixed(6)), Number(c.lat.toFixed(6))] : mapView.center,
      mapZoom: map ? Number(map.getZoom().toFixed(3)) : mapView.zoom,
      layoutMode, bigFaceMode,
      judulUtama, namaWilayahJudul, subJudul, sumberData, pembuatPeta, tahunPeta,
      nomorLembar, edisiPeta, alamatInstansi, riwayatPeta, catatanPeta, hakCipta,
      showLegendBasemap, showDisclaimer,
      logoInstansi, logoMitra, showTtd, ttdTempatTanggal, penandatangan,
      basemapKey, insetBasemapKey, showInsetContext, showInset2,
      compassStyle, scaleMode, manualScale,
      geeActive, geeOpacity, geeMask,
      dimOn, dimLevel,
      fillColor, opacityVal, strokeColor, strokeWidth,
      showNeighbors, neighborStrokeColor, showLabels, showCoordinateGrid,
      aoiList, drawnItems, customLayers, exportDpi,
    };
    const title = namaWilayahJudul || (selectedDesa ? `Desa ${selectedDesa}` : '') || selectedKab || customLayers[0]?.name || 'Peta Tanpa Judul';
    const subtitle = `${judulUtama}${selectedKab ? ` • ${selectedKab}` : ''}`;
    return { v: 1, id, title, subtitle, updatedAt: Date.now(), data };
  };

  const flushSaveNow = () => {
    if (restoringRef.current || activePage !== 'admin-map') return;
    const existing = loadHistory().some((x) => x.id === currentProjectIdRef.current);
    if (!isWorkMeaningful() && !existing) return;
    const snap = buildCurrentSnapshot();
    const { list } = saveProjectSnapshot(snap);
    setHistoryList(list);
    setActiveProjectId(snap.id);
  };

  const clearMapRegionLayers = (map: maplibregl.Map | null) => {
    labelMarkerRef.current?.remove(); labelMarkerRef.current = null;
    selectedFeatureRef.current = null;
    currentGeoJsonRef.current = null;
    if (!map) return;
    ['selected-desa-layer', 'selected-desa-outline', 'neighbor-desa-layer', 'neighbor-desa-outline', 'wilayah-fill', 'wilayah-outline'].forEach((id) => {
      try { if (map.getLayer(id)) map.removeLayer(id); } catch { }
    });
    ['selected-desa-source', 'neighbor-desa-source', 'aiven-batas'].forEach((src) => {
      try { if (map.getSource(src)) (map.getSource(src) as maplibregl.GeoJSONSource).setData(EMPTY_FC as any); } catch { }
    });
    GEE_LAYERS.forEach((l) => { removeGeeLayer(map, l.key); delete geeTileUrlRef.current[l.key]; });
  };

  const applyProjectDataToState = (d: ProjectData) => {
    setLayoutMode(d.layoutMode); setBigFaceMode(d.bigFaceMode);
    setJudulUtama(d.judulUtama); setNamaWilayahJudul(d.namaWilayahJudul); setSubJudul(d.subJudul);
    setSumberData(d.sumberData); setPembuatPeta(d.pembuatPeta); setTahunPeta(d.tahunPeta);
    setNomorLembar(d.nomorLembar); setEdisiPeta(d.edisiPeta); setAlamatInstansi(d.alamatInstansi);
    setRiwayatPeta(d.riwayatPeta); setCatatanPeta(d.catatanPeta); setHakCipta(d.hakCipta);
    setShowLegendBasemap(d.showLegendBasemap); setShowDisclaimer(d.showDisclaimer);
    setLogoInstansi(d.logoInstansi); setLogoMitra(d.logoMitra);
    setShowTtd(d.showTtd); setTtdTempatTanggal(d.ttdTempatTanggal);
    setPenandatangan(d.penandatangan?.length ? d.penandatangan : DEFAULT_PROJECT_DATA.penandatangan);
    setBasemapKey(d.basemapKey); basemapKeyRef.current = d.basemapKey;
    setInsetBasemapKey(d.insetBasemapKey); setShowInsetContext(d.showInsetContext); setShowInset2(d.showInset2);
    setCompassStyle(d.compassStyle);
    scaleModeRef.current = d.scaleMode; setScaleMode(d.scaleMode);
    manualScaleRef.current = d.manualScale; setManualScale(d.manualScale);
    setScaleInput(d.manualScale.toLocaleString('id-ID')); setScaleError('');
    setGeeOpacity(d.geeOpacity); geeOpacityRef.current = d.geeOpacity;
    setGeeMask(d.geeMask); geeMaskRef.current = d.geeMask;
    setGeeActive(d.geeActive || {}); geeActiveRef.current = d.geeActive || {};
    setDimOn(d.dimOn); setDimLevel(d.dimLevel);
    setFillColor(d.fillColor); fillColorRef.current = d.fillColor;
    setOpacityVal(d.opacityVal);
    setStrokeColor(d.strokeColor); strokeColorRef.current = d.strokeColor;
    setStrokeWidth(d.strokeWidth);
    setShowNeighbors(d.showNeighbors); setNeighborStrokeColor(d.neighborStrokeColor);
    setShowLabels(d.showLabels); setLabelPos(d.labelPos ?? null); labelPosRef.current = d.labelPos ?? null;
    setShowCoordinateGrid(d.showCoordinateGrid);
    symbologyRef.current = {
      fillColor: d.fillColor, opacityVal: d.opacityVal, strokeColor: d.strokeColor, strokeWidth: d.strokeWidth,
      showNeighbors: d.showNeighbors, neighborStrokeColor: d.neighborStrokeColor,
      showLabels: d.showLabels, bigFaceMode: d.bigFaceMode,
    };
    setAoiList(d.aoiList || []); setSelectedAoiId(null);
    setDrawnItems(d.drawnItems || []); setDrawMode(null); setDraftCoords([]);
    setCustomLayers(d.customLayers || []); setEditingCustomId(null);
    setExportDpi(d.exportDpi || 300);
    setMapView({ center: d.mapCenter, zoom: d.mapZoom });
  };

  const restoreSnapshot = async (snap: ProjectSnapshot) => {
    const d = { ...DEFAULT_PROJECT_DATA, ...snap.data };
    restoringRef.current = true;
    setCurrentProjectId(snap.id);
    currentProjectIdRef.current = snap.id;
    setActiveProjectId(snap.id);

    const map = mapInstance.current;
    clearMapRegionLayers(map);
    applyProjectDataToState(d);

    setSelectedProv(d.selectedProv);
    setSelectedKab(d.selectedKab);
    setSelectedDesa(d.selectedDesa);
    setSelectedProps(null);
    setListKabupaten([]);
    setListDesa([]);

    if (map) {
      swapBasemap(map, d.basemapKey);
      if (d.scaleMode === 'auto') { map.setMinZoom(0); map.setMaxZoom(22); }
    }

    if (d.selectedProv) {
      setLoadingKabList(true);
      fetch(`${API}/api/get-wilayah?provinsi=${encodeURIComponent(d.selectedProv)}`)
        .then((res) => res.json())
        .then((kabs) => { if (Array.isArray(kabs)) setListKabupaten(kabs); })
        .catch(() => { })
        .finally(() => setLoadingKabList(false));
    }

    if (d.selectedKab) {
      setLoadingKab(true);
      try {
        const res = await apiFetch(`/api/get-desa?kabupaten=${encodeURIComponent(d.selectedKab)}`);
        const geoJsonData = await res.json().catch(() => null);
        if (res.ok && geoJsonData?.features) {
          currentGeoJsonRef.current = JSON.parse(JSON.stringify(geoJsonData));
          const desaSet = new Set<string>();
          geoJsonData.features.forEach((f: any) => { const nm = getFeatureName(f.properties); if (nm) desaSet.add(nm); });
          setListDesa(Array.from(desaSet).sort());
          if (map) {
            runWhenReady(map, () => {
              if (d.selectedDesa) {
                applyDesaToMap(d.selectedDesa, { preserveMeta: true, preserveView: !!(d.mapCenter && d.mapZoom), labelPos: d.labelPos });
                const tone = (BASEMAP_TILES[d.basemapKey] || BASEMAP_TILES.citra).tone;
                const maskOn = d.dimOn || d.bigFaceMode;
                updateDimMask(map, selectedFeatureRef.current, maskOn, d.dimOn ? d.dimLevel : 0.5, d.dimOn ? '#000000' : (tone === 'dark' ? '#0f172a' : '#ffffff'));
              } else {
                if (map.getSource('aiven-batas')) (map.getSource('aiven-batas') as maplibregl.GeoJSONSource).setData(geoJsonData);
                else map.addSource('aiven-batas', { type: 'geojson', data: geoJsonData });
                if (!map.getLayer('wilayah-fill')) map.addLayer({ id: 'wilayah-fill', type: 'fill', source: 'aiven-batas', paint: { 'fill-color': d.fillColor, 'fill-opacity': Number(d.opacityVal) * 0.7 } });
                if (!map.getLayer('wilayah-outline')) map.addLayer({ id: 'wilayah-outline', type: 'line', source: 'aiven-batas', paint: { 'line-color': '#1e293b', 'line-width': 1.2 } });
                if (!d.mapCenter) {
                  try { map.fitBounds(turf.bbox(geoJsonData) as [number, number, number, number], { padding: 40, maxZoom: 12 }); } catch { }
                }
              }
              if (d.mapCenter && d.mapZoom) {
                map.jumpTo({ center: d.mapCenter, zoom: d.mapZoom });
              }
              if (d.scaleMode === 'manual') applyManualScale(true);
              updateMapMetrics(map);
            });
          }
        }
      } catch { }
      finally { setLoadingKab(false); }
    } else if (map && d.mapCenter && d.mapZoom) {
      runWhenReady(map, () => {
        map.jumpTo({ center: d.mapCenter!, zoom: d.mapZoom! });
        if (d.scaleMode === 'manual') applyManualScale(true);
        updateMapMetrics(map);
      });
    }

    const activeGee = Object.keys(d.geeActive || {}).filter((k) => d.geeActive[k]);
    if (activeGee.length > 0 && map) {
      runWhenReady(map, () => { activeGee.forEach((k) => { void muatGeeLayer(k); }); });
    }

    setTimeout(() => { restoringRef.current = false; }, 700);
  };

  const handleStartNew = () => {
    flushSaveNow();
    restoringRef.current = true;
    const nextId = newProjectId();
    setCurrentProjectId(nextId);
    currentProjectIdRef.current = nextId;
    setActiveProjectId(null);

    const map = mapInstance.current;
    clearMapRegionLayers(map);
    applyProjectDataToState(DEFAULT_PROJECT_DATA);
    setSelectedProv(''); setSelectedKab(''); setSelectedDesa(''); setSelectedProps(null);
    setListKabupaten([]); setListDesa([]);
    setApiError(''); setCustomErr(''); setCustomWarn(''); setGeeMsg(''); setGeeErr(false);
    setOpenSec((p) => ({ ...p, lokasi: true }));

    if (map) {
      swapBasemap(map, DEFAULT_PROJECT_DATA.basemapKey);
      map.setMinZoom(0); map.setMaxZoom(22);
      map.jumpTo({ center: [102.148, -3.447], zoom: 13 });
      updateMapMetrics(map);
    }
    setTimeout(() => { restoringRef.current = false; }, 300);
  };

  useEffect(() => {
    if (activePage !== 'admin-map' || auth.loading || !auth.user || didAutoRestoreRef.current) return;
    didAutoRestoreRef.current = true;
    const activeId = getActiveProjectId();
    if (!activeId) return;
    const found = loadHistory().find((x) => x.id === activeId);
    if (found) void restoreSnapshot(found);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePage, auth.loading, auth.user]);

  useEffect(() => {
    if (activePage !== 'admin-map' || restoringRef.current) return;
    const t = setTimeout(() => { flushSaveNow(); }, 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activePage, selectedProv, selectedKab, selectedDesa, labelPos, mapView,
    layoutMode, bigFaceMode, judulUtama, namaWilayahJudul, subJudul, sumberData, pembuatPeta, tahunPeta,
    nomorLembar, edisiPeta, alamatInstansi, riwayatPeta, catatanPeta, hakCipta,
    showLegendBasemap, showDisclaimer, logoInstansi, logoMitra, showTtd, ttdTempatTanggal, penandatangan,
    basemapKey, insetBasemapKey, showInsetContext, showInset2, compassStyle, scaleMode, manualScale,
    geeActive, geeOpacity, geeMask, dimOn, dimLevel,
    fillColor, opacityVal, strokeColor, strokeWidth, showNeighbors, neighborStrokeColor, showLabels, showCoordinateGrid,
    aoiList, drawnItems, customLayers, exportDpi,
  ]);

  useEffect(() => {
    const onUnload = () => flushSaveNow();
    window.addEventListener('pagehide', onUnload);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('pagehide', onUnload);
      window.removeEventListener('beforeunload', onUnload);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- EKSPOR ---
  const exportFileBase = () => `Petakilat-${(selectedDesa || selectedKab || customLayers[0]?.name || 'Wilayah').replace(/\s+/g, '-')}`;

  const izinEkspor = async (): Promise<boolean> => {
    if (!wilayahSiap) { alert('Pilih wilayah atau unggah file SHP/GeoJSON terlebih dahulu sebelum mengekspor.'); return false; }
    const res = await apiFetch('/api/ekspor', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kabupaten: selectedKab || customLayers[0]?.name || 'Custom' }),
    });
    if (res.ok) { auth.refreshUser(); return true; }
    const d = await res.json().catch(() => null);
    alert(d?.error || 'Tidak dapat mengekspor.');
    if (res.status === 402) setShowAccount(true);
    return false;
  };

  const renderCanvas = () => renderSheetCanvas({
    sheet: sheetRef.current, scaler: scalerRef.current,
    mainMap: mapInstance.current, insetMap: insetInstance.current,
    inset2Map: showInset2 ? inset2Instance.current : null,
    basemapKey: basemapKeyRef.current, insetKey: insetKeyRef.current,
    geeUrls: geeTileUrlRef.current, geeOpacity: geeOpacityRef.current, dpi: exportDpi,
    sheetW: activeSheetW, sheetH: activeSheetH,
  });

  const handleExportPNG = async () => {
    if (!(await izinEkspor())) return;
    setExporting('png');
    try {
      const canvas = await renderCanvas();
      if (!canvas) return;
      const url = URL.createObjectURL(await canvasToPngBlob(canvas, exportDpi));
      const link = document.createElement('a');
      link.download = `${exportFileBase()}-${exportDpi}dpi.png`;
      link.href = url; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (err) {
      console.error('Gagal ekspor PNG:', err);
      alert('Gagal mengekspor PNG. Lihat console browser untuk detailnya.');
    } finally { setExporting(''); }
  };

  const handleExportPDF = async () => {
    if (!(await izinEkspor())) return;
    setExporting('pdf');
    try {
      if (!(await ensureScript('jspdf', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'))) {
        alert('Library jsPDF gagal dimuat. Periksa koneksi internet lalu coba lagi.');
        return;
      }
      const canvas = await renderCanvas();
      if (!canvas) return;
      const useJpeg = exportDpi > 300;
      const imgData = useJpeg ? canvas.toDataURL('image/jpeg', 0.95) : canvas.toDataURL('image/png');
      const { jsPDF } = (window as any).jspdf;
      const pdf = new jsPDF(pdfOrient, 'mm', 'a4');
      const w = pdf.internal.pageSize.getWidth(), h = (canvas.height * w) / canvas.width;
      pdf.addImage(imgData, useJpeg ? 'JPEG' : 'PNG', 0, (pdf.internal.pageSize.getHeight() - h) / 2, w, h, undefined, 'FAST');
      pdf.save(`${exportFileBase()}-${exportDpi}dpi.pdf`);
    } catch (err) {
      console.error('Gagal ekspor PDF:', err);
      alert('Gagal mengekspor PDF. Lihat console browser untuk detailnya.');
    } finally { setExporting(''); }
  };

  const luasDesaKm2 = selectedProps?.LUAS
    ? Number(selectedProps.LUAS).toFixed(2)
    : (selectedFeatureRef.current ? (turf.area(selectedFeatureRef.current) / 1000000).toFixed(2) : '-');
  const regionTitle = selectedDesa ? `Desa ${selectedDesa}` : selectedKab ? selectedKab : hasCustomData ? customLayers[0].name : 'Belum ada wilayah dipilih';
  const regionSub = selectedDesa ? subJudul : hasCustomData ? `${customLayers.length} layer data pengguna` : 'Pilih wilayah atau unggah SHP/GeoJSON di panel pengaturan';

  return (
    <div className="gl-root">
      {activePage === 'home' && (
        <HomePage
          homeRef={homeRef}
          auth={auth}
          onOpenApp={() => { if (!auth.user) setShowAuth(true); else setActivePage('admin-map'); }}
          onShowAuth={() => setShowAuth(true)}
          onShowAccount={() => setShowAccount(true)}
        />
      )}

      <div className="gl-app" style={{ display: activePage === 'admin-map' ? 'flex' : 'none' }}>
        <aside className="gl-side" aria-label="Panel pengaturan peta">
          <div className="gl-side__head">
            <button type="button" className="gl-iconbtn" onClick={() => setActivePage('home')} aria-label="Kembali ke beranda" title="Kembali ke beranda">
              <Icon name="arrow-left" size={18} />
            </button>
            <div className="gl-side__titles">
              <div className="gl-side__title"><Icon name="bolt" size={15} /> Peta<span className="gl-brand__acc" style={{ color: 'var(--bolt-d)' }}>kilat</span></div>
              <div className="gl-side__sub">Pembuat peta administrasi, hasil tampil langsung</div>
            </div>
            <button type="button" className="gl-btn gl-btn--sm gl-credit" onClick={() => setShowAccount(true)}>
              {PAID_FEATURES_ENABLED
                ? <><Icon name="bolt" size={13} /> {auth.user?.role === 'admin' ? '∞' : auth.user?.kredit ?? 0} kredit</>
                : <><UserCircle size={15} /> {auth.user?.nama || 'Akun'}</>}
            </button>
          </div>

          <div className="gl-side__scroll">
          <div className="gl-side__body" aria-busy={auth.loading || undefined}>
            {auth.loading ? <SideSkeleton /> : (
              <>
                <Section step={1} title="Lokasi wilayah" open={!!openSec.lokasi} onToggle={() => toggleSec('lokasi')}>
                  {apiError && (
                    <div className="gl-note gl-note--err">
                      <span>{apiError}</span>
                      <button type="button" className="gl-btn gl-btn--sm" onClick={loadProvinsi}><Icon name="rotate" size={14} /> Coba lagi</button>
                    </div>
                  )}
                  <SearchSelect label="Provinsi" value={selectedProv} options={listProvinsi} loading={loadingProv} placeholder="Pilih provinsi" onChange={handleSelectProvinsi} onBeforeOpen={cekKreditProvinsi} />
                  <SearchSelect label="Kabupaten / kota" value={selectedKab} options={listKabupaten} loading={loadingKabList} disabled={!selectedProv} placeholder={selectedProv ? 'Pilih kabupaten / kota' : 'Pilih provinsi dahulu'} onChange={handleSelectKabupaten} />
                  <SearchSelect label="Desa / kelurahan" value={selectedDesa} options={listDesa} loading={loadingKab} disabled={!selectedKab || loadingKab} placeholder={loadingKab ? 'Memuat data desa...' : selectedKab ? 'Pilih desa / kelurahan' : 'Pilih kabupaten dahulu'} onChange={handleSelectDesa} />
                  <div className="gl-note">Punya file SHP (<code>.zip</code>) atau GeoJSON sendiri? Bisa langsung diunggah di langkah <b>4. Layer SHP / GeoJSON</b> tanpa memilih desa.</div>
                </Section>

                <Section step={2} locked={!wilayahSiap} title="Peta dasar" open={!!openSec.dasar} onToggle={() => toggleSec('dasar')}>
                  {BASEMAP_GROUPS.filter((g) => AVAILABLE_KEYS.some((k) => BASEMAP_TILES[k].group === g)).map((g) => (
                    <div className="gl-bmgroup" key={g}>
                      <div className="gl-subhead">{g}</div>
                      <div className="gl-basemaps">
                        {Object.entries(BASEMAP_TILES).filter(([k, item]) => item.group === g && isBasemapAvailable(k)).map(([k, item]) => (
                          <button type="button" key={k} className={`gl-basemap ${basemapKey === k ? 'is-on' : ''}`} onClick={() => { setBasemapKey(k); swapBasemap(mapInstance.current, k); }} aria-pressed={basemapKey === k}>
                            <span className="gl-basemap__thumb" style={{ background: item.thumb }} />
                            <span className="gl-basemap__name">{item.name}</span>
                            <span className="gl-basemap__desc">{item.desc}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  {!CARTO_KEY && <div className="gl-note">Peta Carto disembunyikan karena butuh API key gratis (<code>VITE_CARTO_KEY</code> di <code>.env</code>).</div>}
                  <div className="gl-divider" />
                  <div className="gl-bmgroup">
                    <div className="gl-subhead">Peta dasar inset</div>
                    <div className="gl-basemaps" role="group" aria-label="Peta dasar inset">
                      {INSET_CHOICES.map((k) => {
                        const isSync = k === INSET_SYNC;
                        const item = BASEMAP_TILES[isSync ? basemapKey : k] || BASEMAP_TILES.citra;
                        return (
                          <button type="button" key={k} className={`gl-basemap ${isSync ? 'gl-basemap--wide' : ''} ${insetBasemapKey === k ? 'is-on' : ''}`} onClick={() => setInsetBasemapKey(k)} aria-pressed={insetBasemapKey === k}>
                            <span className="gl-basemap__thumb" style={{ background: item.thumb }} />
                            <span className="gl-basemap__name">{isSync ? 'Ikuti peta utama' : item.name}</span>
                            <span className="gl-basemap__desc">{isSync ? `Sama dengan peta dasar utama (${item.name})` : item.desc}</span>
                          </button>
                        );
                      })}
                    </div>
                    <Toggle label="Tampilkan garis batas desa sekitar di inset" checked={showInsetContext} onChange={setShowInsetContext} />
                    <Toggle label="Aktifkan peta inset 2 level (frame bertingkat)" checked={showInset2} onChange={setShowInset2} />
                  </div>
                </Section>

                <Section step={3} locked={!wilayahSiap} title="Simbologi batas wilayah" open={!!openSec.simbol} onToggle={() => toggleSec('simbol')}>
                  <div className="gl-row">
                    <ColorField label="Warna isi" value={fillColor} onChange={setFillColor} />
                    <RangeField label="Opasitas isi" value={opacityVal} min={0.1} max={1} step={0.05} display={`${Math.round(opacityVal * 100)}%`} onChange={setOpacityVal} />
                  </div>
                  <div className="gl-row">
                    <ColorField label="Garis batas desa" value={strokeColor} onChange={setStrokeColor} />
                    <RangeField label="Tebal garis" value={strokeWidth} min={1} max={8} step={0.5} display={`${strokeWidth} px`} onChange={setStrokeWidth} />
                  </div>
                  <div className="gl-divider" />
                  <ColorField label="Warna garis batas sekitar" value={neighborStrokeColor} onChange={setNeighborStrokeColor} />
                  <Toggle label="Tampilkan batas desa sekitar" checked={showNeighbors} onChange={setShowNeighbors} />
                  <Toggle label="Tampilkan label nama desa" checked={showLabels} onChange={setShowLabels} />
                  {selectedDesa && showLabels && (
                    <button type="button" className="gl-btn gl-btn--sm" style={{ alignSelf: 'flex-start' }} onClick={() => {
                      if (!selectedFeatureRef.current || !labelMarkerRef.current) return;
                      try { labelMarkerRef.current.setLngLat(turf.centroid(selectedFeatureRef.current).geometry.coordinates as [number, number]); setLabelPos(null); } catch { }
                    }}>
                      <Icon name="rotate" size={14} /> Kembalikan posisi label
                    </button>
                  )}
                  <Toggle label="Tampilkan grid dan koordinat" checked={showCoordinateGrid} onChange={setShowCoordinateGrid} />
                  <div className="gl-divider" />
                  <div className="gl-bmgroup">
                    <div className="gl-subhead">Skala peta</div>
                    <div className="gl-scaleopts" role="group" aria-label="Mode skala peta">
                      <button type="button" className={`gl-compassopt ${scaleMode === 'auto' ? 'is-on' : ''}`} onClick={() => chooseScaleMode('auto')}>Otomatis</button>
                      <button type="button" className={`gl-compassopt ${scaleMode === 'manual' ? 'is-on' : ''}`} onClick={() => chooseScaleMode('manual')}>Atur manual</button>
                    </div>
                    {scaleMode === 'manual' ? (
                      <>
                        <label className="gl-field">
                          <span className="gl-label">Skala 1 :</span>
                          <div className="gl-scalerow">
                            <input
                              type="text" inputMode="numeric" className="gl-input" placeholder="25.000" value={scaleInput}
                              onChange={(e) => { setScaleInput(e.target.value); setScaleError(''); }}
                              onBlur={() => { const v = parseScaleInput(scaleInput); if (isFinite(v) && v !== manualScale) commitManualScale(v); else setScaleInput(manualScale.toLocaleString('id-ID')); }}
                              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitManualScale(parseScaleInput(scaleInput)); } }}
                            />
                            <button type="button" className="gl-btn gl-btn--sm" onClick={() => commitManualScale(parseScaleInput(scaleInput))}>Terapkan</button>
                          </div>
                        </label>
                        <div className="gl-scalepre">
                          {[5000, 10000, 25000, 50000, 100000].map((v) => (
                            <button type="button" key={v} className="gl-chip" onClick={() => commitManualScale(v)} style={manualScale === v ? { borderColor: 'var(--brand)', fontWeight: 700 } : undefined}>
                              1 : {v.toLocaleString('id-ID')}
                            </button>
                          ))}
                        </div>
                        {scaleError && <div className="gl-note" style={{ color: '#b91c1c' }}>{scaleError}</div>}
                      </>
                    ) : <div className="gl-note">Skala mengikuti zoom peta secara otomatis.</div>}
                  </div>
                  <div className="gl-divider" />
                  <div className="gl-bmgroup">
                    <div className="gl-subhead">Arah mata angin</div>
                    <div className="gl-compassopts" role="group" aria-label="Gaya arah mata angin">
                      {COMPASS_CHOICES.map((c) => (
                        <button type="button" key={c.key} className={`gl-compassopt ${compassStyle === c.key ? 'is-on' : ''}`} onClick={() => setCompassStyle(c.key)}>
                          <CompassRose variant={c.key} size={40} /><span>{c.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="gl-divider" />
                  <Toggle label="Gelapkan area di luar desa" checked={dimOn} onChange={setDimOn} />
                  {dimOn && <RangeField label="Tingkat gelap" value={dimLevel} min={0.1} max={0.95} step={0.05} display={`${Math.round(dimLevel * 100)}%`} onChange={setDimLevel} />}
                  {dimOn && !selectedDesa && <div className="gl-note">Pilih desa dulu agar area di luar desa bisa digelapkan.</div>}
                </Section>

                <CustomLayersSection
                  step={4} open={!!openSec.custom} onToggle={() => toggleSec('custom')}
                  layers={customLayers} editingId={editingCustomId} setEditingId={setEditingCustomId}
                  busy={customBusy} err={customErr} warn={customWarn} onUpload={handleUploadCustomFile}
                  onPatch={(id, p) => setCustomLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...p } : l)))}
                  onRemove={(id) => { setCustomLayers((prev) => prev.filter((l) => l.id !== id)); if (editingCustomId === id) setEditingCustomId(null); }}
                  onMove={(id, dir) => setCustomLayers((prev) => {
                    const i = prev.findIndex((l) => l.id === id), j = i + dir;
                    if (i < 0 || j < 0 || j >= prev.length) return prev;
                    const c = [...prev]; const [it] = c.splice(i, 1); c.splice(j, 0, it); return c;
                  })}
                  onZoom={(lyr) => { const bb = getCustomLayerBbox([lyr]); if (bb && mapInstance.current) mapInstance.current.fitBounds(bb, { padding: 48, maxZoom: 17, duration: 600 }); }}
                />

                {GEE_LAYERS_ENABLED && (
                  <Section step={5} locked={!wilayahSiap} title="Layer Google Earth Engine" open={!!openSec.gee} onToggle={() => toggleSec('gee')} badge={Object.values(geeActive).some(Boolean) ? <span className="gl-badge">{Object.values(geeActive).filter(Boolean).length} aktif</span> : undefined}>
                    {GEE_GROUPS.map((grp) => (
                      <div key={grp} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div className="gl-subhead">{grp}</div>
                        {GEE_LAYERS.filter((l) => l.group === grp).map((l) => (
                          <Toggle key={l.key} label={geeLoading[l.key] ? `${l.label} (memuat...)` : l.label} checked={!!geeActive[l.key]} onChange={(v) => toggleGeeLayer(l.key, v)} />
                        ))}
                      </div>
                    ))}
                    <div className="gl-divider" />
                    <Toggle label="Tampilkan hanya di dalam batas desa" checked={geeMask} onChange={setGeeMask} />
                    <RangeField label="Opasitas layer" value={geeOpacity} min={0.1} max={1} step={0.05} display={`${Math.round(geeOpacity * 100)}%`} onChange={setGeeOpacity} />
                    {geeMsg && <div className={`gl-note ${geeErr ? 'gl-note--err' : ''}`}>{geeMsg}</div>}
                  </Section>
                )}

                <AoiSection
                  step={GEE_LAYERS_ENABLED ? 6 : 5} locked={!wilayahSiap} open={!!openSec.aoi} onToggle={() => toggleSec('aoi')}
                  aoiList={aoiList} isAddingAoi={isAddingAoi} selectedAoiId={selectedAoiId} setSelectedAoiId={setSelectedAoiId}
                  onToggleAddAoi={() => { if (isAddingAoi) { setIsAddingAoi(false); return; } setDrawMode(null); setDraftCoords([]); setIsAddingAoi(true); }}
                  onAddAoiAt={(lng, lat, opts) => addAoiAt(lng, lat, opts, true)}
                  onPatchAoi={patchAoi}
                  onRemoveAoi={(id) => { setAoiList((prev) => prev.filter((it) => it.id !== id)); if (selectedAoiId === id) setSelectedAoiId(null); }}
                />

                <DrawSection
                  step={GEE_LAYERS_ENABLED ? 7 : 6} locked={!wilayahSiap} open={!!openSec.draw} onToggle={() => toggleSec('draw')}
                  items={drawnItems} drawMode={drawMode} draftCount={draftCoords.length}
                  onStartDraw={(kind) => { setIsAddingAoi(false); setDrawMode(kind); setDraftCoords([]); }}
                  onUndoDraft={() => setDraftCoords((prev) => prev.slice(0, -1))}
                  onFinishDraw={finishDraw}
                  onCancelDraw={() => { setDrawMode(null); setDraftCoords([]); }}
                  onAddFromCoords={(kind, coords, name) => {
                    const item: DrawnItem = { id: 'drw-' + Date.now(), name, kind, coords, color: kind === 'line' ? '#2563eb' : '#0b7a56', strokeWidth: kind === 'line' ? 3 : 2, fillOpacity: 0.35, showInLegend: true };
                    setDrawnItems((prev) => [...prev, item]);
                    const bb = drawnBbox([item]);
                    if (bb && mapInstance.current) mapInstance.current.fitBounds(bb, { padding: 60, maxZoom: 16, duration: 600 });
                  }}
                  onPatch={(id, p) => setDrawnItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...p } : it)))}
                  onRemove={(id) => setDrawnItems((prev) => prev.filter((it) => it.id !== id))}
                  onZoom={(it) => { const bb = drawnBbox([it]); if (bb && mapInstance.current) mapInstance.current.fitBounds(bb, { padding: 60, maxZoom: 17, duration: 600 }); }}
                />

                <Section step={GEE_LAYERS_ENABLED ? 8 : 7} locked={!wilayahSiap} title="Identitas dan judul peta" open={!!openSec.identitas} onToggle={() => toggleSec('identitas')}>
                  <div className="gl-bmgroup">
                    <div className="gl-subhead">Tata letak lembar peta</div>
                    <div className="gl-scaleopts" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }} role="group" aria-label="Tata letak lembar peta">
                      {LAYOUT_CHOICES.map((c) => (
                        <button
                          type="button" key={c.key} title={c.desc}
                          className={`gl-compassopt ${layoutMode === c.key ? 'is-on' : ''}`}
                          onClick={() => {
                            setLayoutMode(c.key);
                            if (c.key === 'big') setBigFaceMode(true);
                          }}
                        >
                          {c.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <Toggle label="Muka peta Perka BIG (desa 0%, sekitar 50%)" checked={bigFaceMode} onChange={setBigFaceMode} />
                  <div className="gl-divider" />
                  <div className="gl-field">
                    <span className="gl-label">Preset judul cepat</span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                      {[
                        { label: 'Administrasi Desa', value: 'PETA ADMINISTRASI DESA' },
                        { label: 'Situasi Bidang Tanah', value: 'PETA SITUASI BIDANG TANAH / PERSIL' },
                        { label: 'Batas Tanah Ulayat', value: 'PETA KERJA MUSYAWARAH BATAS TANAH KAUM / ULAYAT' },
                        { label: 'Survei Lapangan', value: 'PETA LOKASI OBJEK SURVEI LAPANGAN' },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          className={`gl-btn gl-btn--sm ${judulUtama === preset.value ? 'gl-btn--primary' : ''}`}
                          onClick={() => {
                            setJudulUtama(preset.value);
                            if (preset.value !== 'PETA ADMINISTRASI DESA') setShowDisclaimer(true);
                          }}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="gl-field"><span className="gl-label">Judul utama</span><input type="text" className="gl-input" value={judulUtama} onChange={(e) => setJudulUtama(e.target.value)} /></label>
                  <label className="gl-field"><span className="gl-label">Nama wilayah / desa</span><input type="text" className="gl-input" value={namaWilayahJudul} placeholder="Otomatis mengikuti desa" onChange={(e) => setNamaWilayahJudul(e.target.value)} /></label>
                  <label className="gl-field"><span className="gl-label">Sub judul</span><input type="text" className="gl-input" value={subJudul} onChange={(e) => setSubJudul(e.target.value)} /></label>
                  <label className="gl-field"><span className="gl-label">Sumber data</span><input type="text" className="gl-input" value={sumberData} onChange={(e) => setSumberData(e.target.value)} /></label>
                  <div className="gl-row" style={{ gridTemplateColumns: '1fr 88px' }}>
                    <label className="gl-field"><span className="gl-label">Instansi / penyusun</span><input type="text" className="gl-input" value={pembuatPeta} onChange={(e) => setPembuatPeta(e.target.value)} /></label>
                    <label className="gl-field"><span className="gl-label">Tahun</span><input type="text" className="gl-input" value={tahunPeta} onChange={(e) => setTahunPeta(e.target.value)} /></label>
                  </div>
                  {layoutMode === 'big' && (
                    <>
                      <div className="gl-row">
                        <label className="gl-field"><span className="gl-label">Nomor lembar</span><input type="text" className="gl-input" value={nomorLembar} onChange={(e) => setNomorLembar(e.target.value)} /></label>
                        <label className="gl-field"><span className="gl-label">Edisi</span><input type="text" className="gl-input" value={edisiPeta} onChange={(e) => setEdisiPeta(e.target.value)} /></label>
                      </div>
                      <label className="gl-field"><span className="gl-label">Alamat & kontak instansi</span><input type="text" className="gl-input" placeholder="Opsional (Perka BIG)" value={alamatInstansi} onChange={(e) => setAlamatInstansi(e.target.value)} /></label>
                      <label className="gl-field"><span className="gl-label">Riwayat peta</span><input type="text" className="gl-input" value={riwayatPeta} onChange={(e) => setRiwayatPeta(e.target.value)} /></label>
                      <label className="gl-field"><span className="gl-label">Catatan peta</span><input type="text" className="gl-input" placeholder="Opsional" value={catatanPeta} onChange={(e) => setCatatanPeta(e.target.value)} /></label>
                      <Toggle label="Tampilkan keterangan hak cipta" checked={hakCipta} onChange={setHakCipta} />
                    </>
                  )}
                  <Toggle label="Tampilkan info peta dasar di legenda" checked={showLegendBasemap} onChange={setShowLegendBasemap} />
                  <Toggle label="Tampilkan disclaimer peta kerja indikatif" checked={showDisclaimer} onChange={setShowDisclaimer} />
                </Section>

                <Section
                  step={GEE_LAYERS_ENABLED ? 9 : 8} locked={!wilayahSiap} title="Logo dan tanda tangan"
                  open={!!openSec.layout} onToggle={() => toggleSec('layout')}
                  badge={(logoInstansi || logoMitra || showTtd) ? <span className="gl-badge">aktif</span> : <span className="gl-badge">opsional</span>}
                >
                  <div className="gl-label">Logo di layout peta</div>
                  <div className="gl-row">
                    {([
                      { label: 'Logo instansi', val: logoInstansi, set: setLogoInstansi },
                      { label: 'Logo mitra / kerja sama', val: logoMitra, set: setLogoMitra },
                    ] as const).map((slot) => (
                      <div key={slot.label} className="gl-field">
                        <span className="gl-label">{slot.label}</span>
                        {slot.val ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center', padding: 8, border: '1px solid #cbd5e1', borderRadius: 10 }}>
                            <img src={slot.val} alt={slot.label} style={{ height: 52, maxWidth: '100%', objectFit: 'contain' }} />
                            <button type="button" className="gl-btn gl-btn--sm" onClick={() => slot.set('')}><Icon name="trash" size={14} /> Hapus</button>
                          </div>
                        ) : (
                          <label className="gl-upload" style={{ minHeight: 72 }}>
                            <Icon name="upload" size={18} /><span>Unggah</span>
                            <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) readIconFile(f, (url) => slot.set(url), 600); }} />
                          </label>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="gl-note">Jika hanya satu logo, logo tampil di tengah diatas judul peta. Bila dua logo terisi, judul berada di antara kedua logo.</div>
                  <div className="gl-divider" />
                  <Toggle label="Tampilkan kolom tanda tangan" checked={showTtd} onChange={setShowTtd} />
                  {showTtd && (
                    <>
                      <label className="gl-field">
                        <span className="gl-label">Tempat, tanggal (opsional)</span>
                        <input type="text" className="gl-input" placeholder="Contoh: Bengkulu, 14 Oktober 2026" value={ttdTempatTanggal} onChange={(e) => setTtdTempatTanggal(e.target.value)} />
                      </label>
                      {penandatangan.map((t, i) => (
                        <div key={t.id} style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 10, border: '1px solid #cbd5e1', borderRadius: 10 }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span className="gl-label">Penandatangan {i + 1}</span>
                            <button type="button" className="gl-btn gl-btn--sm" aria-label={`Hapus penandatangan ${i + 1}`} onClick={() => setPenandatangan((p) => p.filter((x) => x.id !== t.id))}>
                              <Icon name="trash" size={14} />
                            </button>
                          </div>
                          <input type="text" className="gl-input" placeholder="Jabatan (mis. Kepala Desa)" value={t.jabatan} onChange={(e) => setPenandatangan((p) => p.map((x) => (x.id === t.id ? { ...x, jabatan: e.target.value } : x)))} />
                          <input type="text" className="gl-input" placeholder="Nama lengkap" value={t.nama} onChange={(e) => setPenandatangan((p) => p.map((x) => (x.id === t.id ? { ...x, nama: e.target.value } : x)))} />
                          <input type="text" className="gl-input" placeholder="NIP / NIM (opsional)" value={t.nip} onChange={(e) => setPenandatangan((p) => p.map((x) => (x.id === t.id ? { ...x, nip: e.target.value } : x)))} />
                        </div>
                      ))}
                      <button type="button" className="gl-btn gl-btn--sm" style={{ alignSelf: 'flex-start' }} onClick={() => setPenandatangan((p) => [...p, { id: `ttd-${Date.now()}-${p.length}`, jabatan: '', nama: '', nip: '' }])}>
                        <Icon name="plus" size={14} /> Tambah penandatangan
                      </button>
                    </>
                  )}
                </Section>
              </>
            )}
          </div>

          <div className="gl-side__foot">
            <label className="gl-field" style={{ gridColumn: '1 / -1' }}>
              <span className="gl-label">Resolusi ekspor</span>
              <select className="gl-input" value={exportDpi} onChange={(e) => setExportDpi(Number(e.target.value))} disabled={!!exporting}>
                {EXPORT_DPI_OPTIONS.map((o) => <option key={o.dpi} value={o.dpi}>{o.label}</option>)}
              </select>
            </label>
            <button type="button" className="gl-btn gl-btn--primary" onClick={handleExportPNG} disabled={!!exporting || !wilayahSiap}>
              <Icon name="download" size={16} /> {exporting === 'png' ? 'Memproses...' : 'Unduh PNG'}
            </button>
            <button type="button" className="gl-btn gl-btn--dark" onClick={handleExportPDF} disabled={!!exporting || !wilayahSiap}>
              <Icon name="printer" size={16} /> {exporting === 'pdf' ? 'Memproses...' : `Ekspor PDF A4 ${pdfOrient === 'p' ? 'Potret' : ''}`.trim()}
            </button>
          </div>
          </div>
        </aside>

        <main className="gl-stage">
          <div className="gl-toolbar">
            <div className="gl-toolbar__text">
              <div className="gl-toolbar__title">{regionTitle}</div>
              <div className="gl-toolbar__sub">{regionSub}</div>
            </div>
            <div className="gl-toolbar__chips" style={{ alignItems: 'center' }}>
              <button
                type="button"
                className="gl-btn gl-btn--sm"
                onClick={() => { setHistoryList(loadHistory()); setShowHistory(true); }}
                title="Lihat riwayat pengerjaan tersimpan"
              >
                <History size={14} /> Riwayat{historyList.length > 0 ? ` (${historyList.length})` : ''}
              </button>
              <button
                type="button"
                className="gl-btn gl-btn--sm"
                onClick={handleStartNew}
                title="Mulai layout peta baru"
              >
                <FilePlus2 size={14} /> Baru
              </button>
              <span className="gl-chip">Zoom {zoom}</span>
              <span className="gl-chip">1 : {displayScale.toLocaleString('id-ID')}</span>
            </div>
          </div>

          <div className="gl-paper" ref={paperRef}>
            {(loadingKab || auth.loading) && <SheetSkeleton w={activeSheetW * sheetScale} h={activeSheetH * sheetScale} />}
            <MapSheet
              sheetScale={sheetScale} layoutMode={layoutMode} sheetRef={sheetRef} scalerRef={scalerRef}
              mapContainer={mapContainer} insetContainer={insetContainer}
              inset2Container={inset2Container} showInset2={showInset2}
              user={auth.user} showCoordinateGrid={showCoordinateGrid} coordsDMS={coordsDMS}
              isAddingAoi={isAddingAoi} onCancelAddAoi={() => setIsAddingAoi(false)}
              drawnItems={drawnItems} drawMode={drawMode} draftCount={draftCoords.length}
              onFinishDraw={finishDraw} onCancelDraw={() => { setDrawMode(null); setDraftCoords([]); }}
              logoInstansi={logoInstansi} logoMitra={logoMitra}
              judulUtama={judulUtama} namaWilayahJudul={namaWilayahJudul} subJudul={subJudul}
              selectedDesa={selectedDesa} selectedKab={selectedKab} selectedProps={selectedProps}
              compassStyle={compassStyle} displayScale={displayScale} scaleBarMeters={scaleBarMeters}
              fillColor={fillColor} strokeColor={strokeColor} showNeighbors={showNeighbors}
              neighborStrokeColor={neighborStrokeColor} aoiList={aoiList} geeActive={geeActive}
              customLayers={customLayers} showLegendBasemap={showLegendBasemap} basemapKey={basemapKey}
              luasDesaKm2={luasDesaKm2} sumberData={sumberData} pembuatPeta={pembuatPeta} tahunPeta={tahunPeta}
              nomorLembar={nomorLembar} edisiPeta={edisiPeta} alamatInstansi={alamatInstansi}
              riwayatPeta={riwayatPeta} catatanPeta={catatanPeta} hakCipta={hakCipta} showDisclaimer={showDisclaimer}
              showTtd={showTtd} ttdTempatTanggal={ttdTempatTanggal} penandatangan={penandatangan}
            />
          </div>
        </main>
      </div>

      {showAuth && <AuthModal auth={auth} onClose={() => setShowAuth(false)} onSuccess={() => { setShowAuth(false); setActivePage('admin-map'); }} />}
      {showAccount && auth.user && <AccountModal auth={auth} onClose={() => setShowAccount(false)} />}
      {showHistory && (
        <HistoryModal
          items={historyList}
          activeId={currentProjectId}
          onClose={() => setShowHistory(false)}
          onSelect={(snap) => void restoreSnapshot(snap)}
          onDelete={(id) => {
            const next = deleteProjectSnapshot(id);
            setHistoryList(next);
          }}
          onClearAll={() => {
            setHistoryList(clearAllHistory());
          }}
          onStartNew={handleStartNew}
        />
      )}
    </div>
  );
}
