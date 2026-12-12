// Uji: rapor SMK tidak mencetak "0 hari" di ketidakhadiran; kosong / "-" / 0 dicetak "-".
// Isian Sakit/Izin/Alpa menerima "-" dan tetap tampil "-", data tetap disimpan sebagai angka 0.
// Jalankan: npm install jsdom@26 lalu node tests/absen-ekskul-strip.mjs index.html
import fs from 'node:fs';
const html = fs.readFileSync(process.argv[2], 'utf8');
const TKJ = 'Teknik Jaringan Komputer dan Telekomunikasi';
const users = [
  { username: 'walasx', password: 'x', nama: 'Wali X', role: 'walas', ampu: 'Wali Kelas X TKJ | DPK (X TKJ)' },
];
const siswa = [
  { nis: '1401', nisn: '', nama: 'ANDI', kelas: 'X TKJ', jurusan: TKJ, status: '' },
  { nis: '1402', nisn: '', nama: 'BUDI', kelas: 'X TKJ', jurusan: TKJ, status: '' },
  { nis: '1403', nisn: '', nama: 'CICI', kelas: 'X TKJ', jurusan: TKJ, status: '' },
];
const walas = [
  { nis: '1401', sakit: 0, izin: 0, alpa: 0, ekskul_nama: '-', ekskul_ket: '-', ekskul_json: '' },
  { nis: '1402', sakit: 2, izin: 0, alpa: 1, ekskul_nama: 'Pramuka', ekskul_ket: 'Baik', ekskul_json: '' },
  { nis: '1403', sakit: '', izin: '-', alpa: 0, ekskul_nama: '0', ekskul_ket: '0', ekskul_json: '' },
];
const db = { log: [], saveWalas: null };
function gas(body) {
  db.log.push(body.action);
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
doc.getElementById('login-user').value = 'walasx'; doc.getElementById('login-pass').value = 'x';
doc.getElementById('btn-login').click();
for (let i = 0; i < 100 && doc.getElementById('app-screen').classList.contains('hidden'); i++) await sleep(50);

let ok = true; const check = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) ok = false; };

check(ev(`[angkaAbsensi('-'), angkaAbsensi(''), angkaAbsensi(null), angkaAbsensi(0), angkaAbsensi('0'), angkaAbsensi(3), angkaAbsensi(' 12 '), angkaAbsensi('2 hari'), angkaAbsensi('-3')].join()`) === '0,0,0,0,0,3,12,2,0', 'angkaAbsensi: kosong/strip/0 jadi 0, angka tetap');
check(ev(`[teksAbsensiRapor(0), teksAbsensiRapor('-'), teksAbsensiRapor(undefined), teksAbsensiRapor(2), teksAbsensiIsian(0), teksAbsensiIsian(5)].join('|')`) === '-|-|-|2 hari|-|5', 'Teks rapor dan isian');

function bagian(nis) {
  return JSON.parse(ev(`(() => {
    const s = db.siswa.find(x => x.nis === ${JSON.stringify(nis)}); ensureSiswaDefaults(s);
    const div = document.createElement('div'); div.innerHTML = buildSingleRaporHtml(s, true, null);
    const ambil = judul => { const p = [...div.querySelectorAll('p')].find(x => x.textContent.includes(judul));
      return p ? [...p.parentElement.querySelectorAll('tr')].filter(tr => !tr.querySelector('th')).map(tr => [...tr.cells].map(c => c.textContent.trim())) : null; };
    return JSON.stringify({ d: ambil('D. KETIDAKHADIRAN'), c: ambil('C. EKSTRAKURIKULER') });
  })()`));
}
const a = bagian('1401');
check(JSON.stringify(a.d) === JSON.stringify([['Sakit', '-'], ['Izin', '-'], ['Tanpa Keterangan', '-']]), `Absen 0 dicetak strip (${JSON.stringify(a.d)})`);
check(JSON.stringify(a.c) === JSON.stringify([['-', '-']]), `Ekskul "-" dicetak strip (${JSON.stringify(a.c)})`);
const b = bagian('1402');
check(JSON.stringify(b.d) === JSON.stringify([['Sakit', '2 hari'], ['Izin', '-'], ['Tanpa Keterangan', '1 hari']]), `Absen berisi tetap "n hari" (${JSON.stringify(b.d)})`);
check(JSON.stringify(b.c) === JSON.stringify([['Pramuka', 'Baik']]), 'Ekskul berisi tetap tercetak');
const c = bagian('1403');
check(JSON.stringify(c.d) === JSON.stringify([['Sakit', '-'], ['Izin', '-'], ['Tanpa Keterangan', '-']]), `Absen kosong/strip dari Sheets dicetak strip (${JSON.stringify(c.d)})`);
check(JSON.stringify(c.c) === JSON.stringify([['-', '-']]), `Ekskul "0" dicetak strip (${JSON.stringify(c.c)})`);

// Ketiga jalur cetak
ev(`navigate('cetak-rapor')`);
ev(`cetakRaporSatuan()`); await sleep(200);
check(!/\b0 hari/.test(doc.getElementById('print-area').textContent), 'Cetak Siswa Ini: tidak ada "0 hari"');
ev(`cetakRaporSekelas()`); await sleep(300);
const sekelas = doc.getElementById('print-area').textContent;
check(doc.querySelectorAll('#print-area .rapor-paket').length === 3 && !/\b0 hari/.test(sekelas) && /2 hari/.test(sekelas), 'Cetak Semua Kelas: 3 siswa, tidak ada "0 hari", "2 hari" tetap ada');
ev(`toggleCetakMassalPanel()`); ev(`cetakRaporMassal(true)`); await sleep(300);
check(doc.querySelectorAll('#print-area .rapor-paket').length === 3 && !/\b0 hari/.test(doc.getElementById('print-area').textContent), 'Cetak Massal: tidak ada "0 hari"');

// Isian wali kelas
ev(`navigate('walas-input')`);
const inputs = [...doc.querySelectorAll('#main-content input[inputmode=numeric]')];
check(inputs.length === 9 && inputs.every(i => i.type === 'text'), `9 isian absensi bertipe teks (${inputs.length})`);
check(inputs.map(i => i.value).join() === '-,-,-,2,-,1,-,-,-', `Nilai awal isian: ${inputs.map(i => i.value).join()}`);
const sakitBudi = inputs[3];
sakitBudi.value = '-'; sakitBudi.dispatchEvent(new win.Event('change'));
check(sakitBudi.value === '-' && ev(`db.siswa.find(s => s.nis === '1402').absensi.sakit`) === 0, 'Ketik "-" pada Sakit BUDI: tetap "-", data 0');
const izinAndi = inputs[1];
izinAndi.value = '4'; izinAndi.dispatchEvent(new win.Event('change'));
check(izinAndi.value === '4' && ev(`db.siswa.find(s => s.nis === '1401').absensi.izin`) === 4, 'Ketik 4: tersimpan 4');
izinAndi.value = ''; izinAndi.dispatchEvent(new win.Event('change'));
check(izinAndi.value === '-' && ev(`typeof db.siswa.find(s => s.nis === '1401').absensi.izin === 'number' && db.siswa.find(s => s.nis === '1401').absensi.izin === 0`), 'Kosongkan: tampil "-", data angka 0');
await ev(`simpanWalasKeServer()`); await sleep(200);
const kirim = db.saveWalas || [];
check(kirim.length === 3 && kirim.every(x => [x.sakit, x.izin, x.alpa].every(v => typeof v === 'number')), `Simpan ke Sheets mengirim angka (${JSON.stringify(kirim.map(x => [x.sakit, x.izin, x.alpa]))})`);
win.close();
process.exit(ok ? 0 : 1);
