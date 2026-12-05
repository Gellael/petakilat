import type { CSSProperties } from 'react';
import * as maplibregl from 'maplibre-gl';
import * as turf from '@turf/turf';

export const API = import.meta.env.VITE_API_URL || 'http://localhost:8080';
/** Ubah menjadi `false` untuk menonaktifkan layer Google Earth Engine. */
export const GEE_LAYERS_ENABLED = true;

export interface AoiItem {
  id: string;
  title: string;
  lng: number;
  lat: number;
  color: string;
  icon: string;
  imageUrl: string;
  imageCaption: string;
  calloutLng: number;
  calloutLat: number;
  showCallout: boolean;
  showInLegend: boolean;
  legendLabel: string;
  iconImageUrl: string;
  lineTone: 'white' | 'black';
  bendLng: number | null;
  bendLat: number | null;
}

export interface Penandatangan {
  id: string;
  jabatan: string;
  nama: string;
  nip: string;
}

export type CompassStyle = 'klasik' | 'bintang' | 'panah' | 'lingkaran' | 'minimal' | 'none';

export const COMPASS_CHOICES: { key: CompassStyle; name: string }[] = [
  { key: 'klasik', name: 'Klasik' },
  { key: 'bintang', name: 'Bintang 8' },
  { key: 'panah', name: 'Panah' },
  { key: 'lingkaran', name: 'Lingkaran' },
  { key: 'minimal', name: 'Minimal' },
  { key: 'none', name: 'Tanpa arah' },
];

export const AOI_ICONS: { id: string; label: string; legacy: string[]; svg: string }[] = [
  { id: 'titik', label: 'Titik Lokasi', legacy: ['📍'], svg: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none"/>' },
  { id: 'foto', label: 'Titik Foto / Dokumentasi', legacy: ['📷'], svg: '<path d="M3.5 8h3.2l1.6-2.4h7.4L17.3 8h3.2v11.5h-17z"/><circle cx="12" cy="13.4" r="3.6"/>' },
  { id: 'kesehatan', label: 'Fasilitas Kesehatan', legacy: ['🏥'], svg: '<path d="M9.5 3.5h5v6h6v5h-6v6h-5v-6h-6v-5h6z"/>' },
  { id: 'pendidikan', label: 'Fasilitas Pendidikan', legacy: ['🏫'], svg: '<path d="M3.5 5.5h6a2.5 2.5 0 0 1 2.5 2.5v12a2.5 2.5 0 0 0-2.5-2.5h-6z"/><path d="M20.5 5.5h-6A2.5 2.5 0 0 0 12 8v12a2.5 2.5 0 0 1 2.5-2.5h6z"/>' },
  { id: 'bangunan', label: 'Bangunan / Konstruksi', legacy: ['🏗️'], svg: '<path d="M3.5 11.5 12 4l8.5 7.5"/><path d="M5.5 10v10h13V10"/><path d="M10 20v-5.5h4V20"/>' },
  { id: 'peringatan', label: 'Peringatan / Masalah', legacy: ['⚠️'], svg: '<path d="M12 3.5 21.5 20h-19z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.2" r=".9" fill="currentColor" stroke="none"/>' },
  { id: 'air', label: 'Badan Air / Sungai', legacy: ['🌊'], svg: '<path d="M3 8.5c2.4-2 4.6-2 6 0s3.6 2 6 0 4.6-2 6 0"/><path d="M3 13.5c2.4-2 4.6-2 6 0s3.6 2 6 0 4.6-2 6 0"/><path d="M3 18.5c2.4-2 4.6-2 6 0s3.6 2 6 0 4.6-2 6 0"/>' },
  { id: 'vegetasi', label: 'Vegetasi / Lahan Hijau', legacy: ['🌿'], svg: '<path d="M5 19.5C5 11 10.5 5 20 4.5c0 9.5-5.5 15-14 15"/><path d="M5 19.5 14 10.5"/>' },
  { id: 'jalan', label: 'Jalan / Infrastruktur', legacy: ['🛣️'], svg: '<path d="M8.5 3 5 21"/><path d="M15.5 3 19 21"/><path d="M12 5v3.5"/><path d="M12 11v3"/><path d="M12 16.5V20"/>' },
  { id: 'bendera', label: 'Titik Penting', legacy: ['⭐'], svg: '<path d="M6 21V3.5"/><path d="M6 4.5h12l-2.6 4 2.6 4H6"/>' },
  { id: 'patok', label: 'Patok / Titik Ukur', legacy: ['🔴'], svg: '<rect x="4.5" y="4.5" width="15" height="15" rx="1.5"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/>' },
  { id: 'polos', label: 'Titik Polos', legacy: ['🔵'], svg: '<circle cx="12" cy="12" r="6" fill="currentColor" stroke="none"/>' },
];
export const DEFAULT_AOI_ICON = 'titik';

export const resolveAoiIcon = (value?: string) =>
  AOI_ICONS.find((ic) => ic.id === value || ic.legacy.includes(value || '')) || AOI_ICONS[0];

export const aoiGlyphSvg = (value: string | undefined, px: number, strokeWidth = 2) =>
  `<svg width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:block;flex-shrink:0;">${resolveAoiIcon(value).svg}</svg>`;

export const CARTO_KEY: string = ((import.meta as any).env?.VITE_CARTO_KEY as string | undefined) || '';

export type BasemapTone = 'sat' | 'light' | 'dark';
export interface BasemapDef {
  name: string;
  url: string;
  desc: string;
  thumb: string;
  group: string;
  tone: BasemapTone;
  attr: string;
  maxzoom?: number;
  needsKey?: 'carto';
}

export const BASEMAP_GROUPS = ['Satelit', 'Terang', 'Gelap', 'Jalan & topografi'];
const CARTO_ATTR = '© OpenStreetMap contributors © CARTO';

export const BASEMAP_TILES: Record<string, BasemapDef> = {
  citra: {
    name: 'Citra Satelit Esri',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    desc: 'Citra satelit resolusi tinggi',
    thumb: 'linear-gradient(135deg,#34502f,#6b7a4f 45%,#46586a)',
    group: 'Satelit', tone: 'sat', attr: 'Esri, Maxar, Earthstar Geographics',
  },
  esri_lightgray: {
    name: 'Esri Abu-abu Terang',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    desc: 'Kanvas netral tanpa label, cocok untuk inset',
    thumb: 'linear-gradient(135deg,#eceeef,#cfd4d8)',
    group: 'Terang', tone: 'light', maxzoom: 16, attr: 'Esri, HERE, Garmin, OpenStreetMap contributors',
  },
  positron: {
    name: 'Carto Positron',
    url: 'https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
    desc: 'Peta terang, bersih untuk cetak',
    thumb: 'linear-gradient(135deg,#f6f7f8,#dde2e6)',
    group: 'Terang', tone: 'light', needsKey: 'carto', attr: CARTO_ATTR,
  },
  positron_nolabels: {
    name: 'Positron Tanpa Label',
    url: 'https://basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}.png',
    desc: 'Terang polos tanpa nama tempat',
    thumb: 'linear-gradient(135deg,#fbfbfb,#e6e9ec)',
    group: 'Terang', tone: 'light', needsKey: 'carto', attr: CARTO_ATTR,
  },
  voyager: {
    name: 'Carto Voyager',
    url: 'https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
    desc: 'Modern, hangat, mudah dibaca',
    thumb: 'linear-gradient(135deg,#f3efe6,#d7e6d3 55%,#bcd9e6)',
    group: 'Terang', tone: 'light', needsKey: 'carto', attr: CARTO_ATTR,
  },
  esri_darkgray: {
    name: 'Esri Abu-abu Gelap',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    desc: 'Kanvas gelap netral',
    thumb: 'linear-gradient(135deg,#1f2327,#343a40 55%,#4a5159)',
    group: 'Gelap', tone: 'dark', maxzoom: 16, attr: 'Esri, HERE, Garmin, OpenStreetMap contributors',
  },
  dark: {
    name: 'Carto Dark Matter',
    url: 'https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',
    desc: 'Mode gelap modern dengan label',
    thumb: 'linear-gradient(135deg,#0b0f17,#1c2433 55%,#2c3648)',
    group: 'Gelap', tone: 'dark', needsKey: 'carto', attr: CARTO_ATTR,
  },
  dark_nolabels: {
    name: 'Dark Matter Tanpa Label',
    url: 'https://basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}.png',
    desc: 'Gelap polos, batas wilayah menonjol',
    thumb: 'linear-gradient(135deg,#05070b,#141a26 55%,#222b3b)',
    group: 'Gelap', tone: 'dark', needsKey: 'carto', attr: CARTO_ATTR,
  },
  osm: {
    name: 'OpenStreetMap',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    desc: 'Jalan, pemukiman, dan toponimi',
    thumb: 'linear-gradient(135deg,#ece6d6,#c9dfb4 55%,#aad3df)',
    group: 'Jalan & topografi', tone: 'light', attr: '© OpenStreetMap contributors',
  },
  esri_street: {
    name: 'Esri Jalan',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    desc: 'Peta jalan klasik bergaya navigasi',
    thumb: 'linear-gradient(135deg,#f2eee3,#d6e4c8 50%,#a9cfe6)',
    group: 'Jalan & topografi', tone: 'light', attr: 'Esri, HERE, Garmin, OpenStreetMap contributors',
  },
  topo: {
    name: 'Esri Topografi',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    desc: 'Relief dan kontur medan',
    thumb: 'linear-gradient(135deg,#e8dcc0,#b9cf9c 55%,#c9b79a)',
    group: 'Jalan & topografi', tone: 'light', attr: 'Esri, HERE, Garmin, USGS, NGA',
  },
  opentopo: {
    name: 'OpenTopoMap',
    url: 'https://tile.opentopomap.org/{z}/{x}/{y}.png',
    desc: 'Garis kontur dan bayangan lereng',
    thumb: 'linear-gradient(135deg,#d9e8c4,#e3d3a8 50%,#b8a58a)',
    group: 'Jalan & topografi', tone: 'light', maxzoom: 17, attr: '© OpenStreetMap contributors, SRTM | © OpenTopoMap (CC-BY-SA)',
  },
};

export const isBasemapAvailable = (key: string) => !!BASEMAP_TILES[key] && (!BASEMAP_TILES[key].needsKey || !!CARTO_KEY);
export const AVAILABLE_KEYS = Object.keys(BASEMAP_TILES).filter(isBasemapAvailable);
const basemapUrl = (b: BasemapDef) => (b.needsKey === 'carto' ? `${b.url}?key=${encodeURIComponent(CARTO_KEY)}` : b.url);

export const INSET_SYNC = 'sync';
export const DEFAULT_INSET_BASEMAP = CARTO_KEY ? 'positron_nolabels' : 'esri_lightgray';
export const INSET_CHOICES: string[] = [
  INSET_SYNC, 'positron_nolabels', 'esri_lightgray', 'positron', 'voyager',
  'dark_nolabels', 'esri_darkgray', 'dark', 'osm', 'citra', 'topo',
].filter((k) => k === INSET_SYNC || isBasemapAvailable(k));

export const rasterSource = (key: string, tileSize = 256, maxzoomCap?: number) => {
  const b = BASEMAP_TILES[key] && isBasemapAvailable(key) ? BASEMAP_TILES[key] : BASEMAP_TILES.citra;
  return {
    type: 'raster' as const,
    tiles: [basemapUrl(b)],
    tileSize,
    maxzoom: Math.min(b.maxzoom ?? 19, maxzoomCap ?? 99),
  };
};

export const BASE_SRC = 'raster-tiles';
export const BASE_LAYER = 'simple-tile-layer';
export const SHEET_W = 1020;
export const SHEET_H = 680;
export const SHEET_FONT = "'Times New Roman', Times, 'Liberation Serif', serif";
export const SHEET_SANS = "Arial, Helvetica, 'Liberation Sans', sans-serif";
export const SHEET_MONO = "'Courier New', Courier, 'Liberation Mono', monospace";
export const EMPTY_FC = { type: 'FeatureCollection' as const, features: [] as any[] };

export const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const hasCallout = (a: AoiItem) => a.showCallout && !!(a.imageUrl || a.imageCaption);
export const LINE_TONES = {
  white: { main: '#ffffff', casing: '#0f172a' },
  black: { main: '#0f172a', casing: '#ffffff' },
} as const;
export const toneOf = (a: AoiItem): 'white' | 'black' => (a.lineTone === 'black' ? 'black' : 'white');
export const hasBend = (a: AoiItem) => a.bendLng != null && a.bendLat != null;
export const bendHandlePos = (a: AoiItem): [number, number] =>
  hasBend(a) ? [a.bendLng as number, a.bendLat as number] : [(a.lng + a.calloutLng) / 2, (a.lat + a.calloutLat) / 2];
export const leaderCoords = (a: AoiItem): number[][] =>
  hasBend(a)
    ? [[a.lng, a.lat], [a.bendLng as number, a.bendLat as number], [a.calloutLng, a.calloutLat]]
    : [[a.lng, a.lat], [a.calloutLng, a.calloutLat]];

export const readIconFile = (file: File, done: (dataUrl: string) => void, maxPx = 160) => {
  const reader = new FileReader();
  reader.onload = (ev) => {
    const src = ev.target?.result as string;
    const img = new Image();
    img.onload = () => {
      try {
        const w0 = img.naturalWidth || 128;
        const h0 = img.naturalHeight || 128;
        const k = Math.min(1, maxPx / Math.max(w0, h0));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w0 * k));
        c.height = Math.max(1, Math.round(h0 * k));
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        done(c.toDataURL('image/png'));
      } catch { done(src); }
    };
    img.onerror = () => done(src);
    img.src = src;
  };
  reader.readAsDataURL(file);
};

export const expandBbox = (b: number[], f: number): [number, number, number, number] => {
  const dx = (b[2] - b[0]) * f;
  const dy = (b[3] - b[1]) * f;
  return [b[0] - dx, b[1] - dy, b[2] + dx, b[3] + dy];
};

export const swapBasemap = (map: maplibregl.Map | null, key: string, tileSize = 256, maxzoomCap?: number) => {
  if (!map) return;
  const run = () => {
    if (map.getLayer(BASE_LAYER)) map.removeLayer(BASE_LAYER);
    if (map.getSource(BASE_SRC)) map.removeSource(BASE_SRC);
    map.addSource(BASE_SRC, rasterSource(key, tileSize, maxzoomCap));
    const beforeId = map.getStyle().layers.find((l) => l.id !== BASE_LAYER)?.id;
    map.addLayer({ id: BASE_LAYER, type: 'raster', source: BASE_SRC, paint: { 'raster-fade-duration': 0 } }, beforeId);
  };
  try { run(); } catch { map.once('load', () => { try { run(); } catch (e) { console.warn('Gagal mengganti peta dasar:', e); } }); }
};

export const runWhenReady = (map: maplibregl.Map, fn: () => void) => {
  try { fn(); } catch { map.once('load', fn); }
};

export const GEE_GROUPS = ['Infrastruktur & Lahan', 'Fasilitas & Toponimi', 'Fisik & Alam'] as const;

export const GEE_LAYERS: { key: string; label: string; group: (typeof GEE_GROUPS)[number] }[] = [
  { key: 'landuse', label: 'Penggunaan lahan', group: 'Infrastruktur & Lahan' },
  { key: 'natural', label: 'Alam & bentang alam', group: 'Fisik & Alam' },
  { key: 'sungai', label: 'Danau & aliran sungai', group: 'Fisik & Alam' },
  { key: 'bangunan', label: 'Bangunan / pemukiman', group: 'Infrastruktur & Lahan' },
  { key: 'jalan', label: 'Jalan detail', group: 'Infrastruktur & Lahan' },
  { key: 'railways', label: 'Rel kereta api', group: 'Infrastruktur & Lahan' },
  { key: 'pois', label: 'Fasilitas umum & POI', group: 'Fasilitas & Toponimi' },
  { key: 'pofw', label: 'Sarana ibadah', group: 'Fasilitas & Toponimi' },
  { key: 'traffic', label: 'SPBU & lalu lintas', group: 'Fasilitas & Toponimi' },
  { key: 'transport', label: 'Bandara, terminal & pelabuhan', group: 'Fasilitas & Toponimi' },
  { key: 'places', label: 'Toponimi & batas pulau', group: 'Fasilitas & Toponimi' },
];

export const GEE_LEGEND: Record<string, { label: string; box: CSSProperties }> = {
  landuse: { label: 'Penggunaan lahan', box: { backgroundColor: 'rgba(34,197,94,0.35)', border: '1px solid #15803d' } },
  natural: { label: 'Alam & bentang alam', box: { backgroundColor: 'rgba(16,185,129,0.4)', border: '1px solid #047857' } },
  sungai: { label: 'Danau & aliran sungai', box: { backgroundColor: 'rgba(59,130,246,0.5)', border: '1px solid #1d4ed8' } },
  bangunan: { label: 'Bangunan / pemukiman', box: { backgroundColor: 'rgba(234,88,12,0.6)', border: '1px solid #7c2d12' } },
  jalan: { label: 'Jalan detail', box: { height: '0px', borderTop: '2px solid #334155' } },
  railways: { label: 'Rel kereta api', box: { height: '0px', borderTop: '2px dashed #1e293b' } },
  pois: { label: 'Fasilitas umum & POI', box: { backgroundColor: 'rgba(245,158,11,0.5)', border: '1px solid #b45309' } },
  pofw: { label: 'Sarana ibadah', box: { backgroundColor: 'rgba(139,92,246,0.5)', border: '1px solid #6d28d9' } },
  traffic: { label: 'SPBU & lalu lintas', box: { backgroundColor: 'rgba(239,68,68,0.5)', border: '1px solid #b91c1c' } },
  transport: { label: 'Bandara, terminal & pelabuhan', box: { backgroundColor: 'rgba(20,184,166,0.5)', border: '1px solid #0f766e' } },
  places: { label: 'Toponimi & batas pulau', box: { backgroundColor: '#eab308', border: '1px solid #0f172a', borderRadius: '50%', width: '10px', margin: '0 4px' } },
};

export const geeSrcId = (key: string) => `gee-src-${key}`;
export const geeLayerId = (key: string) => `gee-layer-${key}`;
export const DIM_SRC = 'dim-mask-src';
export const DIM_LAYER = 'dim-mask-layer';
const GEE_ABOVE = [DIM_LAYER, 'wilayah-fill', 'neighbor-desa-layer', 'selected-desa-layer'];

export const removeGeeLayer = (map: maplibregl.Map | null, key: string) => {
  if (!map) return;
  try {
    if (map.getLayer(geeLayerId(key))) map.removeLayer(geeLayerId(key));
    if (map.getSource(geeSrcId(key))) map.removeSource(geeSrcId(key));
  } catch { /* style belum siap */ }
};

export const addGeeLayer = (map: maplibregl.Map, key: string, tileUrl: string, opacity: number, tileSize = 256) => {
  removeGeeLayer(map, key);
  map.addSource(geeSrcId(key), { type: 'raster', tiles: [tileUrl], tileSize });
  const idx = GEE_LAYERS.findIndex((l) => l.key === key);
  const nextGee = GEE_LAYERS.slice(idx + 1).map((l) => geeLayerId(l.key)).find((id) => map.getLayer(id));
  const before = nextGee || GEE_ABOVE.find((id) => map.getLayer(id));
  map.addLayer(
    { id: geeLayerId(key), type: 'raster', source: geeSrcId(key), paint: { 'raster-opacity': opacity, 'raster-fade-duration': 0 } },
    before
  );
};

export const updateDimMask = (map: maplibregl.Map | null, feature: any, on: boolean, level: number) => {
  if (!map) return;
  try {
    if (map.getLayer(DIM_LAYER)) map.removeLayer(DIM_LAYER);
    if (!on || !feature) {
      if (map.getSource(DIM_SRC)) map.removeSource(DIM_SRC);
      return;
    }
    const masked = turf.mask(feature, turf.bboxPolygon([-180, -85, 180, 85]) as any);
    const src = map.getSource(DIM_SRC) as maplibregl.GeoJSONSource | undefined;
    if (src) src.setData(masked as any);
    else map.addSource(DIM_SRC, { type: 'geojson', data: masked as any });
    const before = ['selected-desa-layer', 'wilayah-fill'].find((id) => map.getLayer(id));
    map.addLayer(
      { id: DIM_LAYER, type: 'fill', source: DIM_SRC, paint: { 'fill-color': '#000000', 'fill-opacity': level } },
      before
    );
  } catch (e) {
    console.warn('Gagal membuat penggelap di luar desa:', e);
  }
};

export const buildPinHtml = (aoi: AoiItem) => {
  const head = aoi.iconImageUrl
    ? `<div style="background:#fff;width:32px;height:32px;border:2.5px solid #fff;border-radius:50%;box-shadow:0 3px 10px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;overflow:hidden;"><img src="${aoi.iconImageUrl}" alt="" style="width:100%;height:100%;object-fit:contain;display:block;" /></div>`
    : `<div style="background:${aoi.color};color:#fff;width:32px;height:32px;border:2.5px solid #fff;border-radius:50%;box-shadow:0 3px 10px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;">${aoiGlyphSvg(aoi.icon, 17, 2.2)}</div>`;
  return `${head}<div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:7px solid ${aoi.color};margin-top:-1px;"></div>`;
};

export const buildCalloutHtml = (a: AoiItem) => {
  const caption = (a.imageCaption || '').trim() || (a.title || '').trim();
  const radius = a.imageUrl ? '0 0 5px 5px' : '5px';
  return `
    ${a.imageUrl ? `<img src="${a.imageUrl}" alt="" style="display:block;width:100%;height:96px;object-fit:cover;border-radius:5px 5px 0 0;" />` : ''}
    <div style="background:#fff;color:#0f172a;padding:6px 8px;font-size:9.5px;line-height:1.4;font-weight:500;text-align:center;white-space:pre-wrap;word-break:break-word;border-radius:${radius};">${escapeHtml(caption)}</div>
  `;
};

export const CALLOUT_FRAME_CSS = (a: AoiItem) => {
  const t = LINE_TONES[toneOf(a)];
  return `background:${t.main};box-shadow:0 0 0 1px ${t.casing}99, 0 6px 18px rgba(0,0,0,.28);padding:3px;border-radius:8px;width:168px;font-family:Inter,system-ui,sans-serif;cursor:grab;user-select:none;`;
};

export const toDMS = (val: number, isLat: boolean) => {
  if (isNaN(val)) return '-';
  const abs = Math.abs(val);
  const d = Math.floor(abs);
  const m = Math.floor((abs - d) * 60);
  const s = Math.round(((abs - d) * 60 - m) * 60);
  const dir = isLat ? (val >= 0 ? 'LU' : 'LS') : (val >= 0 ? 'BT' : 'BB');
  return `${d}° ${m.toString().padStart(2, '0')}' ${s.toString().padStart(2, '0')}" ${dir}`;
};

export const getFeatureName = (props: any) =>
  !props ? '' : (props.WADMKD || props.wadmkd || props.NAMOBJ || props.namobj || props.DESA || props.desa || '');

export const legendName = (a: AoiItem, i: number) =>
  (a.legendLabel || '').trim() || (a.title || '').trim() || `Titik ${i + 1}`;
