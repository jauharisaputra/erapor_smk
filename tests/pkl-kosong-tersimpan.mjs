// Uji: data PKL yang dikosongkan di menu Absensi, Ekskul & PKL tersimpan kosong ("-") di keempat kolom,
// dan rapor tidak mencetak Lokasi/Lamanya/Keterangan bila Mitra kosong.
// Kasus nyata: Apriyanto (XII TKJ) masih tercetak "Pemangkat" dan "6 Bulan" karena menu hanya
// menampilkan Mitra dan Keterangan, sehingga Lokasi dan Lamanya tidak bisa dihapus.
// Jalankan: npm install jsdom@26 lalu node tests/pkl-kosong-tersimpan.mjs index.html
import fs from 'node:fs';
const html = fs.readFileSync(process.argv[2], 'utf8');
const TKJ = 'Teknik Jaringan Komputer dan Telekomunikasi';
const users = [
  { username: 'walasxii', password: 'x', nama: 'Wali XII', role: 'walas', ampu: 'Wali Kelas XII TKJ | ASJ (XII TKJ)' },
];
const siswa = [
  { nis: '1267', nisn: '', nama: 'APRIYANTO', kelas: 'XII TKJ', jurusan: TKJ, status: '' },
  { nis: '1268', nisn: '', nama: 'BUDI', kelas: 'XII TKJ', jurusan: TKJ, status: '' },
  { nis: '1269', nisn: '', nama: 'CICI', kelas: 'XII TKJ', jurusan: TKJ, status: '' },
];
const walas = [
  // Setengah terhapus: Mitra dan Keterangan kosong, Lokasi dan Lamanya masih ada.
  { nis: '1267', sakit: 0, izin: 0, alpa: 0, ekskul_nama: '-', ekskul_ket: '-', ekskul_json: '', pkl_mitra: '', pkl_lokasi: 'Pemangkat', pkl_lama: '6 Bulan', pkl_ket: '' },
  { nis: '1268', sakit: 0, izin: 0, alpa: 0, ekskul_nama: '-', ekskul_ket: '-', ekskul_json: '', pkl_mitra: 'CV Maju', pkl_lokasi: 'Sambas', pkl_lama: '3 Bulan', pkl_ket: 'Baik' },
  { nis: '1269', sakit: 0, izin: 0, alpa: 0, ekskul_nama: '-', ekskul_ket: '-', ekskul_json: '', pkl_mitra: 'PT A', pkl_lokasi: 'Pemangkat', pkl_lama: '6 Bulan', pkl_ket: 'Sangat baik' },
];
const db = { saveWalas: null };
function gas(body) {
  if (/walas/i.test(body.action || '') && body.items) db.saveWalas = body.items;
  switch (body.action) {
    case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: u, syncToken: 'tok' } : { status: 'error', message: 'x' }; }
    case 'getAll': return { status: 'ok', data: { users, siswa, tpList: [], nilai: [], walas } };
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
    win.fetch = async (url, opts = {}) => {
      const body = opts.method === 'POST' ? JSON.parse(opts.body) : { action: new URL(url).searchParams.get('action') };
      return { json: async () => structuredClone(gas(body)), ok: true };
    };
  }
});
await sleep(50);
const win = dom.window, doc = win.document, ev = code => win.eval(code);
doc.getElementById('login-user').value = 'walasxii'; doc.getElementById('login-pass').value = 'x';
doc.getElementById('btn-login').click();
for (let i = 0; i < 100 && doc.getElementById('app-screen').classList.contains('hidden'); i++) await sleep(50);

let ok = true; const check = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) ok = false; };

function pklCetak(nis) {
  return JSON.parse(ev(`(() => {
    const s = db.siswa.find(x => x.nis === ${JSON.stringify(nis)}); ensureSiswaDefaults(s);
    const div = document.createElement('div'); div.innerHTML = buildSingleRaporHtml(s, true, null);
    const p = [...div.querySelectorAll('p')].find(x => x.textContent.includes('B. PRAKTIK KERJA LAPANGAN'));
    return JSON.stringify(p ? [...p.parentElement.querySelectorAll('tr')].filter(tr => !tr.querySelector('th')).map(tr => [...tr.cells].slice(1).map(c => c.textContent.trim())) : null);
  })()`));
}
check(JSON.stringify(pklCetak('1267')) === JSON.stringify([['-', '-', '-', '-']]), `Mitra kosong: Lokasi/Lamanya lama tidak dicetak (${JSON.stringify(pklCetak('1267'))})`);
check(JSON.stringify(pklCetak('1268')) === JSON.stringify([['CV Maju', 'Sambas', '3 Bulan', 'Baik']]), 'PKL lengkap tetap tercetak');

ev(`selectedKelas = 'XII TKJ'; navigate('walas-input')`); await sleep(50);
const isianPkl = nis => [...doc.querySelectorAll(`#main-content input[onchange*="'${nis}', 'pkl_"]`)];
check(isianPkl('1268').length === 4, `Menu menampilkan 4 isian PKL (Mitra, Lokasi, Lamanya, Keterangan): ${isianPkl('1268').length}`);
check(isianPkl('1267').map(i => i.value).join('|') === '|Pemangkat|6 Bulan|', `Sisa Lokasi/Lamanya Apriyanto terlihat di menu: ${isianPkl('1267').map(i => i.value).join('|')}`);
check(/Mitra kosong, jadi PKL tidak dicetak/.test(doc.getElementById('main-content').textContent), 'Peringatan "Mitra kosong" tampil');

// Kosongkan PKL Apriyanto lewat tombol; BUDI dikosongkan satu per satu; CICI hanya Lamanya dikosongkan.
ev(`kosongkanPklSiswa('1267')`);
isianPkl('1268').forEach(i => { i.value = '  '; i.dispatchEvent(new win.Event('change')); });
const lamaCici = isianPkl('1269')[2]; lamaCici.value = ''; lamaCici.dispatchEvent(new win.Event('change'));
await ev(`simpanWalasKeServer()`); await sleep(200);
const kirim = Object.fromEntries((db.saveWalas || []).map(x => [x.nis, [x.pkl_mitra, x.pkl_lokasi, x.pkl_lama, x.pkl_ket]]));
check(JSON.stringify(kirim['1267']) === JSON.stringify(['-', '-', '-', '-']), `Tombol Kosongkan PKL: keempat kolom disimpan "-" (${JSON.stringify(kirim['1267'])})`);
check(JSON.stringify(kirim['1268']) === JSON.stringify(['-', '-', '-', '-']), `Hapus isi tiap kolom: keempat kolom disimpan "-" (${JSON.stringify(kirim['1268'])})`);
check(JSON.stringify(kirim['1269']) === JSON.stringify(['PT A', 'Pemangkat', '-', 'Sangat baik']), `Hapus Lamanya saja: kolom lain tetap (${JSON.stringify(kirim['1269'])})`);
check(JSON.stringify(pklCetak('1268')) === JSON.stringify([['-', '-', '-', '-']]), 'Sesudah dikosongkan, rapor mencetak strip');
check(isianPkl('1267').every(i => i.value === ''), 'Isian kosong tampil kosong (placeholder), bukan "-"');
win.close();
process.exit(ok ? 0 : 1);
