import { useState, type RefObject } from 'react';
import { UserCircle } from 'lucide-react';
import { SiteFooter } from '../SiteFooter';
import { type Auth, PAKET_KREDIT, PAID_FEATURES_ENABLED, hemat, rupiah, linkWaPaket } from '../auth';
import { AVAILABLE_KEYS, SHEET_FONT, SHEET_MONO, SHEET_SANS } from '../mapConfig';
import { Icon } from './UiPrimitives';

const FEATURES = [
  {
    icon: 'pin',
    title: 'Batas Desa Nasional (BIG + GEE)',
    text: 'Pilih 38 provinsi, lebih dari 500 kabupaten/kota, dan lebih dari 80.000 desa/kelurahan di seluruh Indonesia menggunakan data BIG skala 1:10.000 Edisi Juni 2026 dengan failover otomatis ke Google Earth Engine.',
  },
  {
    icon: 'file',
    title: 'Standar Perka BIG 3/2016',
    text: 'Tersedia 3 preset tata letak: Lanskap, Potret, dan Perka BIG No. 3 Tahun 2016 lengkap dengan muka peta transparan (desa 0%, sekitar 50%), nomor lembar, dan diagram lokasi.',
  },
  {
    icon: 'layers',
    title: '11 Layer OSM di Google Earth Engine',
    text: 'Tampilkan layer bangunan, jalan detail, penggunaan lahan, sungai, rel kereta, fasilitas umum, sarana ibadah, SPBU, dan transportasi langsung terpotong batas desa.',
  },
  {
    icon: 'image',
    title: 'Geotagging EXIF & 592 Ikon Geosiana',
    text: 'Unggah foto lapangan ber-GPS (EXIF) untuk menaruh titik AOI otomatis lengkap dengan kartu foto, garis penunjuk, dan 592 ikon kartografi Geosiana.',
  },
  {
    icon: 'compass',
    title: 'Gambar Garis, Poligon & Inset 2 Level',
    text: 'Gambar garis/poligon langsung di peta atau dari daftar koordinat (hitung panjang & luas otomatis), unggah SHP (.zip)/GeoJSON, serta tampilkan inset Kota + Pulau.',
  },
  {
    icon: 'download',
    title: 'Ekspor Siap Cetak hingga 600 DPI',
    text: 'Unduh lembar peta bersih tanpa watermark dalam format PNG (150, 300, 600 DPI) atau PDF A4 Lanskap & Potret langsung dari peramban.',
  },
];
const FEAT_CLASS = ['gl-tile--w4 gl-tile--dark gl-tile--split', '', '', '', '', 'gl-tile--w6 gl-tile--tint gl-tile--split'];
const FEAT_TONE = ['red', 'teal', 'blue', 'green', 'teal', 'ink'];

const COMPARE_ROWS = [
  { topic: 'Data batas desa', old: 'Cari & unduh file SHP per provinsi secara manual', now: 'Pilih langsung 80.000+ desa (BIG + GEE failover)' },
  { topic: 'Tata letak cetak', old: 'Susun Print Composer dari nol setiap kali membuat peta', now: 'Otomatis tersusun (Lanskap, Potret, & Perka BIG 3/2016)' },
  { topic: 'Layer tematik & foto', old: 'Gabung layer jalan, bangunan, dan foto lapangan satu per satu', now: '11 layer GEE OSM + Geotagging EXIF & 592 ikon Geosiana' },
  { topic: 'Perangkat & waktu', old: 'Butuh instalasi GIS desktop berat & keahlian khusus', now: '100% di browser, siap cetak PNG 600 DPI / PDF dalam menit' },
];

const AUDIENCE = [
  { tag: 'Pemerintahan', title: 'Perangkat Desa & Kelurahan', desc: 'Menyusun peta administrasi, sebaran sarana ibadah, fasilitas umum, dan batas wilayah untuk profil maupun perencanaan desa.' },
  { tag: 'Pertanahan & Adat', title: 'KAN, Kelurahan & Mediasi Lahan', desc: 'Menyusun peta kerja situasi bidang tanah kaum/ulayat dengan citra satelit dan foto patok lapangan sebelum pengukuran resmi BPN.' },
  { tag: 'Akademik & KKN', title: 'Mahasiswa KKN & Peneliti', desc: 'Membuat peta lokasi kegiatan, dokumentasi titik geotag lapangan, dan lampiran peta skripsi berstandar kartografi.' },
  { tag: 'Teknis & Spasial', title: 'Perencana & Praktisi SIG', desc: 'Mengunggah layer SHP/GeoJSON tematik, menggambar poligon/garis dari koordinat, serta mengekspor layout cetak resolusi tinggi.' },
];

const CASE_HIGHLIGHTS = [
  {
    icon: 'globe',
    title: 'Visual Lapangan Nyata (Citra Satelit)',
    desc: 'Cocokkan batas tanah kaum, kebun, atau persil warga langsung di atas citra satelit terkini agar tidak ada lagi salah tafsir batas alam saat rapat di kelurahan atau KAN.',
  },
  {
    icon: 'pin',
    title: 'Bukti Foto Terikat Lokasi (Titik AOI)',
    desc: 'Sematkan foto patok batas, plang tanah kaum, atau akses jalan langsung pada titik koordinat peta sehingga dokumen mediasi jauh lebih objektif dan mudah dipahami.',
  },
  {
    icon: 'file',
    title: 'Format Standar Pemberkasan (PDF A4)',
    desc: 'Tidak perlu keahlian perangkat lunak GIS yang rumit. Susun judul, legenda, peta inset, skala, dan disclaimer secara otomatis lalu cetak ke A4 untuk lampiran berkas.',
  },
];

const STEPS = [
  { title: 'Pilih wilayah / unggah SHP', text: 'Tentukan provinsi, kabupaten/kota, dan desa atau unggah file SHP (.zip) / GeoJSON Anda sendiri.' },
  { title: 'Aktifkan layer & simbologi', text: 'Pilih peta dasar, atur gaya muka peta Perka BIG, dan aktifkan 11 layer OSM Google Earth Engine.' },
  { title: 'Geotag foto & gambar objek', text: 'Taruh titik AOI dari foto EXIF GPS, pilih ikon Geosiana, atau gambar garis/poligon sesuai koordinat.' },
  { title: 'Pilih layout & unduh', text: 'Atur tata letak Lanskap, Potret, atau Perka BIG 3/2016 lalu ekspor PNG 600 DPI atau PDF A4.' },
];

const PACK_ITEMS = PAKET_KREDIT.map((p) => ({
  id: p.id, n: `${p.kredit} kredit`, p: rupiah(p.harga),
  tag: hemat(p) > 0 ? `Hemat ${rupiah(hemat(p))}` : undefined, best: !!p.badge,
}));
const RINGKAS_PAKET = PAKET_KREDIT.map((p) => `${rupiah(p.harga)} untuk ${p.kredit} kredit`).join(', ');
const PLANS = [{
  id: 'kredit', name: 'Paket kredit', price: 'Rp20.000', unit: 'per kredit', hi: true, badge: 'Paling hemat',
  blurb: 'Bayar sesuai pemakaian. Satu kredit untuk satu kali ekspor PNG atau PDF.',
  feats: ['Ekspor tanpa watermark', 'Resolusi cetak penuh', 'Kredit berlaku 12 bulan'],
  packs: PACK_ITEMS, cta: 'Pesan lewat WhatsApp',
}];

const SPECS = [
  { k: 'Batas wilayah', v: 'Batas administrasi provinsi, kabupaten/kota, dan kelurahan/desa resmi Badan Informasi Geospasial (BIG) skala 1:10.000 Edisi Juni 2026.' },
  { k: 'Cakupan data', v: '38 provinsi, lebih dari 500 kabupaten/kota, dan lebih dari 80.000 desa/kelurahan di seluruh Indonesia.' },
  { k: 'Orkestrasi GEE & BIG', v: 'Backend Rust (Axum) dengan failover otomatis BIG ArcGIS REST ↔ Google Earth Engine + 67 asset OSM.' },
  { k: 'Standar tata letak', v: 'Mendukung Lanskap A4, Potret A4, serta spesifikasi Perka BIG Nomor 3 Tahun 2016 (muka peta 0%/50% & panel resmi).' },
  { k: 'Peta dasar & inset', v: `${AVAILABLE_KEYS.length} pilihan basemap (Esri, OSM, OpenTopoMap, Carto) serta peta inset 2 level (Kota/Kabupaten & Pulau).` },
  { k: 'Geoproses & geotag', v: 'MapLibre GL JS (WebGL), Turf.js (luas, panjang, masking), shpjs (SHP .zip), serta pembaca EXIF GPS langsung di browser.' },
  { k: 'Simbol & gambar', v: '592 ikon kartografi Geosiana Marker v1.0 serta fitur gambar garis/poligon interaktif dan input daftar koordinat.' },
  { k: 'Ekspor siap cetak', v: 'PNG (150, 300, 600 DPI dengan metadata fisik pHYs) dan PDF A4 Lanskap/Potret via html-to-image & jsPDF.' },
];

const FAQS = [
  { q: 'Apa keunggulan Petakilat dibanding menyusun peta di QGIS atau ArcGIS?', a: 'Anda tidak perlu mengunduh data batas desa se-Indonesia secara manual atau mengatur Print Composer dari nol. Wilayah, legenda, skala, grid koordinat WGS 84, inset 2 level, dan format Perka BIG 3/2016 tersusun otomatis di browser.' },
  { q: 'Apakah bisa memasukkan foto geotag dan menggambar garis/poligon sendiri?', a: 'Ya. Di langkah 6 Anda dapat mengunggah foto JPEG ber-GPS (EXIF) untuk menempatkan titik AOI otomatis, dan di langkah 7 Anda bisa menggambar garis/poligon langsung di peta atau dari daftar koordinat.' },
  { q: 'Dari mana data batas desa dan layer tematik berasal?', a: 'Batas administrasi provinsi, kabupaten/kota, dan desa berasal dari layanan resmi BIG skala 1:10.000 Edisi Juni 2026 dengan cadangan Google Earth Engine, sedangkan 11 layer tematik (bangunan, jalan, penggunaan lahan, sungai, fasilitas umum, dll.) ditarik dari 67 asset OSM Indonesia di Google Earth Engine.' },
  { q: 'Format apa saja yang bisa diunduh dan apakah ada watermark?', a: 'Anda dapat mengunduh PNG (150, 300, atau 600 DPI) serta PDF A4 dalam orientasi Lanskap maupun Potret tanpa watermark.' },
  { q: 'Apakah titik AOI, foto, dan gambar garis/poligon tersimpan di server?', a: 'Tidak. Seluruh titik AOI, foto lapangan, dan gambar garis/poligon diproses lokal di browser untuk menjaga privasi. Pastikan mengekspor peta ke PNG atau PDF sebelum menutup halaman.' },
  { q: 'Apakah peta dari Petakilat dapat digunakan sebagai pengganti Surat Ukur BPN atau bukti kepemilikan tanah?', a: 'Tidak. Peta yang dihasilkan menggunakan batas administrasi indikatif dari BIG dan berfungsi sebagai peta kerja atau sketsa visual awal (pre-survey) untuk musyawarah kaum, administrasi KAN/kelurahan, dan panduan survei lapangan, bukan merupakan dokumen pengukuran kadastral resmi maupun alat bukti kepemilikan hak atas tanah.' },
  ...(PAID_FEATURES_ENABLED ? [
    { q: 'Berapa harga kredit?', a: `Satu kredit Rp20.000. Paket yang tersedia: ${RINGKAS_PAKET}.` },
  ] : []),
];

const HeroSheet = () => (
  <svg viewBox="0 0 560 380" role="img" aria-label="Contoh lembar peta administrasi Desa Betungan dengan batas desa berwarna merah, legenda, skala, dan peta inset" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <clipPath id="glmapclip"><rect x="10" y="24" width="380" height="332" /></clipPath>
      <pattern id="glroads" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M0 0H14M0 0V14" stroke="#e8eef0" strokeOpacity=".28" strokeWidth=".6" fill="none" /></pattern>
      <linearGradient id="glsun" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f6b26b" /><stop offset=".45" stopColor="#e98a5b" /><stop offset=".46" stopColor="#5f8fb0" /><stop offset="1" stopColor="#2c4f6e" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="556" height="376" fill="#fff" stroke="#08211a" strokeWidth="2" />
    <line x1="394" y1="2" x2="394" y2="378" stroke="#08211a" strokeWidth="2" />
    <rect x="10" y="10" width="380" height="360" fill="#fff" stroke="#000" strokeWidth="1.2" />
    <rect x="10" y="10" width="380" height="14" fill="#f1f5f9" stroke="#000" strokeWidth=".8" />
    <rect x="10" y="356" width="380" height="14" fill="#f1f5f9" stroke="#000" strokeWidth=".8" />
    <g fontFamily={SHEET_MONO} fontSize="6.5" fontWeight="bold" fill="#1e293b">
      <text x="18" y="20">{'102° 19\' 20" BT'}</text><text x="200" y="20" textAnchor="middle">GRID GEOGRAFIS WGS 84</text><text x="382" y="20" textAnchor="end">{'102° 22\' 36" BT'}</text>
      <text x="18" y="366">{'102° 19\' 20" BT'}</text><text x="200" y="366" textAnchor="middle">{'Titik Pusat: 102° 20\' 58" BT, 3° 52\' 13" LS'}</text><text x="382" y="366" textAnchor="end">{'102° 22\' 36" BT'}</text>
    </g>
    <g className="hm-clip" clipPath="url(#glmapclip)">
      <g className="hm-pan">
        <rect x="-120" y="-100" width="640" height="560" fill="#243f38" />
        <g className="hm-far">
          <ellipse cx="70" cy="90" rx="90" ry="50" fill="#2f5a43" opacity=".8" />
          <ellipse cx="340" cy="320" rx="110" ry="60" fill="#33604a" opacity=".85" />
          <ellipse cx="330" cy="70" rx="70" ry="40" fill="#3b6b4e" opacity=".6" />
        </g>
        <rect x="30" y="250" width="140" height="100" fill="#6b6f6a" opacity=".5" />
        <rect x="30" y="250" width="140" height="100" fill="url(#glroads)" />
        <path className="hm-river" d="M-60 312 C90 280 130 230 190 250 S300 330 390 290" stroke="#6fbfdc" strokeWidth="5" fill="none" opacity=".8" />
        <g className="hm-neigh" fill="rgba(255,255,255,.05)" stroke="#d5dee5" strokeWidth="1" strokeDasharray="4 3">
          <polygon points="20,60 110,40 150,95 100,150 30,140" /><polygon points="300,40 385,50 385,150 330,130" />
          <polygon points="30,260 100,250 140,300 120,350 25,350" /><polygon points="290,260 385,240 385,350 270,350" />
        </g>
        <polygon className="gl-fillin" points="125,105 205,72 285,92 335,150 325,230 275,292 200,312 140,272 98,200" fill="rgba(123,227,180,.34)" />
        <polygon className="gl-draw" pathLength={1} points="125,105 205,72 285,92 335,150 325,230 275,292 200,312 140,272 98,200" fill="none" stroke="#dc2626" strokeWidth="2.4" strokeLinejoin="round" />
        <g className="hm-label"><rect x="172" y="184" width="76" height="18" rx="9" fill="#fff" /><text x="210" y="196.5" textAnchor="middle" fontFamily={SHEET_SANS} fontSize="8" fontWeight="bold" fill="#0f172a" letterSpacing=".5">BETUNGAN</text></g>
        <line className="hm-line" x1="64" y1="96" x2="140" y2="150" stroke="#2f9e6b" strokeWidth="1.4" strokeDasharray="4 3" />
        <circle className="hm-ring" cx="140" cy="150" r="7" fill="none" stroke="#0b7a56" strokeWidth="1.5" />
        <g className="hm-pin"><circle cx="140" cy="150" r="7" fill="#0b7a56" stroke="#fff" strokeWidth="2" /></g>
        <g className="hm-card"><rect x="26" y="34" width="76" height="62" rx="4" fill="#2f9e6b" /><rect x="29" y="37" width="70" height="40" fill="url(#glsun)" /><rect x="29" y="77" width="70" height="16" fill="#fff" /><text x="64" y="88.5" textAnchor="middle" fontFamily={SHEET_SANS} fontSize="6.5" fontWeight="bold" fill="#0f172a">AOI 1</text></g>
      </g>
      <rect x="14" y="336" width="60" height="14" fill="#fff" fillOpacity=".85" stroke="#000" strokeWidth=".6" />
      <text x="18" y="346" fontFamily={SHEET_MONO} fontSize="6" fontWeight="bold" fill="#0f172a">500 m</text>
      <g className="hm-hint" pointerEvents="none"><rect x="282" y="30" width="102" height="15" rx="7.5" fill="#fff" fillOpacity=".93" /><text x="333" y="40.3" textAnchor="middle" fontFamily={SHEET_SANS} fontSize="6.2" fontWeight="bold" fill="#0f172a">Seret untuk menggeser</text></g>
    </g>
    <g fontFamily={SHEET_FONT} fill="#000">
      <g className="hm-panel"><rect x="404" y="16" width="140" height="50" fill="#fff" stroke="#000" strokeWidth="1.2" /><text x="474" y="29" textAnchor="middle" fontSize="6.6" fontWeight="bold">PETA ADMINISTRASI DESA</text><text x="474" y="46" textAnchor="middle" fontSize="11" fontWeight="bold">BETUNGAN</text><line x1="410" y1="50" x2="538" y2="50" stroke="#000" strokeWidth="1" /><text x="474" y="59" textAnchor="middle" fontSize="4.3" fill="#333">KECAMATAN SELEBAR - KABUPATEN KOTA BENGKULU</text></g>
      <g className="hm-panel"><rect x="404" y="72" width="38" height="46" fill="#fff" stroke="#000" strokeWidth="1.2" /><text x="423" y="82" textAnchor="middle" fontSize="5" fontWeight="bold">UTARA</text><circle cx="423" cy="101" r="12" fill="none" stroke="#000" strokeWidth="1" /><polygon points="423,90 420,101 423,99" fill="#000" /><polygon points="423,90 426,101 423,99" fill="#fff" stroke="#000" strokeWidth=".5" /><polygon points="423,112 426,101 423,103" fill="#000" /><polygon points="423,112 420,101 423,103" fill="#fff" stroke="#000" strokeWidth=".5" /></g>
      <g className="hm-panel"><rect x="448" y="72" width="96" height="46" fill="#fff" stroke="#000" strokeWidth="1.2" /><text x="496" y="82" textAnchor="middle" fontSize="5" fontWeight="bold">SKALA PETA</text><text x="496" y="94" textAnchor="middle" fontSize="7" fontWeight="bold" fontFamily={SHEET_MONO}>1 : 63.179</text><rect x="462" y="99" width="68" height="3.5" fill="#fff" stroke="#000" strokeWidth=".7" /><rect x="462" y="99" width="17" height="3.5" fill="#000" /><rect x="496" y="99" width="17" height="3.5" fill="#000" /><g fontFamily={SHEET_SANS} fontSize="4.5" fontWeight="bold"><text x="462" y="110">0</text><text x="496" y="110" textAnchor="middle">2 km</text><text x="530" y="110" textAnchor="end">4 km</text></g></g>
      <g className="hm-panel"><rect x="404" y="124" width="140" height="94" fill="#fff" stroke="#000" strokeWidth="1.2" /><text x="474" y="135" textAnchor="middle" fontSize="6" fontWeight="bold">LEGENDA</text><line x1="410" y1="138" x2="538" y2="138" stroke="#ccc" strokeWidth=".8" /><g fontFamily={SHEET_SANS} fontSize="5.6"><rect x="410" y="145" width="14" height="9" fill="#7be3b4" fillOpacity=".6" stroke="#dc2626" strokeWidth="1.5" /><text x="430" y="152.5" fontWeight="bold">Batas Desa Betungan</text><rect x="410" y="161" width="14" height="9" fill="rgba(100,116,139,.1)" stroke="#475569" strokeWidth="1" strokeDasharray="2 1.5" /><text x="430" y="168.5" fill="#334155">Batas Desa Sekitar</text><circle cx="417" cy="181" r="5" fill="#0b7a56" stroke="#000" strokeWidth=".8" /><text x="430" y="183" fill="#334155">AOI 1</text><text x="410" y="203" fontSize="4.6" fill="#64748b">Peta Dasar: Citra Satelit</text></g></g>
      <g className="hm-panel"><rect x="404" y="224" width="140" height="66" fill="#fff" stroke="#000" strokeWidth="1.2" /><text x="474" y="235" textAnchor="middle" fontSize="5.2" fontWeight="bold">KETERANGAN &amp; METADATA</text><g fontFamily={SHEET_SANS} fontSize="5"><text x="410" y="248" fill="#64748b">Wilayah:</text><text x="452" y="248" fontWeight="bold">Betungan</text><text x="410" y="257" fill="#64748b">Luas Est.:</text><text x="452" y="257">10,89 km²</text><text x="410" y="266" fill="#64748b">Proyeksi:</text><text x="452" y="266">Geografis (WGS 84)</text><text x="410" y="275" fill="#64748b">Sumber:</text><text x="452" y="275">BIG &amp; WebGIS PostGIS</text></g></g>
      <g className="hm-panel"><rect x="404" y="296" width="140" height="68" fill="#e8f0eb" stroke="#000" strokeWidth="1.2" /><g fill="#fff" stroke="#94a3b8" strokeWidth=".8"><polygon points="410,302 450,300 462,330 430,358 410,350" /><polygon points="450,300 500,304 504,340 462,330" /><polygon points="500,304 538,302 538,352 504,340" /><polygon points="430,358 462,330 504,340 490,360" /></g><polygon points="466,318 484,314 496,328 488,344 470,346 460,332" fill="#7dd3e8" stroke="#dc2626" strokeWidth="1.6" /></g>
    </g>
  </svg>
);

export function HomePage({
  homeRef, auth, onOpenApp, onShowAuth, onShowAccount,
}: {
  homeRef: RefObject<HTMLDivElement | null>;
  auth: Auth;
  onOpenApp: () => void;
  onShowAuth: () => void;
  onShowAccount: () => void;
}) {
  const [navSolid, setNavSolid] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [caseArticleOpen, setCaseArticleOpen] = useState(false);

  const goTo = (id: string) => {
    setNavOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const pilihPaket = (paketId: string) => {
    setNavOpen(false);
    if (!auth.user) { onShowAuth(); return; }
    const p = PAKET_KREDIT.find((x) => x.id === paketId) || PAKET_KREDIT[0];
    window.open(linkWaPaket(p, auth.user), '_blank', 'noopener,noreferrer');
  };

  const choosePlan = (planId: string) => {
    if (planId === 'kredit') {
      const best = PAKET_KREDIT.find((p) => p.badge) || PAKET_KREDIT[0];
      pilihPaket(best.id);
      return;
    }
    setNavOpen(false);
    onOpenApp();
  };

  return (
    <div className="gl-home" ref={homeRef} onScroll={(e) => setNavSolid(e.currentTarget.scrollTop > 24)}>
      <header className={`gl-nav ${navSolid || navOpen ? 'is-solid' : ''}`}>
        <span className="gl-progress" data-fx="progress" aria-hidden="true" />
        <button type="button" className="gl-brand" onClick={() => document.querySelector('.gl-home')?.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Petakilat, kembali ke atas">
          <span className="gl-brand__mark2">
            <img src={`${import.meta.env.BASE_URL}ProjectKalibata1.png`} alt="" width="78px" height="88px" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginTop: '16px' }} />
          </span>
          <span>
            <span className="gl-brand__name" style={{ display: 'block' }}>Peta<em className="gl-brand__acc">kilat</em></span>
            <span className="gl-brand__sub" style={{ display: 'block' }}>WebGIS Layout Desa Otomatis</span>
          </span>
        </button>

        <button type="button" className="gl-iconbtn gl-nav__toggle" onClick={() => setNavOpen((o) => !o)} aria-label={navOpen ? 'Tutup menu' : 'Buka menu'} aria-expanded={navOpen}>
          <Icon name={navOpen ? 'x' : 'menu'} size={20} />
        </button>

        <nav className={`gl-nav__links ${navOpen ? 'is-open' : ''}`} aria-label="Navigasi utama">
          <button type="button" className="gl-link" onClick={() => goTo('keunggulan')}>Keunggulan</button>
          <button type="button" className="gl-link" onClick={() => goTo('fitur')}>Fitur</button>
          <button type="button" className="gl-link" onClick={() => goTo('cara-kerja')}>Cara kerja</button>
          <button type="button" className="gl-link" onClick={() => goTo('studi-kasus')}>Studi kasus</button>
          {PAID_FEATURES_ENABLED && <button type="button" className="gl-link" onClick={() => goTo('harga')}>Harga</button>}
          <button type="button" className="gl-link" onClick={() => goTo('metodologi')}>Metodologi</button>
          <button type="button" className="gl-link" onClick={() => goTo('faq')}>FAQ</button>
          {auth.user ? (
            <button type="button" className="gl-link gl-credit" onClick={onShowAccount}>
              <UserCircle size={30} /> {auth.user.nama}
            </button>
          ) : (
            <button type="button" className="gf__cta1" onClick={onShowAuth}>Masuk</button>
          )}
        </nav>
      </header>

      <section className="gl-hero">
        <svg className="gl-hero__bolt" viewBox="0 0 200 320" aria-hidden="true" focusable="false">
          <defs><linearGradient id="gl-bolt-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b4f0d3" /><stop offset="1" stopColor="#3fc08b" /></linearGradient></defs>
          <polygon points="125,0 20,170 95,170 70,320 185,120 108,120" fill="url(#gl-bolt-g)" />
        </svg>
        <svg className="gl-hero__bolt gl-hero__bolt--2" viewBox="0 0 200 320" aria-hidden="true" focusable="false">
          <polygon points="125,0 20,170 95,170 70,320 185,120 108,120" fill="url(#gl-bolt-g)" />
        </svg>
        <div className="gl-hero__copy">
          <div className="gl-eyebrow"><Icon name="compass" size={14} /> Standar Perka BIG No. 3 Tahun 2016 · 100% Web</div>
          <h1>Peta administrasi desa siap cetak, tanpa GIS desktop</h1>
          <p>Petakilat mengotomatisasi penyusunan lembar peta desa se-Indonesia lengkap dengan 11 layer OSM Google Earth Engine, geotagging foto EXIF, 592 ikon Geosiana, gambar garis/poligon, inset 2 level, hingga ekspor PNG 600 DPI &amp; PDF A4.</p>
          <div className="gl-cta">
            <button type="button" className="gl-btn gl-btn--white gl-btn--highlight" onClick={() => { setNavOpen(false); onOpenApp(); }}>Buat peta sekarang</button>
            <button type="button" className="gl-btn gl-btn--outline" onClick={() => goTo('keunggulan')}>Lihat keunggulan</button>
          </div>
          <div className="gl-metrics">
            <div><b>38 Prov · 500+ Kab/Kota</b><span>80.000+ desa resmi BIG &amp; GEE</span></div>
            <div><b>11 Layer GEE OSM</b><span>Bangunan, jalan, lahan, POI, sungai</span></div>
            <div><b>3 Preset Layout</b><span>Lanskap, Potret &amp; Perka BIG 3/2016</span></div>
            <div><b>600 DPI &amp; PDF A4</b><span>Cetak tajam tanpa watermark</span></div>
          </div>
        </div>
        <div className="gl-sheet"><HeroSheet /></div>
      </section>

      <section id="keunggulan" className="gl-sect">
        <div className="gl-wrap">
          <div className="gl-head">
            <h2>Mengapa Petakilat dibuat?</h2>
            <p className="gl-lead">Memangkas kerumitan penyusunan peta administrasi desa dari berjam-jam di perangkat lunak desktop menjadi hitungan menit di peramban.</p>
          </div>
          <div className="gl-compare">
            {COMPARE_ROWS.map((r) => (
              <div className="gl-compare__row" key={r.topic}>
                <div className="gl-compare__topic">{r.topic}</div>
                <div className="gl-compare__old"><span>Cara Konvensional</span>{r.old}</div>
                <div className="gl-compare__new"><span>Dengan Petakilat</span>{r.now}</div>
              </div>
            ))}
          </div>
          <div className="gl-audience">
            {AUDIENCE.map((a) => (
              <article className="gl-audcard" key={a.title}>
                <span className="gl-audcard__tag">{a.tag}</span>
                <h3>{a.title}</h3>
                <p>{a.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="fitur" className="gl-sect gl-sect--tint">
        <div className="gl-wrap">
          <div className="gl-head">
            <h2>Semua instrumen kartografi dalam satu lembar kerja</h2>
            <p className="gl-lead">Dirancang khusus untuk produksi peta administrasi dan tematik desa secara cepat, akurat, dan siap cetak.</p>
          </div>
          <div className="gl-bento">
            {FEATURES.map((f, i) => (
              <div className={`gl-tile ${FEAT_CLASS[i]}`} key={f.title}>
                <div className="gl-tile__txt">
                  <span className={`gl-ic gl-ic--${FEAT_TONE[i]}`}><Icon name={f.icon} size={22} /></span>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </div>
                {i === 0 && (
                  <div className="gl-cascade" aria-hidden="true">
                    <div><small>Provinsi</small><b>Bengkulu</b></div>
                    <div><small>Kabupaten/kota</small><b>Kota Bengkulu</b></div>
                    <div><small>Desa/kelurahan</small><b>Kebun Keling</b></div>
                  </div>
                )}
                {i === 5 && <div className="gl-fmt" aria-hidden="true"><span>PNG 600 DPI</span><span>PDF A4</span></div>}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="cara-kerja" className="gl-sect">
        <div className="gl-wrap">
          <div className="gl-head">
            <h2>Alur pembuatan peta</h2>
            <p className="gl-lead">Empat langkah terstruktur dari memilih wilayah hingga berkas siap cetak.</p>
          </div>
          <ol className="gl-flow">
            {STEPS.map((st, i) => (
              <li key={st.title}>
                <span className="gl-step__n">{i + 1}</span>
                <h3>{st.title}</h3>
                <p>{st.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="studi-kasus" className="gl-sect gl-sect--tint">
        <div className="gl-wrap">
          <div className="gl-head">
            <span className="gl-audcard__tag" style={{ marginBottom: '10px' }}>Studi Kasus: Pertanahan &amp; Tanah Ulayat Kota Padang</span>
            <h2>Dari Sketsa Tangan ke Peta Kerja Siap Cetak dalam Hitungan Menit</h2>
            <p className="gl-lead">Siapkan peta situasi kelurahan lengkap dengan citra satelit, titik koordinat, dan foto patok lapangan untuk mendukung musyawarah batas tanah, administrasi nagari/desa, hingga survei pendahuluan.</p>
          </div>

          <div className="gl-case-grid">
            {CASE_HIGHLIGHTS.map((item) => (
              <article className="gl-audcard" key={item.title}>
                <span className="gl-ic gl-ic--teal" style={{ marginBottom: '12px' }}><Icon name={item.icon} size={20} /></span>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </article>
            ))}
          </div>

          <div className="gl-case-showcase">
            <div className="gl-case-showcase__copy">
              <span className="gl-audcard__tag">Contoh Penerapan · Kota Padang</span>
              <h3>Mengurai Benang Kusut Batas Tanah Ulayat Sebelum Pengukuran Resmi</h3>
              <p>Banyak permohonan pengakuan hak tanah ulayat/kaum maupun mediasi batas di tingkat Kerapatan Adat Nagari (KAN) dan kelurahan terhambat karena masih mengandalkan sketsa tangan tanpa skala dan tanpa posisi geografis.</p>
              <ul className="gl-case-list">
                <li><Icon name="check" size={16} /> <span>Pilih kelurahan di Kota Padang (mis. Air Pacah, Lubuk Minturun, Kapalo Koto) &amp; aktifkan Citra Satelit.</span></li>
                <li><Icon name="check" size={16} /> <span>Tandai sudut batas &amp; patok dengan Titik AOI + foto lapangan serta gambar poligon bidang tanah.</span></li>
                <li><Icon name="check" size={16} /> <span>Gunakan preset judul pertanahan dan disclaimer indikatif otomatis sebelum ekspor PDF A4.</span></li>
              </ul>
              <div className="gl-case-actions">
                <button type="button" className="gl-btn gl-btn--primary" onClick={() => { setNavOpen(false); onOpenApp(); }}>Buat Peta Kerja Sekarang</button>
                <button type="button" className="gl-btn" onClick={() => setCaseArticleOpen(true)}>Baca Panduan Lengkap</button>
              </div>
            </div>

            <div className="gl-case-preview" aria-label="Pratinjau contoh peta kerja situasi bidang tanah di Kelurahan Air Pacah, Kota Padang">
              <svg viewBox="0 0 460 300" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <linearGradient id="case-aoi-bg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#7dd3fc" />
                    <stop offset=".52" stopColor="#bae6fd" />
                    <stop offset=".53" stopColor="#4ade80" />
                    <stop offset="1" stopColor="#166534" />
                  </linearGradient>
                  <pattern id="case-grid" width="18" height="18" patternUnits="userSpaceOnUse">
                    <path d="M0 0H18M0 0V18" stroke="#ffffff" strokeOpacity=".08" strokeWidth=".7" fill="none" />
                  </pattern>
                </defs>
                <rect x="2" y="2" width="456" height="296" fill="#fff" stroke="#0f172a" strokeWidth="2" />
                <rect x="10" y="10" width="286" height="280" fill="#1b3a2e" stroke="#0f172a" strokeWidth="1.2" />
                <rect x="10" y="10" width="286" height="13" fill="#f8fafc" stroke="#0f172a" strokeWidth=".9" />
                <g fontFamily={SHEET_MONO} fontSize="5.4" fontWeight="bold" fill="#1e293b">
                  <text x="16" y="18.5">100° 23&apos; 10&quot; BT</text>
                  <text x="153" y="18.5" textAnchor="middle">GRID GEOGRAFIS WGS 84</text>
                  <text x="290" y="18.5" textAnchor="end">100° 24&apos; 05&quot; BT</text>
                </g>

                <rect x="10" y="23" width="286" height="254" fill="url(#case-grid)" />
                <ellipse cx="75" cy="95" rx="68" ry="40" fill="#254f3e" opacity=".7" />
                <ellipse cx="235" cy="220" rx="78" ry="45" fill="#254f3e" opacity=".75" />
                <path d="M10 196 Q98 164 176 190 T296 172" stroke="#60a5fa" strokeWidth="4.5" fill="none" opacity=".82" />
                <path d="M46 23 L118 277" stroke="#e2e8f0" strokeWidth="2.5" strokeDasharray="6 4" opacity=".42" />
                <polygon points="94,92 214,76 248,150 194,210 104,188" fill="rgba(245,158,11,0.3)" stroke="#f59e0b" strokeWidth="2.2" strokeLinejoin="round" />
                <circle cx="94" cy="92" r="5" fill="#dc2626" stroke="#fff" strokeWidth="1.6" />
                <circle cx="214" cy="76" r="5" fill="#dc2626" stroke="#fff" strokeWidth="1.6" />
                <circle cx="248" cy="150" r="5" fill="#dc2626" stroke="#fff" strokeWidth="1.6" />
                <rect x="115" y="124" width="106" height="20" rx="5" fill="rgba(255,255,255,0.94)" stroke="#f59e0b" strokeWidth=".8" />
                <text x="168" y="137" textAnchor="middle" fontFamily={SHEET_SANS} fontSize="7.4" fontWeight="bold" fill="#0f172a">Bidang Tanah Kaum (1,42 ha)</text>

                <line x1="65" y1="74" x2="94" y2="92" stroke="#10b981" strokeWidth="1.6" strokeDasharray="3 2" />
                <rect x="20" y="30" width="90" height="50" rx="4" fill="#fff" stroke="#0b7a56" strokeWidth="1.4" />
                <rect x="24" y="34" width="82" height="28" rx="2" fill="url(#case-aoi-bg)" />
                <rect x="61" y="47" width="8" height="12" fill="#e2e8f0" stroke="#334155" strokeWidth=".8" />
                <text x="65" y="73" textAnchor="middle" fontFamily={SHEET_SANS} fontSize="6.4" fontWeight="bold" fill="#0f172a">AOI 1 · Patok Beton</text>

                <rect x="18" y="254" width="64" height="15" rx="2" fill="rgba(255,255,255,0.92)" stroke="#0f172a" strokeWidth=".7" />
                <line x1="23" y1="264" x2="53" y2="264" stroke="#0f172a" strokeWidth="1.6" />
                <text x="58" y="264.5" fontFamily={SHEET_MONO} fontSize="5.8" fontWeight="bold" fill="#0f172a">100 m</text>

                <rect x="10" y="277" width="286" height="13" fill="#f8fafc" stroke="#0f172a" strokeWidth=".9" />
                <g fontFamily={SHEET_MONO} fontSize="5.4" fontWeight="bold" fill="#1e293b">
                  <text x="16" y="285.5">100° 23&apos; 10&quot; BT</text>
                  <text x="153" y="285.5" textAnchor="middle">0° 51&apos; 42&quot; LS · AIR PACAH</text>
                  <text x="290" y="285.5" textAnchor="end">100° 24&apos; 05&quot; BT</text>
                </g>

                <rect x="304" y="10" width="146" height="60" fill="#fff" stroke="#0f172a" strokeWidth="1.2" />
                <text x="377" y="23" textAnchor="middle" fontFamily={SHEET_FONT} fontSize="6.8" fontWeight="bold" fill="#0f172a">PETA KERJA MUSYAWARAH</text>
                <text x="377" y="34" textAnchor="middle" fontFamily={SHEET_FONT} fontSize="6.8" fontWeight="bold" fill="#0f172a">BATAS TANAH KAUM / ULAYAT</text>
                <line x1="314" y1="39" x2="440" y2="39" stroke="#cbd5e1" strokeWidth=".8" />
                <text x="377" y="51" textAnchor="middle" fontFamily={SHEET_SANS} fontSize="8.4" fontWeight="bold" fill="#0b7a56">KEL. AIR PACAH</text>
                <text x="377" y="62" textAnchor="middle" fontFamily={SHEET_SANS} fontSize="5.5" fill="#475569">KOTA PADANG · SUMATERA BARAT</text>

                <rect x="304" y="76" width="146" height="88" fill="#fff" stroke="#0f172a" strokeWidth="1.2" />
                <text x="377" y="88" textAnchor="middle" fontFamily={SHEET_FONT} fontSize="6.6" fontWeight="bold" fill="#0f172a">LEGENDA</text>
                <line x1="312" y1="92" x2="442" y2="92" stroke="#e2e8f0" strokeWidth=".8" />
                <rect x="313" y="100" width="13" height="8.5" fill="rgba(245,158,11,0.35)" stroke="#f59e0b" strokeWidth="1.4" />
                <text x="332" y="107" fontFamily={SHEET_SANS} fontSize="6.5" fill="#0f172a">Perkiraan Bidang Tanah</text>
                <circle cx="319.5" cy="120.5" r="3.8" fill="#dc2626" />
                <text x="332" y="123" fontFamily={SHEET_SANS} fontSize="6.5" fill="#0f172a">Titik Patok &amp; Foto AOI</text>
                <line x1="313" y1="136" x2="326" y2="136" stroke="#60a5fa" strokeWidth="2.8" />
                <text x="332" y="138.5" fontFamily={SHEET_SANS} fontSize="6.5" fill="#0f172a">Batas Alam / Sungai</text>
                <text x="313" y="155" fontFamily={SHEET_SANS} fontSize="5.8" fill="#64748b">Peta Dasar: Citra Satelit · Skala 1:2.500</text>

                <rect x="304" y="170" width="146" height="70" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.2" />
                <text x="312" y="183" fontFamily={SHEET_SANS} fontSize="6" fontWeight="bold" fill="#0f172a">Keterangan &amp; Disclaimer:</text>
                <text x="312" y="195" fontFamily={SHEET_SANS} fontSize="5.5" fill="#334155">Peta kerja indikatif untuk identifikasi</text>
                <text x="312" y="204" fontFamily={SHEET_SANS} fontSize="5.5" fill="#334155">awal &amp; musyawarah KAN/kelurahan,</text>
                <text x="312" y="213" fontFamily={SHEET_SANS} fontSize="5.5" fill="#334155">bukan dokumen ukur kadastral resmi.</text>
                <text x="312" y="229" fontFamily={SHEET_SANS} fontSize="5.3" fill="#64748b">Sumber: Batas BIG &amp; Survei Lapangan</text>

                <rect x="304" y="246" width="146" height="44" fill="#fff" stroke="#0f172a" strokeWidth="1.2" />
                <text x="377" y="258" textAnchor="middle" fontFamily={SHEET_SANS} fontSize="5.8" fill="#334155">Diketahui Mamak Kepala Waris / KAN</text>
                <line x1="334" y1="280" x2="420" y2="280" stroke="#0f172a" strokeWidth=".8" />
              </svg>
            </div>
          </div>
        </div>
      </section>

      {PAID_FEATURES_ENABLED && (
        <section id="harga" className="gl-sect gl-sect--tint">
          <div className="gl-wrap">
            <div className="gl-head">
              <h2>Bayar sesuai pemakaian</h2>
              <p className="gl-lead">Tanpa langganan. Kredit hanya berkurang ketika Anda mengekspor peta tanpa watermark.</p>
            </div>
            <div className="gl-plans">
              {PLANS.map((pl) => (
                <article className={`gl-plan ${pl.hi ? 'gl-plan--hi' : ''}`} key={pl.id}>
                  {pl.badge && <span className="gl-plan__badge">{pl.badge}</span>}
                  <div className="gl-plan__main">
                    <h3>{pl.name}</h3>
                    <div className="gl-plan__price">{pl.price} <span className="gl-plan__unit">{pl.unit}</span></div>
                    <p className="gl-plan__blurb">{pl.blurb}</p>
                    <ul>{pl.feats.map((ft) => <li key={ft}><Icon name="check" size={16} /> <span>{ft}</span></li>)}</ul>
                  </div>
                  <div className="gl-plan__buy">
                    {pl.packs.length > 0 && (
                      <div className="gl-packs">
                        {pl.packs.map((pk) => (
                          <button type="button" key={pk.id} className={`gl-pack ${pk.best ? 'gl-pack--best' : ''}`} onClick={() => pilihPaket(pk.id)}>
                            <span className="gl-pack__n">{pk.n}{pk.tag && <i>{pk.tag}</i>}</span>
                            <b>{pk.p}</b>
                          </button>
                        ))}
                      </div>
                    )}
                    <button type="button" className={`gl-btn ${pl.hi ? 'gl-btn--white' : 'gl-btn--primary'}`} onClick={() => choosePlan(pl.id)}>{pl.cta}</button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <section id="metodologi" className="gl-sect gl-sect--tint">
        <div className="gl-wrap">
          <div className="gl-head">
            <h2>Arsitektur, data, dan metodologi</h2>
            <p className="gl-lead">Dibangun dengan Rust (Axum), React, MapLibre GL JS, Turf.js, serta integrasi data BIG &amp; Google Earth Engine.</p>
          </div>
          <dl className="gl-spec">{SPECS.map((sp) => <div key={sp.k}><dt>{sp.k}</dt><dd>{sp.v}</dd></div>)}</dl>
        </div>
      </section>

      <section id="faq" className="gl-sect">
        <div className="gl-wrap">
          <div className="gl-head"><h2>Pertanyaan yang sering diajukan</h2></div>
          <div className="gl-faq">
            {FAQS.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
          </div>
        </div>
      </section>

      <SiteFooter goTo={goTo} openApp={() => { setNavOpen(false); onOpenApp(); }} />

      {caseArticleOpen && (
        <div className="gl-case-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="case-article-title" onClick={() => setCaseArticleOpen(false)}>
          <div className="gl-case-modal" onClick={(e) => e.stopPropagation()}>
            <div className="gl-case-modal__head">
              <div>
                <span className="gl-audcard__tag">Panduan &amp; Studi Kasus Kota Padang</span>
                <h2 id="case-article-title">Mengurai Benang Kusut Batas Tanah Ulayat di Padang: Pentingnya Peta Kerja Visual Sebelum Pengukuran Resmi</h2>
              </div>
              <button type="button" className="gl-iconbtn" onClick={() => setCaseArticleOpen(false)} aria-label="Tutup panduan">
                <Icon name="x" size={18} />
              </button>
            </div>
            <div className="gl-case-modal__body">
              <p>Persoalan pertanahan di Kota Padang memiliki karakteristik unik. Di balik pesatnya pembangunan di wilayah seperti Koto Tangah, Pauh, maupun Kuranji, terdapat dinamika penguasaan lahan yang bersinggungan langsung dengan hukum adat Minangkabau. Tanpa dokumentasi spasial awal yang jelas, musyawarah kaum maupun pemberkasan administrasi sering menemui jalan buntu.</p>

              <h3>A. Tiga Akar Masalah Utama Bidang Tanah di Padang</h3>
              <ul>
                <li><strong>Kompleksitas Tanah Ulayat (Pusako Tinggi &amp; Kaum):</strong> Dikuasai secara komunal berdasarkan garis keturunan matrilineal; konflik kerap muncul saat peralihan hak, gadai, atau pengajuan sertipikat tanpa konsensus penuh kaum dan <em>mamak kepala waris</em>.</li>
                <li><strong>Tumpang Tindih Batas &amp; Klaim Penguasaan Fisik:</strong> Perbedaan antara batas alam turun-temurun (pohon, parit, pematang) dan kondisi fisik terkini memicu klaim ganda.</li>
                <li><strong>Kendala Administrasi Pengadaan Tanah:</strong> Ganti rugi dan pembebasan lahan sering tertunda akibat ketidakcocokan antara data fisik lapangan, catatan PBB, dan surat keterangan adat.</li>
              </ul>

              <h3>B. Mengapa Peta Situasi Awal Krusial bagi KAN dan Kelurahan?</h3>
              <p>Sebelum BPN melakukan pengukuran kadastral resmi (seperti PTSL atau pengukuran rutin), tahap paling menentukan terjadi di musyawarah kaum, verifikasi Kerapatan Adat Nagari (KAN), dan kelurahan. Sketsa coretan tangan tidak memiliki skala, arah mata angin, maupun bukti visual patok di lapangan.</p>

              <h3>C. Langkah Praktis Menyusun Peta Kerja di Peta Kilat</h3>
              <ol>
                <li><strong>Pilih Wilayah Administrasi Spesifik:</strong> Pilih Provinsi Sumatera Barat → Kota Padang → Kelurahan lokasi objek tanah (misalnya Air Pacah, Lubuk Minturun, atau Kapalo Koto).</li>
                <li><strong>Aktifkan Peta Dasar Citra Satelit:</strong> Cocokkan objek fisik nyata (atap bangunan, jalan setapak, irigasi, batas kebun) dengan <em>ranji</em> kaum.</li>
                <li><strong>Tandai Batas &amp; Patok dengan Titik AOI + Foto Lapangan:</strong> Sematkan foto patok beton, plang tanah kaum, atau batas sungai langsung pada koordinat serta gambar poligon bidang tanah untuk estimasi luas.</li>
                <li><strong>Lengkapi Identitas, Disclaimer &amp; Unduh PDF A4:</strong> Pilih preset judul pertanahan, aktifkan disclaimer indikatif, lalu unduh PDF A4 atau PNG resolusi tinggi.</li>
              </ol>

              <div className="gl-case-disclaimer">
                <strong>Disclaimer Hukum:</strong> Peta yang disusun melalui Peta Kilat menggunakan batas administrasi indikatif dari Badan Informasi Geospasial (BIG) dan berfungsi sebagai <strong>peta kerja/sketsa pendukung visual awal</strong>, bukan merupakan alat bukti kepemilikan hak atas tanah maupun pengganti Surat Ukur resmi dari Kementerian ATR/BPN.
              </div>
            </div>
            <div className="gl-case-modal__foot">
              <button type="button" className="gl-btn" onClick={() => setCaseArticleOpen(false)}>Tutup</button>
              <button type="button" className="gl-btn gl-btn--primary" onClick={() => { setCaseArticleOpen(false); onOpenApp(); }}>Mulai Buat Peta Kerja</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
