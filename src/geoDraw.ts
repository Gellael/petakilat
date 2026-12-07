import * as maplibregl from 'maplibre-gl';
import * as turf from '@turf/turf';

export type DrawKind = 'line' | 'polygon';

export interface DrawnItem {
  id: string;
  name: string;
  kind: DrawKind;
  coords: [number, number][];
  color: string;
  strokeWidth: number;
  fillOpacity: number;
  showInLegend: boolean;
}

/** Membaca koordinat GPS (EXIF APP1) dari file foto JPEG langsung di browser. */
export async function parseExifGps(file: File): Promise<{ lng: number; lat: number } | null> {
  try {
    const buf = await file.slice(0, 262144).arrayBuffer();
    const dv = new DataView(buf);
    if (dv.byteLength < 12 || dv.getUint16(0, false) !== 0xffd8) return null;

    let off = 2;
    while (off + 4 < dv.byteLength) {
      const marker = dv.getUint16(off, false);
      if (marker === 0xffe1) {
        const len = dv.getUint16(off + 2, false);
        if (off + 4 + 6 < dv.byteLength && dv.getUint32(off + 4, false) === 0x45786966) {
          return readTiffGps(dv, off + 10, Math.min(dv.byteLength, off + 2 + len));
        }
      }
      if ((marker & 0xff00) !== 0xff00) break;
      const segLen = dv.getUint16(off + 2, false);
      if (segLen < 2) break;
      off += 2 + segLen;
    }
  } catch { /* abaikan file tanpa EXIF valid */ }
  return null;
}

function readTiffGps(dv: DataView, base: number, limit: number): { lng: number; lat: number } | null {
  if (base + 8 > limit) return null;
  const endian = dv.getUint16(base, false);
  const le = endian === 0x4949;
  if (!le && endian !== 0x4d4d) return null;

  const u16 = (o: number) => (o + 2 <= limit ? dv.getUint16(o, le) : 0);
  const u32 = (o: number) => (o + 4 <= limit ? dv.getUint32(o, le) : 0);
  const rational = (o: number) => {
    const num = u32(o), den = u32(o + 4);
    return den ? num / den : 0;
  };
  const dms = (o: number) => rational(o) + rational(o + 8) / 60 + rational(o + 16) / 3600;
  const ascii = (o: number) => (o < limit ? String.fromCharCode(dv.getUint8(o)) : '');

  const ifd0 = base + u32(base + 4);
  const entries = u16(ifd0);
  let gpsOff = 0;
  for (let i = 0; i < entries; i++) {
    const e = ifd0 + 2 + i * 12;
    if (e + 12 > limit) break;
    if (u16(e) === 0x8825) { gpsOff = base + u32(e + 8); break; }
  }
  if (!gpsOff || gpsOff + 2 > limit) return null;

  let latRef = 'N', lngRef = 'E', lat: number | null = null, lng: number | null = null;
  const gpsCount = u16(gpsOff);
  for (let i = 0; i < gpsCount; i++) {
    const e = gpsOff + 2 + i * 12;
    if (e + 12 > limit) break;
    const tag = u16(e), valOff = base + u32(e + 8);
    if (tag === 1) latRef = ascii(e + 8);
    else if (tag === 2 && valOff + 24 <= limit) lat = dms(valOff);
    else if (tag === 3) lngRef = ascii(e + 8);
    else if (tag === 4 && valOff + 24 <= limit) lng = dms(valOff);
  }
  if (lat == null || lng == null || !isFinite(lat) || !isFinite(lng)) return null;
  if (latRef.toUpperCase() === 'S') lat = -Math.abs(lat);
  if (lngRef.toUpperCase() === 'W') lng = -Math.abs(lng);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return null;
  return { lng: Number(lng.toFixed(6)), lat: Number(lat.toFixed(6)) };
}

/** Parsing daftar koordinat dari teks (satu titik per baris, dipisah koma atau spasi). */
export function parseCoordList(raw: string, order: 'lnglat' | 'latlng'): [number, number][] {
  const out: [number, number][] = [];
  for (const line of raw.split(/\r?\n/)) {
    const cleaned = line.trim();
    if (!cleaned) continue;
    const parts = cleaned.split(/[\s,;]+/).map(Number);
    if (parts.length < 2 || !isFinite(parts[0]) || !isFinite(parts[1])) continue;
    const [lng, lat] = order === 'lnglat' ? [parts[0], parts[1]] : [parts[1], parts[0]];
    if (Math.abs(lng) <= 180 && Math.abs(lat) <= 90) out.push([lng, lat]);
  }
  return out;
}

export function drawnMetricText(it: DrawnItem): string {
  try {
    if (it.kind === 'line' && it.coords.length >= 2) {
      const km = turf.length(turf.lineString(it.coords), { units: 'kilometers' });
      return km >= 1 ? `${km.toFixed(2)} km` : `${Math.round(km * 1000)} m`;
    }
    if (it.kind === 'polygon' && it.coords.length >= 3) {
      const ring = [...it.coords, it.coords[0]];
      const m2 = turf.area(turf.polygon([ring]));
      const ha = m2 / 10000;
      return ha >= 100 ? `${(m2 / 1e6).toFixed(2)} km²` : `${ha.toFixed(2)} ha`;
    }
  } catch { /* abaikan geometri tidak valid */ }
  return `${it.coords.length} titik`;
}

export function drawnBbox(items: DrawnItem[]): [number, number, number, number] | null {
  const pts = items.flatMap((it) => it.coords);
  if (pts.length === 0) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}

const DRAWN_SRC = 'drawn-items-src';
const DRAFT_SRC = 'drawn-draft-src';

export function syncDrawnToMap(
  map: maplibregl.Map | null,
  items: DrawnItem[],
  draftKind: DrawKind | null,
  draftCoords: [number, number][],
) {
  if (!map || !map.isStyleLoaded()) return;

  const features: GeoJSON.Feature[] = items
    .filter((it) => (it.kind === 'line' ? it.coords.length >= 2 : it.coords.length >= 3))
    .map((it) => ({
      type: 'Feature',
      properties: { kind: it.kind, color: it.color, width: it.strokeWidth, opacity: it.fillOpacity },
      geometry: it.kind === 'line'
        ? { type: 'LineString', coordinates: it.coords }
        : { type: 'Polygon', coordinates: [[...it.coords, it.coords[0]]] },
    }));

  const fc: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features };
  const src = map.getSource(DRAWN_SRC) as maplibregl.GeoJSONSource | undefined;
  if (src) src.setData(fc);
  else {
    map.addSource(DRAWN_SRC, { type: 'geojson', data: fc });
    map.addLayer({ id: 'drawn-poly-fill', type: 'fill', source: DRAWN_SRC, filter: ['==', ['get', 'kind'], 'polygon'], paint: { 'fill-color': ['get', 'color'], 'fill-opacity': ['get', 'opacity'] } });
    map.addLayer({ id: 'drawn-line-all', type: 'line', source: DRAWN_SRC, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': ['get', 'width'] } });
  }

  const draftFeats: GeoJSON.Feature[] = [];
  if (draftKind && draftCoords.length > 0) {
    for (const c of draftCoords) draftFeats.push({ type: 'Feature', properties: { isDraftPt: true }, geometry: { type: 'Point', coordinates: c } });
    if (draftCoords.length >= 2) {
      draftFeats.push({
        type: 'Feature', properties: { isDraftLine: true },
        geometry: draftKind === 'polygon' && draftCoords.length >= 3
          ? { type: 'Polygon', coordinates: [[...draftCoords, draftCoords[0]]] }
          : { type: 'LineString', coordinates: draftCoords },
      });
    }
  }
  const dfc: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: draftFeats };
  const dsrc = map.getSource(DRAFT_SRC) as maplibregl.GeoJSONSource | undefined;
  if (dsrc) dsrc.setData(dfc);
  else {
    map.addSource(DRAFT_SRC, { type: 'geojson', data: dfc });
    map.addLayer({ id: 'drawn-draft-fill', type: 'fill', source: DRAFT_SRC, filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#0b7a56', 'fill-opacity': 0.2 } });
    map.addLayer({ id: 'drawn-draft-line', type: 'line', source: DRAFT_SRC, paint: { 'line-color': '#0b7a56', 'line-width': 2.5, 'line-dasharray': [2, 2] } });
    map.addLayer({ id: 'drawn-draft-pts', type: 'circle', source: DRAFT_SRC, filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 4.5, 'circle-color': '#ffffff', 'circle-stroke-width': 2, 'circle-stroke-color': '#0b7a56' } });
  }
}
