import type { RefObject } from 'react';
import type { AuthUser } from '../auth';
import type { CustomLayerItem } from '../customLayers';
import {
  type AoiItem, BASEMAP_TILES, type CompassStyle, GEE_LAYERS, GEE_LEGEND,
  type Penandatangan, SHEET_FONT, SHEET_H, SHEET_MONO, SHEET_SANS, SHEET_W, legendName,
} from '../mapConfig';
import { CompassRose, LegendSymbol, Panel, previewWatermarkBg } from './UiPrimitives';

function CustomLegendSwatch({ lyr, color }: { lyr: CustomLayerItem; color: string }) {
  if (lyr.geomKind === 'line') {
    return <div style={{ width: '18px', height: '3px', backgroundColor: color, flexShrink: 0 }} />;
  }
  if (lyr.geomKind === 'point') {
    return <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: color, border: `1px solid ${lyr.strokeColor}`, margin: '0 4px', flexShrink: 0 }} />;
  }
  return <div style={{ width: '18px', height: '11px', backgroundColor: color, opacity: Math.max(0.4, lyr.fillOpacity), border: `1px solid ${lyr.strokeColor}`, boxSizing: 'border-box', flexShrink: 0 }} />;
}

interface Props {
  sheetScale: number;
  sheetRef: RefObject<HTMLDivElement | null>;
  scalerRef: RefObject<HTMLDivElement | null>;
  mapContainer: RefObject<HTMLDivElement | null>;
  insetContainer: RefObject<HTMLDivElement | null>;
  user: AuthUser | null;
  showCoordinateGrid: boolean;
  coordsDMS: { west: string; east: string; north: string; south: string; centerLng: string; centerLat: string };
  isAddingAoi: boolean;
  onCancelAddAoi: () => void;
  logoInstansi: string;
  logoMitra: string;
  judulUtama: string;
  namaWilayahJudul: string;
  subJudul: string;
  selectedDesa: string;
  selectedKab: string;
  selectedProps: any;
  compassStyle: CompassStyle;
  displayScale: number;
  scaleBarMeters: number;
  fillColor: string;
  strokeColor: string;
  showNeighbors: boolean;
  neighborStrokeColor: string;
  aoiList: AoiItem[];
  geeActive: Record<string, boolean>;
  customLayers: CustomLayerItem[];
  showLegendBasemap: boolean;
  basemapKey: string;
  luasDesaKm2: string;
  sumberData: string;
  pembuatPeta: string;
  tahunPeta: string;
  showTtd: boolean;
  ttdTempatTanggal: string;
  penandatangan: Penandatangan[];
}

export function MapSheet(p: Props) {
  const duaLogo = !!(p.logoInstansi && p.logoMitra);
  const satuLogo = p.logoInstansi || p.logoMitra;
  const logoImg = (src: string, h: number) => (
    <img src={src} alt="" style={{ height: `${h}px`, width: `${h}px`, objectFit: 'contain', display: 'block', flexShrink: 0 }} />
  );
  const titleText = (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: duaLogo ? '9px' : '11px', fontWeight: 'bold', letterSpacing: duaLogo ? '0.5px' : '1px', textTransform: 'uppercase', lineHeight: 1.2 }}>{p.judulUtama}</div>
      <div style={{ fontSize: duaLogo ? '12px' : '14px', fontWeight: 900, color: '#000', textTransform: 'uppercase', margin: '3px 0', borderBottom: '1.5px solid #000', paddingBottom: '3px', letterSpacing: '0.3px', lineHeight: 1.15 }}>
        {p.namaWilayahJudul || p.selectedDesa || 'WILAYAH INDONESIA'}
      </div>
      <div style={{ fontSize: duaLogo ? '7px' : '9px', color: '#333', textTransform: 'uppercase', lineHeight: 1.2 }}>{p.subJudul}</div>
    </div>
  );

  return (
    <div style={{ width: SHEET_W * p.sheetScale, height: SHEET_H * p.sheetScale }}>
      <div ref={p.scalerRef} style={{ width: SHEET_W, height: SHEET_H, transform: `scale(${p.sheetScale})`, transformOrigin: 'top left' }}>
        <div
          ref={p.sheetRef}
          style={{
            width: SHEET_W, height: SHEET_H, backgroundColor: '#ffffff', border: '3px solid #000000',
            boxShadow: '0 18px 50px rgba(12,31,25,0.28)', display: 'grid', gridTemplateColumns: '1fr 270px',
            boxSizing: 'border-box', position: 'relative', color: '#000000', fontFamily: SHEET_FONT,
          }}
        >
          {p.user && p.user.role !== 'admin' && (
            <div
              data-export-hide="true"
              aria-hidden="true"
              style={{
                position: 'absolute', inset: 0, zIndex: 60, pointerEvents: 'none', userSelect: 'none',
                backgroundImage: previewWatermarkBg(p.user.email), backgroundRepeat: 'repeat',
              }}
            />
          )}

          {/* JENDELA PETA */}
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', borderRight: '2.5px solid #000', boxSizing: 'border-box', padding: '8px', position: 'relative', backgroundColor: '#ffffff' }}>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', border: '1.5px solid #000', boxSizing: 'border-box', position: 'relative' }}>
              {p.showCoordinateGrid && (
                <div style={{ height: '16px', borderBottom: '1px solid #000', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 12px', fontSize: '8px', fontFamily: SHEET_MONO, fontWeight: 'bold', backgroundColor: '#f8fafc', color: '#1e293b' }}>
                  <span>{p.coordsDMS.west}</span><span>▲ GRID GEOGRAFIS WGS 84 ▲</span><span>{p.coordsDMS.east}</span>
                </div>
              )}

              <div style={{ flex: 1, position: 'relative', width: '100%', height: '100%' }}>
                <div data-map-container="true" ref={p.mapContainer} style={{ width: '100%', height: '100%', position: 'absolute', inset: 0 }} />
                {p.isAddingAoi && (
                  <div data-export-hide="true" style={{ position: 'absolute', top: '12px', left: '50%', transform: 'translateX(-50%)', zIndex: 30, backgroundColor: '#dc2626', color: '#ffffff', padding: '6px 14px', borderRadius: '20px', fontSize: '10px', fontWeight: 'bold', fontFamily: 'Inter, system-ui, sans-serif', boxShadow: '0 4px 12px rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', gap: '8px', pointerEvents: 'auto' }}>
                    <span>Klik pada peta untuk menaruh titik AOI</span>
                    <button type="button" onClick={p.onCancelAddAoi} style={{ background: '#ffffff', color: '#dc2626', border: 'none', borderRadius: '10px', padding: '2px 8px', fontSize: '9px', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
                  </div>
                )}
                {p.showCoordinateGrid && (
                  <>
                    <div style={{ position: 'absolute', top: '12px', left: '4px', zIndex: 10, fontSize: '8px', fontFamily: SHEET_MONO, fontWeight: 'bold', background: 'rgba(255,255,255,0.85)', padding: '1px 3px', border: '1px solid #000' }}>{p.coordsDMS.north}</div>
                    <div style={{ position: 'absolute', bottom: '28px', left: '4px', zIndex: 10, fontSize: '8px', fontFamily: SHEET_MONO, fontWeight: 'bold', background: 'rgba(255,255,255,0.85)', padding: '1px 3px', border: '1px solid #000' }}>{p.coordsDMS.south}</div>
                  </>
                )}
              </div>

              {p.showCoordinateGrid && (
                <div style={{ height: '16px', borderTop: '1px solid #000', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 12px', fontSize: '8px', fontFamily: SHEET_MONO, fontWeight: 'bold', backgroundColor: '#f8fafc', color: '#1e293b' }}>
                  <span>{p.coordsDMS.west}</span><span>Titik Pusat: {p.coordsDMS.centerLng}, {p.coordsDMS.centerLat}</span><span>{p.coordsDMS.east}</span>
                </div>
              )}
            </div>
          </div>

          {/* KOLOM INFORMASI KARTOGRAFI */}
          <div style={{ padding: '10px', display: 'flex', flexDirection: 'column', gap: '7px', height: '100%', boxSizing: 'border-box', backgroundColor: '#ffffff', overflow: 'hidden', fontFamily: SHEET_FONT }}>
            <div style={{ border: '1.5px solid #000', padding: '8px 6px', textAlign: 'center' }}>
              {duaLogo ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>{logoImg(p.logoInstansi, 54)}{titleText}{logoImg(p.logoMitra, 54)}</div>
              ) : (
                <>{satuLogo && <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '6px' }}>{logoImg(satuLogo, 70)}</div>}{titleText}</>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: p.compassStyle === 'none' ? '1fr' : '62px 1fr', gap: '7px' }}>
              {p.compassStyle !== 'none' && (
                <Panel title="Utara" bodyStyle={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '4px 0 5px' }}>
                  <CompassRose variant={p.compassStyle} size={38} />
                </Panel>
              )}
              <Panel title="Skala Peta" bodyStyle={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: '4px' }}>
                <div style={{ fontSize: '11px', fontWeight: 'bold', fontFamily: SHEET_MONO }}>1 : {p.displayScale.toLocaleString('id-ID')}</div>
                <div style={{ width: '128px' }}>
                  <div style={{ display: 'flex', height: '5px', border: '1px solid #000' }}>
                    {[0, 1, 2, 3].map((i) => <div key={i} style={{ flex: 1, backgroundColor: i % 2 === 0 ? '#000' : '#fff' }} />)}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '7px', fontWeight: 'bold', marginTop: '2px', fontFamily: SHEET_SANS }}>
                    <span>0</span>
                    <span>{p.scaleBarMeters >= 1000 ? `${(p.scaleBarMeters / 2000).toFixed(1)} km` : `${p.scaleBarMeters / 2} m`}</span>
                    <span>{p.scaleBarMeters >= 1000 ? `${p.scaleBarMeters / 1000} km` : `${p.scaleBarMeters} m`}</span>
                    <span>{p.scaleBarMeters >= 1000 ? `${(p.scaleBarMeters * 2) / 1000} km` : `${p.scaleBarMeters * 2} m`}</span>
                  </div>
                </div>
              </Panel>
            </div>

            <Panel title="Legenda" style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '9px', fontFamily: SHEET_SANS }}>
                {p.selectedDesa && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ width: '18px', height: '12px', backgroundColor: p.fillColor, border: `2px solid ${p.strokeColor}`, opacity: 0.9, boxSizing: 'border-box', flexShrink: 0 }} />
                    <span style={{ fontWeight: 'bold', color: '#000' }}>Batas Desa {p.selectedDesa}</span>
                  </div>
                )}
                {!p.selectedDesa && p.selectedKab && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ width: '18px', height: '12px', backgroundColor: p.fillColor, border: '1.5px solid #1e293b', opacity: 0.6, boxSizing: 'border-box', flexShrink: 0 }} />
                    <span style={{ fontWeight: 'bold', color: '#000' }}>Wilayah {p.selectedKab}</span>
                  </div>
                )}
                {p.selectedDesa && p.showNeighbors && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ width: '18px', height: '12px', border: `1.5px dashed ${p.neighborStrokeColor}`, backgroundColor: 'rgba(100,116,139,0.1)', boxSizing: 'border-box', flexShrink: 0 }} />
                    <span style={{ color: '#334155' }}>Batas Desa Sekitar</span>
                  </div>
                )}
                {p.aoiList.map((aoi, i) => aoi.showInLegend !== false && (
                  <div key={aoi.id} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ width: '18px', height: '16px', display: 'flex', justifyContent: 'center', alignItems: 'center', flexShrink: 0 }}>
                      <LegendSymbol aoi={aoi} size={15} />
                    </div>
                    <span style={{ color: '#334155' }}>{legendName(aoi, i)}</span>
                  </div>
                ))}
                {GEE_LAYERS.filter((l) => p.geeActive[l.key]).map((l) => (
                  <div key={l.key} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ width: '18px', height: '10px', boxSizing: 'border-box', flexShrink: 0, ...GEE_LEGEND[l.key].box }} />
                    <span style={{ color: '#334155' }}>{GEE_LEGEND[l.key].label}</span>
                  </div>
                ))}
                {p.customLayers.filter((l) => l.visible && l.showInLegend).map((lyr) => (
                  <div key={lyr.id} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    {lyr.styleMode === 'categorized' && lyr.categories.length > 0 ? (
                      <>
                        <div style={{ fontWeight: 'bold', color: '#0f172a', marginTop: '2px' }}>{lyr.name}</div>
                        {lyr.categories.map((cat) => (
                          <div key={cat.value} style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingLeft: '4px' }}>
                            <CustomLegendSwatch lyr={lyr} color={cat.color} />
                            <span style={{ color: '#334155' }}>{cat.value}</span>
                          </div>
                        ))}
                      </>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <CustomLegendSwatch lyr={lyr} color={lyr.geomKind === 'line' ? lyr.strokeColor : lyr.fillColor} />
                        <span style={{ color: '#334155', fontWeight: 500 }}>{lyr.name}</span>
                      </div>
                    )}
                  </div>
                ))}
                {p.showLegendBasemap && (
                  <div style={{ marginTop: '2px', paddingTop: '4px', borderTop: '1px dashed #e2e8f0', fontSize: '8px', color: '#64748b' }}>
                    Peta Dasar: <b>{BASEMAP_TILES[p.basemapKey].name}</b>
                    <div style={{ fontSize: '7px', marginTop: '1px', lineHeight: 1.3 }}>{BASEMAP_TILES[p.basemapKey].attr}</div>
                  </div>
                )}
                {Object.values(p.geeActive).some(Boolean) && (
                  <div style={{ fontSize: '7px', color: '#64748b', lineHeight: 1.3 }}>Data: Google Earth Engine (SRTM, Sentinel-2, Open Buildings, HydroSHEDS, GRIP4)</div>
                )}
              </div>
            </Panel>

            <Panel title="Keterangan & Metadata">
              <table style={{ width: '100%', fontSize: '8px', borderCollapse: 'collapse', lineHeight: 1.4, fontFamily: SHEET_SANS }}>
                <tbody>
                  <tr><td style={{ color: '#64748b', width: '58px' }}>Wilayah:</td><td style={{ fontWeight: 'bold' }}>{p.selectedDesa || p.selectedKab || p.customLayers[0]?.name || 'Indonesia'}</td></tr>
                  {p.selectedProps?.WADMKC && <tr><td style={{ color: '#64748b' }}>Kecamatan:</td><td>{p.selectedProps.WADMKC}</td></tr>}
                  <tr><td style={{ color: '#64748b' }}>Luas Est.:</td><td>{p.luasDesaKm2} km²</td></tr>
                  <tr><td style={{ color: '#64748b' }}>Proyeksi:</td><td>Geografis (WGS 84)</td></tr>
                  <tr><td style={{ color: '#64748b' }}>Sumber:</td><td style={{ fontSize: '8px' }}>{p.sumberData}</td></tr>
                </tbody>
              </table>
              <div style={{ marginTop: '4px', paddingTop: '3px', borderTop: '1px solid #ccc', textAlign: 'center', fontSize: '8px', color: '#444', fontFamily: SHEET_SANS }}>
                Disusun oleh <b>{p.pembuatPeta}</b> · {p.tahunPeta}
              </div>
            </Panel>

            <div style={{ border: '1.5px solid #000', backgroundColor: '#ffffff', flexShrink: 0, position: 'relative' }}>
              <div data-inset-container="true" ref={p.insetContainer} style={{ position: 'relative', width: '100%', height: '150px' }} />
            </div>

            {p.showTtd && p.penandatangan.length > 0 && (
              <div style={{ border: '1.5px solid #000', padding: '5px 6px 6px', flexShrink: 0, fontFamily: SHEET_SANS, fontSize: '8px', lineHeight: 1.3 }}>
                {p.ttdTempatTanggal.trim() && <div style={{ textAlign: 'center', marginBottom: '3px' }}>{p.ttdTempatTanggal}</div>}
                <div style={{ display: 'grid', gridTemplateColumns: p.penandatangan.length === 1 ? '1fr' : '1fr 1fr', gap: '4px 8px' }}>
                  {p.penandatangan.map((t, i) => (
                    <div key={t.id} style={{ textAlign: 'center', gridColumn: p.penandatangan.length % 2 === 1 && i === p.penandatangan.length - 1 && p.penandatangan.length > 1 ? '1 / -1' : undefined }}>
                      <div>{t.jabatan}</div>
                      <div style={{ height: '26px' }} />
                      <div style={{ fontWeight: 'bold', textDecoration: 'underline' }}>{t.nama || '(.........................)'}</div>
                      {t.nip.trim() && <div style={{ fontSize: '7px' }}>{t.nip}</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
