// Uji: kelas XI OTKP dan XII OTKP tercetak sebagai XI MPLB dan XII MPLB di rapor,
// sedangkan data kelas dan akses wali kelas tetap memakai nama OTKP.
// Jalankan: npm install jsdom@26 lalu node tests/cetak-kelas-mplb.mjs index.html
import fs from 'node:fs';
const html = fs.readFileSync(process.argv[2], 'utf8');
const JUR = 'Otomatisasi dan Tata Kelola Perkantoran';
const users = [
  { username: 'jauhari.saputra', password: 'x', nama: 'Jauhari Saputra, S.Kom.', role: 'admin', ampu: 'DPK, TKBL, TJKN, KJ (X TKJ, XI TKJ, XII TKJ)' },
  { username: 'walas11', password: 'x', nama: 'Wali XI', role: 'walas', ampu: 'Wali Kelas XI OTKP | KWU (XI OTKP)' },
  { username: 'walas12', password: 'x', nama: 'Wali XII', role: 'walas', ampu: 'Wali Kelas XII OTKP | IPAS (XII OTKP)' },
];
const siswa = [
  { nis: '1285', nisn: '0106378885', nama: 'AVIKA SHEILA', kelas: 'XI OTKP', jurusan: JUR, status: '' },
  { nis: '1235', nisn: '0092796812', nama: 'ARSHAVIN JESUA', kelas: 'XII OTKP', jurusan: JUR, status: '' },
  { nis: '1400', nisn: '', nama: 'SISWA X', kelas: 'X OTKP', jurusan: JUR, status: '' },
  { nis: '1320', nisn: '', nama: 'HENDRI YANTO', kelas: 'XI AKL', jurusan: 'Akuntansi dan Keuangan Lembaga', status: '' },
];
const db = { tp: [], nilai: [], log: [] };
function gas(body) {
  db.log.push(body.action);
  switch (body.action) {
    case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: u, syncToken: 'tok-' + u.username } : { status: 'error', message: 'x' }; }
    case 'getAll': return { status: 'ok', data: { users, siswa, tpList: db.tp, nilai: db.nilai, walas: [] } };
    default: return { status: 'ok' };
  }
}
const { JSDOM, VirtualConsole } = await import('jsdom');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function device(name, presetLocal) {
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if (!/Could not load|Not implemented: (navigation|HTMLCanvas)/.test(e.message)) console.log(`  [${name}] jsdomError`, e.message.slice(0, 200)); });
  const dom = new JSDOM(html.replace(/<script src="[^"]*"[^>]*><\/script>/g, ''), {
    url: 'https://app.test/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(win) {
      win.lucide = { createIcons() {} };
      win.structuredClone = structuredClone;
      win.CSS = win.CSS || { escape: s => String(s).replace(/["\\]/g, '\\$&') };
      win.alert = m => console.log(`  [${name}] alert:`, String(m).slice(0, 140));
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
  return { win, ev: code => win.eval(code), close: () => win.close() };
}
async function login(d, u) {
  const doc = d.win.document;
  doc.getElementById('login-user').value = u; doc.getElementById('login-pass').value = 'x';
  doc.getElementById('btn-login').click();
  for (let i = 0; i < 100 && doc.getElementById('app-screen').classList.contains('hidden'); i++) await sleep(50);
  if (doc.getElementById('app-screen').classList.contains('hidden')) throw new Error('login gagal ' + u);
}
function kelasCetak(d, nis) {
  return d.ev(`(() => {
    const s = db.siswa.find(x => x.nis === ${JSON.stringify(nis)}); ensureSiswaDefaults(s);
    const div = document.createElement('div'); div.innerHTML = buildSingleRaporHtml(s, false);
    const td = [...div.querySelectorAll('td')].find(t => t.textContent.trim() === 'Kelas');
    return td ? td.nextElementSibling.nextElementSibling.textContent.trim() : null;
  })()`);
}
let ok = true; const check = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) ok = false; };
{
  const d = await device('ADMIN');
  await login(d, 'jauhari.saputra');
  check(kelasCetak(d, '1285') === 'XI MPLB', `XI OTKP tercetak: ${kelasCetak(d, '1285')}`);
  check(kelasCetak(d, '1235') === 'XII MPLB', `XII OTKP tercetak: ${kelasCetak(d, '1235')}`);
  check(kelasCetak(d, '1320') === 'XI AKL', `XI AKL tetap: ${kelasCetak(d, '1320')}`);
  const x = d.ev(`namaKelasCetak('X OTKP')`);
  check(x === 'X OTKP', `X OTKP tidak diubah: ${x}`);
  const data = d.ev(`db.siswa.map(s => s.kelas).join(',')`);
  check(data === 'XI OTKP,XII OTKP,X OTKP,XI AKL', `Data kelas tidak berubah: ${data}`);
  const bidang = d.ev(`(() => { const div = document.createElement('div'); div.innerHTML = buildSingleRaporHtml(db.siswa[0], false); return div.textContent.includes('Manajemen Perkantoran dan Layanan Bisnis'); })()`);
  check(bidang, 'Konsentrasi Keahlian tetap Manajemen Perkantoran dan Layanan Bisnis');
  d.close();
}
for (const [u, nis, harap] of [['walas11', '1285', 'XI MPLB'], ['walas12', '1235', 'XII MPLB']]) {
  const d = await device(u);
  await login(d, u);
  check(kelasCetak(d, nis) === harap, `Wali kelas ${u} masih bisa mencetak, kelas tercetak ${kelasCetak(d, nis)}`);
  const kelasDipilih = d.ev(`(navigate('cetak-rapor'), selectedKelas)`);
  check(/OTKP/.test(kelasDipilih), `Pilihan kelas di layar tetap memakai data: ${kelasDipilih}`);
  d.close();
}
{
  // Kaki halaman (nama | kelas | semester | TP) di cetak satuan dan cetak massal juga menulis MPLB.
  const d = await device('WALAS XI', win => { win.print = () => {}; });
  await login(d, 'walas11');
  d.ev(`navigate('cetak-rapor')`);
  d.ev(`cetakRaporSatuan()`);
  const kakiSatuan = d.win.document.getElementById('aturan-halaman-rapor').textContent;
  check(/Kelas XI MPLB/.test(kakiSatuan) && !/OTKP/.test(kakiSatuan), 'Kaki halaman Cetak Siswa Ini: Kelas XI MPLB');
  d.ev(`cetakMassal.kelas = selectedKelas; cetakMassal.nis = new Set(['1285']); cetakRaporMassal(true)`);
  await sleep(300);
  const kakiMassal = d.win.document.getElementById('aturan-halaman-rapor').textContent;
  check(/Kelas XI MPLB/.test(kakiMassal) && !/OTKP/.test(kakiMassal), 'Kaki halaman Cetak Massal: Kelas XI MPLB');
  check(d.ev(`db.siswa.find(s => s.nis === '1285').kelas`) === 'XI OTKP', 'Data kelas siswa tetap XI OTKP');
  d.close();
}
{
  const d = await device('ADMIN AKL', win => { win.print = () => {}; });
  await login(d, 'jauhari.saputra');
  d.ev(`selectedKelas = 'XI AKL'; navigate('cetak-rapor'); cetakRaporSatuan()`);
  check(/Kelas XI AKL/.test(d.win.document.getElementById('aturan-halaman-rapor').textContent), 'Kaki halaman kelas lain tidak berubah (XI AKL)');
  d.close();
}
process.exit(ok ? 0 : 1);
