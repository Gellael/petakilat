import * as maplibregl from 'maplibre-gl';
import {
  GEE_LAYERS,
  SHEET_H,
  SHEET_W,
  addGeeLayer,
  geeLayerId,
  swapBasemap,
} from './mapConfig';

export const ensureScript = (globalName: string, src: string): Promise<boolean> =>
  new Promise((resolve) => {
    if ((window as any)[globalName]) return resolve(true);
    const el = document.createElement('script');
    el.src = src;
    el.async = true;
    el.onload = () => resolve(!!(window as any)[globalName]);
    el.onerror = () => resolve(false);
    document.head.appendChild(el);
  });

export const EXPORT_DPI_OPTIONS: { dpi: number; label: string }[] = [
  { dpi: 150, label: '150 dpi - ringan, untuk layar / WhatsApp' },
  { dpi: 300, label: '300 dpi - standar cetak (disarankan)' },
  { dpi: 600, label: '600 dpi - sangat tajam (berat)' },
];

const A4_LONG_INCH = 297 / 25.4;
const dpiToPixelRatio = (dpi: number, w: number, h: number) => Math.min(8, dpi / (Math.max(w, h) / A4_LONG_INCH));

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

const crc32 = (buf: Uint8Array) => {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

export const canvasToPngBlob = (canvas: HTMLCanvasElement, dpi: number): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob(async (b) => {
      if (!b) return reject(new Error('Gagal membuat berkas PNG (gambar terlalu besar untuk browser).'));
      try {
        const buf = new Uint8Array(await b.arrayBuffer());
        const ppm = Math.round(dpi / 0.0254);
        const chunk = new Uint8Array(21);
        const dv = new DataView(chunk.buffer);
        dv.setUint32(0, 9);
        chunk.set([0x70, 0x48, 0x59, 0x73], 4);
        dv.setUint32(8, ppm);
        dv.setUint32(12, ppm);
        chunk[16] = 1;
        dv.setUint32(17, crc32(chunk.subarray(4, 17)));
        const out = new Uint8Array(buf.length + 21);
        out.set(buf.subarray(0, 33), 0);
        out.set(chunk, 33);
        out.set(buf.subarray(33), 54);
        resolve(new Blob([out], { type: 'image/png' }));
      } catch {
        resolve(b);
      }
    }, 'image/png');
  });

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

const waitMapIdle = (map: maplibregl.Map | null, timeoutMs = 25000): Promise<void> =>
  new Promise((resolve) => {
    if (!map) return resolve();
    let finished = false;
    let stable = 0;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      clearInterval(poll);
      resolve();
    };
    const timer = setTimeout(finish, timeoutMs);
    const poll = setInterval(() => {
      const ready = map.loaded() && map.areTilesLoaded() && !map.isMoving();
      stable = ready ? stable + 1 : 0;
      if (stable >= 3) finish();
    }, 200);
    map.triggerRepaint();
  });

const MAP_EXPORT_MAX_RATIO = 8;
const EXPORT_MAX_TILE_ZOOM = 18;
const EXPORT_MAX_CANVAS_PX = 8192;

interface ExportMapJob {
  map: maplibregl.Map | null;
  basemapKey: string;
  geeUrls?: Record<string, string>;
  geeOpacity?: number;
}

const prepareMapsForExport = async (jobs: ExportMapJob[], sheetPr: number) => {
  const live = jobs.filter((j): j is ExportMapJob & { map: maplibregl.Map } => !!j.map);
  const maxCss = Math.max(1, ...live.map((j) => Math.max(j.map.getContainer().clientWidth, j.map.getContainer().clientHeight)));
  const ratio = Math.max(1, Math.min(MAP_EXPORT_MAX_RATIO, sheetPr, EXPORT_MAX_CANVAS_PX / maxCss));
  const factor = ratio > 4 ? 8 : ratio > 2 ? 4 : ratio > 1 ? 2 : 1;
  const tileSize = 256 / factor;
  const cap = factor > 1 ? EXPORT_MAX_TILE_ZOOM : undefined;
  const restores: Array<() => void> = [];

  for (const j of live) {
    const map = j.map;
    const mm = map as any;
    const prev = typeof mm.getPixelRatio === 'function' ? mm.getPixelRatio() : window.devicePixelRatio || 1;
    try {
      mm.setPixelRatio(ratio);
      restores.push(() => { try { mm.setPixelRatio(prev); } catch { } });
    } catch { }

    if (factor > 1) {
      swapBasemap(map, j.basemapKey, tileSize, cap);
      const activeGee = GEE_LAYERS.filter((l) => j.geeUrls?.[l.key] && map.getLayer(geeLayerId(l.key)));
      activeGee.forEach((l) => addGeeLayer(map, l.key, j.geeUrls![l.key], j.geeOpacity ?? 0.8, tileSize));
      restores.push(() => {
        swapBasemap(map, j.basemapKey);
        activeGee.forEach((l) => {
          try { addGeeLayer(map, l.key, j.geeUrls![l.key], j.geeOpacity ?? 0.8, 256); } catch { }
        });
      });
    }
  }

  await sleep(400);
  await Promise.all(live.map((j) => waitMapIdle(j.map)));
  return { restore: () => restores.reverse().forEach((fn) => fn()) };
};

const captureMapCanvas = (map: maplibregl.Map | null): Promise<string> =>
  new Promise((resolve) => {
    if (!map) return resolve('');
    let done = false;
    const grab = () => {
      if (done) return;
      done = true;
      try { resolve(map.getCanvas().toDataURL('image/png')); } catch { resolve(''); }
    };
    map.once('render', grab);
    map.triggerRepaint();
    setTimeout(grab, 1500);
  });

const overlayMapSnapshot = async (selector: string, url: string): Promise<() => void> => {
  if (!url) return () => { };
  const container = document.querySelector(selector) as HTMLElement | null;
  if (!container) return () => { };
  const glCanvas = container.querySelector('canvas.maplibregl-canvas') as HTMLCanvasElement | null;
  const img = document.createElement('img');
  img.setAttribute('data-export-snapshot', 'true');
  img.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;object-fit:fill;display:block;pointer-events:none;';
  img.src = url;
  try { await img.decode(); } catch { }
  if (glCanvas && glCanvas.parentNode) glCanvas.parentNode.insertBefore(img, glCanvas);
  else container.insertBefore(img, container.firstChild);
  const prevVisibility = glCanvas ? glCanvas.style.visibility : '';
  if (glCanvas) glCanvas.style.visibility = 'hidden';
  return () => {
    img.remove();
    if (glCanvas) glCanvas.style.visibility = prevVisibility;
  };
};

export async function renderSheetCanvas(opts: {
  sheet: HTMLDivElement | null;
  scaler: HTMLDivElement | null;
  mainMap: maplibregl.Map | null;
  insetMap: maplibregl.Map | null;
  inset2Map?: maplibregl.Map | null;
  basemapKey: string;
  insetKey: string;
  geeUrls: Record<string, string>;
  geeOpacity: number;
  dpi?: number;
  sheetW?: number;
  sheetH?: number;
}): Promise<HTMLCanvasElement | null> {
  const dpi = opts.dpi ?? 300;
  const w = opts.sheetW ?? SHEET_W;
  const h = opts.sheetH ?? SHEET_H;
  const sheetPr = dpiToPixelRatio(dpi, w, h);
  if (!opts.sheet) return null;

  const ok = await ensureScript('html2canvas', 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
  if (!ok) {
    alert('Library html2canvas gagal dimuat. Periksa koneksi internet lalu coba lagi.');
    return null;
  }

  const prep = await prepareMapsForExport(
    [
      { map: opts.mainMap, basemapKey: opts.basemapKey, geeUrls: opts.geeUrls, geeOpacity: opts.geeOpacity },
      { map: opts.insetMap, basemapKey: opts.insetKey },
      { map: opts.inset2Map ?? null, basemapKey: opts.insetKey },
    ],
    sheetPr
  );

  let mainUrl = '';
  let insetUrl = '';
  let inset2Url = '';
  try {
    [mainUrl, insetUrl, inset2Url] = await Promise.all([
      captureMapCanvas(opts.mainMap),
      captureMapCanvas(opts.insetMap),
      captureMapCanvas(opts.inset2Map ?? null),
    ]);
  } finally {
    prep.restore();
  }

  const cleanups: Array<() => void> = [];
  const hide = Array.from(opts.sheet.querySelectorAll('.maplibregl-ctrl-group, .maplibregl-ctrl-attrib, [data-export-hide]')) as HTMLElement[];
  hide.forEach((el) => {
    const prev = el.style.display;
    el.style.display = 'none';
    cleanups.push(() => { el.style.display = prev; });
  });

  if (opts.scaler) {
    const prev = opts.scaler.style.transform;
    opts.scaler.style.transform = 'none';
    cleanups.push(() => { opts.scaler!.style.transform = prev; });
  }

  try {
    cleanups.push(await overlayMapSnapshot('[data-map-container="true"]', mainUrl));
    cleanups.push(await overlayMapSnapshot('[data-inset-container="true"]', insetUrl));
    if (inset2Url) cleanups.push(await overlayMapSnapshot('[data-inset2-container="true"]', inset2Url));
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    try { await (document as any).fonts?.ready; } catch { }
    await sleep(80);

    let canvas: HTMLCanvasElement | null = null;
    const h2iOk = await ensureScript('htmlToImage', 'https://cdnjs.cloudflare.com/ajax/libs/html-to-image/1.11.11/html-to-image.min.js');
    if (h2iOk) {
      try {
        const h2iOpts = {
          pixelRatio: sheetPr, backgroundColor: '#ffffff', cacheBust: false, skipFonts: true,
          width: w, height: h, style: { transform: 'none', margin: '0' },
        };
        await (window as any).htmlToImage.toCanvas(opts.sheet, h2iOpts);
        canvas = await (window as any).htmlToImage.toCanvas(opts.sheet, h2iOpts);
      } catch (err) {
        console.warn('html-to-image gagal, beralih ke html2canvas:', err);
        canvas = null;
      }
    }

    if (!canvas) {
      canvas = await (window as any).html2canvas(opts.sheet, {
        useCORS: true, allowTaint: false, scale: sheetPr, logging: false,
        backgroundColor: '#ffffff', width: w, height: h,
        windowWidth: Math.max(w, window.innerWidth),
        windowHeight: Math.max(h, window.innerHeight),
        scrollX: 0, scrollY: 0,
        onclone: (doc: Document) => {
          const st = doc.createElement('style');
          st.textContent = '* { -webkit-font-smoothing: auto !important; font-kerning: none !important; font-variant-ligatures: none !important; text-rendering: geometricPrecision !important; font-synthesis: none !important; }';
          doc.head.appendChild(st);
        },
      });
    }
    return canvas;
  } finally {
    cleanups.reverse().forEach((fn) => fn());
  }
}
