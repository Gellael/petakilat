import { useState } from 'react';
import { AOI_ICONS, AOI_PACKS, type AoiItem, type GeosianaPack, LINE_TONES, hasBend, readIconFile, resolveAoiIcon, toneOf } from '../mapConfig';
import { parseExifGps } from '../geoDraw';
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
  onAddAoiAt: (lng: number, lat: number, opts?: { title?: string; imageUrl?: string }) => void;
  onPatchAoi: (id: string, patch: Partial<AoiItem>) => void;
  onRemoveAoi: (id: string) => void;
}

export function AoiSection({
  step, locked, open, onToggle, aoiList, isAddingAoi,
  selectedAoiId, setSelectedAoiId, onToggleAddAoi, onAddAoiAt, onPatchAoi, onRemoveAoi,
}: Props) {
  const [packTab, setPackTab] = useState<GeosianaPack>('default');
  const [coordOpen, setCoordOpen] = useState(false);
  const [inLng, setInLng] = useState('');
  const [inLat, setInLat] = useState('');
  const [geoMsg, setGeoMsg] = useState('');
  const [geoErr, setGeoErr] = useState(false);
  const [photoGps, setPhotoGps] = useState<Record<string, { lng: number; lat: number }>>({});
  const shownIcons = AOI_ICONS.filter((ic) => ic.pack === packTab);

  const handleGeotagUpload = async (file: File) => {
    setGeoMsg(''); setGeoErr(false);
    const gps = await parseExifGps(file);
    if (!gps) {
      setGeoErr(true);
      setGeoMsg(`Foto "${file.name}" tidak memiliki metadata GPS (EXIF). Aktifkan lokasi di kamera atau taruh titik secara manual.`);
      return;
    }
    const r = new FileReader();
    r.onload = (ev) => {
      const title = file.name.replace(/\.[^.]+$/, '');
      onAddAoiAt(gps.lng, gps.lat, { title, imageUrl: ev.target?.result as string });
      setGeoMsg(`Titik geotag "${title}" ditambahkan di ${gps.lng.toFixed(5)}, ${gps.lat.toFixed(5)}.`);
    };
    r.readAsDataURL(file);
  };

  const submitCoordPoint = () => {
    const lng = parseFloat(inLng.replace(',', '.')), lat = parseFloat(inLat.replace(',', '.'));
    if (!isFinite(lng) || !isFinite(lat) || Math.abs(lng) > 180 || Math.abs(lat) > 90) {
      setGeoErr(true); setGeoMsg('Koordinat tidak valid. Contoh Lon: 102.251, Lat: -3.792.');
      return;
    }
    setGeoErr(false); setGeoMsg('');
    onAddAoiAt(Number(lng.toFixed(6)), Number(lat.toFixed(6)));
    setInLng(''); setInLat(''); setCoordOpen(false);
  };

  return (
    <Section step={step} locked={locked} title="Titik AOI, geotag & foto" open={open} onToggle={onToggle} badge={<span className="gl-badge">{aoiList.length} titik</span>}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        <button type="button" className={`gl-btn ${isAddingAoi ? 'gl-btn--danger' : 'gl-btn--primary'}`} onClick={onToggleAddAoi}>
          {isAddingAoi ? <><Icon name="x" size={15} /> Batal</> : <><Icon name="plus" size={15} /> Klik Peta</>}
        </button>
        <label className="gl-btn gl-btn--dark" style={{ cursor: 'pointer' }} title="Unggah foto ber-GPS (EXIF) untuk menaruh titik otomatis">
          <Icon name="image" size={15} /> Foto Geotag
          <input type="file" accept="image/jpeg,image/jpg,image/*" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void handleGeotagUpload(f); }} />
        </label>
      </div>

      <button type="button" className="gl-btn gl-btn--sm" style={{ alignSelf: 'flex-start' }} onClick={() => setCoordOpen((v) => !v)}>
        {coordOpen ? 'Tutup input koordinat' : 'Tambah titik dari koordinat'}
      </button>

      {coordOpen && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 8, border: '1px solid var(--line)', borderRadius: 10, background: 'var(--paper)' }}>
          <div className="gl-row">
            <input type="text" className="gl-input" placeholder="Lon (mis. 102.251)" value={inLng} onChange={(e) => setInLng(e.target.value)} />
            <input type="text" className="gl-input" placeholder="Lat (mis. -3.792)" value={inLat} onChange={(e) => setInLat(e.target.value)} />
          </div>
          <button type="button" className="gl-btn gl-btn--sm gl-btn--primary" onClick={submitCoordPoint}>Tambah Titik</button>
        </div>
      )}

      {geoMsg && <div className={`gl-note ${geoErr ? 'gl-note--err' : ''}`}>{geoMsg}</div>}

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
                      <span className="gl-label">Koordinat (Lon, Lat)</span>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                        <input
                          type="number" step="0.00001" className="gl-input" value={aoi.lng}
                          onChange={(e) => { const v = parseFloat(e.target.value); if (isFinite(v) && Math.abs(v) <= 180) onPatchAoi(aoi.id, { lng: v }); }}
                        />
                        <input
                          type="number" step="0.00001" className="gl-input" value={aoi.lat}
                          onChange={(e) => { const v = parseFloat(e.target.value); if (isFinite(v) && Math.abs(v) <= 90) onPatchAoi(aoi.id, { lat: v }); }}
                        />
                      </div>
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
                      <input type="file" accept="image/*" onChange={async (e) => {
                        const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
                        const gps = await parseExifGps(f);
                        if (gps) setPhotoGps((p) => ({ ...p, [aoi.id]: gps }));
                        const r = new FileReader(); r.onload = (ev) => onPatchAoi(aoi.id, { imageUrl: ev.target?.result as string, showCallout: true }); r.readAsDataURL(f);
                      }} />
                    </label>
                  )}
                  {photoGps[aoi.id] && (
                    <button type="button" className="gl-btn gl-btn--sm" style={{ alignSelf: 'flex-start' }} onClick={() => {
                      const g = photoGps[aoi.id];
                      onPatchAoi(aoi.id, { lng: g.lng, lat: g.lat, calloutLng: Number((g.lng + 0.0035).toFixed(6)), calloutLat: Number((g.lat + 0.0025).toFixed(6)) });
                    }}>
                      <Icon name="pin" size={14} /> Pindah titik ke GPS foto ({photoGps[aoi.id].lng.toFixed(4)}, {photoGps[aoi.id].lat.toFixed(4)})
                    </button>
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
