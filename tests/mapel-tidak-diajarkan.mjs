// Uji: mapel yang tidak diajarkan di XI TKJ (Sejarah, Konsentrasi Keahlian TKJ, Koding dan Kecerdasan Artifisial,
// Spreadsheet / Pengolah Angka) tidak muncul di input nilai, progres, pengingat, atur pengampu, leger, dan cetak rapor.
// Keamanan Jaringan juga dilepas dari X TKJ (X TKJ hanya punya satu mapel kejuruan TKJ). Kelas lain tidak berubah, dan nilai lama di Sheets tidak dihapus.
// Jalankan: npm install jsdom@26 lalu node tests/mapel-tidak-diajarkan.mjs index.html
import fs from 'node:fs';
const html = fs.readFileSync(process.argv[2], 'utf8');
const KONS_TKJ = 'Konsentrasi Keahlian Teknik Komputer dan Jaringan (TKJ)';
const KODING = 'Koding dan Kecerdasan Artifisial', SPREAD = 'Spreadsheet / Pengolah Angka', SEJARAH = 'Sejarah';
const DILEPAS = [SEJARAH, KONS_TKJ, KODING, SPREAD];
const DPK_TKJ = 'Dasar-Dasar Teknik Jaringan Komputer dan Telekomunikasi';
const users = [
  { username: 'jauhari.saputra', password: 'x', nama: 'Jauhari Saputra, S.Kom.', role: 'admin', ampu: 'DPK, TKBL, TJKN, KJ (X TKJ, XI TKJ, XII TKJ)' },
  { username: 'fajar', password: 'x', nama: 'Fajar Sharon Ginting, S. Pd', role: 'walas', ampu: 'Wali Kelas XI TKJ | PJOK (Kelas X, XI, XII)' },
  { username: 'lilina', password: 'x', nama: 'Lilina Sari, S.Kom', role: 'guru', ampu: 'Koding (X, XI, XII)' },
  { username: 'siswanto', password: 'x', nama: 'A. Siswanto, S.Pd.Kim', role: 'guru', ampu: 'Sejarah (Kelas X, XI) & Matematika (Kelas XI, XII)' },
  { username: 'romi', password: 'x', nama: 'Romi Hardi, S.Kom', role: 'guru', ampu: 'Spread Sheet & DPK' },
];
const TKJ = 'Teknik Komputer dan Jaringan';
const siswa = [
  { nis: '100', nisn: '', nama: 'A1', kelas: 'X TKJ', jurusan: TKJ, status: '' },
  { nis: '200', nisn: '', nama: 'B1', kelas: 'XI TKJ', jurusan: TKJ, status: '' },
  { nis: '201', nisn: '', nama: 'B2', kelas: 'XI TKJ', jurusan: TKJ, status: '' },
  { nis: '300', nisn: '', nama: 'C1', kelas: 'XII TKJ', jurusan: TKJ, status: '' },
  { nis: '400', nisn: '', nama: 'D1', kelas: 'XI AKL', jurusan: 'Akuntansi dan Keuangan Lembaga', status: '' },
  { nis: '500', nisn: '', nama: 'E1', kelas: 'XI OTKP', jurusan: 'Otomatisasi dan Tata Kelola Perkantoran', status: '' },
];
const n = (nis, mapel, nilai_akhir) => ({ nis, mapel, nilai_akhir, tp_tercapai: '', tp_bimbingan: '', deskripsi: '', komponen_json: '' });
const db = {
  nilai: [n('200', KONS_TKJ, 48), n('201', KONS_TKJ, 45), n('200', 'Keamanan Jaringan', 85), n('201', 'Keamanan Jaringan', 88),
    n('200', 'Matematika', 72), n('300', KONS_TKJ, 80), n('300', 'Administrasi Infrastruktur Jaringan', 80), n('300', 'Administrasi Sistem Jaringan', 80), n('300', KODING, 81), n('100', SEJARAH, 77), n('100', 'Keamanan Jaringan', 80), n('100', DPK_TKJ, 84), n('300', 'Keamanan Jaringan', 86)],
  log: []
};
function gas(body) {
  db.log.push(body.action);
  switch (body.action) {
    case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: u, syncToken: 'tok-' + u.username } : { status: 'error', message: 'x' }; }
    case 'getAll': return { status: 'ok', data: { users, siswa, tpList: [], nilai: db.nilai, walas: [] } };
    default: return { status: 'ok' };
  }
}
const { JSDOM, VirtualConsole } = await import('jsdom');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function device(name, presetLocal) {
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if (!/Could not load|Not implemented: (navigation|HTMLCanvas|window\.scrollTo)/.test(e.message)) console.log(`  [${name}] jsdomError`, e.message.slice(0, 200)); });
  const dom = new JSDOM(html.replace(/<script src="[^"]*"[^>]*><\/script>/g, ''), {
    url: 'https://app.test/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(win) {
      win.lucide = { createIcons() {} };
      win.structuredClone = structuredClone;
      win.CSS = win.CSS || { escape: s => String(s).replace(/["\\]/g, '\\$&') };
      win.alert = () => {};
      win.confirm = () => true;
      win.scrollTo = () => {};
      if (!win.HTMLDialogElement.prototype.close) { win.HTMLDialogElement.prototype.close = function(){}; win.HTMLDialogElement.prototype.showModal = function(){}; }
      win.fetch = async (url, opts = {}) => {
        const body = opts.method === 'POST' ? JSON.parse(opts.body) : { action: new URL(url).searchParams.get('action') };
        return { json: async () => structuredClone(gas(body)), ok: true };
      };
      if (presetLocal) presetLocal(win);
    }
  });
  await sleep(50);
  const win = dom.window;
  return { win, doc: win.document, ev: code => win.eval(code), close: () => win.close() };
}
async function login(d, u) {
  const doc = d.doc;
  doc.getElementById('login-user').value = u; doc.getElementById('login-pass').value = 'x';
  doc.getElementById('btn-login').click();
  for (let i = 0; i < 100 && doc.getElementById('app-screen').classList.contains('hidden'); i++) await sleep(50);
  if (doc.getElementById('app-screen').classList.contains('hidden')) throw new Error('login gagal ' + u);
  await sleep(100);
}
let ok = true; const check = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) ok = false; };
const J = JSON.stringify;
const tidakAda = (daftar, label) => { const sisa = DILEPAS.filter(m => daftar.includes(m)); check(!sisa.length, `${label} tanpa mapel yang dilepas${sisa.length ? ' (masih: ' + sisa.join(', ') + ')' : ''}`); };
const teksRapor = (d, nis) => d.ev(`(() => { const s = db.siswa.find(x => x.nis === ${J(nis)}); ensureSiswaDefaults(s);
  const div = document.createElement('div'); div.innerHTML = buildSingleRaporHtml(s, false);
  return [...div.querySelectorAll('.rapor-tabel-akademik tr')].map(r => r.textContent.replace(/\\s+/g, ' ')).join('\\n'); })()`);

// 1. Admin: daftar mapel per kelas, atur pengampu, leger, input nilai, cetak rapor
{
  const d = await device('ADMIN');
  await login(d, 'jauhari.saputra');
  const xiTkj = d.ev(`getMapelForContext('XI TKJ', ${J(TKJ)})`);
  tidakAda(xiTkj, 'Daftar mapel XI TKJ');
  for (const m of ['Keamanan Jaringan', 'Administrasi Sistem Jaringan', 'Produk Kreatif & Pemrograman Jaringan', 'Administrasi Infrastruktur Jaringan',
    'Matematika', 'Bahasa Inggris', 'Kreativitas, Inovasi, dan Kewirausahaan', 'Pendidikan Jasmani, Olahraga, dan Kesehatan'])
    check(xiTkj.includes(m), `XI TKJ tetap punya ${m}`);
  const xTkj = d.ev(`getMapelForContext('X TKJ', ${J(TKJ)})`), xiiTkj = d.ev(`getMapelForContext('XII TKJ', ${J(TKJ)})`);
  check(xTkj.includes(SEJARAH) && xTkj.includes(KODING), 'X TKJ tidak berubah (Sejarah, Koding tetap ada)');
  check(xiiTkj.includes(KONS_TKJ) && xiiTkj.includes(KODING) && xiiTkj.includes(SPREAD), 'XII TKJ tidak berubah (Konsentrasi TKJ, Koding, Spreadsheet tetap ada)');
  const xiAkl = d.ev(`getMapelForContext('XI AKL')`), xiOtkp = d.ev(`getMapelForContext('XI OTKP')`);
  check(xiAkl.includes(SEJARAH) && xiAkl.includes('Konsentrasi Keahlian Akuntansi (AKL)'), 'XI AKL tidak berubah (Sejarah, Konsentrasi AKL)');
  check(xiOtkp.includes(SEJARAH) && xiOtkp.includes(KODING), 'XI OTKP tidak berubah (Sejarah, Koding)');

  const atur = d.ev(`dataAturPengampu().filter(b => b.kelas === 'XI TKJ').map(b => b.mapel)`);
  tidakAda(atur, 'Atur Guru Pengampu XI TKJ');
  check(d.ev(`dataAturPengampu().some(b => b.kelas === 'X TKJ' && b.mapel === 'Sejarah')`), 'Atur Guru Pengampu X TKJ tetap memuat Sejarah');

  const leger = d.ev(`dataLeger('XI TKJ').mapel`);
  tidakAda(leger, 'Leger XI TKJ');
  check(leger.includes('Keamanan Jaringan') && leger.includes('Matematika'), `Leger XI TKJ memuat Keamanan Jaringan dan Matematika (${J(leger)})`);
  const ringkas = d.ev(`hitungRingkasNilai(db.siswa.find(x => x.nis === '200'))`);
  check(ringkas.total === 157 && ringkas.jml === 2, `Jumlah nilai B1 tidak menghitung Konsentrasi TKJ (total ${ringkas.total}, ${ringkas.jml} mapel)`);
  check(J(d.ev(`dataLeger('XII TKJ').mapel`)).includes(KONS_TKJ), 'Leger XII TKJ tetap memuat Konsentrasi TKJ');

  d.ev(`selectedKelas = 'XI TKJ'; selectedMapel = ${J(KONS_TKJ)}; navigate('input-nilai')`);
  await sleep(50);
  const opsi = [...d.doc.querySelectorAll('#main-content select option')].map(o => o.value);
  tidakAda(opsi, 'Pilihan mapel di Nilai Akademik XI TKJ');
  check(d.ev(`selectedMapel`) !== KONS_TKJ, `Mapel terpilih pindah dari Konsentrasi TKJ (${d.ev('selectedMapel')})`);

  const rapor = teksRapor(d, '200');
  check(!/Sejarah|Konsentrasi Keahlian Teknik|Koding|Spreadsheet/.test(rapor), 'Cetak rapor XI TKJ tanpa keempat mapel');
  check(/Keamanan Jaringan/.test(rapor) && /Matematika/.test(rapor), 'Cetak rapor XI TKJ tetap memuat Keamanan Jaringan dan Matematika');
  check(/Konsentrasi Keahlian Teknik/.test(teksRapor(d, '300')), 'Cetak rapor XII TKJ tetap memuat Konsentrasi TKJ');

  check(d.ev(`db.siswa.find(x => x.nis === '200').nilaiMapel[${J(KONS_TKJ)}]?.nilai`) === 48, 'Nilai lama Konsentrasi TKJ B1 (48) tetap ada di data, hanya disembunyikan');
  check(!db.log.some(a => /save|delete|hapus/i.test(a)), `Tidak ada data yang dikirim/dihapus ke Sheets (${J([...new Set(db.log)])})`);
  d.close();
}

// 1b. Keamanan Jaringan dilepas dari X TKJ, tetap ada di XI dan XII TKJ
{
  const d = await device('ADMIN-X');
  await login(d, 'jauhari.saputra');
  const KJ = 'Keamanan Jaringan';
  const xTkj = d.ev(`getMapelForContext('X TKJ', ${J(TKJ)})`);
  check(!xTkj.includes(KJ), 'Daftar mapel X TKJ tanpa Keamanan Jaringan');
  check(xTkj.includes(DPK_TKJ) && xTkj.includes(KODING) && xTkj.includes(SEJARAH), 'X TKJ tetap punya Dasar-Dasar TJKT, Koding, dan Sejarah');
  check(d.ev(`getMapelForContext('XI TKJ', ${J(TKJ)})`).includes(KJ) && d.ev(`getMapelForContext('XII TKJ', ${J(TKJ)})`).includes(KJ),
    'Keamanan Jaringan tetap ada di XI TKJ dan XII TKJ');
  check(!d.ev(`dataProgresRapor(['X TKJ']).map(b => b.mapel)`).includes(KJ), 'Progres Rapor X TKJ tanpa Keamanan Jaringan');
  check(!d.ev(`dataNilaiBelumDiisi(['X TKJ']).map(b => b.mapel)`).includes(KJ), 'Nilai Belum Diisi & Pengingat X TKJ tanpa Keamanan Jaringan');
  check(!d.ev(`dataAturPengampu().some(b => b.kelas === 'X TKJ' && b.mapel === ${J(KJ)})`), 'Atur Guru Pengampu X TKJ tanpa Keamanan Jaringan');
  const leger = d.ev(`dataLeger('X TKJ').mapel`);
  check(!leger.includes(KJ) && leger.includes(DPK_TKJ), `Leger X TKJ tanpa Keamanan Jaringan, tetap ada Dasar-Dasar TJKT (${J(leger)})`);
  check(d.ev(`dataLeger('XII TKJ').mapel`).includes(KJ), 'Leger XII TKJ tetap memuat Keamanan Jaringan');
  const rapor = teksRapor(d, '100');
  check(!/Keamanan Jaringan/.test(rapor) && /Dasar-Dasar Teknik Jaringan/.test(rapor), 'Cetak rapor X TKJ tanpa Keamanan Jaringan');
  check(/Keamanan Jaringan/.test(teksRapor(d, '300')), 'Cetak rapor XII TKJ tetap memuat Keamanan Jaringan');
  check(d.ev(`db.siswa.find(x => x.nis === '100').nilaiMapel[${J(KJ)}]?.nilai`) === 80, 'Nilai lama Keamanan Jaringan X TKJ (80) tetap ada di data');
  d.close();
}

// 2. Wali kelas XI TKJ: Progres Rapor dan Nilai Belum Diisi & Pengingat
{
  const d = await device('WALAS');
  await login(d, 'fajar');
  const prog = d.ev(`dataProgresRapor(['XI TKJ']).map(b => b.mapel)`);
  tidakAda(prog, 'Progres Pengisian Rapor XI TKJ');
  check(prog.includes('Keamanan Jaringan') && prog.includes('Matematika'), 'Progres XI TKJ tetap memuat Keamanan Jaringan dan Matematika');
  const belum = d.ev(`dataNilaiBelumDiisi(['XI TKJ']).map(b => b.mapel)`);
  tidakAda(belum, 'Nilai Belum Diisi & Pengingat XI TKJ');
  d.ev(`navigate('progres-rapor')`);
  const teks = d.doc.getElementById('main-content').textContent;
  check(!/Konsentrasi Keahlian Teknik|Koding dan Kecerdasan|Pengolah Angka|Sejarah/.test(teks), 'Tabel Progres di layar tanpa keempat mapel');
  d.close();
}

// 3. Pengaturan Kelola Mapel lokal yang lama tidak memunculkan lagi mapel yang dilepas
{
  const preset = win => win.localStorage.setItem('erapor_smk_katalog_mapel_v1', J([
    { kelas: 'XI TKJ', kunci: SEJARAH, nama: 'Sejarah Indonesia', kelompok: 'umum', nonaktif: false, alias: [] },
    { kelas: 'XI TKJ', kunci: KODING, nama: 'Koding', kelompok: 'pilihan', nonaktif: false, alias: [] },
  ]));
  const d = await device('LOKAL', preset);
  await login(d, 'jauhari.saputra');
  tidakAda(d.ev(`getMapelForContext('XI TKJ', ${J(TKJ)})`), 'Daftar XI TKJ dengan pengaturan lokal lama');
  const kelola = d.ev(`daftarMapelKelola('XI TKJ').filter(m => !m.nonaktif).map(m => m.kunci)`);
  check(!kelola.includes(KONS_TKJ) && !kelola.includes(SPREAD), 'Kelola Mapel XI TKJ tidak menawarkan Konsentrasi TKJ dan Spreadsheet');
  d.close();
}
process.exit(ok ? 0 : 1);
