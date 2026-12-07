import { useState } from 'react';
import { type DrawKind, type DrawnItem, drawnMetricText, parseCoordList } from '../geoDraw';
import { ColorField, Icon, RangeField, Section, Toggle } from './UiPrimitives';

interface Props {
  step: number;
  locked: boolean;
  open: boolean;
  onToggle: () => void;
  items: DrawnItem[];
  drawMode: DrawKind | null;
  draftCount: number;
  onStartDraw: (kind: DrawKind) => void;
  onUndoDraft: () => void;
  onFinishDraw: () => void;
  onCancelDraw: () => void;
  onAddFromCoords: (kind: DrawKind, coords: [number, number][], name: string) => void;
  onPatch: (id: string, patch: Partial<DrawnItem>) => void;
  onRemove: (id: string) => void;
  onZoom: (item: DrawnItem) => void;
}

export function DrawSection({
  step, locked, open, onToggle, items, drawMode, draftCount,
  onStartDraw, onUndoDraft, onFinishDraw, onCancelDraw,
  onAddFromCoords, onPatch, onRemove, onZoom,
}: Props) {
  const [editId, setEditId] = useState<string | null>(null);
  const [coordOpen, setCoordOpen] = useState(false);
  const [coordKind, setCoordKind] = useState<DrawKind>('polygon');
  const [coordOrder, setCoordOrder] = useState<'lnglat' | 'latlng'>('lnglat');
  const [coordName, setCoordName] = useState('');
  const [coordText, setCoordText] = useState('');
  const [coordErr, setCoordErr] = useState('');

  const submitCoords = () => {
    setCoordErr('');
    const pts = parseCoordList(coordText, coordOrder);
    const minPts = coordKind === 'line' ? 2 : 3;
    if (pts.length < minPts) {
      setCoordErr(`Minimal ${minPts} titik koordinat valid untuk ${coordKind === 'line' ? 'garis' : 'poligon'}.`);
      return;
    }
    onAddFromCoords(coordKind, pts, coordName.trim() || `${coordKind === 'line' ? 'Garis' : 'Poligon'} ${items.length + 1}`);
    setCoordName(''); setCoordText(''); setCoordOpen(false);
  };

  const minNeed = drawMode === 'line' ? 2 : 3;

  return (
    <Section step={step} locked={locked} title="Gambar garis & poligon" open={open} onToggle={onToggle} badge={<span className="gl-badge">{items.length} objek</span>}>
      {drawMode ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 10, border: '1.5px solid var(--brand)', borderRadius: 10, background: 'var(--brand-soft)' }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--brand-d)' }}>
            Menggambar {drawMode === 'line' ? 'Garis' : 'Poligon'} ({draftCount} titik)
          </div>
          <div className="gl-note">Klik peta untuk menambah titik. Klik ganda peta atau tekan Selesai (minimal {minNeed} titik).</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className="gl-btn gl-btn--sm" onClick={onUndoDraft} disabled={draftCount === 0}>Urungkan titik</button>
            <button type="button" className="gl-btn gl-btn--sm gl-btn--primary" onClick={onFinishDraw} disabled={draftCount < minNeed}>Selesai</button>
            <button type="button" className="gl-btn gl-btn--sm gl-btn--danger" onClick={onCancelDraw}>Batal</button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          <button type="button" className="gl-btn gl-btn--primary" onClick={() => onStartDraw('line')}>
            <Icon name="plus" size={15} /> Gambar Garis
          </button>
          <button type="button" className="gl-btn gl-btn--primary" onClick={() => onStartDraw('polygon')}>
            <Icon name="plus" size={15} /> Gambar Poligon
          </button>
        </div>
      )}

      <button type="button" className="gl-btn gl-btn--sm" style={{ alignSelf: 'flex-start' }} onClick={() => setCoordOpen((v) => !v)}>
        {coordOpen ? 'Tutup input koordinat' : 'Input dari daftar koordinat'}
      </button>

      {coordOpen && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 10, border: '1px solid var(--line)', borderRadius: 10, background: 'var(--paper)' }}>
          <div className="gl-row">
            <select className="gl-input" value={coordKind} onChange={(e) => setCoordKind(e.target.value as DrawKind)}>
              <option value="polygon">Poligon</option>
              <option value="line">Garis</option>
            </select>
            <select className="gl-input" value={coordOrder} onChange={(e) => setCoordOrder(e.target.value as 'lnglat' | 'latlng')}>
              <option value="lnglat">Urutan: Lon, Lat</option>
              <option value="latlng">Urutan: Lat, Lon</option>
            </select>
          </div>
          <input type="text" className="gl-input" placeholder="Nama objek (opsional)" value={coordName} onChange={(e) => setCoordName(e.target.value)} />
          <textarea
            className="gl-textarea" rows={4}
            placeholder={coordOrder === 'lnglat' ? '102.251, -3.792\n102.258, -3.795\n102.254, -3.801' : '-3.792, 102.251\n-3.795, 102.258\n-3.801, 102.254'}
            value={coordText} onChange={(e) => setCoordText(e.target.value)}
          />
          {coordErr && <div className="gl-note gl-note--err">{coordErr}</div>}
          <button type="button" className="gl-btn gl-btn--sm gl-btn--primary" onClick={submitCoords}>Buat di Peta</button>
        </div>
      )}

      <div className="gl-aoi-list">
        {items.map((it) => {
          const isOpen = editId === it.id;
          return (
            <div key={it.id} className={`gl-aoi ${isOpen ? 'is-open' : ''}`}>
              <div className="gl-aoi__head">
                <button type="button" className="gl-aoi__toggle" onClick={() => setEditId(isOpen ? null : it.id)} aria-expanded={isOpen}>
                  <span className="gl-aoi__chip" style={{ background: it.color, fontSize: 10, fontWeight: 700 }}>{it.kind === 'line' ? '╱' : '⬠'}</span>
                  <span className="gl-aoi__name">{it.name}</span>
                  <span className="gl-badge">{drawnMetricText(it)}</span>
                </button>
                <button type="button" className="gl-iconbtn" title="Zoom ke objek" onClick={() => onZoom(it)}>
                  <Icon name="crosshair" size={15} />
                </button>
                <button type="button" className="gl-iconbtn gl-iconbtn--danger" title="Hapus" onClick={() => onRemove(it.id)}>
                  <Icon name="trash" size={15} />
                </button>
              </div>
              {isOpen && (
                <div className="gl-aoi__body">
                  <label className="gl-field">
                    <span className="gl-label">Nama di legenda</span>
                    <input type="text" className="gl-input" value={it.name} onChange={(e) => onPatch(it.id, { name: e.target.value })} />
                  </label>
                  <div className="gl-row">
                    <ColorField label="Warna" value={it.color} onChange={(c) => onPatch(it.id, { color: c })} />
                    <RangeField label="Tebal garis" value={it.strokeWidth} min={1} max={8} step={0.5} display={`${it.strokeWidth} px`} onChange={(v) => onPatch(it.id, { strokeWidth: v })} />
                  </div>
                  {it.kind === 'polygon' && (
                    <RangeField label="Opasitas isi" value={it.fillOpacity} min={0.05} max={0.95} step={0.05} display={`${Math.round(it.fillOpacity * 100)}%`} onChange={(v) => onPatch(it.id, { fillOpacity: v })} />
                  )}
                  <Toggle label="Tampilkan di legenda" checked={it.showInLegend} onChange={(v) => onPatch(it.id, { showInLegend: v })} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Section>
  );
}
