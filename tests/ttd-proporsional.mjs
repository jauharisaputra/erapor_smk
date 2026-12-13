// Uji: TTD wali kelas, TTD kepala sekolah, dan stempel di cetak rapor mengikuti ukuran ruang tanda tangan
// (tinggi dalam persen dari kotak .ruang-ttd, rasio gambar tetap), bukan ukuran piksel tetap.
// Jalankan: npm install jsdom@26 lalu node tests/ttd-proporsional.mjs index.html
import fs from 'node:fs';
const html = fs.readFileSync(process.argv[2], 'utf8');
const users = [
  { username: 'jauhari.saputra', password: 'x', nama: 'Jauhari Saputra, A.Md', role: 'admin', ampu: 'Wali Kelas X TKJ | DPK (X TKJ)' },
];
const siswa = [
  { nis: '1400', nisn: '0101', nama: 'SISWA X', kelas: 'X TKJ', jurusan: 'Teknik Komputer dan Jaringan', status: '' },
  { nis: '1320', nisn: '', nama: 'SISWA XI', kelas: 'XI AKL', jurusan: 'Akuntansi dan Keuangan Lembaga', status: '' },
];
function gas(body) {
  switch (body.action) {
    case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: u, syncToken: 'tok' } : { status: 'error', message: 'x' }; }
    case 'getAll': return { status: 'ok', data: { users, siswa, tpList: [], nilai: [], walas: [] } };
    default: return { status: 'ok' };
  }
}
const { JSDOM, VirtualConsole } = await import('jsdom');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const vc = new VirtualConsole();
const dom = new JSDOM(html.replace(/<script src="[^"]*"[^>]*><\/script>/g, ''), {
  url: 'https://app.test/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(win) {
    win.lucide = { createIcons() {} };
    win.structuredClone = structuredClone;
    win.CSS = win.CSS || { escape: s => String(s) };
    win.alert = () => {}; win.confirm = () => true; win.scrollTo = () => {};
    if (!win.HTMLDialogElement.prototype.close) { win.HTMLDialogElement.prototype.close = function(){}; win.HTMLDialogElement.prototype.showModal = function(){}; }
    win.fetch = async (url, opts = {}) => {
      const body = opts.method === 'POST' ? JSON.parse(opts.body) : { action: new URL(url).searchParams.get('action') };
      return { json: async () => structuredClone(gas(body)), ok: true };
    };
  }
});
await sleep(50);
const win = dom.window, doc = win.document;
doc.getElementById('login-user').value = 'jauhari.saputra'; doc.getElementById('login-pass').value = 'x';
doc.getElementById('btn-login').click();
for (let i = 0; i < 100 && doc.getElementById('app-screen').classList.contains('hidden'); i++) await sleep(50);

let ok = true; const check = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) ok = false; };
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
win.eval(`db.sekolah.useDigitalSign = true; db.sekolah.ttdKepsek = ${JSON.stringify(PNG + '#kepsek')}; db.sekolah.stempelSekolah = ${JSON.stringify(PNG + '#stempel')};
  db.sekolah.ttdWalasPerKelas = { 'X TKJ': ${JSON.stringify(PNG + '#walas')}, 'XI AKL': ${JSON.stringify(PNG + '#walas')} };`);

function render(nis) {
  const div = doc.createElement('div');
  div.innerHTML = win.eval(`(() => { const s = db.siswa.find(x => x.nis === ${JSON.stringify(nis)}); ensureSiswaDefaults(s); return buildSingleRaporHtml(s, true); })()`);
  return div;
}
const pct = (v) => /^-?\d+(\.\d+)?%$/.test(v);
function cekTtd(img, label) {
  check(!!img, `${label}: gambar ada`);
  if (!img) return;
  check(img.style.height === '100%', `${label}: tinggi 100% dari ruang TTD (${img.style.height})`);
  check(img.style.objectFit === 'contain', `${label}: rasio gambar dijaga (object-fit contain)`);
  check(img.style.position === 'absolute', `${label}: menempati ruang TTD (absolute)`);
  check(!/px/.test(img.style.height) && !/\d+px/.test(img.style.maxWidth || ''), `${label}: tidak ada ukuran piksel tetap`);
  const ruang = img.parentElement;
  check(ruang.classList.contains('ruang-ttd') && ruang.style.position === 'relative', `${label}: berada di dalam kotak ruang-ttd`);
}
function cekStempel(img, label) {
  check(!!img, `${label}: stempel ada`);
  if (!img) return;
  check(pct(img.style.height), `${label}: tinggi stempel dalam persen ruang (${img.style.height})`);
  check(img.style.width === 'auto', `${label}: lebar stempel otomatis (tidak gepeng)`);
  check(pct(img.style.top), `${label}: posisi atas dalam persen (${img.style.top})`);
  const kepsek = img.parentElement.querySelector('img[alt^="TTD Kep"]');
  check(!!kepsek && Number(img.style.zIndex) < Number(kepsek.style.zIndex), `${label}: stempel di bawah TTD kepsek, satu ruang`);
}

// Kelas X: halaman identitas + halaman nilai
const x = render('1400');
const ruangIdentitas = x.querySelector('.ruang-ttd-identitas');
check(!!ruangIdentitas, 'Identitas: ada ruang TTD');
check(ruangIdentitas && ruangIdentitas.style.flex.startsWith('1 1'), `Identitas: ruang TTD mengisi sisa tinggi kolom di samping foto (flex ${ruangIdentitas?.style.flex})`);
check(ruangIdentitas && ruangIdentitas.style.minHeight === '64px', 'Identitas: ruang minimal sama dengan ruang halaman nilai');
cekTtd(ruangIdentitas?.querySelector('img[alt="TTD Kepsek"]'), 'Identitas TTD kepsek');
cekStempel(ruangIdentitas?.querySelector('img[alt="Stempel"]'), 'Identitas stempel');
const stId = ruangIdentitas?.querySelector('img[alt="Stempel"]');
check(stId && /translateX\(-\d+%\)/.test(stId.style.transform), 'Identitas: stempel tetap menimpa sudut pas foto, geser sebanding lebarnya');
const namaSetelah = ruangIdentitas?.nextElementSibling;
check(namaSetelah && /Hosea|Kepala|\S/.test(namaSetelah.textContent) && !namaSetelah.querySelector('img'), 'Identitas: nama kepsek di bawah ruang TTD, di luar kotak gambar');
const tanggalId = [...x.querySelectorAll('p')].find(p => p.textContent.startsWith('Pemangkat,'));
check(!!tanggalId, `Identitas: baris tanggal tetap ada (${tanggalId?.textContent.trim()})`);

for (const [nis, label] of [['1400', 'X TKJ'], ['1320', 'XI AKL']]) {
  const d = nis === '1400' ? x : render(nis);
  cekTtd(d.querySelector('img[alt="TTD Wali Kelas"]'), `Nilai ${label} TTD wali kelas`);
  cekTtd(d.querySelector('img[alt="TTD Kepala Sekolah"]'), `Nilai ${label} TTD kepsek`);
  cekStempel(d.querySelector('img[alt="Stempel Sekolah"]'), `Nilai ${label} stempel`);
  const ruang = d.querySelector('img[alt="TTD Wali Kelas"]')?.parentElement;
  check(ruang && ruang.style.height === '64px', `Nilai ${label}: ruang TTD setinggi ruang Orang Tua/Wali (${ruang?.style.height})`);
}

// TTD digital dimatikan: tidak ada gambar
win.eval('db.sekolah.useDigitalSign = false');
const mati = render('1400');
check(mati.querySelectorAll('img.ttd-rapor, img.stempel-rapor').length === 0, 'TTD digital mati: tidak ada gambar TTD/stempel');
check(mati.querySelectorAll('.ruang-ttd').length === 3, 'TTD digital mati: ruang tanda tangan tetap ada untuk tanda tangan basah');

console.log(ok ? 'SEMUA LULUS' : 'ADA YANG GAGAL');
win.close();
process.exit(ok ? 0 : 1);
