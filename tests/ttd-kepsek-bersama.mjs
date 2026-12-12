// Uji TTD kepala sekolah bersama: admin mengunggah sekali, semua wali kelas di perangkat lain memakainya.
// Jalankan: npm install jsdom@26 lalu node tests/ttd-kepsek-bersama.mjs index.html
import fs from 'node:fs';
const HTML = process.argv[2];
const html = fs.readFileSync(HTML, 'utf8');
const KEY = '__erapor_ttd_kepsek_v1__';
const PNG_A = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const PNG_B = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
const PNG_LAMA = 'data:image/png;base64,AAAALAMALAMA';
const users = [
  { username: 'jauhari.saputra', password: 'x', nama: 'Jauhari Saputra, S.Kom.', role: 'admin', ampu: 'DPK (X TKJ)' },
  { username: 'rasip', password: 'x', nama: 'Rasip', role: 'walas', ampu: 'Wali Kelas X AKL | Matematika (Kelas X)' },
  { username: 'nursella', password: 'x', nama: 'Nursella', role: 'walas', ampu: 'Wali Kelas XI OTKP | Bahasa Inggris (XI OTKP)' },
  { username: 'rolin', password: 'x', nama: 'Rolin', role: 'guru', ampu: 'Bahasa Indonesia (Kelas X, XI, XII)' },
];
const siswa = [
  { nis: '901', nisn: '', nama: 'Siswa AKL', kelas: 'X AKL', jurusan: 'Akuntansi dan Keuangan Lembaga', status: '' },
  { nis: '902', nisn: '', nama: 'Siswa OTKP', kelas: 'XI OTKP', jurusan: 'Manajemen Perkantoran dan Layanan Bisnis', status: '' },
];
const db = { tp: [{ id_tp: 'TP1', mapel: 'Matematika', deskripsi_tp: 'tp matematika' }], log: [] };
let serverMati = false;
function gas(body) {
  db.log.push(body.action);
  switch (body.action) {
    case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: u } : { status: 'error', message: 'x' }; }
    case 'getAll': return { status: 'ok', data: { users, siswa, tpList: db.tp, nilai: [], walas: [] } };
    case 'addTP':
      if (serverMati) return { status: 'error', message: 'server sibuk' };
      if (String(body.deskripsi_tp).length > 50000) return { status: 'error', message: 'sel terlalu panjang' };
      db.tp.push({ id_tp: body.id_tp, mapel: body.mapel, deskripsi_tp: body.deskripsi_tp }); return { status: 'ok' };
    default: return { status: 'error', message: 'tidak ada' };
  }
}
const { JSDOM, VirtualConsole } = await import('jsdom');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function device(name, presetLocal, simpanLocal) {
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if (!/Could not load|Not implemented: (navigation|HTMLCanvas)/.test(e.message)) console.log(`  [${name}] jsdomError`, e.message.slice(0, 200)); });
  const dom = new JSDOM(html.replace(/<script src="[^"]*"[^>]*><\/script>/g, ''), {
    url: 'https://app.test/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(win) {
      win.lucide = { createIcons() {} };
      win.structuredClone = structuredClone;
      win.alert = m => console.log(`  [${name}] alert:`, String(m).slice(0, 140));
      win.confirm = () => true;
      win.scrollTo = () => {};
      win.print = () => {};
      win.CSS = { escape: s => String(s).replace(/[^a-zA-Z0-9_-]/g, c => '\\' + c) };
      if (!win.HTMLDialogElement.prototype.close) { win.HTMLDialogElement.prototype.close = function(){}; win.HTMLDialogElement.prototype.showModal = function(){}; }
      win.fetch = async (url, opts = {}) => {
        const body = opts.method === 'POST' ? JSON.parse(opts.body) : { action: new URL(url).searchParams.get('action') };
        const out = gas(body);
        return { json: async () => structuredClone(out), ok: true };
      };
      if (simpanLocal) for (const [k, v] of Object.entries(simpanLocal)) win.localStorage.setItem(k, v);
      if (presetLocal) presetLocal(win);
    }
  });
  await sleep(50);
  const win = dom.window;
  return { win, ev: code => win.eval(code), close: () => win.close(), local: () => ({ ...Object.fromEntries(Object.keys(win.localStorage).map(k => [k, win.localStorage.getItem(k)])) }) };
}
async function login(d, u) {
  const doc = d.win.document;
  doc.getElementById('login-user').value = u; doc.getElementById('login-pass').value = 'x';
  doc.getElementById('btn-login').click();
  for (let i = 0; i < 100 && doc.getElementById('app-screen').classList.contains('hidden'); i++) await sleep(50);
  if (doc.getElementById('app-screen').classList.contains('hidden')) throw new Error('login gagal ' + u);
}
async function cetak(d, kelas) {
  d.ev(`selectedKelas = ${JSON.stringify(kelas)}; showTtdPanel = true; navigate('cetak-rapor');`);
  await sleep(100);
  const s = d.ev(`JSON.stringify(db.siswa.filter(s => s.kelas === ${JSON.stringify(kelas)}).map(s => s.nis))`);
  const nis = JSON.parse(s)[0];
  return {
    tunggal: d.ev(`buildSingleRaporHtml(db.siswa.find(s => s.nis === '${nis}'))`),
    panel: d.win.document.getElementById('main-content').textContent,
  };
}
const rows = () => db.tp.filter(t => t.mapel === KEY).map(t => JSON.parse(t.deskripsi_tp));
let ok = true; const check = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) ok = false; };
const adaTtd = (html, isi) => html.includes(`src="${isi}" alt="TTD Kepala Sekolah"`);

// 1. Admin mengunggah TTD di laptop admin -> tersimpan ke database (tab TP), satu baris.
let simpananAdmin;
{
  const d = await device('ADM');
  await login(d, 'jauhari.saputra');
  d.ev(`tetapkanTandaTangan('kepsek', ${JSON.stringify(PNG_A)})`);
  await sleep(300);
  const r = rows();
  check(r.length === 1 && r[0].isi === PNG_A && r[0].oleh === 'jauhari.saputra', 'Admin: TTD kepsek tersimpan ke database (1 baris)');
  const c = await cetak(d, 'X AKL');
  check(adaTtd(c.tunggal, PNG_A), 'Admin: rapor memuat TTD kepsek');
  check(c.panel.includes('tersimpan di database dan dipakai semua wali kelas'), 'Admin: status tersimpan di database tampil');
  check(!d.ev(`JSON.stringify(db.tpList)`).includes(KEY), 'Baris TTD tidak masuk daftar TP mapel');
  simpananAdmin = d.local();
  d.close();
}
// 2. Wali kelas di perangkat baru -> memakai TTD dari database (single, semua kelas lain, cetak massal).
{
  const d = await device('W1');
  await login(d, 'rasip');
  const c = await cetak(d, 'X AKL');
  check(adaTtd(c.tunggal, PNG_A), 'Walas X AKL (perangkat baru): rapor memuat TTD kepsek dari database');
  check(c.panel.includes('dipakai semua wali kelas'), 'Walas: status menyebut TTD dari database');
  const massal = d.ev(`(() => { const s = db.siswa.find(s => s.kelas === 'X AKL'); return buildSingleRaporHtml(s, true, { sampul: false, biodata: false, nilai: false, akhir: true }); })()`);
  check(adaTtd(massal, PNG_A), 'Walas: cetak massal (hanya B sampai TTD) memuat TTD kepsek');
  d.close();
}
{
  const d = await device('W2', null, { erapor_smk_sekolah_ttd_v1: JSON.stringify({ ttdKepsek: PNG_LAMA, useDigitalSign: true }) });
  await login(d, 'nursella');
  const c = await cetak(d, 'XI OTKP');
  check(adaTtd(c.tunggal, PNG_A) && !c.tunggal.includes(PNG_LAMA), 'Walas XI OTKP dengan TTD lama di browser: diganti TTD dari database');
  d.close();
}
// 3. Akun bukan admin yang menulis baris TTD diabaikan.
db.tp.push({ id_tp: 'TTD-KEPSEK-palsu', mapel: KEY, deskripsi_tp: JSON.stringify({ jenis: 'kepsek', isi: PNG_B, oleh: 'rolin', waktu: new Date().toISOString() }) });
{
  const d = await device('W3');
  await login(d, 'rasip');
  const c = await cetak(d, 'X AKL');
  check(adaTtd(c.tunggal, PNG_A) && !c.tunggal.includes(PNG_B), 'Baris TTD dari akun guru (bukan admin) diabaikan');
  check(d.ev(`tetapkanTandaTangan('kepsek', ${JSON.stringify(PNG_B)}); db.sekolah.ttdKepsek`) === PNG_A && rows().length === 2, 'Walas tidak bisa mengganti TTD kepsek');
  d.close();
}
// 4. Admin mengganti TTD saat server gagal -> tertunda di browser, terkirim saat login berikutnya.
{
  serverMati = true;
  const d = await device('ADM2', null, simpananAdmin);
  await login(d, 'jauhari.saputra');
  d.ev(`tetapkanTandaTangan('kepsek', ${JSON.stringify(PNG_B)})`);
  await sleep(300);
  check(rows().filter(r => r.oleh === 'jauhari.saputra').length === 1, 'Server gagal: belum ada baris baru');
  const c = await cetak(d, 'X AKL');
  check(adaTtd(c.tunggal, PNG_B), 'Server gagal: admin tetap melihat TTD baru di laptopnya');
  check(c.panel.includes('belum terkirim ke database') || c.panel.includes('belum tersimpan ke database'), 'Server gagal: status menunjukkan belum terkirim');
  simpananAdmin = d.local();
  d.close();
  serverMati = false;
  const d2 = await device('ADM3', null, simpananAdmin);
  await login(d2, 'jauhari.saputra');
  await sleep(300);
  const last = rows().filter(r => r.oleh === 'jauhari.saputra').pop();
  check(last.isi === PNG_B, 'Login berikutnya: TTD tertunda terkirim ke database');
  const c2 = await cetak(d2, 'X AKL');
  check(adaTtd(c2.tunggal, PNG_B), 'Admin: setelah muat ulang memakai TTD baru');
  simpananAdmin = d2.local();
  d2.close();
  const w = await device('W4');
  await login(w, 'rasip');
  check(adaTtd((await cetak(w, 'X AKL')).tunggal, PNG_B), 'Walas: memakai TTD pengganti terbaru');
  w.close();
}
// 5. Admin menghapus TTD -> semua wali kelas tidak lagi mencetak TTD.
{
  const d = await device('ADM4', null, simpananAdmin);
  await login(d, 'jauhari.saputra');
  d.ev(`hapusTtdKepsek()`);
  await sleep(300);
  check(rows().pop().isi === '', 'Hapus TTD: baris kosong tersimpan');
  d.close();
  const w = await device('W5', null, { erapor_smk_sekolah_ttd_v1: JSON.stringify({ ttdKepsek: PNG_B, useDigitalSign: true }) });
  await login(w, 'rasip');
  const c = await cetak(w, 'X AKL');
  check(!c.tunggal.includes('alt="TTD Kepala Sekolah"'), 'Hapus TTD: walas tidak lagi mencetak TTD kepsek');
  w.close();
}
// 6. Belum ada baris di database: TTD lama di browser admin tetap dipakai dan bisa disimpan dengan satu tombol.
{
  db.tp = db.tp.filter(t => t.mapel !== KEY);
  const d = await device('ADM5', null, { erapor_smk_sekolah_ttd_v1: JSON.stringify({ ttdKepsek: PNG_A, useDigitalSign: true }) });
  await login(d, 'jauhari.saputra');
  const c = await cetak(d, 'X AKL');
  check(adaTtd(c.tunggal, PNG_A), 'Tanpa database: TTD lama di browser admin tetap tercetak');
  check(c.panel.includes('Simpan TTD ini ke database untuk semua kelas'), 'Tanpa database: tombol simpan ke database tampil');
  check(rows().length === 0, 'Tanpa database: tidak menulis otomatis');
  d.ev(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Simpan TTD ini ke database')).click()`);
  await sleep(300);
  check(rows().length === 1 && rows()[0].isi === PNG_A, 'Tombol simpan: TTD lama masuk database');
  d.close();
  const w = await device('W6');
  await login(w, 'rasip');
  const cw = await cetak(w, 'X AKL');
  check(adaTtd(cw.tunggal, PNG_A), 'Walas: memakai TTD yang baru disimpan admin');
  w.close();
}
// 7. Tanpa TTD sama sekali: rapor tetap tercetak tanpa gambar dan status menjelaskan.
{
  db.tp = db.tp.filter(t => t.mapel !== KEY);
  const w = await device('W7');
  await login(w, 'rasip');
  const c = await cetak(w, 'X AKL');
  check(!c.tunggal.includes('alt="TTD Kepala Sekolah"') && c.tunggal.includes('Hosea Cahya Adinata'), 'Tanpa TTD: rapor tetap tercetak dengan nama kepsek');
  check(c.panel.includes('Admin belum menyimpan TTD kepala sekolah ke database'), 'Tanpa TTD: walas melihat keterangan');
  w.close();
}
console.log('actions:', [...new Set(db.log)].join(','));
process.exit(ok ? 0 : 1);
