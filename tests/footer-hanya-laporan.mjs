// Uji: footer nama/kelas/semester/TP hanya di halaman laporan hasil belajar, tidak di sampul dan identitas (biodata).
// Jalankan: npm install jsdom@26 lalu node tests/footer-hanya-laporan.mjs index.html
import fs from 'node:fs';
const html = fs.readFileSync(process.argv[2], 'utf8');
const TKJ = 'Teknik Jaringan Komputer dan Telekomunikasi';
const AKL = 'Akuntansi dan Keuangan Lembaga';
const users = [
  { username: 'jauhari.saputra', password: 'x', nama: 'Jauhari Saputra, S.Kom.', role: 'admin', ampu: 'DPK, TKBL, TJKN, KJ (X TKJ, XI TKJ, XII TKJ)' },
  { username: 'walasx', password: 'x', nama: 'Wali X', role: 'walas', ampu: 'Wali Kelas X TKJ | DPK (X TKJ)' },
];
const siswa = [
  { nis: '1401', nisn: '', nama: 'ANDI', kelas: 'X TKJ', jurusan: TKJ, status: '' },
  { nis: '1402', nisn: '', nama: 'BUDI', kelas: 'X TKJ', jurusan: TKJ, status: '' },
  { nis: '1403', nisn: '', nama: 'CICI', kelas: 'X TKJ', jurusan: TKJ, status: '' },
  { nis: '1320', nisn: '', nama: 'HENDRI YANTO', kelas: 'XI AKL', jurusan: AKL, status: '' },
  { nis: '1321', nisn: '', nama: 'JASON DWI PUTRA', kelas: 'XI AKL', jurusan: AKL, status: '' },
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

let ok = true; const check = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) ok = false; };
const w = await device('WALAS X', win => { win.__print = 0; win.print = () => { win.__print++; }; });
await login(w, 'walasx');
w.ev(`navigate('cetak-rapor')`);
const doc = w.win.document;
const aturan = () => doc.getElementById('aturan-halaman-rapor').textContent;
function cekPaket(label, harapLembar) {
  const paket = [...doc.querySelectorAll('#print-area .rapor-paket')];
  check(paket.length > 0, `${label}: ada paket rapor (${paket.length})`);
  for (const p of paket) {
    const lembar = [...p.querySelectorAll('.rapor-sheet')];
    if (harapLembar) check(lembar.length === harapLembar, `${label}: ${harapLembar} lembar per siswa (${lembar.length})`);
    for (const l of lembar) {
      const teks = l.textContent;
      const sampulAtauIdentitas = l.classList.contains('rapor-sampul') || teks.includes('IDENTITAS PESERTA DIDIK');
      const tanpaFooter = l.classList.contains('rapor-tanpa-footer');
      check(sampulAtauIdentitas === tanpaFooter,
        `${label}: ${sampulAtauIdentitas ? 'sampul/identitas tanpa footer' : 'laporan hasil belajar tetap dengan footer'}`);
    }
  }
  const css = aturan();
  check(/\.rapor-tanpa-footer\s*\{\s*page:\s*rapor-tanpa-footer;/.test(css), `${label}: sampul & identitas memakai halaman bernama tanpa footer`);
  const blok = css.match(/@page rapor-tanpa-footer\s*\{([\s\S]*?)\n\s*\}\n/);
  check(!!blok && /@bottom-center\s*\{\s*content:\s*"";\s*\}/.test(blok[1]) && !/ANDI|BUDI|CICI|Semester|TP /.test(blok[1]), `${label}: halaman tanpa footer mengosongkan kaki halaman`);
  check(/@page rapor-siswa-0[\s\S]*@bottom-center[\s\S]*Semester[\s\S]*TP/.test(css), `${label}: halaman laporan tetap berisi nama, kelas, semester, TP di kaki`);
}

// Cetak Siswa Ini (kelas X: sampul + identitas + laporan)
w.ev(`cetakRaporSatuan()`);
cekPaket('Cetak Siswa Ini', 3);

// Cetak Semua Kelas
w.ev(`cetakRaporSekelas()`);
await sleep(300);
cekPaket('Cetak Semua Kelas', 3);

// Cetak Massal: hanya sampul + identitas
w.ev(`toggleCetakMassalPanel()`);
for (const k of ['nilai', 'akhir']) { const h = doc.querySelector(`[data-cm-halaman="${k}"]`); h.checked = false; h.dispatchEvent(new w.win.Event('change')); }
w.ev(`cetakRaporMassal(true)`);
await sleep(300);
cekPaket('Cetak Massal sampul + identitas', 2);
check([...doc.querySelectorAll('#print-area .rapor-sheet')].every(l => l.classList.contains('rapor-tanpa-footer')), 'Cetak Massal sampul + identitas: semua lembar tanpa footer');

// Cetak Massal: hanya laporan (nilai + B..ttd)
for (const k of ['sampul', 'biodata']) { const h = doc.querySelector(`[data-cm-halaman="${k}"]`); h.checked = false; h.dispatchEvent(new w.win.Event('change')); }
for (const k of ['nilai', 'akhir']) { const h = doc.querySelector(`[data-cm-halaman="${k}"]`); h.checked = true; h.dispatchEvent(new w.win.Event('change')); }
w.ev(`cetakRaporMassal(true)`);
await sleep(300);
cekPaket('Cetak Massal laporan saja', 1);
check(doc.querySelectorAll('#print-area .rapor-tanpa-footer').length === 0, 'Cetak Massal laporan saja: tidak ada lembar tanpa footer');

console.log(ok ? 'SEMUA LULUS' : 'ADA YANG GAGAL');
w.close();
process.exit(ok ? 0 : 1);
