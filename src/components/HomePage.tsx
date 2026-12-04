import { useState, type RefObject } from 'react';
import { UserCircle } from 'lucide-react';
import { SiteFooter } from '../SiteFooter';
import { type Auth, PAKET_KREDIT, PAID_FEATURES_ENABLED, hemat, rupiah, linkWaPaket } from '../auth';
import { AVAILABLE_KEYS, SHEET_FONT, SHEET_MONO, SHEET_SANS } from '../mapConfig';
import { Icon } from './UiPrimitives';

const FMT_KABKOTA = 'lebih dari 500';
const FMT_DESA = 'lebih dari 80.000';
const RINGKAS_KABKOTA = '500+';
const RINGKAS_DESA = '80 ribu+';

const FEATURES = [
  { icon: 'pin', title: 'Wilayah bertingkat', text: `Pilih provinsi, kabupaten/kota, lalu desa atau kelurahan. Cari desa apa pun di seluruh Indonesia, dari ${FMT_KABKOTA} kabupaten/kota dan ${FMT_DESA} desa dan kelurahan. Batas desa di sekitarnya ikut tampil sebagai konteks.` },
  { icon: 'file', title: 'Lembar peta otomatis', text: 'Judul, arah utara, skala, legenda, dan metadata tersusun mengikuti wilayah yang Anda pilih.' },
  { icon: 'layers', title: 'Banyak peta dasar', text: 'Citra satelit, peta terang, mode gelap, jalan, dan topografi. Carto tersedia bila API key gratisnya diisi.' },
  { icon: 'image', title: 'Titik AOI dan foto', text: 'Tandai lokasi, tempel foto lapangan dengan keterangannya, lalu hubungkan dengan garis penunjuk yang bisa digeser.' },
  { icon: 'compass', title: 'Peta inset', text: 'Inset menunjukkan letak desa terhadap wilayah sekitarnya, dengan peta dasar yang bisa dipilih sendiri.' },
  { icon: 'download', title: 'Ekspor siap cetak', text: 'Unduh PNG resolusi tinggi atau PDF A4 lanskap langsung dari lembar peta.' },
];
const FEAT_CLASS = ['gl-tile--w4 gl-tile--dark gl-tile--split', '', '', '', '', 'gl-tile--w6 gl-tile--tint gl-tile--split'];
const FEAT_TONE = ['red', 'teal', 'blue', 'green', 'teal', 'ink'];

const STEPS = [
  { title: 'Pilih wilayah', text: 'Tentukan provinsi, kabupaten/kota, dan desa atau unggah file SHP/GeoJSON.' },
  { title: 'Atur tampilan', text: 'Pilih peta dasar, warna isi, garis batas, dan label.' },
  { title: 'Tambah titik dan foto', text: 'Tandai lokasi penting dan lampirkan foto beserta keterangannya.' },
  { title: 'Unduh hasil', text: 'Periksa lembar peta, lalu ekspor sebagai PNG atau PDF.' },
];

const PACK_ITEMS = PAKET_KREDIT.map((p) => ({
  id: p.id, n: `${p.kredit} kredit`, p: rupiah(p.harga),
  tag: hemat(p) > 0 ? `Hemat ${rupiah(hemat(p))}` : undefined, best: !!p.badge,
}));
const RINGKAS_PAKET = PAKET_KREDIT.map((p) => `${rupiah(p.harga)} untuk ${p.kredit} kredit`).join(', ');
const PLANS = [{
  id: 'kredit', name: 'Paket kredit', price: 'Rp20.000', unit: 'per kredit', hi: true, badge: 'Paling hemat',
  blurb: 'Bayar sesuai pemakaian. Satu kredit untuk satu kali ekspor PNG atau PDF. Menyusun peta tidak mengurangi kredit, tetapi saldo minimal 1 kredit dibutuhkan untuk memilih wilayah.',
  feats: ['Ekspor tanpa watermark', 'Resolusi cetak penuh', 'Kredit berlaku 12 bulan'],
  packs: PACK_ITEMS, cta: 'Pesan lewat WhatsApp',
}];

const SPECS = [
  { k: 'Batas wilayah', v: 'Batas administrasi desa/kelurahan dari Badan Informasi Geospasial (BIG).' },
  { k: 'Cakupan data', v: `Sabang sampai Merauke: 38 provinsi, ${FMT_KABKOTA} kabupaten/kota, dan ${FMT_DESA} desa/kelurahan.` },
  { k: 'Penyimpanan data', v: 'Google Earth Engine (GEE).' },
  { k: 'Peta dasar', v: 'Esri (citra, jalan, topografi, kanvas abu-abu), OpenStreetMap, OpenTopoMap, serta Carto (Positron, Voyager, Dark Matter).' },
  { k: 'Penggambaran peta', v: 'MapLibre GL JS. Luas dan batas tampilan dihitung dengan Turf.js.' },
  { k: 'Koordinat', v: 'Geografis WGS 84.' },
  { k: 'Skala', v: 'Dihitung dari zoom dan lintang dengan asumsi layar 96 DPI.' },
  { k: 'Luas wilayah', v: 'Memakai atribut LUAS.' },
  { k: 'Ekspor', v: 'PNG lewat html-to-image, PDF A4 lanskap lewat jsPDF.' },
];

const FAQS = [
  { q: 'Apakah titik AOI dan foto saya tersimpan?', a: 'Tidak. Titik, foto, dan pengaturan hanya ada di browser selama halaman terbuka. Ekspor ke PNG atau PDF sebelum menutup atau memuat ulang halaman.' },
  { q: 'Seberapa akurat skala pada peta?', a: 'Skala dihitung dari zoom dan lintang peta dengan asumsi layar 96 DPI. Ukuran akhir di kertas bergantung pada hasil ekspor dan pengaturan cetak.' },
  { q: 'Dari mana data batas desa berasal?', a: 'Dari Badan Informasi Geospasial (BIG), disimpan di GEE dan disajikan lewat server API.' },
  { q: 'Berapa banyak wilayah yang tersedia?', a: `Tersedia ${FMT_KABKOTA} kabupaten/kota dan ${FMT_DESA} desa/kelurahan di seluruh Indonesia.` },
  { q: 'Daftar provinsi tidak muncul. Apa yang harus dilakukan?', a: 'Aplikasi mengambil data wilayah dari server API. Pastikan internet anda berjalan lancar, lalu tekan coba lagi atau refresh browser anda.' },
  { q: 'Format apa saja yang bisa diunduh?', a: 'PNG resolusi tinggi dan PDF A4 lanskap.' },
  ...(PAID_FEATURES_ENABLED ? [
    { q: 'Berapa harga kredit?', a: `Satu kredit Rp20.000. Paket yang tersedia: ${RINGKAS_PAKET}. Semakin besar paketnya, semakin murah harga per kredit.` },
    { q: 'Bagaimana cara membeli kredit?', a: 'Pilih paket di halaman ini atau di dalam akun Anda. Chat WhatsApp ke admin terbuka dengan pesan pesanan yang sudah terisi. Setelah pembayaran dikonfirmasi, admin menambahkan kredit ke akun Anda.' },
    { q: 'Apa yang dihitung sebagai satu kredit?', a: 'Satu kali ekspor PNG atau PDF A4 dari satu lembar peta.' },
    { q: 'Apakah kredit bisa kedaluwarsa?', a: 'Kredit berlaku 12 bulan sejak tanggal pembelian.' },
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
            <span className="gl-brand__sub" style={{ display: 'block' }}>Buat Peta Secepat Kilat</span>
          </span>
        </button>

        <button type="button" className="gl-iconbtn gl-nav__toggle" onClick={() => setNavOpen((o) => !o)} aria-label={navOpen ? 'Tutup menu' : 'Buka menu'} aria-expanded={navOpen}>
          <Icon name={navOpen ? 'x' : 'menu'} size={20} />
        </button>

        <nav className={`gl-nav__links ${navOpen ? 'is-open' : ''}`} aria-label="Navigasi utama">
          <button type="button" className="gl-link" onClick={() => goTo('fitur')}>Fitur</button>
          <button type="button" className="gl-link" onClick={() => goTo('cara-kerja')}>Cara kerja</button>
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
          <h1>Susun peta administrasi desa yang siap cetak</h1>
          <p>Petakilat menyusun lembar peta desa atau kelurahan lengkap dengan judul, arah utara, skala, legenda, dan metadata. Pilih wilayah, atur tampilan, lalu unduh sebagai PNG atau PDF A4.</p>
          <div className="gl-cta">
            <button type="button" className="gl-btn gl-btn--white gl-btn--highlight" onClick={() => { setNavOpen(false); onOpenApp(); }}>Buat peta sekarang</button>
            <button type="button" className="gl-btn gl-btn--outline" onClick={() => goTo('cara-kerja')}>Lihat cara kerja</button>
          </div>
          <ul className="gl-hero__facts">
            <li><Icon name="check" size={16} /> Sabang sampai Merauke, 38 provinsi</li>
            <li><Icon name="check" size={16} /> Cari desa apa pun dari {RINGKAS_DESA} desa dan kelurahan</li>
            <li><Icon name="check" size={16} /> Koordinat WGS 84</li>
            <li><Icon name="check" size={16} /> {AVAILABLE_KEYS.length} pilihan peta dasar</li>
            <li><Icon name="check" size={16} /> PNG dan PDF A4</li>
          </ul>
        </div>
        <div className="gl-sheet"><HeroSheet /></div>
      </section>

      <section id="tentang" className="gl-sect">
        <div className="gl-wrap gl-about">
          <div>
            <h2>Tentang Petakilat</h2>
            <p className="gl-lead">Petakilat adalah aplikasi web untuk membuat peta administrasi desa dan kelurahan dengan tata letak kartografi, mengikuti gaya lembar peta cetak seperti pada QGIS Print Composer.</p>
            <p className="gl-lead">Seluruh proses berjalan di browser: dari memilih wilayah, mengatur simbologi, menambahkan foto lapangan, sampai mengunduh hasilnya.</p>
          </div>
          <dl className="gl-facts">
            <div><dt>Cakupan</dt><dd>Sabang sampai Merauke, 38 provinsi</dd></div>
            <div><dt>Yang bisa dicari</dt><dd>{RINGKAS_KABKOTA} kabupaten/kota, {RINGKAS_DESA} desa dan kelurahan</dd></div>
            <div><dt>Koordinat</dt><dd>Geografis WGS 84</dd></div>
            <div><dt>Peta dasar</dt><dd>{AVAILABLE_KEYS.length} pilihan</dd></div>
            <div><dt>Skala</dt><dd>Otomatis dari zoom peta</dd></div>
            <div><dt>Ekspor</dt><dd>PNG dan PDF A4 lanskap</dd></div>
          </dl>
        </div>
      </section>

      <section id="fitur" className="gl-sect gl-sect--tint">
        <div className="gl-wrap">
          <div className="gl-head">
            <h2>Semua yang dibutuhkan satu lembar peta</h2>
            <p className="gl-lead">Dari pemilihan wilayah sampai berkas siap cetak, tanpa perangkat lunak tambahan.</p>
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
                    <div><small>Desa/kelurahan</small><b>Betungan</b></div>
                  </div>
                )}
                {i === 5 && <div className="gl-fmt" aria-hidden="true"><span>PNG</span><span>PDF A4</span></div>}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="cara-kerja" className="gl-sect">
        <div className="gl-wrap">
          <div className="gl-head">
            <h2>Cara kerja</h2>
            <p className="gl-lead">Empat langkah dari wilayah kosong sampai peta siap cetak.</p>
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

      <section id="metodologi" className="gl-sect">
        <div className="gl-wrap">
          <div className="gl-head">
            <h2>Data dan metodologi</h2>
            <p className="gl-lead">Dari mana data berasal dan bagaimana hasilnya dihitung.</p>
          </div>
          <dl className="gl-spec">{SPECS.map((sp) => <div key={sp.k}><dt>{sp.k}</dt><dd>{sp.v}</dd></div>)}</dl>
        </div>
      </section>

      <section id="faq" className="gl-sect gl-sect--tint">
        <div className="gl-wrap">
          <div className="gl-head"><h2>Pertanyaan yang sering diajukan</h2></div>
          <div className="gl-faq">
            {FAQS.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
          </div>
        </div>
      </section>

      <SiteFooter goTo={goTo} openApp={() => { setNavOpen(false); onOpenApp(); }} />
    </div>
  );
}
