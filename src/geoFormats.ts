// Parser format geospasial untuk fitur upload layer Peta Kilat.
// Semua parser menghasilkan GeoJSON FeatureCollection dalam WGS84 (EPSG:4326),
// yaitu sistem koordinat yang dipakai MapLibre dan grid/layout peta.

export type FC = GeoJSON.FeatureCollection;

export interface ParseOptions {
  /** Kode EPSG koordinat sumber untuk CSV bukan derajat, mis. "32748" atau "EPSG:32748". */
  sourceEpsg?: string;
}

export interface ReadResult {
  fc: FC;
  /** Nama format yang terbaca, untuk ditampilkan ke pengguna. */
  format: string;
  /** Catatan untuk pengguna (reproyeksi, baris dilewati, dsb). */
  notes: string[];
}

export const ACCEPT_ATTR = '.zip,.geojson,.json,.kml,.kmz,.gpx,.csv,.tsv,.txt,.gpkg';
export const SUPPORTED_LABEL = 'Shapefile (.zip), GeoJSON, KML/KMZ, GPX, CSV titik, GeoPackage (.gpkg)';

// ---------------------------------------------------------------------------
// Reproyeksi
// ---------------------------------------------------------------------------

let projPromise: Promise<any> | null = null;
function loadProj4(): Promise<any> {
  if (!projPromise) {
    projPromise = import('proj4').then((m: any) => {
      const proj4 = m.default || m;
      // UTM WGS84 zona 46-54 (mencakup seluruh Indonesia), utara dan selatan.
      for (let z = 46; z <= 54; z++) {
        proj4.defs(`EPSG:${32600 + z}`, `+proj=utm +zone=${z} +datum=WGS84 +units=m +no_defs`);
        proj4.defs(`EPSG:${32700 + z}`, `+proj=utm +zone=${z} +south +datum=WGS84 +units=m +no_defs`);
      }
      return proj4;
    });
  }
  return projPromise;
}

function normalizeCode(code: string): string {
  const c = String(code).trim();
  return /^\d{4,6}$/.test(c) ? `EPSG:${c}` : c;
}

export function isWgs84Code(code: string | null | undefined): boolean {
  if (!code) return true;
  const c = normalizeCode(code).toUpperCase();
  return c === 'EPSG:4326' || c === 'EPSG:4979' || c === 'CRS84' || c === 'OGC:CRS84';
}

function mapCoords(g: any, fn: (c: number[]) => number[]): any {
  if (!g) return g;
  if (g.type === 'GeometryCollection') {
    return { ...g, geometries: (g.geometries || []).map((x: any) => mapCoords(x, fn)) };
  }
  const walk = (c: any): any => (typeof c[0] === 'number' ? fn(c) : c.map(walk));
  return { ...g, coordinates: walk(g.coordinates) };
}

export async function reprojectToWgs84(fc: FC, code: string): Promise<FC> {
  const proj4 = await loadProj4();
  let conv: any;
  try {
    conv = proj4(normalizeCode(code), 'EPSG:4326');
  } catch {
    throw new Error(
      `Sistem koordinat ${code} belum dikenali. Ekspor ulang data ke WGS84 (EPSG:4326) atau UTM (EPSG:326xx / 327xx).`
    );
  }
  const fn = (c: number[]) => {
    const [x, y] = conv.forward([c[0], c[1]]);
    return c.length > 2 ? [x, y, c[2]] : [x, y];
  };
  return {
    type: 'FeatureCollection',
    features: fc.features.map((f) => ({ ...f, geometry: mapCoords(f.geometry, fn) })),
  };
}

/** Membaca kode EPSG dari anggota "crs" GeoJSON lama (non-standar tetapi masih umum). */
export function geojsonCrsCode(raw: any): string | null {
  const name = raw?.crs?.properties?.name;
  if (typeof name !== 'string') return null;
  if (/CRS84/i.test(name)) return null;
  const m = name.match(/EPSG\D*(\d{4,6})/i);
  return m ? m[1] : null;
}

// ---------------------------------------------------------------------------
// ZIP (KMZ dan zip berisi format lain)
// ---------------------------------------------------------------------------

async function openZip(buf: ArrayBuffer) {
  const JSZip = ((await import('jszip')) as any).default;
  return JSZip.loadAsync(buf);
}

function zipFiles(zip: any): string[] {
  return Object.keys(zip.files).filter((n) => !zip.files[n].dir && !n.startsWith('__MACOSX/'));
}

export async function parseKmlText(text: string): Promise<FC> {
  const tg: any = await import('@tmcw/togeojson');
  const doc = new DOMParser().parseFromString(text, 'text/xml');
  if (doc.querySelector('parsererror')) throw new Error('File KML rusak atau bukan XML yang valid.');
  return tg.kml(doc) as FC;
}

export async function parseGpxText(text: string): Promise<FC> {
  const tg: any = await import('@tmcw/togeojson');
  const doc = new DOMParser().parseFromString(text, 'text/xml');
  if (doc.querySelector('parsererror')) throw new Error('File GPX rusak atau bukan XML yang valid.');
  return tg.gpx(doc) as FC;
}

async function parseKmzBuffer(buf: ArrayBuffer): Promise<FC> {
  const zip = await openZip(buf);
  const names = zipFiles(zip);
  const kmlName =
    names.find((n) => /(^|\/)doc\.kml$/i.test(n)) || names.find((n) => /\.kml$/i.test(n));
  if (!kmlName) throw new Error('File KMZ tidak berisi file .kml.');
  return parseKmlText(await zip.files[kmlName].async('string'));
}

// ---------------------------------------------------------------------------
// CSV / TSV titik koordinat
// ---------------------------------------------------------------------------

const LAT_NAMES = ['lat', 'latitude', 'lintang', 'latdd', 'ylat', 'ycoord', 'y', 'northing'];
const LON_NAMES = ['lon', 'lng', 'long', 'longitude', 'bujur', 'londd', 'xlon', 'xcoord', 'x', 'easting'];

const normHeader = (h: string) => h.trim().toLowerCase().replace(/[^a-z0-9]/g, '');

export function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/).find((l) => l.trim() !== '') || '';
  const counts: Record<string, number> = { ',': 0, ';': 0, '\t': 0 };
  let inQ = false;
  for (const ch of firstLine) {
    if (ch === '"') inQ = !inQ;
    else if (!inQ && ch in counts) counts[ch]++;
  }
  return (Object.keys(counts) as string[]).sort((a, b) => counts[b] - counts[a])[0];
}

export function parseDelimited(text: string, delim: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQ = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQ) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++; } else inQ = false;
      } else cell += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === delim) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

export function parseCoordNumber(raw: string | undefined): number {
  if (raw === undefined) return NaN;
  let s = raw.trim().replace(/\s+/g, '');
  if (s === '') return NaN;
  // Koma desimal gaya Indonesia: "-6,2088" atau "106,8456"
  if (/^-?\d+,\d+$/.test(s)) s = s.replace(',', '.');
  return /^-?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(s) ? parseFloat(s) : NaN;
}

export async function parseCsvPoints(text: string, opts: ParseOptions = {}): Promise<{ fc: FC; notes: string[] }> {
  const delim = detectDelimiter(text);
  const rows = parseDelimited(text, delim);
  if (rows.length < 2) throw new Error('CSV kosong atau hanya berisi header.');
  const headers = rows[0].map((h) => h.trim());
  const norm = headers.map(normHeader);

  const findCol = (names: string[]) => {
    for (const n of names) {
      const i = norm.indexOf(n);
      if (i >= 0) return i;
    }
    return -1;
  };
  const latIdx = findCol(LAT_NAMES);
  const lonIdx = findCol(LON_NAMES);
  if (latIdx < 0 || lonIdx < 0 || latIdx === lonIdx) {
    throw new Error(
      'Kolom koordinat tidak ditemukan. Beri nama kolom lat/latitude/lintang dan lon/lng/longitude/bujur (atau x dan y) pada baris pertama.'
    );
  }

  const features: GeoJSON.Feature[] = [];
  let skipped = 0;
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const lat = parseCoordNumber(row[latIdx]);
    const lon = parseCoordNumber(row[lonIdx]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) { skipped++; continue; }
    const props: Record<string, any> = {};
    headers.forEach((h, i) => {
      if (i === latIdx || i === lonIdx || !h) return;
      props[h] = (row[i] ?? '').trim();
    });
    features.push({ type: 'Feature', properties: props, geometry: { type: 'Point', coordinates: [lon, lat] } });
  }
  if (features.length === 0) throw new Error('Tidak ada baris dengan koordinat numerik yang valid di CSV.');

  const notes: string[] = [];
  if (skipped > 0) notes.push(`${skipped} baris dilewati karena koordinat kosong atau bukan angka.`);

  let fc: FC = { type: 'FeatureCollection', features };
  const outOfDegrees = features.some((f) => {
    const [x, y] = (f.geometry as GeoJSON.Point).coordinates;
    return Math.abs(x) > 180 || Math.abs(y) > 90;
  });
  if (outOfDegrees) {
    if (!opts.sourceEpsg) {
      throw new Error(
        'Koordinat CSV bukan derajat (tampak seperti UTM/meter). Konversi dulu ke lat/lon WGS84 atau kirim kode EPSG sumbernya.'
      );
    }
    fc = await reprojectToWgs84(fc, opts.sourceEpsg);
    notes.push(`Koordinat CSV dikonversi dari ${normalizeCode(opts.sourceEpsg)} ke WGS84.`);
  } else {
    notes.push('CSV dianggap berkoordinat WGS84 (derajat desimal).');
  }
  return { fc, notes };
}

// ---------------------------------------------------------------------------
// GeoPackage (.gpkg)
// ---------------------------------------------------------------------------

/** Parser WKB/EWKB/ISO WKB. Dimensi Z dan M dibuang karena peta 2D. */
export function parseWkb(dv: DataView): GeoJSON.Geometry | null {
  let pos = 0;

  const readGeom = (): any => {
    const little = dv.getUint8(pos) === 1;
    pos += 1;
    let t = dv.getUint32(pos, little);
    pos += 4;
    let hasZ = (t & 0x80000000) !== 0;
    let hasM = (t & 0x40000000) !== 0;
    if ((t & 0x20000000) !== 0) pos += 4; // SRID tertanam (EWKB)
    t = t & 0x0fffffff;
    if (t >= 3000) { hasZ = true; hasM = true; t -= 3000; }
    else if (t >= 2000) { hasM = true; t -= 2000; }
    else if (t >= 1000) { hasZ = true; t -= 1000; }

    const readPt = (): number[] => {
      const x = dv.getFloat64(pos, little); pos += 8;
      const y = dv.getFloat64(pos, little); pos += 8;
      if (hasZ) pos += 8;
      if (hasM) pos += 8;
      return [x, y];
    };
    const readCount = () => { const n = dv.getUint32(pos, little); pos += 4; return n; };
    const readLine = () => { const n = readCount(); const a: number[][] = []; for (let i = 0; i < n; i++) a.push(readPt()); return a; };

    switch (t) {
      case 1: {
        const p = readPt();
        return Number.isFinite(p[0]) && Number.isFinite(p[1]) ? { type: 'Point', coordinates: p } : null;
      }
      case 2: return { type: 'LineString', coordinates: readLine() };
      case 3: { const n = readCount(); const rings: number[][][] = []; for (let i = 0; i < n; i++) rings.push(readLine()); return { type: 'Polygon', coordinates: rings }; }
      case 4: case 5: case 6: {
        const n = readCount();
        const parts: any[] = [];
        for (let i = 0; i < n; i++) { const g = readGeom(); if (g) parts.push(g.coordinates); }
        const type = t === 4 ? 'MultiPoint' : t === 5 ? 'MultiLineString' : 'MultiPolygon';
        return { type, coordinates: parts };
      }
      case 7: {
        const n = readCount();
        const geoms: any[] = [];
        for (let i = 0; i < n; i++) { const g = readGeom(); if (g) geoms.push(g); }
        return { type: 'GeometryCollection', geometries: geoms };
      }
      default:
        throw new Error(`Tipe geometri WKB ${t} belum didukung.`);
    }
  };

  return readGeom();
}

export function gpkgBlobToGeometry(blob: Uint8Array): GeoJSON.Geometry | null {
  if (blob.length < 8 || blob[0] !== 0x47 || blob[1] !== 0x50) return null; // magic "GP"
  const flags = blob[3];
  if (((flags >> 4) & 1) === 1) return null; // geometri kosong
  const envCode = (flags >> 1) & 7;
  const envLen = [0, 32, 48, 48, 64][envCode] ?? 0;
  const off = 8 + envLen;
  if (blob.length <= off) return null;
  return parseWkb(new DataView(blob.buffer, blob.byteOffset + off, blob.byteLength - off));
}

export async function parseGpkg(buf: ArrayBuffer): Promise<{ fc: FC; notes: string[] }> {
  // @ts-ignore - tipe sql.js opsional
  const initSqlJs = ((await import('sql.js')) as any).default;
  // @ts-ignore - impor ?url ditangani Vite
  const wasmUrl = ((await import('sql.js/dist/sql-wasm.wasm?url')) as any).default;
  const SQL = await initSqlJs({ locateFile: () => wasmUrl });
  const db = new SQL.Database(new Uint8Array(buf));
  const notes: string[] = [];
  try {
    let geomCols: any[][];
    try {
      const res = db.exec('SELECT table_name, column_name, srs_id FROM gpkg_geometry_columns');
      geomCols = res[0]?.values || [];
    } catch {
      throw new Error('File .gpkg tidak valid (tabel gpkg_geometry_columns tidak ditemukan).');
    }
    if (geomCols.length === 0) throw new Error('GeoPackage tidak berisi layer vektor.');

    const features: GeoJSON.Feature[] = [];
    const tables: string[] = [];
    let srsNote = '';

    for (const [table, geomCol, srsId] of geomCols as [string, string, number][]) {
      tables.push(table);
      const stmt = db.prepare(`SELECT * FROM "${String(table).replace(/"/g, '""')}"`);
      const tableFeatures: GeoJSON.Feature[] = [];
      while (stmt.step()) {
        const row = stmt.getAsObject();
        const blob = row[geomCol] as Uint8Array | null;
        const props: Record<string, any> = {};
        for (const k of Object.keys(row)) if (k !== geomCol) props[k] = row[k];
        if (!blob) continue;
        const geometry = gpkgBlobToGeometry(blob);
        if (geometry) tableFeatures.push({ type: 'Feature', properties: props, geometry });
      }
      stmt.free();

      let fc: FC = { type: 'FeatureCollection', features: tableFeatures };
      if (srsId && srsId !== 4326 && srsId > 0 && tableFeatures.length > 0) {
        let code = `EPSG:${srsId}`;
        try {
          const r = db.exec(
            `SELECT organization, organization_coordsys_id, definition FROM gpkg_spatial_ref_sys WHERE srs_id = ${Number(srsId)}`
          );
          const [org, orgId, def] = r[0]?.values?.[0] || [];
          if (String(org || '').toUpperCase() === 'EPSG' && orgId) code = `EPSG:${orgId}`;
          else if (def && def !== 'undefined') code = String(def);
        } catch { /* pakai EPSG:srsId */ }
        fc = await reprojectToWgs84(fc, code);
        srsNote = `Koordinat GeoPackage dikonversi dari ${code.length > 20 ? 'EPSG:' + srsId : code} ke WGS84.`;
      }
      features.push(...fc.features);
    }
    if (srsNote) notes.push(srsNote);
    if (tables.length > 1) notes.push(`GeoPackage berisi ${tables.length} tabel (${tables.join(', ')}), semuanya digabung.`);
    return { fc: { type: 'FeatureCollection', features }, notes };
  } finally {
    db.close();
  }
}

// ---------------------------------------------------------------------------
// Pintu masuk tunggal
// ---------------------------------------------------------------------------

function extOf(name: string): string {
  const m = name.toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1] : '';
}

async function readShapefileZip(buf: ArrayBuffer): Promise<any> {
  const shpModule: any = await import('shpjs');
  const shpFn = (shpModule.default || shpModule) as (b: ArrayBuffer) => Promise<any>;
  return shpFn(buf);
}

export async function readGeoFile(file: File, opts: ParseOptions = {}): Promise<ReadResult> {
  const ext = extOf(file.name);
  const notes: string[] = [];

  if (ext === 'shp') {
    throw new Error('File .shp harus dikompres menjadi .zip bersama file .dbf, .shx, dan .prj agar atribut dan proyeksi terbaca.');
  }

  if (ext === 'zip') {
    const buf = await file.arrayBuffer();
    const zip = await openZip(buf);
    const names = zipFiles(zip);
    const lower = names.map((n) => n.toLowerCase());
    if (lower.some((n) => n.endsWith('.shp'))) {
      if (!lower.some((n) => n.endsWith('.prj'))) {
        notes.push('File .prj tidak ada di dalam zip, koordinat dianggap WGS84. Sertakan .prj jika data memakai UTM atau proyeksi lain.');
      } else {
        notes.push('Proyeksi dibaca dari file .prj dan dikonversi otomatis ke WGS84.');
      }
      return { fc: (await readShapefileZip(buf)) as FC, format: 'Shapefile', notes };
    }
    // Zip tanpa .shp: cari format lain di dalamnya.
    const inner = names.find((n) => /\.(geojson|json|kml|gpx|gpkg|csv|tsv)$/i.test(n));
    if (inner) {
      const blob = await zip.files[inner].async('blob');
      const innerFile = new File([blob], inner.split('/').pop() || inner);
      return readGeoFile(innerFile, opts);
    }
    throw new Error('Isi zip tidak dikenali. Zip harus berisi Shapefile (.shp, .dbf, .shx, .prj), KML, GeoJSON, GPX, atau GeoPackage.');
  }

  if (ext === 'geojson' || ext === 'json') {
    const raw = JSON.parse(await file.text());
    return { fc: raw as FC, format: 'GeoJSON', notes: [] }; // dinormalisasi & direproyeksi oleh pemanggil
  }

  if (ext === 'kml') {
    return { fc: await parseKmlText(await file.text()), format: 'KML', notes: ['KML selalu berkoordinat WGS84.'] };
  }
  if (ext === 'kmz') {
    return { fc: await parseKmzBuffer(await file.arrayBuffer()), format: 'KMZ', notes: ['KMZ selalu berkoordinat WGS84.'] };
  }
  if (ext === 'gpx') {
    return { fc: await parseGpxText(await file.text()), format: 'GPX', notes: ['GPX selalu berkoordinat WGS84.'] };
  }
  if (ext === 'csv' || ext === 'tsv' || ext === 'txt') {
    const r = await parseCsvPoints(await file.text(), opts);
    return { fc: r.fc, format: 'CSV titik', notes: r.notes };
  }
  if (ext === 'gpkg') {
    const r = await parseGpkg(await file.arrayBuffer());
    return { fc: r.fc, format: 'GeoPackage', notes: r.notes };
  }

  throw new Error(`Format .${ext || '?'} belum didukung. Gunakan ${SUPPORTED_LABEL}.`);
}
