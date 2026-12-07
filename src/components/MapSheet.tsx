import type { RefObject } from 'react';
import type { AuthUser } from '../auth';
import type { CustomLayerItem } from '../customLayers';
import type { DrawKind, DrawnItem } from '../geoDraw';
import {
  type AoiItem, BASEMAP_TILES, type CompassStyle, GEE_LAYERS, GEE_LEGEND,
  type LayoutMode, type Penandatangan, SHEET_FONT, SHEET_MONO, SHEET_NARROW,
  SHEET_SANS, legendName, sheetSize,
} from '../mapConfig';
import { CompassRose, LegendSymbol, Panel } from './UiPrimitives';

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
  layoutMode: LayoutMode;
  sheetRef: RefObject<HTMLDivElement | null>;
  scalerRef: RefObject<HTMLDivElement | null>;
  mapContainer: RefObject<HTMLDivElement | null>;
  insetContainer: RefObject<HTMLDivElement | null>;
  inset2Container: RefObject<HTMLDivElement | null>;
  showInset2: boolean;
  user: AuthUser | null;
  showCoordinateGrid: boolean;
  coordsDMS: { west: string; east: string; north: string; south: string; centerLng: string; centerLat: string };
  isAddingAoi: boolean;
  onCancelAddAoi: () => void;
  drawnItems: DrawnItem[];
  drawMode: DrawKind | null;
  draftCount: number;
  onFinishDraw: () => void;
  onCancelDraw: () => void;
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
  nomorLembar: string;
  edisiPeta: string;
  alamatInstansi: string;
  riwayatPeta: string;
  catatanPeta: string;
  hakCipta: boolean;
  showDisclaimer: boolean;
  showTtd: boolean;
  ttdTempatTanggal: string;
  penandatangan: Penandatangan[];
}

export function MapSheet(p: Props) {
  const { w: sw, h: sh } = sheetSize(p.layoutMode);
  const isPortrait = p.layoutMode === 'portrait';
  const isBig = p.layoutMode === 'big';
  const fontMain = isBig ? SHEET_SANS : SHEET_FONT;
  const fontSub = isBig ? SHEET_NARROW : SHEET_SANS;

  const duaLogo = !!(p.logoInstansi && p.logoMitra);
  const satuLogo = p.logoInstansi || p.logoMitra;
  const logoImg = (src: string, h: number) => (
    <img src={src} alt="" style={{ height: `${h}px`, width: `${h}px`, objectFit: 'contain', display: 'block', flexShrink: 0 }} />
  );

  const desaTitle = p.namaWilayahJudul || p.selectedDesa || 'WILAYAH INDONESIA';
  const titleText = (compact = false) => (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: compact ? '8px' : duaLogo ? '9px' : '11px', fontWeight: 'bold', letterSpacing: '0.5px', textTransform: 'uppercase', lineHeight: 1.2 }}>
        {p.judulUtama}
      </div>
      <div style={{ fontSize: compact ? '11px' : isBig ? '15px' : duaLogo ? '12px' : '14px', fontWeight: 900, color: '#000', textTransform: 'uppercase', margin: '2px 0', borderBottom: '1.5px solid #000', paddingBottom: '2px', letterSpacing: '0.3px', lineHeight: 1.15 }}>
        {desaTitle}
      </div>
      <div style={{ fontSize: compact ? '6.5px' : duaLogo ? '7px' : '8.5px', color: '#333', textTransform: 'uppercase', lineHeight: 1.2 }}>
        {p.subJudul}
      </div>
    </div>
  );

  const titlePanel = (compact = false) => (
    <div style={{ border: '1.5px solid #000', padding: compact ? '5px' : '7px 6px', textAlign: 'center', flexShrink: 0 }}>
      {!isBig && duaLogo ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>{logoImg(p.logoInstansi, compact ? 38 : 50)}{titleText(compact)}{logoImg(p.logoMitra, compact ? 38 : 50)}</div>
      ) : (
        <>{!isBig && satuLogo && <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '4px' }}>{logoImg(satuLogo, compact ? 40 : 60)}</div>}{titleText(compact)}</>
      )}
    </div>
  );

  const northScaleRow = (compact = false) => (
    <div style={{ display: 'grid', gridTemplateColumns: p.compassStyle === 'none' ? '1fr' : (compact ? '52px 1fr' : '62px 1fr'), gap: '6px', flexShrink: 0 }}>
      {p.compassStyle !== 'none' && (
        <Panel title="Utara" bodyStyle={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '3px 0 4px' }}>
          <CompassRose variant={isBig && p.compassStyle === 'klasik' ? 'panah' : p.compassStyle} size={compact ? 30 : 36} />
        </Panel>
      )}
      <Panel title="Skala Peta" bodyStyle={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: '3px' }}>
        <div style={{ fontSize: isBig ? '11.5px' : '10.5px', fontWeight: 'bold', fontFamily: isBig ? SHEET_SANS : SHEET_MONO }}>
          1 : {p.displayScale.toLocaleString('id-ID')}
        </div>
        <div style={{ width: compact ? '106px' : '128px' }}>
          <div style={{ display: 'flex', height: '5px', border: '1px solid #000' }}>
            {[0, 1, 2, 3].map((i) => <div key={i} style={{ flex: 1, backgroundColor: i % 2 === 0 ? '#000' : '#fff' }} />)}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '6.8px', fontWeight: 'bold', marginTop: '2px', fontFamily: SHEET_SANS }}>
            <span>0</span>
            <span>{p.scaleBarMeters >= 1000 ? `${(p.scaleBarMeters / 2000).toFixed(1)} km` : `${p.scaleBarMeters / 2} m`}</span>
            <span>{p.scaleBarMeters >= 1000 ? `${p.scaleBarMeters / 1000} km` : `${p.scaleBarMeters} m`}</span>
            <span>{p.scaleBarMeters >= 1000 ? `${(p.scaleBarMeters * 2) / 1000} km` : `${p.scaleBarMeters * 2} m`}</span>
          </div>
        </div>
      </Panel>
    </div>
  );

  const legendPanel = (
    <Panel title={isBig ? 'Keterangan' : 'Legenda'} style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: isBig ? '3.5px' : '4.5px', fontSize: isBig ? '8px' : '8.5px', fontFamily: fontSub }}>
        {p.selectedDesa && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
            <div style={{ width: '16px', height: '10px', backgroundColor: p.fillColor, border: `2px solid ${p.strokeColor}`, opacity: 0.9, boxSizing: 'border-box', flexShrink: 0 }} />
            <span style={{ fontWeight: 'bold', color: '#000' }}>Batas Desa {p.selectedDesa}</span>
          </div>
        )}
        {!p.selectedDesa && p.selectedKab && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
            <div style={{ width: '16px', height: '10px', backgroundColor: p.fillColor, border: '1.5px solid #1e293b', opacity: 0.6, boxSizing: 'border-box', flexShrink: 0 }} />
            <span style={{ fontWeight: 'bold', color: '#000' }}>Wilayah {p.selectedKab}</span>
          </div>
        )}
        {p.selectedDesa && p.showNeighbors && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
            <div style={{ width: '16px', height: '10px', border: `1.5px dashed ${p.neighborStrokeColor}`, backgroundColor: 'rgba(100,116,139,0.1)', boxSizing: 'border-box', flexShrink: 0 }} />
            <span style={{ color: '#334155' }}>Batas Desa Sekitar</span>
          </div>
        )}
        {p.aoiList.map((aoi, i) => aoi.showInLegend !== false && (
          <div key={aoi.id} style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
            <div style={{ width: '16px', height: '14px', display: 'flex', justifyContent: 'center', alignItems: 'center', flexShrink: 0 }}>
              <LegendSymbol aoi={aoi} size={13} />
            </div>
            <span style={{ color: '#334155' }}>{legendName(aoi, i)}</span>
          </div>
        ))}
        {p.drawnItems.filter((d) => d.showInLegend).map((d) => (
          <div key={d.id} style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
            {d.kind === 'line'
              ? <div style={{ width: '16px', height: '3px', backgroundColor: d.color, flexShrink: 0 }} />
              : <div style={{ width: '16px', height: '10px', backgroundColor: d.color, opacity: Math.max(0.35, d.fillOpacity), border: `1.5px solid ${d.color}`, boxSizing: 'border-box', flexShrink: 0 }} />}
            <span style={{ color: '#334155' }}>{d.name}</span>
          </div>
        ))}
        {GEE_LAYERS.filter((l) => p.geeActive[l.key]).map((l) => (
          <div key={l.key} style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
            <div style={{ width: '16px', height: '9px', boxSizing: 'border-box', flexShrink: 0, ...GEE_LEGEND[l.key].box }} />
            <span style={{ color: '#334155' }}>{GEE_LEGEND[l.key].label}</span>
          </div>
        ))}
        {p.customLayers.filter((l) => l.visible && l.showInLegend).map((lyr) => (
          <div key={lyr.id} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            {lyr.styleMode === 'categorized' && lyr.categories.length > 0 ? (
              <>
                <div style={{ fontWeight: 'bold', color: '#0f172a', marginTop: '2px' }}>{lyr.name}</div>
                {lyr.categories.map((cat) => (
                  <div key={cat.value} style={{ display: 'flex', alignItems: 'center', gap: '7px', paddingLeft: '4px' }}>
                    <CustomLegendSwatch lyr={lyr} color={cat.color} />
                    <span style={{ color: '#334155' }}>{cat.value}</span>
                  </div>
                ))}
              </>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                <CustomLegendSwatch lyr={lyr} color={lyr.geomKind === 'line' ? lyr.strokeColor : lyr.fillColor} />
                <span style={{ color: '#334155', fontWeight: 500 }}>{lyr.name}</span>
              </div>
            )}
          </div>
        ))}
        {p.showLegendBasemap && (
          <div style={{ marginTop: '2px', paddingTop: '3px', borderTop: '1px dashed #e2e8f0', fontSize: '7.5px', color: '#64748b' }}>
            Peta Dasar: <b>{BASEMAP_TILES[p.basemapKey].name}</b>
            <div style={{ fontSize: '6.8px', marginTop: '1px', lineHeight: 1.25 }}>{BASEMAP_TILES[p.basemapKey].attr}</div>
          </div>
        )}
        {Object.values(p.geeActive).some(Boolean) && (
          <div style={{ fontSize: '6.8px', color: '#64748b', lineHeight: 1.25 }}>Data: Google Earth Engine (OSM Indonesia)</div>
        )}
      </div>
    </Panel>
  );

  const insetBox = (ref: RefObject<HTMLDivElement | null>, attr: string, h: number, title?: string) => (
    <div style={{ border: '1.5px solid #000', backgroundColor: '#ffffff', flexShrink: 0, position: 'relative' }}>
      {title && (
        <div style={{ fontSize: '6.8px', fontWeight: 'bold', textAlign: 'center', borderBottom: '1px solid #000', padding: '1.5px 4px', backgroundColor: '#f8fafc', fontFamily: fontSub, color: isBig ? '#1d4ed8' : '#0f172a', textTransform: 'uppercase' }}>
          {title}
        </div>
      )}
      <div {...{ [attr]: 'true' }} ref={ref} style={{ position: 'relative', width: '100%', height: `${h}px` }} />
    </div>
  );

  const insetPanel = (h = 148, title?: string, stacked = false) =>
    p.showInset2 ? (
      <div style={{ display: 'grid', gridTemplateColumns: stacked ? '1fr' : '1fr 1fr', gap: '5px', flexShrink: 0 }}>
        {insetBox(p.insetContainer, 'data-inset-container', stacked ? h : Math.max(106, h - 8), isBig ? 'Petunjuk Letak' : undefined)}
        {insetBox(p.inset2Container, 'data-inset2-container', stacked ? h : Math.max(106, h - 8), isBig ? 'Diagram Lokasi' : undefined)}
      </div>
    ) : insetBox(p.insetContainer, 'data-inset-container', h, title);

  const ttdBlock = p.showTtd && p.penandatangan.length > 0 && (
    <div style={{ border: '1.5px solid #000', padding: '4px 6px 5px', flexShrink: 0, fontFamily: fontSub, fontSize: '7.5px', lineHeight: 1.25 }}>
      {p.ttdTempatTanggal.trim() && <div style={{ textAlign: 'center', marginBottom: '2px' }}>{p.ttdTempatTanggal}</div>}
      <div style={{ display: 'grid', gridTemplateColumns: p.penandatangan.length === 1 ? '1fr' : '1fr 1fr', gap: '4px 6px' }}>
        {p.penandatangan.map((t, i) => (
          <div key={t.id} style={{ textAlign: 'center', gridColumn: p.penandatangan.length % 2 === 1 && i === p.penandatangan.length - 1 && p.penandatangan.length > 1 ? '1 / -1' : undefined }}>
            <div>{t.jabatan}</div>
            <div style={{ height: '22px' }} />
            <div style={{ fontWeight: 'bold', textDecoration: 'underline' }}>{t.nama || '(.........................)'}</div>
            {t.nip.trim() && <div style={{ fontSize: '6.8px' }}>{t.nip}</div>}
          </div>
        ))}
      </div>
    </div>
  );

  const metaPanel = (
    <Panel title="Keterangan & Metadata" style={{ flexShrink: 0 }}>
      <table style={{ width: '100%', fontSize: '7.8px', borderCollapse: 'collapse', lineHeight: 1.35, fontFamily: fontSub }}>
        <tbody>
          <tr><td style={{ color: '#64748b', width: '54px' }}>Wilayah:</td><td style={{ fontWeight: 'bold' }}>{p.selectedDesa || p.selectedKab || p.customLayers[0]?.name || 'Indonesia'}</td></tr>
          {p.selectedProps?.WADMKC && <tr><td style={{ color: '#64748b' }}>Kecamatan:</td><td>{p.selectedProps.WADMKC}</td></tr>}
          <tr><td style={{ color: '#64748b' }}>Luas Est.:</td><td>{p.luasDesaKm2} km²</td></tr>
          <tr><td style={{ color: '#64748b' }}>Proyeksi:</td><td>Geografis (WGS 84)</td></tr>
          <tr><td style={{ color: '#64748b' }}>Sumber:</td><td>{p.sumberData}</td></tr>
        </tbody>
      </table>
      <div style={{ marginTop: '3px', paddingTop: '3px', borderTop: '1px solid #ccc', textAlign: 'center', fontSize: '7.5px', color: '#444', fontFamily: fontSub }}>
        Disusun oleh <b>{p.pembuatPeta}</b> · {p.tahunPeta}
      </div>
      {p.showDisclaimer && (
        <div style={{ marginTop: '3px', paddingTop: '3px', borderTop: '1px dashed #cbd5e1', fontSize: '6.3px', lineHeight: 1.25, color: '#475569', fontStyle: 'italic', fontFamily: fontSub }}>
          Peta ini merupakan peta kerja indikatif untuk keperluan identifikasi awal dan bukan merupakan dokumen pengukuran kadastral resmi.
        </div>
      )}
    </Panel>
  );

  const mapWindow = (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, borderRight: isPortrait ? 'none' : '2.5px solid #000', borderBottom: isPortrait ? '2.5px solid #000' : 'none', boxSizing: 'border-box', padding: isBig ? '10px' : '8px', position: 'relative', backgroundColor: '#ffffff' }}>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', border: '1.5px solid #000', boxSizing: 'border-box', position: 'relative' }}>
        {p.showCoordinateGrid && (
          <div style={{ height: '16px', borderBottom: '1px solid #000', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 12px', fontSize: '7.5px', fontFamily: isBig ? SHEET_SANS : SHEET_MONO, fontWeight: 'bold', backgroundColor: '#f8fafc', color: '#1e293b' }}>
            <span>{p.coordsDMS.west}</span>
            <span>{isBig ? '▲ SISTEM GRID GEOGRAFIS · DATUM WGS 84 ▲' : '▲ GRID GEOGRAFIS WGS 84 ▲'}</span>
            <span>{p.coordsDMS.east}</span>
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
          {p.drawMode && (
            <div data-export-hide="true" style={{ position: 'absolute', top: '12px', left: '50%', transform: 'translateX(-50%)', zIndex: 30, backgroundColor: '#0b7a56', color: '#ffffff', padding: '6px 12px', borderRadius: '20px', fontSize: '10px', fontWeight: 'bold', fontFamily: 'Inter, system-ui, sans-serif', boxShadow: '0 4px 12px rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', gap: '8px', pointerEvents: 'auto' }}>
              <span>Gambar {p.drawMode === 'line' ? 'garis' : 'poligon'} ({p.draftCount} titik)</span>
              {p.draftCount >= (p.drawMode === 'line' ? 2 : 3) && (
                <button type="button" onClick={p.onFinishDraw} style={{ background: '#ffffff', color: '#0b7a56', border: 'none', borderRadius: '10px', padding: '2px 8px', fontSize: '9px', fontWeight: 'bold', cursor: 'pointer' }}>Selesai</button>
              )}
              <button type="button" onClick={p.onCancelDraw} style={{ background: 'rgba(255,255,255,0.2)', color: '#ffffff', border: 'none', borderRadius: '10px', padding: '2px 8px', fontSize: '9px', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
            </div>
          )}
          {p.showCoordinateGrid && (
            <>
              <div style={{ position: 'absolute', top: '12px', left: '4px', zIndex: 10, fontSize: '7.5px', fontFamily: isBig ? SHEET_SANS : SHEET_MONO, fontWeight: 'bold', background: 'rgba(255,255,255,0.88)', padding: '1px 3px', border: '1px solid #000' }}>{p.coordsDMS.north}</div>
              <div style={{ position: 'absolute', bottom: '28px', left: '4px', zIndex: 10, fontSize: '7.5px', fontFamily: isBig ? SHEET_SANS : SHEET_MONO, fontWeight: 'bold', background: 'rgba(255,255,255,0.88)', padding: '1px 3px', border: '1px solid #000' }}>{p.coordsDMS.south}</div>
            </>
          )}
        </div>

        {p.showCoordinateGrid && (
          <div style={{ height: '16px', borderTop: '1px solid #000', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 12px', fontSize: '7.5px', fontFamily: isBig ? SHEET_SANS : SHEET_MONO, fontWeight: 'bold', backgroundColor: '#f8fafc', color: '#1e293b' }}>
            <span>{p.coordsDMS.west}</span><span>Titik Pusat: {p.coordsDMS.centerLng}, {p.coordsDMS.centerLat}</span><span>{p.coordsDMS.east}</span>
          </div>
        )}
      </div>
    </div>
  );

  // Panel resmi sesuai urutan Perka BIG No. 3 Tahun 2016 (Lampiran D.1 & D.2)
  const bigSidePanel = (
    <div style={{ padding: '8px', display: 'flex', flexDirection: 'column', gap: '5px', height: '100%', boxSizing: 'border-box', backgroundColor: '#ffffff', overflow: 'hidden', fontFamily: SHEET_SANS }}>
      {titlePanel()}
      {northScaleRow()}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', border: '1.5px solid #000', fontSize: '7.5px', fontFamily: fontSub, flexShrink: 0 }}>
        <div style={{ padding: '3px 6px', borderRight: '1px solid #000' }}>
          <span style={{ color: '#475569' }}>Lembar: </span>
          <b style={{ color: '#1d4ed8', fontFamily: SHEET_SANS }}>{p.nomorLembar || '-'}</b>
        </div>
        <div style={{ padding: '3px 6px' }}>
          <span style={{ color: '#475569' }}>Edisi/Tahun: </span>
          <b>{p.edisiPeta || p.tahunPeta}</b>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '128px 1fr', gap: '5px', flexShrink: 0, alignItems: 'stretch' }}>
        {insetPanel(p.showInset2 ? 56 : 110, 'Diagram Lokasi', true)}
        <div style={{ border: '1.5px solid #000', padding: '5px 6px', fontSize: '7px', lineHeight: 1.35, fontFamily: fontSub, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div><b>Proyeksi:</b> Geografis</div>
            <div><b>Sistem Grid:</b> Grid Geografis</div>
            <div><b>Datum:</b> WGS 84</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginTop: '3px', paddingTop: '3px', borderTop: '1px dashed #cbd5e1' }}>
            {p.logoInstansi && logoImg(p.logoInstansi, 24)}
            {p.logoMitra && logoImg(p.logoMitra, 24)}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '6px', color: '#475569' }}>DICETAK &amp; DITERBITKAN OLEH:</div>
              <div style={{ fontWeight: 'bold', textTransform: 'uppercase' }}>{p.pembuatPeta}</div>
              {p.alamatInstansi.trim() && <div style={{ fontSize: '6.3px', color: '#334155' }}>{p.alamatInstansi}</div>}
            </div>
          </div>
          {p.hakCipta && <div style={{ marginTop: '2px', fontSize: '6.3px', color: '#475569', fontStyle: 'italic' }}>Hak cipta dilindungi oleh Undang-Undang.</div>}
        </div>
      </div>

      {legendPanel}

      <div style={{ border: '1.5px solid #000', padding: '4px 6px', fontSize: '7.2px', lineHeight: 1.3, fontFamily: fontSub, flexShrink: 0 }}>
        <div><b>Luas Est.:</b> {p.luasDesaKm2} km²{p.selectedProps?.WADMKC ? ` · Kec. ${p.selectedProps.WADMKC}` : ''}</div>
        <div><b>Sumber Data:</b> {p.sumberData}</div>
        {p.riwayatPeta.trim() && <div><b>Riwayat Peta:</b> {p.riwayatPeta}</div>}
        {p.catatanPeta.trim() && <div><b>Catatan:</b> {p.catatanPeta}</div>}
        {p.showDisclaimer && (
          <div style={{ marginTop: '3px', paddingTop: '3px', borderTop: '1px dashed #cbd5e1', fontSize: '6.3px', lineHeight: 1.25, color: '#475569', fontStyle: 'italic' }}>
            Peta ini merupakan peta kerja indikatif untuk keperluan identifikasi awal dan bukan merupakan dokumen pengukuran kadastral resmi.
          </div>
        )}
      </div>

      {ttdBlock}
    </div>
  );

  const gridStyle = isPortrait
    ? { gridTemplateRows: '1fr 278px', gridTemplateColumns: '1fr' }
    : isBig
      ? { gridTemplateColumns: '1fr 340px' }
      : { gridTemplateColumns: '1fr 270px' };

  return (
    <div style={{ width: sw * p.sheetScale, height: sh * p.sheetScale }}>
      <div ref={p.scalerRef} style={{ width: sw, height: sh, transform: `scale(${p.sheetScale})`, transformOrigin: 'top left' }}>
        <div
          ref={p.sheetRef}
          style={{
            width: sw, height: sh, backgroundColor: '#ffffff', border: '3px solid #000000',
            boxShadow: '0 18px 50px rgba(12,31,25,0.28)', display: 'grid', ...gridStyle,
            boxSizing: 'border-box', position: 'relative', color: '#000000', fontFamily: fontMain,
          }}
        >
          {mapWindow}

          {isPortrait ? (
            <div style={{ padding: '8px', display: 'grid', gridTemplateColumns: '210px 1fr 196px', gap: '7px', height: '100%', boxSizing: 'border-box', backgroundColor: '#ffffff', overflow: 'hidden', fontFamily: SHEET_FONT }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', minHeight: 0 }}>
                {titlePanel(true)}
                {northScaleRow(true)}
                {metaPanel}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>{legendPanel}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', minHeight: 0 }}>
                {insetPanel(p.showInset2 ? (p.showTtd ? 56 : 108) : (p.showTtd ? 128 : 240), undefined, true)}
                {ttdBlock}
              </div>
            </div>
          ) : isBig ? bigSidePanel : (
            <div style={{ padding: '10px', display: 'flex', flexDirection: 'column', gap: '7px', height: '100%', boxSizing: 'border-box', backgroundColor: '#ffffff', overflow: 'hidden', fontFamily: SHEET_FONT }}>
              {titlePanel()}
              {northScaleRow()}
              {legendPanel}
              {metaPanel}
              {insetPanel(150)}
              {ttdBlock}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
