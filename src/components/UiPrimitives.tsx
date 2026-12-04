import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { type AoiItem, type CompassStyle, aoiGlyphSvg } from '../mapConfig';

const ICON_PATHS: Record<string, ReactNode> = {
  chevron: <polyline points="6 9 12 15 18 9" />,
  map: <><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" /><line x1="9" y1="3" x2="9" y2="18" /><line x1="15" y1="6" x2="15" y2="21" /></>,
  layers: <><polygon points="12 2 2 7 12 12 22 7 12 2" /><polyline points="2 17 12 22 22 17" /><polyline points="2 12 12 17 22 12" /></>,
  pin: <><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z" /><circle cx="12" cy="10" r="3" /></>,
  file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></>,
  image: <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></>,
  trash: <><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></>,
  x: <><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></>,
  sliders: <><line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" /><line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" /><line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" /><line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" /></>,
  plus: <><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>,
  'arrow-left': <><line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" /></>,
  rotate: <><polyline points="1 4 1 10 7 10" /><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" /></>,
  search: <><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></>,
  database: <><ellipse cx="12" cy="5" rx="9" ry="3" /><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" /><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" /></>,
  bolt: <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />,
  globe: <><circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></>,
  printer: <><polyline points="6 9 6 2 18 2 18 9" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect x="6" y="14" width="12" height="8" /></>,
  crosshair: <><circle cx="12" cy="12" r="10" /><line x1="22" y1="12" x2="18" y2="12" /><line x1="6" y1="12" x2="2" y2="12" /><line x1="12" y1="6" x2="12" y2="2" /><line x1="12" y1="22" x2="12" y2="18" /></>,
  menu: <><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="18" x2="21" y2="18" /></>,
  upload: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></>,
  check: <polyline points="20 6 9 17 4 12" />,
  compass: <><circle cx="12" cy="12" r="10" /><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" /></>,
};

export const Icon = ({ name, size = 16 }: { name: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {ICON_PATHS[name]}
  </svg>
);

export const AoiGlyph = ({ icon, size = 18, strokeWidth = 2 }: { icon?: string; size?: number; strokeWidth?: number }) => (
  <span style={{ display: 'inline-flex', lineHeight: 0 }} dangerouslySetInnerHTML={{ __html: aoiGlyphSvg(icon, size, strokeWidth) }} />
);

export const LegendSymbol = ({ aoi, size = 16 }: { aoi: AoiItem; size?: number }) => (
  <span
    style={{
      width: size, height: size, borderRadius: '50%',
      background: aoi.iconImageUrl ? '#fff' : aoi.color,
      border: `${Math.max(1.5, size * 0.08)}px solid #fff`,
      boxShadow: '0 0 0 1px #94a3b8, 0 1px 3px rgba(0,0,0,.35)',
      boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center',
      overflow: 'hidden', color: '#fff', lineHeight: 1,
    }}
  >
    {aoi.iconImageUrl ? (
      <img src={aoi.iconImageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
    ) : (
      <AoiGlyph icon={aoi.icon} size={Math.round(size * 0.62)} strokeWidth={size < 24 ? 2.6 : 2.2} />
    )}
  </span>
);

export const Section = ({ step, title, badge, open, onToggle, children, locked }: {
  step: number; title: string; badge?: ReactNode; open: boolean; onToggle: () => void; children: ReactNode; locked?: boolean;
}) => {
  const isOpen = open && !locked;
  return (
    <section className={`gl-sec ${isOpen ? 'is-open' : ''}`} aria-disabled={locked || undefined}>
      <button
        type="button" className="gl-sec__head"
        onClick={() => { if (!locked) onToggle(); }}
        aria-expanded={isOpen} disabled={locked}
        title={locked ? 'Pilih wilayah atau unggah file SHP/GeoJSON terlebih dahulu' : undefined}
        style={locked ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
      >
        <span className="gl-sec__step">{step}</span>
        <span className="gl-sec__title">{title}</span>
        {locked ? <span style={{ fontSize: 11, fontWeight: 600 }}>Pilih wilayah dahulu</span> : badge}
        <span className="gl-sec__chev"><Icon name="chevron" size={16} /></span>
      </button>
      {isOpen && <div className="gl-sec__body">{children}</div>}
    </section>
  );
};

export const Toggle = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <label className="gl-toggle">
    <span>{label}</span>
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <i aria-hidden="true" />
  </label>
);

export const ColorField = ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => (
  <label className="gl-field">
    <span className="gl-label">{label}</span>
    <span className="gl-color">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} />
      <span className="gl-color__sw" style={{ background: value }} />
      <code>{value.toUpperCase()}</code>
    </span>
  </label>
);

export const RangeField = ({ label, value, min, max, step, display, onChange }: {
  label: string; value: number; min: number; max: number; step: number; display: string; onChange: (v: number) => void;
}) => (
  <label className="gl-field">
    <span className="gl-label gl-label--row"><span>{label}</span><b>{display}</b></span>
    <input type="range" className="gl-range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
  </label>
);

export function SearchSelect({ label, value, options, placeholder, disabled, loading, onChange, onBeforeOpen }: {
  label: string; value: string; options: string[]; placeholder: string; disabled?: boolean;
  loading?: boolean; onChange: (v: string) => void; onBeforeOpen?: () => boolean | Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const filtered = options.filter((o) => o.toLowerCase().includes(q.toLowerCase()));
  const shown = filtered.slice(0, 200);
  const pick = (v: string) => { onChange(v); setOpen(false); setQ(''); };
  const toggle = async () => {
    if (!open && onBeforeOpen && !(await onBeforeOpen())) return;
    setOpen((o) => !o);
  };

  return (
    <div className="gl-field" ref={ref} aria-busy={loading || undefined}>
      <span className="gl-label">{label}</span>
      {loading ? (
        <Skel className="gl-skel--field" />
      ) : (
        <button type="button" className={`gl-select ${open ? 'is-open' : ''}`} disabled={disabled} onClick={toggle} aria-haspopup="listbox" aria-expanded={open}>
          <span className={value ? 'gl-select__val' : 'gl-select__ph'}>{value || placeholder}</span>
          <Icon name="chevron" size={16} />
        </button>
      )}
      {open && (
        <div className="gl-pop" role="listbox">
          <div className="gl-pop__search">
            <Icon name="search" size={14} />
            <input autoFocus placeholder="Ketik untuk mencari" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="gl-pop__list">
            {value && <button type="button" className="gl-pop__item gl-pop__item--clear" onClick={() => pick('')}>Kosongkan pilihan</button>}
            {shown.length === 0 && <div className="gl-pop__empty">Tidak ada hasil</div>}
            {shown.map((o) => (
              <button type="button" role="option" aria-selected={o === value} key={o} className={`gl-pop__item ${o === value ? 'is-on' : ''}`} onClick={() => pick(o)}>{o}</button>
            ))}
            {filtered.length > shown.length && <div className="gl-pop__empty">Menampilkan 200 dari {filtered.length}. Persempit pencarian.</div>}
          </div>
        </div>
      )}
    </div>
  );
}

export const Skel = ({ w, h, flex, className = '' }: { w?: number | string; h?: number | string; flex?: number; className?: string }) => (
  <span className={`gl-skel ${className}`} style={{ width: w, height: h, flex: flex !== undefined ? `${flex} 1 0` : undefined }} aria-hidden="true" />
);

export const SideSkeleton = () => (
  <div role="status" aria-label="Memuat panel pengaturan" style={{ display: 'contents' }}>
    <div className="gl-skelsec">
      <div className="gl-skelsec__head"><Skel w={24} h={24} className="gl-skel--circle" /><Skel h={14} flex={1} /></div>
      <Skel className="gl-skel--field" /><Skel className="gl-skel--field" /><Skel className="gl-skel--field" />
    </div>
    {[0, 1, 2, 3, 4].map((i) => (
      <div className="gl-skelsec" key={i}>
        <div className="gl-skelsec__head"><Skel w={24} h={24} className="gl-skel--circle" /><Skel h={14} flex={1} /></div>
      </div>
    ))}
  </div>
);

export const SheetSkeleton = ({ w, h }: { w: number; h: number }) => (
  <div className="gl-skelov" role="status" aria-label="Memuat peta">
    <div className="gl-skelsheet" style={{ width: w, height: h }}>
      <Skel h="100%" />
      <div className="gl-skelsheet__col">
        <Skel flex={1} /><Skel flex={1} /><Skel flex={2.2} /><Skel flex={1.6} /><Skel flex={1.8} />
      </div>
    </div>
  </div>
);

const escXml = (s: string) => s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' } as Record<string, string>)[c]);

export const previewWatermarkBg = (email: string): string => {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="150">` +
    `<g transform="rotate(-25 130 75)" font-family="Arial,sans-serif" font-weight="700" text-anchor="middle" fill="#000" fill-opacity="0.16">` +
    `<text x="130" y="58" font-size="16">PETAKILAT - PRATINJAU</text>` +
    `<text x="130" y="76" font-size="11">BELUM DIEKSPOR</text>` +
    `<text x="130" y="92" font-size="10">${escXml(email.slice(0, 40))}</text>` +
    `</g></svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
};

export const CompassRose = ({ variant, size = 38 }: { variant: CompassStyle; size?: number }) => {
  const f = 'Arial, Helvetica, sans-serif';
  if (variant === 'none') {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="34" fill="none" stroke="#94a3b8" strokeWidth="3" strokeDasharray="6,5" />
        <line x1="26" y1="74" x2="74" y2="26" stroke="#94a3b8" strokeWidth="3" />
      </svg>
    );
  }
  if (variant === 'bintang') {
    const cx = 50, cy = 56;
    const pts = Array.from({ length: 16 }, (_, i) => {
      const a = ((i * 22.5) - 90) * Math.PI / 180;
      const r = i % 2 === 1 ? 10 : (i % 4 === 0 ? 36 : 24);
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as [number, number];
    });
    const str = (arr: [number, number][]) => arr.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' ');
    return (
      <svg width={size} height={size} viewBox="0 0 100 100">
        <circle cx={cx} cy={cy} r="40" fill="none" stroke="#000" strokeWidth="1" />
        <polygon points={str(pts)} fill="#fff" stroke="#000" strokeWidth="1.2" strokeLinejoin="miter" />
        {[0, 4, 8, 12].map((i) => <polygon key={i} points={str([pts[i], pts[(i + 1) % 16], [cx, cy]])} fill="#000" />)}
        <polygon points={str([pts[0], pts[15], [cx, cy]])} fill="#fff" stroke="#000" strokeWidth="0.6" />
        <text x="50" y="12" fontSize="15" fontWeight="bold" textAnchor="middle" fill="#000" fontFamily={f}>U</text>
      </svg>
    );
  }
  if (variant === 'panah') {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100">
        <text x="50" y="17" fontSize="17" fontWeight="bold" textAnchor="middle" fill="#000" fontFamily={f}>U</text>
        <polygon points="50,24 33,90 50,74" fill="#000" stroke="#000" strokeWidth="1" strokeLinejoin="round" />
        <polygon points="50,24 67,90 50,74" fill="#fff" stroke="#000" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    );
  }
  if (variant === 'lingkaran') {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100">
        <circle cx="50" cy="54" r="40" fill="#fff" stroke="#000" strokeWidth="3" />
        <polygon points="50,22 36,76 50,66" fill="#000" stroke="#000" strokeWidth="1" strokeLinejoin="round" />
        <polygon points="50,22 64,76 50,66" fill="#fff" stroke="#000" strokeWidth="2" strokeLinejoin="round" />
        <text x="50" y="13" fontSize="15" fontWeight="bold" textAnchor="middle" fill="#000" fontFamily={f}>U</text>
      </svg>
    );
  }
  if (variant === 'minimal') {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100">
        <text x="50" y="26" fontSize="22" fontWeight="bold" textAnchor="middle" fill="#000" fontFamily={f}>N</text>
        <line x1="50" y1="92" x2="50" y2="40" stroke="#000" strokeWidth="5" />
        <polygon points="50,30 36,54 64,54" fill="#000" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="42" fill="none" stroke="#000" strokeWidth="1.5" />
      <circle cx="50" cy="50" r="38" fill="none" stroke="#000" strokeWidth="0.8" strokeDasharray="2,2" />
      <polygon points="50,14 45,50 50,45" fill="#000" /><polygon points="50,14 55,50 50,45" fill="#fff" stroke="#000" strokeWidth="0.5" />
      <polygon points="50,86 55,50 50,55" fill="#000" /><polygon points="50,86 45,50 50,55" fill="#fff" stroke="#000" strokeWidth="0.5" />
      <polygon points="86,50 50,55 55,50" fill="#000" /><polygon points="86,50 50,45 55,50" fill="#fff" stroke="#000" strokeWidth="0.5" />
      <polygon points="14,50 50,45 45,50" fill="#000" /><polygon points="14,50 50,55 45,50" fill="#fff" stroke="#000" strokeWidth="0.5" />
      <text x="50" y="10" fontSize="14" fontWeight="bold" textAnchor="middle" fill="#000" fontFamily={f}>U</text>
    </svg>
  );
};

export const Panel = ({ title, children, bodyStyle, style }: { title: string; children: ReactNode; bodyStyle?: CSSProperties; style?: CSSProperties }) => (
  <div style={{ border: '1.5px solid #000', backgroundColor: '#ffffff', display: 'flex', flexDirection: 'column', minWidth: 0, ...style }}>
    <div style={{ fontSize: '9px', fontWeight: 'bold', letterSpacing: '1px', textAlign: 'center', textTransform: 'uppercase', borderBottom: '1px solid #ccc', margin: '6px 6px 0', paddingBottom: '2px' }}>
      {title}
    </div>
    <div style={{ padding: '5px 6px 6px', flex: 1, minHeight: 0, ...bodyStyle }}>{children}</div>
  </div>
);
