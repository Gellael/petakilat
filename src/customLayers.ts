import * as maplibregl from 'maplibre-gl';
import * as turf from '@turf/turf';
import { geojsonCrsCode, isWgs84Code, readGeoFile, reprojectToWgs84, type ParseOptions } from './geoFormats';

export type CustomLayerGeomKind = 'polygon' | 'line' | 'point' | 'mixed';

export interface CustomCategoryItem {
  value: string;
  color: string;
  count: number;
}

export interface CustomLayerItem {
  id: string;
  name: string;
  fileName: string;
  visible: boolean;
  showInLegend: boolean;
  geojson: GeoJSON.FeatureCollection;
  geomKind: CustomLayerGeomKind;
  featureCount: number;
  fields: string[];
  styleMode: 'single' | 'categorized';
  fillColor: string;
  strokeColor: string;
  fillOpacity: number;
  strokeWidth: number;
  pointRadius: number;
  categoryField: string;
  categories: CustomCategoryItem[];
  labelField: string;
  /** Format sumber (Shapefile, KML, CSV titik, dst.). Opsional agar proyek lama tetap terbaca. */
  sourceFormat?: string;
  /** Catatan hasil baca: reproyeksi, baris dilewati, dsb. */
  sourceNotes?: string[];
}

export const MAX_CUSTOM_FILE_MB = 15;
export const WARN_FEATURE_COUNT = 15000;

export const LAYER_PALETTE = [
  '#0b7a56', '#2563eb', '#dc2626', '#d97706', '#7c3aed',
  '#0891b2', '#db2777', '#65a30d', '#ea580c', '#4f46e5',
  '#0d9488', '#b91c1c', '#ca8a04', '#9333ea', '#0284c7',
  '#be185d', '#4d7c0f', '#c2410c', '#4338ca', '#15803d',
  '#64748b', '#334155', '#0f766e', '#a16207',
];

const DEFAULT_COLORS = ['#0b7a56', '#2563eb', '#d97706', '#7c3aed', '#dc2626', '#0891b2'];

function firstCoordPair(geom: GeoJSON.Geometry | null | undefined): [number, number] | null {
  if (!geom) return null;
  if (geom.type === 'Point') {
    return Array.isArray(geom.coordinates) && geom.coordinates.length >= 2
      ? [geom.coordinates[0], geom.coordinates[1]]
      : null;
  }
  if (geom.type === 'MultiPoint' || geom.type === 'LineString') {
    const c = geom.coordinates?.[0];
    return Array.isArray(c) && c.length >= 2 ? [c[0], c[1]] : null;
  }
  if (geom.type === 'MultiLineString' || geom.type === 'Polygon') {
    const c = geom.coordinates?.[0]?.[0];
    return Array.isArray(c) && c.length >= 2 ? [c[0], c[1]] : null;
  }
  if (geom.type === 'MultiPolygon') {
    const c = geom.coordinates?.[0]?.[0]?.[0];
    return Array.isArray(c) && c.length >= 2 ? [c[0], c[1]] : null;
  }
  if (geom.type === 'GeometryCollection') {
    for (const g of geom.geometries || []) {
      const p = firstCoordPair(g);
      if (p) return p;
    }
  }
  return null;
}

function detectGeomKind(features: GeoJSON.Feature[]): CustomLayerGeomKind {
  let hasPoly = false;
  let hasLine = false;
  let hasPoint = false;
  for (const f of features) {
    const t = f.geometry?.type;
    if (!t) continue;
    if (t === 'Polygon' || t === 'MultiPolygon') hasPoly = true;
    else if (t === 'LineString' || t === 'MultiLineString') hasLine = true;
    else if (t === 'Point' || t === 'MultiPoint') hasPoint = true;
  }
  const kinds = [hasPoly, hasLine, hasPoint].filter(Boolean).length;
  if (kinds > 1) return 'mixed';
  if (hasPoly) return 'polygon';
  if (hasLine) return 'line';
  if (hasPoint) return 'point';
  return 'polygon';
}

function extractFields(features: GeoJSON.Feature[]): string[] {
  const keys = new Set<string>();
  const sample = features.slice(0, 50);
  for (const f of sample) {
    if (f.properties && typeof f.properties === 'object') {
      for (const k of Object.keys(f.properties)) {
        if (k && !k.startsWith('__')) keys.add(k);
      }
    }
  }
  return Array.from(keys);
}

function normalizeGeoJson(raw: any): GeoJSON.FeatureCollection {
  if (!raw) throw new Error('File tidak berisi data geospasial yang valid.');
  if (Array.isArray(raw)) {
    const merged: GeoJSON.Feature[] = [];
    for (const item of raw) {
      if (item?.type === 'FeatureCollection' && Array.isArray(item.features)) {
        merged.push(...item.features);
      }
    }
    return { type: 'FeatureCollection', features: merged };
  }
  if (raw.type === 'FeatureCollection' && Array.isArray(raw.features)) {
    return raw as GeoJSON.FeatureCollection;
  }
  if (raw.type === 'Feature' && raw.geometry) {
    return { type: 'FeatureCollection', features: [raw as GeoJSON.Feature] };
  }
  if (raw.type && raw.coordinates) {
    return {
      type: 'FeatureCollection',
      features: [{ type: 'Feature', properties: {}, geometry: raw as GeoJSON.Geometry }],
    };
  }
  throw new Error('Format GeoJSON tidak dikenali.');
}

export async function parseVectorFile(file: File, colorIndex = 0, opts: ParseOptions = {}): Promise<CustomLayerItem> {
  const maxBytes = MAX_CUSTOM_FILE_MB * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(`Ukuran file terlalu besar (${(file.size / 1024 / 1024).toFixed(1)} MB). Maksimal ${MAX_CUSTOM_FILE_MB} MB.`);
  }

  // Semua format dikonversi ke GeoJSON WGS84 di geoFormats.ts
  const read = await readGeoFile(file, opts);
  const rawGeoJson: any = read.fc;
  const notes = [...read.notes];

  let fc = normalizeGeoJson(rawGeoJson);
  const legacyCrs = !Array.isArray(rawGeoJson) ? geojsonCrsCode(rawGeoJson) : null;
  if (legacyCrs && !isWgs84Code(legacyCrs)) {
    fc = await reprojectToWgs84(fc, legacyCrs);
    notes.push(`Koordinat GeoJSON dikonversi dari EPSG:${legacyCrs} ke WGS84.`);
  }
  const validFeatures = fc.features.filter((f) => f && f.geometry);
  if (validFeatures.length === 0) {
    throw new Error('File tidak memiliki fitur geometri yang dapat ditampilkan.');
  }

  // Validasi koordinat WGS84 (EPSG:4326)
  for (const f of validFeatures.slice(0, 10)) {
    const pt = firstCoordPair(f.geometry);
    if (pt) {
      const [lon, lat] = pt;
      if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lon) > 180.5 || Math.abs(lat) > 90.5) {
        throw new Error(
          'Koordinat file bukan derajat WGS84 (EPSG:4326) dan sistem koordinatnya tidak terbaca. Ekspor ulang ke WGS84, atau sertakan file .prj di dalam .zip Shapefile.'
        );
      }
      break;
    }
  }

  const cleanFc: GeoJSON.FeatureCollection = {
    type: 'FeatureCollection',
    features: validFeatures,
  };

  const baseName = file.name.replace(/\.[a-z0-9]+$/i, '');
  const color = DEFAULT_COLORS[colorIndex % DEFAULT_COLORS.length];
  const geomKind = detectGeomKind(validFeatures);
  const fields = extractFields(validFeatures);

  return {
    id: `cl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: baseName,
    fileName: file.name,
    visible: true,
    showInLegend: true,
    geojson: cleanFc,
    geomKind,
    featureCount: validFeatures.length,
    fields,
    styleMode: 'single',
    fillColor: color,
    strokeColor: geomKind === 'polygon' ? '#1e293b' : color,
    fillOpacity: geomKind === 'polygon' ? 0.55 : 0.9,
    strokeWidth: geomKind === 'line' ? 2.5 : 1.5,
    pointRadius: 6,
    categoryField: fields[0] || '',
    categories: fields[0] ? buildCategories(cleanFc, fields[0]) : [],
    labelField: '',
    sourceFormat: read.format,
    sourceNotes: notes,
  };
}

export function buildCategories(fc: GeoJSON.FeatureCollection, field: string): CustomCategoryItem[] {
  if (!field) return [];
  const counts = new Map<string, number>();
  for (const f of fc.features) {
    const raw = f.properties?.[field];
    const val = raw === null || raw === undefined || String(raw).trim() === '' ? '(Kosong)' : String(raw).trim();
    counts.set(val, (counts.get(val) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 24)
    .map(([value, count], i) => ({
      value,
      count,
      color: LAYER_PALETTE[i % LAYER_PALETTE.length],
    }));
}

export function getCustomLayerBbox(layers: CustomLayerItem[]): [number, number, number, number] | null {
  const allFeatures: GeoJSON.Feature[] = [];
  for (const l of layers) {
    if (l.visible && l.geojson.features.length > 0) {
      allFeatures.push(...l.geojson.features);
    }
  }
  if (allFeatures.length === 0) return null;
  try {
    const bb = turf.bbox({ type: 'FeatureCollection', features: allFeatures });
    if (bb.every(Number.isFinite)) return bb as [number, number, number, number];
  } catch { /* abaikan */ }
  return null;
}

const SRC_PREFIX = 'custom-src-';
const LYR_PREFIX = 'custom-lyr-';

function buildColorExpr(layer: CustomLayerItem): any {
  if (layer.styleMode !== 'categorized' || !layer.categoryField || layer.categories.length === 0) {
    return layer.fillColor;
  }
  const pairs: any[] = [];
  for (const cat of layer.categories) {
    if (cat.value === '(Kosong)') continue;
    pairs.push(cat.value, cat.color);
  }
  if (pairs.length === 0) return layer.fillColor;
  const fallback = layer.categories.find((c) => c.value === '(Kosong)')?.color || '#94a3b8';
  return [
    'match',
    ['to-string', ['coalesce', ['get', layer.categoryField], '']],
    ...pairs,
    fallback,
  ];
}

export function syncCustomLayersToMap(map: maplibregl.Map, layers: CustomLayerItem[]) {
  if (!map.isStyleLoaded()) return;

  const activeIds = new Set(layers.map((l) => l.id));

  // Hapus layer dan source lama yang sudah dihapus user
  const style = map.getStyle();
  if (style?.layers) {
    for (const lyr of style.layers) {
      if (lyr.id.startsWith(LYR_PREFIX)) {
        const rest = lyr.id.slice(LYR_PREFIX.length);
        const id = rest.replace(/-(fill|line|circle|label)$/, '');
        if (!activeIds.has(id) && map.getLayer(lyr.id)) {
          map.removeLayer(lyr.id);
        }
      }
    }
  }
  if (style?.sources) {
    for (const srcId of Object.keys(style.sources)) {
      if (srcId.startsWith(SRC_PREFIX)) {
        const id = srcId.slice(SRC_PREFIX.length);
        if (!activeIds.has(id) && map.getSource(srcId)) {
          map.removeSource(srcId);
        }
      }
    }
  }

  // Tambahkan / perbarui setiap layer kustom
  for (const layer of layers) {
    const srcId = `${SRC_PREFIX}${layer.id}`;
    const fillId = `${LYR_PREFIX}${layer.id}-fill`;
    const lineId = `${LYR_PREFIX}${layer.id}-line`;
    const circleId = `${LYR_PREFIX}${layer.id}-circle`;
    const labelId = `${LYR_PREFIX}${layer.id}-label`;
    const vis = layer.visible ? 'visible' : 'none';
    const colorExpr = buildColorExpr(layer);
    const lineColorExpr = layer.geomKind === 'line' && layer.styleMode === 'categorized' ? colorExpr : layer.strokeColor;

    const existingSrc = map.getSource(srcId) as maplibregl.GeoJSONSource | undefined;
    if (!existingSrc) {
      map.addSource(srcId, { type: 'geojson', data: layer.geojson as any });
    }

    // 1. Polygon fill
    if (!map.getLayer(fillId)) {
      map.addLayer({
        id: fillId,
        type: 'fill',
        source: srcId,
        filter: ['in', ['geometry-type'], ['literal', ['Polygon', 'MultiPolygon']]],
        layout: { visibility: vis },
        paint: { 'fill-color': colorExpr, 'fill-opacity': layer.fillOpacity },
      });
    } else {
      map.setLayoutProperty(fillId, 'visibility', vis);
      map.setPaintProperty(fillId, 'fill-color', colorExpr);
      map.setPaintProperty(fillId, 'fill-opacity', layer.fillOpacity);
    }

    // 2. Polygon outline & LineString
    if (!map.getLayer(lineId)) {
      map.addLayer({
        id: lineId,
        type: 'line',
        source: srcId,
        filter: ['in', ['geometry-type'], ['literal', ['Polygon', 'MultiPolygon', 'LineString', 'MultiLineString']]],
        layout: { visibility: vis, 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': lineColorExpr,
          'line-width': layer.strokeWidth,
          'line-opacity': layer.geomKind === 'line' ? layer.fillOpacity : 0.95,
        },
      });
    } else {
      map.setLayoutProperty(lineId, 'visibility', vis);
      map.setPaintProperty(lineId, 'line-color', lineColorExpr);
      map.setPaintProperty(lineId, 'line-width', layer.strokeWidth);
      map.setPaintProperty(lineId, 'line-opacity', layer.geomKind === 'line' ? layer.fillOpacity : 0.95);
    }

    // 3. Point / MultiPoint
    if (!map.getLayer(circleId)) {
      map.addLayer({
        id: circleId,
        type: 'circle',
        source: srcId,
        filter: ['in', ['geometry-type'], ['literal', ['Point', 'MultiPoint']]],
        layout: { visibility: vis },
        paint: {
          'circle-color': colorExpr,
          'circle-radius': layer.pointRadius,
          'circle-opacity': layer.fillOpacity,
          'circle-stroke-color': layer.strokeColor,
          'circle-stroke-width': Math.max(1, layer.strokeWidth * 0.7),
        },
      });
    } else {
      map.setLayoutProperty(circleId, 'visibility', vis);
      map.setPaintProperty(circleId, 'circle-color', colorExpr);
      map.setPaintProperty(circleId, 'circle-radius', layer.pointRadius);
      map.setPaintProperty(circleId, 'circle-opacity', layer.fillOpacity);
      map.setPaintProperty(circleId, 'circle-stroke-color', layer.strokeColor);
      map.setPaintProperty(circleId, 'circle-stroke-width', Math.max(1, layer.strokeWidth * 0.7));
    }

    // 4. Label opsional dari atribut
    const labelVis = layer.visible && layer.labelField ? 'visible' : 'none';
    if (!map.getLayer(labelId)) {
      map.addLayer({
        id: labelId,
        type: 'symbol',
        source: srcId,
        layout: {
          visibility: labelVis,
          'text-field': layer.labelField ? ['to-string', ['coalesce', ['get', layer.labelField], '']] : '',
          'text-font': ['Noto Sans Regular'],
          'text-size': 11,
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': '#0f172a',
          'text-halo-color': '#ffffff',
          'text-halo-width': 1.5,
        },
      });
    } else {
      map.setLayoutProperty(labelId, 'visibility', labelVis);
      if (layer.labelField) {
        map.setLayoutProperty(labelId, 'text-field', ['to-string', ['coalesce', ['get', layer.labelField], '']]);
      }
    }
  }
}
