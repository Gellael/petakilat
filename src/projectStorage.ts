import type { CustomLayerItem } from './customLayers';
import type { DrawnItem } from './geoDraw';
import {
  type AoiItem, type CompassStyle, DEFAULT_INSET_BASEMAP,
  type LayoutMode, type Penandatangan,
} from './mapConfig';

export interface ProjectData {
  selectedProv: string;
  selectedKab: string;
  selectedDesa: string;
  labelPos: [number, number] | null;
  mapCenter: [number, number] | null;
  mapZoom: number | null;
  layoutMode: LayoutMode;
  bigFaceMode: boolean;
  judulUtama: string;
  namaWilayahJudul: string;
  subJudul: string;
  sumberData: string;
  pembuatPeta: string;
  tahunPeta: string;
  nomorLembar: string;
  edisiPeta: string;
  alamatInstansi: string;
  riwayatPeta: string;
  catatanPeta: string;
  hakCipta: boolean;
  showLegendBasemap: boolean;
  showDisclaimer: boolean;
  logoInstansi: string;
  logoMitra: string;
  showTtd: boolean;
  ttdTempatTanggal: string;
  penandatangan: Penandatangan[];
  basemapKey: string;
  insetBasemapKey: string;
  showInsetContext: boolean;
  showInset2: boolean;
  compassStyle: CompassStyle;
  scaleMode: 'auto' | 'manual';
  manualScale: number;
  geeActive: Record<string, boolean>;
  geeOpacity: number;
  geeMask: boolean;
  dimOn: boolean;
  dimLevel: number;
  fillColor: string;
  opacityVal: number;
  strokeColor: string;
  strokeWidth: number;
  showNeighbors: boolean;
  neighborStrokeColor: string;
  showLabels: boolean;
  showCoordinateGrid: boolean;
  aoiList: AoiItem[];
  drawnItems: DrawnItem[];
  customLayers: CustomLayerItem[];
  exportDpi: number;
}

export interface ProjectSnapshot {
  v: 1;
  id: string;
  title: string;
  subtitle: string;
  updatedAt: number;
  data: ProjectData;
}

export const DEFAULT_PROJECT_DATA: ProjectData = {
  selectedProv: '',
  selectedKab: '',
  selectedDesa: '',
  labelPos: null,
  mapCenter: null,
  mapZoom: null,
  layoutMode: 'landscape',
  bigFaceMode: false,
  judulUtama: 'PETA ADMINISTRASI DESA',
  namaWilayahJudul: '',
  subJudul: 'KABUPATEN BENGKULU UTARA - PROVINSI BENGKULU',
  sumberData: 'Badan Informasi Geospasial (BIG) Edisi Juni 2026 & WebGIS',
  pembuatPeta: 'Laboratorium SIG & Informatika',
  tahunPeta: '2026',
  nomorLembar: '1101-01',
  edisiPeta: 'Edisi 1 - 2026',
  alamatInstansi: '',
  riwayatPeta: 'Kompilasi Batas Desa BIG 1:10.000 Edisi Juni 2026',
  catatanPeta: '',
  hakCipta: true,
  showLegendBasemap: true,
  showDisclaimer: false,
  logoInstansi: '',
  logoMitra: '',
  showTtd: false,
  ttdTempatTanggal: '',
  penandatangan: [{ id: 'ttd-1', jabatan: 'Mengetahui', nama: '', nip: '' }],
  basemapKey: 'citra',
  insetBasemapKey: DEFAULT_INSET_BASEMAP,
  showInsetContext: true,
  showInset2: false,
  compassStyle: 'klasik',
  scaleMode: 'auto',
  manualScale: 25000,
  geeActive: {},
  geeOpacity: 0.8,
  geeMask: true,
  dimOn: false,
  dimLevel: 0.6,
  fillColor: '#38bdf8',
  opacityVal: 0.45,
  strokeColor: '#dc2626',
  strokeWidth: 3,
  showNeighbors: true,
  neighborStrokeColor: '#475569',
  showLabels: true,
  showCoordinateGrid: true,
  aoiList: [],
  drawnItems: [],
  customLayers: [],
  exportDpi: 300,
};

const STORAGE_LIST_KEY = 'petakilat_history_v1';
const STORAGE_ACTIVE_KEY = 'petakilat_active_id_v1';
const MAX_HISTORY_ITEMS = 12;

export function newProjectId(): string {
  return `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function loadHistory(): ProjectSnapshot[] {
  try {
    const raw = localStorage.getItem(STORAGE_LIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is ProjectSnapshot => !!x && typeof x.id === 'string' && !!x.data)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch {
    return [];
  }
}

export function getActiveProjectId(): string | null {
  try {
    return localStorage.getItem(STORAGE_ACTIVE_KEY);
  } catch {
    return null;
  }
}

export function setActiveProjectId(id: string | null): void {
  try {
    if (id) localStorage.setItem(STORAGE_ACTIVE_KEY, id);
    else localStorage.removeItem(STORAGE_ACTIVE_KEY);
  } catch { }
}

function writeHistoryList(list: ProjectSnapshot[]): boolean {
  try {
    localStorage.setItem(STORAGE_LIST_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export function saveProjectSnapshot(snap: ProjectSnapshot): { list: ProjectSnapshot[]; strippedCustom: boolean } {
  const existing = loadHistory().filter((x) => x.id !== snap.id);
  const next = [snap, ...existing].slice(0, MAX_HISTORY_ITEMS);

  if (writeHistoryList(next)) {
    return { list: next, strippedCustom: false };
  }

  // Fallback jika kuota localStorage penuh (mis. file SHP/GeoJSON besar):
  // simpan tanpa customLayers agar pengaturan layout, wilayah, AOI, dan gambar tetap aman.
  const trimmedSnap: ProjectSnapshot = {
    ...snap,
    data: { ...snap.data, customLayers: [] },
  };
  const nextTrimmed = [trimmedSnap, ...existing].slice(0, MAX_HISTORY_ITEMS);
  if (writeHistoryList(nextTrimmed)) {
    return { list: nextTrimmed, strippedCustom: snap.data.customLayers.length > 0 };
  }

  // Fallback terakhir: simpan hanya proyek aktif saat ini
  const single = [trimmedSnap];
  writeHistoryList(single);
  return { list: single, strippedCustom: snap.data.customLayers.length > 0 };
}

export function deleteProjectSnapshot(id: string): ProjectSnapshot[] {
  const next = loadHistory().filter((x) => x.id !== id);
  writeHistoryList(next);
  if (getActiveProjectId() === id) setActiveProjectId(null);
  return next;
}

export function clearAllHistory(): ProjectSnapshot[] {
  try {
    localStorage.removeItem(STORAGE_LIST_KEY);
    localStorage.removeItem(STORAGE_ACTIVE_KEY);
  } catch { }
  return [];
}

export function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Baru saja';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} jam lalu`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay} hari lalu`;
  try {
    return new Date(ts).toLocaleDateString('id-ID', {
      day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  } catch {
    return '';
  }
}
