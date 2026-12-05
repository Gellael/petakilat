import { useState } from 'react';
import { AOI_ICONS, AOI_PACKS, type AoiItem, type GeosianaPack, LINE_TONES, hasBend, readIconFile, resolveAoiIcon, toneOf } from '../mapConfig';
import { AoiGlyph, ColorField, Icon, LegendSymbol, Section, Toggle } from './UiPrimitives';

interface Props {
  step: number;
  locked: boolean;
  open: boolean;
  onToggle: () => void;
  aoiList: AoiItem[];
  isAddingAoi: boolean;
  selectedAoiId: string | null;
  setSelectedAoiId: (id: string | null) => void;
  onToggleAddAoi: () => void;
  onPatchAoi: (id: string, patch: Partial<AoiItem>) => void;
  onRemoveAoi: (id: string) => void;
}

export function AoiSection({
  step, locked, open, onToggle, aoiList, isAddingAoi,
  selectedAoiId, setSelectedAoiId, onToggleAddAoi, onPatchAoi, onRemoveAoi,
}: Props) {
  const [packTab, setPackTab] = useState<GeosianaPack>('default');
  const shownIcons = AOI_ICONS.filter((ic) => ic.pack === packTab);
  return (
    <Section step={step} locked={locked} title="Titik AOI dan foto" open={open} onToggle={onToggle} badge={<span className="gl-badge">{aoiList.length} titik</span>}>
      <button type="button" className={`gl-btn gl-btn--block ${isAddingAoi ? 'gl-btn--danger' : 'gl-btn--primary'}`} onClick={onToggleAddAoi}>
        {isAddingAoi ? <><Icon name="x" size={16} /> Batalkan tambah titik</> : <><Icon name="plus" size={16} /> Tambah titik AOI</>}
      </button>

      {isAddingAoi && <div className="gl-note gl-note--warn">Mode tambah aktif. Klik lokasi mana saja di peta untuk menaruh titik.</div>}
      {aoiList.length === 0 && !isAddingAoi && (
        <div className="gl-note">Belum ada titik. Tekan tombol di atas, lalu klik peta untuk menaruh titik dan menambahkan foto.</div>
      )}

      <div className="gl-aoi-list">
        {aoiList.map((aoi, index) => {
          const isOpen = selectedAoiId === aoi.id;
          const cap = (aoi.imageCaption || '').trim() || aoi.title;
          return (
            <div key={aoi.id} className={`gl-aoi ${isOpen ? 'is-open' : ''}`}>
              <div className="gl-aoi__head">
                <button type="button" className="gl-aoi__toggle" onClick={() => setSelectedAoiId(isOpen ? null : aoi.id)} aria-expanded={isOpen}>
                  <span className="gl-aoi__chip" style={{ background: aoi.color }}><AoiGlyph icon={aoi.icon} size={16} strokeWidth={2.2} /></span>
                  <span className="gl-aoi__name">{aoi.title || `Titik ${index + 1}`}</span>
                  {aoi.imageUrl && <span className="gl-badge">Foto</span>}
                </button>
                <button type="button" className="gl-iconbtn gl-iconbtn--danger" aria-label={`Hapus ${aoi.title || 'titik'}`} title="Hapus titik" onClick={() => onRemoveAoi(aoi.id)}>
                  <Icon name="trash" size={16} />
                </button>
              </div>

              {isOpen && (
                <div className="gl-aoi__body">
                  <label className="gl-field">
                    <span className="gl-label">Nama titik</span>
                    <input type="text" className="gl-input" value={aoi.title} onChange={(e) => onPatchAoi(aoi.id, { title: e.target.value })} />
                  </label>

                  <div className="gl-field">
                    <span className="gl-label">Ikon Geosiana ({shownIcons.length})</span>
                    <div className="gl-packtabs" role="tablist" aria-label="Kategori ikon">
                      {AOI_PACKS.map((p) => (
                        <button key={p.key} type="button" role="tab" aria-selected={packTab === p.key} className={packTab === p.key ? 'is-on' : ''} onClick={() => setPackTab(p.key)}>
                          {p.label}
                        </button>
                      ))}
                    </div>
                    <div className="gl-icons">
                      {shownIcons.map((ic) => {
                        const on = !aoi.iconImageUrl && resolveAoiIcon(aoi.icon).id === ic.id;
                        return (
                          <button
                            key={ic.id} type="button" title={ic.label} aria-label={ic.label} aria-pressed={on}
                            className={on ? 'is-on' : ''}
                            style={on ? { borderColor: aoi.color, background: `${aoi.color}18`, color: aoi.color } : undefined}
                            onClick={() => onPatchAoi(aoi.id, { icon: ic.id, iconImageUrl: '' })}
                          >
                            <AoiGlyph icon={ic.id} size={20} />
                          </button>
                        );
                      })}
                      <label className={`gl-icons__up ${aoi.iconImageUrl ? 'is-on' : ''}`} title={aoi.iconImageUrl ? 'Ganti gambar ikon' : 'Unggah gambar ikon sendiri'}>
                        {aoi.iconImageUrl ? <img src={aoi.iconImageUrl} alt="Ikon unggahan" /> : <Icon name="upload" size={18} />}
                        <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) readIconFile(f, (url) => onPatchAoi(aoi.id, { iconImageUrl: url })); }} />
                      </label>
                    </div>
                    {aoi.iconImageUrl && (
                      <button type="button" className="gl-btn gl-legrow__up" onClick={() => onPatchAoi(aoi.id, { iconImageUrl: '' })}>
                        <Icon name="trash" size={14} /> Hapus gambar ikon
                      </button>
                    )}
                    <div className="gl-note">Kotak paling akhir untuk mengunggah gambar sendiri. Gambar itu dipakai sebagai pin di peta sekaligus simbol di legenda.</div>
                  </div>

                  <div className="gl-row">
                    <ColorField label="Warna" value={aoi.color} onChange={(c) => onPatchAoi(aoi.id, { color: c })} />
                    <div className="gl-field">
                      <span className="gl-label">Koordinat</span>
                      <div className="gl-coords">{aoi.lng.toFixed(5)}, {aoi.lat.toFixed(5)}</div>
                    </div>
                  </div>

                  <div className="gl-divider" />
                  <div className="gl-subhead">Legenda</div>
                  <Toggle label="Tampilkan titik ini di legenda" checked={aoi.showInLegend} onChange={(v) => onPatchAoi(aoi.id, { showInLegend: v })} />
                  {aoi.showInLegend && (
                    <>
                      <label className="gl-field">
                        <span className="gl-label">Nama di legenda</span>
                        <input type="text" className="gl-input" placeholder={aoi.title || 'Nama titik'} value={aoi.legendLabel} onChange={(e) => onPatchAoi(aoi.id, { legendLabel: e.target.value })} />
                      </label>
                      <div className="gl-legrow">
                        <span className="gl-legrow__sym"><LegendSymbol aoi={aoi} size={22} /></span>
                        <div className="gl-note" style={{ flex: 1 }}>Simbol legenda sama dengan pin di peta. Tanpa nama khusus, legenda memakai nama titik.</div>
                      </div>
                    </>
                  )}

                  <div className="gl-divider" />
                  {!aoi.imageUrl && (
                    <label className="gl-upload">
                      <Icon name="upload" size={20} />
                      <span>Unggah foto lapangan</span>
                      <input type="file" accept="image/*" onChange={(e) => {
                        const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
                        const r = new FileReader(); r.onload = (ev) => onPatchAoi(aoi.id, { imageUrl: ev.target?.result as string, showCallout: true }); r.readAsDataURL(f);
                      }} />
                    </label>
                  )}

                  <label className="gl-field">
                    <span className="gl-label">Keterangan foto</span>
                    <textarea className="gl-textarea" rows={2} placeholder="Contoh: Pantai Panjang saat matahari terbenam" value={aoi.imageCaption} onChange={(e) => onPatchAoi(aoi.id, { imageCaption: e.target.value, showCallout: true })} />
                  </label>

                  {(aoi.imageUrl || aoi.imageCaption) && (
                    <div className="gl-field">
                      <span className="gl-label">Pratinjau kartu di peta</span>
                      <div className="gl-cardprev" style={{ background: LINE_TONES[toneOf(aoi)].main, outline: '1px solid #cbd5e1' }}>
                        {aoi.imageUrl && <img src={aoi.imageUrl} alt="Pratinjau foto" />}
                        {aoi.imageUrl && (
                          <button type="button" className="gl-cardprev__x" aria-label="Hapus foto" title="Hapus foto" onClick={() => onPatchAoi(aoi.id, { imageUrl: '' })}>
                            <Icon name="x" size={14} />
                          </button>
                        )}
                        <div className={`gl-cardprev__cap ${aoi.imageUrl ? '' : 'gl-cardprev__cap--solo'}`}>{cap}</div>
                      </div>
                    </div>
                  )}

                  <Toggle label="Tampilkan foto dan garis penunjuk" checked={aoi.showCallout} onChange={(v) => onPatchAoi(aoi.id, { showCallout: v })} />
                  {aoi.showCallout && (
                    <>
                      <div className="gl-field">
                        <span className="gl-label">Warna garis dan bingkai foto</span>
                        <div className="gl-tone">
                          {(['white', 'black'] as const).map((t) => (
                            <button key={t} type="button" className={toneOf(aoi) === t ? 'is-on' : ''} aria-pressed={toneOf(aoi) === t} onClick={() => onPatchAoi(aoi.id, { lineTone: t })}>
                              <i style={{ background: t === 'white' ? '#fff' : '#0f172a' }} /> {t === 'white' ? 'Putih' : 'Hitam'}
                            </button>
                          ))}
                        </div>
                      </div>
                      {hasBend(aoi) && (
                        <button type="button" className="gl-btn gl-legrow__up" onClick={() => onPatchAoi(aoi.id, { bendLng: null, bendLat: null })}>
                          <Icon name="rotate" size={14} /> Luruskan garis
                        </button>
                      )}
                    </>
                  )}
                  <div className="gl-note">Keterangan tampil di kotak putih di bawah foto. Kosongkan untuk memakai nama titik. Geser pin atau kartu foto untuk memindahkannya. Bila garis bertabrakan dengan garis lain, geser titik kecil di tengah garis untuk membelokkannya; klik dua kali titik itu untuk meluruskan lagi.</div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Section>
  );
}
