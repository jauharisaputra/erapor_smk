// Uji: bagian B (PKL) sampai tanda tangan tetap mulai di halaman baru bila tabel nilai muat satu halaman,
// tetapi menyusul di bawah sisa tabel bila tabel nilai sudah bersambung ke halaman berikutnya
// (rapor kelas XII jadi 2 halaman, bukan 3 dengan halaman kedua hampir kosong).
// Jalankan: npm install jsdom@26 lalu node tests/rapor-bagian-akhir-menyusul.mjs index.html
import fs from 'node:fs';
const html = fs.readFileSync(process.argv[2], 'utf8');
const TKJ = 'Teknik Jaringan Komputer dan Telekomunikasi';
const users = [
  { username: 'walasx', password: 'x', nama: 'Wali XII', role: 'walas', ampu: 'Wali Kelas XII TKJ' },
];
const siswa = [
  { nis: '1401', nisn: '', nama: 'ANDI', kelas: 'XII TKJ', jurusan: TKJ, status: '' },
];
const walas = [
  { nis: '1401', sakit: 1, izin: 0, alpa: 0, ekskul_nama: '-', ekskul_ket: '-', ekskul_json: '' },
];
const db = { log: [], saveWalas: null };
function gas(body) {
  db.log.push(body.action);
  if (/walas/i.test(body.action || '') && body.items) db.saveWalas = body.items;
  switch (body.action) {
    case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: u, syncToken: 'tok' } : { status: 'error', message: 'x' }; }
    case 'getAll': return { status: 'ok', data: { users, siswa, tpList: [], nilai: [{ nis: '1401', mapel: 'Matematika', nilai_akhir: '80', tp_tercapai: 'TP1', tp_bimbingan: '', deskripsi: 'Baik' }], walas } };
    default: return { status: 'ok' };
  }
}
const { JSDOM, VirtualConsole } = await import('jsdom');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const vc = new VirtualConsole();
vc.on('jsdomError', e => { if (!/Could not load|Not implemented: (navigation|HTMLCanvas)/.test(e.message)) console.log('  jsdomError', e.message.slice(0, 200)); });
const dom = new JSDOM(html.replace(/<script src="[^"]*"[^>]*><\/script>/g, ''), {
  url: 'https://app.test/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(win) {
    win.lucide = { createIcons() {} };
    win.structuredClone = structuredClone;
    win.CSS = win.CSS || { escape: s => String(s).replace(/["\\]/g, '\\$&') };
    win.alert = () => {}; win.confirm = () => true; win.scrollTo = () => {}; win.print = () => {};
    if (!win.HTMLDialogElement.prototype.close) { win.HTMLDialogElement.prototype.close = function(){}; win.HTMLDialogElement.prototype.showModal = function(){}; }
    win.__tinggiNilai = 0;
    const asli = win.Element.prototype.getBoundingClientRect;
    win.Element.prototype.getBoundingClientRect = function () {
      if (this.style && this.style.height === '267mm') return { top: 0, height: 1009, width: 680 };
      if (this.classList.contains('rapor-sheet')) return { top: 0, height: 2000, width: 680 };
      if (this.classList.contains('rapor-bagian-akhir')) return { top: win.__tinggiNilai, height: 450, width: 680 };
      return asli.call(this);
    };
    win.fetch = async (url, opts = {}) => {
      const body = opts.method === 'POST' ? JSON.parse(opts.body) : { action: new URL(url).searchParams.get('action') };
      return { json: async () => structuredClone(gas(body)), ok: true };
    };
  }
});
await sleep(50);
const win = dom.window, doc = win.document, ev = code => win.eval(code);
doc.getElementById('login-user').value = 'walasx'; doc.getElementById('login-pass').value = 'x';
doc.getElementById('btn-login').click();
for (let i = 0; i < 100 && doc.getElementById('app-screen').classList.contains('hidden'); i++) await sleep(50);

let ok = true; const check = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) ok = false; };
const css = doc.querySelector('style').textContent;
check(/\.rapor-bagian-akhir\.rapor-bagian-akhir-lanjut\s*\{\s*break-before:\s*auto;/.test(css), 'CSS cetak: bagian akhir lanjut tidak dipaksa halaman baru');
check(/\.rapor-bagian-akhir\s*\{\s*break-before:\s*page;[\s\S]*?break-inside:\s*avoid;/.test(css), 'CSS cetak: bawaan tetap halaman baru dan tidak terpotong');

ev(`navigate('cetak-rapor')`); await sleep(50);
const kelasBagian = (tinggi, halaman = null) => {
  win.__tinggiNilai = tinggi;
  ev(`isiPratinjauRapor([db.siswa.find(s => s.nis === '1401')], false, ${JSON.stringify(halaman)})`);
  return [...doc.querySelectorAll('#print-area .rapor-bagian-akhir')].map(b => b.className).join(';');
};
check(!/lanjut/.test(kelasBagian(500)), 'Tabel nilai setengah halaman: bagian B tetap mulai di halaman baru');
check(!/lanjut/.test(kelasBagian(900)), 'Tabel nilai muat satu halaman dengan sisa ruang: bagian B tetap di halaman baru');
check(/lanjut/.test(kelasBagian(1300)), 'Tabel nilai bersambung ke halaman 2: bagian B menyusul di bawah sisa tabel');
check(!/lanjut/.test(kelasBagian(500)), 'Pratinjau ulang dengan tabel pendek menghapus tanda menyusul');
check(doc.getElementById('print-area').querySelectorAll('.rapor-sheet').length > 0 && !doc.body.querySelector('[aria-hidden="true"][style*="-10000px"]'), 'Wadah ukur sementara dibersihkan');
console.log(ok ? 'SEMUA LULUS' : 'ADA YANG GAGAL');
process.exit(ok ? 0 : 1);
