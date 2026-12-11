import { type CustomLayerItem, buildCategories } from '../customLayers';
import { ACCEPT_ATTR } from '../geoFormats';
import { ColorField, Icon, RangeField, Section, Toggle } from './UiPrimitives';

interface Props {
  step: number;
  open: boolean;
  onToggle: () => void;
  layers: CustomLayerItem[];
  editingId: string | null;
  setEditingId: (id: string | null) => void;
  busy: boolean;
  err: string;
  warn: string;
  onUpload: (files: FileList | null) => void;
  onPatch: (id: string, patch: Partial<CustomLayerItem>) => void;
  onRemove: (id: string) => void;
  onMove: (id: string, dir: -1 | 1) => void;
  onZoom: (layer: CustomLayerItem) => void;
}

export function CustomLayersSection({
  step, open, onToggle, layers, editingId, setEditingId,
  busy, err, warn, onUpload, onPatch, onRemove, onMove, onZoom,
}: Props) {
  return (
    <Section
      step={step}
      title="Layer data peta"
      open={open}
      onToggle={onToggle}
      badge={layers.length > 0 ? <span className="gl-badge">{layers.length} layer</span> : undefined}
    >
      <label className="gl-btn gl-btn--primary gl-btn--block" style={{ cursor: busy ? 'wait' : 'pointer' }}>
        <Icon name="plus" size={15} /> {busy ? 'Memproses file...' : 'Tambah layer data peta'}
        <input
          type="file"
          accept={ACCEPT_ATTR}
          multiple
          disabled={busy}
          style={{ display: 'none' }}
          onChange={(e) => { onUpload(e.target.files); e.target.value = ''; }}
        />
      </label>
      <div className="gl-note">
        Mendukung Shapefile (<code>.zip</code>), <code>.geojson</code>, <code>.kml</code>/<code>.kmz</code>, <code>.gpx</code>, <code>.gpkg</code>, dan <code>.csv</code> titik (kolom lat/lon). Proyeksi UTM dari .prj, GeoPackage, atau GeoJSON dikonversi otomatis ke WGS84. Bisa dipakai sebagai peta utama maupun layer analisa di atas batas desa.
      </div>
      {err && <div className="gl-note gl-note--err">{err}</div>}
      {warn && <div className="gl-note gl-note--warn">{warn}</div>}

      {layers.length > 0 && (
        <div className="gl-aoi-list">
          {layers.map((lyr, idx) => {
            const isOpen = editingId === lyr.id;
            return (
              <div key={lyr.id} className={`gl-aoi ${isOpen ? 'is-open' : ''}`}>
                <div className="gl-aoi__head">
                  <button type="button" className="gl-aoi__toggle" onClick={() => setEditingId(isOpen ? null : lyr.id)} aria-expanded={isOpen}>
                    <span className="gl-aoi__chip" style={{ background: lyr.visible ? lyr.fillColor : '#cbd5e1', width: 22, height: 22 }} />
                    <span className="gl-aoi__name">
                      {lyr.name} <small style={{ fontWeight: 400, color: '#64748b' }}>({lyr.featureCount})</small>
                    </span>
                  </button>
                  <button type="button" className="gl-iconbtn" title={lyr.visible ? 'Sembunyikan' : 'Tampilkan'} onClick={() => onPatch(lyr.id, { visible: !lyr.visible })}>
                    <Icon name={lyr.visible ? 'check' : 'x'} size={14} />
                  </button>
                  <button type="button" className="gl-iconbtn" title="Zoom ke layer" onClick={() => onZoom(lyr)}>
                    <Icon name="pin" size={14} />
                  </button>
                  <button type="button" className="gl-iconbtn gl-iconbtn--danger" title="Hapus layer" onClick={() => onRemove(lyr.id)}>
                    <Icon name="trash" size={14} />
                  </button>
                </div>

                {isOpen && (
                  <div className="gl-aoi__body">
                    {(lyr.sourceFormat || (lyr.sourceNotes && lyr.sourceNotes.length > 0)) && (
                      <div className="gl-note">
                        {lyr.sourceFormat && <strong>{lyr.sourceFormat}</strong>}
                        {(lyr.sourceNotes || []).map((n, i) => <div key={i}>{n}</div>)}
                      </div>
                    )}
                    <label className="gl-field">
                      <span className="gl-label">Nama layer (di legenda)</span>
                      <input type="text" className="gl-input" value={lyr.name} onChange={(e) => onPatch(lyr.id, { name: e.target.value })} />
                    </label>

                    <div className="gl-row">
                      <button type="button" className="gl-btn gl-btn--sm" disabled={idx === 0} onClick={() => onMove(lyr.id, -1)}>Naikkan urutan</button>
                      <button type="button" className="gl-btn gl-btn--sm" disabled={idx === layers.length - 1} onClick={() => onMove(lyr.id, 1)}>Turunkan urutan</button>
                    </div>

                    <Toggle label="Tampilkan di legenda" checked={lyr.showInLegend} onChange={(v) => onPatch(lyr.id, { showInLegend: v })} />

                    {lyr.fields.length > 0 && (
                      <div className="gl-field">
                        <span className="gl-label">Mode simbologi</span>
                        <div className="gl-tone">
                          <button type="button" className={lyr.styleMode === 'single' ? 'is-on' : ''} onClick={() => onPatch(lyr.id, { styleMode: 'single' })}>
                            Satu warna
                          </button>
                          <button
                            type="button"
                            className={lyr.styleMode === 'categorized' ? 'is-on' : ''}
                            onClick={() => {
                              const field = lyr.categoryField || lyr.fields[0];
                              const cats = lyr.categories.length > 0 ? lyr.categories : buildCategories(lyr.geojson, field);
                              onPatch(lyr.id, { styleMode: 'categorized', categoryField: field, categories: cats });
                            }}
                          >
                            Kategori atribut
                          </button>
                        </div>
                      </div>
                    )}

                    {lyr.styleMode === 'single' ? (
                      <div className="gl-row">
                        <ColorField
                          label={lyr.geomKind === 'line' ? 'Warna garis' : 'Warna isi'}
                          value={lyr.geomKind === 'line' ? lyr.strokeColor : lyr.fillColor}
                          onChange={(c) => onPatch(lyr.id, lyr.geomKind === 'line' ? { strokeColor: c, fillColor: c } : { fillColor: c })}
                        />
                        {lyr.geomKind !== 'line' && (
                          <ColorField label="Warna garis" value={lyr.strokeColor} onChange={(c) => onPatch(lyr.id, { strokeColor: c })} />
                        )}
                      </div>
                    ) : (
                      <>
                        <label className="gl-field">
                          <span className="gl-label">Kolom kategori</span>
                          <select
                            className="gl-input"
                            value={lyr.categoryField}
                            onChange={(e) => onPatch(lyr.id, { categoryField: e.target.value, categories: buildCategories(lyr.geojson, e.target.value) })}
                          >
                            {lyr.fields.map((f) => <option key={f} value={f}>{f}</option>)}
                          </select>
                        </label>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 170, overflowY: 'auto' }}>
                          {lyr.categories.map((cat, ci) => (
                            <div key={cat.value} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                              <input
                                type="color"
                                value={cat.color}
                                aria-label={`Warna ${cat.value}`}
                                onChange={(e) => onPatch(lyr.id, { categories: lyr.categories.map((c, j) => (j === ci ? { ...c, color: e.target.value } : c)) })}
                                style={{ width: 26, height: 22, padding: 0, border: '1px solid #cbd5e1', borderRadius: 4, cursor: 'pointer' }}
                              />
                              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cat.value}</span>
                              <span style={{ color: '#64748b', fontSize: 11 }}>{cat.count}</span>
                            </div>
                          ))}
                        </div>
                      </>
                    )}

                    <RangeField label="Opasitas" value={lyr.fillOpacity} min={0.1} max={1} step={0.05} display={`${Math.round(lyr.fillOpacity * 100)}%`} onChange={(v) => onPatch(lyr.id, { fillOpacity: v })} />
                    {lyr.geomKind === 'point' ? (
                      <RangeField label="Ukuran titik" value={lyr.pointRadius} min={2} max={16} step={1} display={`${lyr.pointRadius} px`} onChange={(v) => onPatch(lyr.id, { pointRadius: v })} />
                    ) : (
                      <RangeField label="Tebal garis" value={lyr.strokeWidth} min={0.5} max={8} step={0.5} display={`${lyr.strokeWidth} px`} onChange={(v) => onPatch(lyr.id, { strokeWidth: v })} />
                    )}

                    {lyr.fields.length > 0 && (
                      <label className="gl-field">
                        <span className="gl-label">Label teks dari atribut (opsional)</span>
                        <select className="gl-input" value={lyr.labelField} onChange={(e) => onPatch(lyr.id, { labelField: e.target.value })}>
                          <option value="">(Tanpa label)</option>
                          {lyr.fields.map((f) => <option key={f} value={f}>{f}</option>)}
                        </select>
                      </label>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Section>
  );
}
