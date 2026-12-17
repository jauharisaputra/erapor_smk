// Uji: data rapor per semester. Baris lama (NIS tanpa penanda) = Semester Ganjil 2026/2027.
// Semester Genap tersimpan di tab Nilai/Walas yang sama dengan NIS "1321@2026/2027 Genap", jadi
// Apps Script yang mencocokkan baris dengan NIS (+ mapel) tidak pernah menimpa baris Ganjil.
// Server tiruan di bawah meniru perilaku itu (upsert Nilai per nis+mapel, Walas per nis).
// Jalankan: npm install jsdom@26 lalu node tests/semester-terpisah.mjs index.html
import fs from 'node:fs';
const html = fs.readFileSync(process.argv[2], 'utf8');
const GANJIL = '2026/2027 Ganjil', GENAP = '2026/2027 Genap';
const KEY = '__erapor_pengaturan_penilaian_v1__';
const AKL = 'Konsentrasi Keahlian Akuntansi (AKL)';
const JUR = 'Akuntansi dan Keuangan Lembaga';
const users = [
  { username: 'risma', password: 'x', nama: 'Risma', role: 'guru', ampu: 'Konsentrasi Keahlian Akuntansi (XI AKL, XII AKL)' },
  { username: 'along', password: 'x', nama: 'Along', role: 'walas', ampu: 'Wali Kelas XI AKL | Konsentrasi Keahlian Akuntansi (XI AKL)' },
  { username: 'jauhari.saputra', password: 'x', nama: 'Jauhari Saputra, S.Kom.', role: 'admin', ampu: 'DPK, TKBL, TJKN, KJ (X TKJ, XI TKJ, XII TKJ)' },
];
const siswa = [
  { nis: '1320', nisn: '', nama: 'HENDRI YANTO', kelas: 'XI AKL', jurusan: JUR, status: '' },
  { nis: '1321', nisn: '', nama: 'JASON DWI PUTRA', kelas: 'XI AKL', jurusan: JUR, status: '' },
];
const cfg = { kkm: 70, jumlahTp: 3, jumlahFormatif: 2, useBobot: true, pakaiSumatifAkhir: true, bobotFormatif: 30, bobotSumatifLm: 50, bobotSumatifAkhir: 20, inputLangsung: false };
const tp = ['Memproses Entri Jurnal', 'Mengelola kartu utang', 'Menganalisis konsep dasar perbankan'];
const db = {
  tp: [GANJIL, GENAP].map((semester, i) => ({ id_tp: 'PENGATURAN-' + i, mapel: KEY,
    deskripsi_tp: JSON.stringify({ semester, kelas: 'XI AKL', mapel: AKL, guru: 'risma', tp, config: cfg }) })),
  nilai: [
    { nis: '1320', mapel: AKL, nilai_akhir: 70, tp_tercapai: 'TP1,TP2,TP3', tp_bimbingan: '', deskripsi: 'desk hendri ganjil', komponen_json: '{"f":[75,74],"s":[85,85,83],"a":28,"awal":null,"perbaikan":null}' },
    { nis: '1321', mapel: AKL, nilai_akhir: 70, tp_tercapai: 'TP1,TP2,TP3', tp_bimbingan: '', deskripsi: 'desk jason ganjil', komponen_json: '{"f":[70,80],"s":[75,80,85],"a":35,"awal":null,"perbaikan":null}' },
  ],
  walas: [
    { nis: '1320', sakit: 2, izin: 1, alpa: 0, ekskul_nama: 'Pramuka', ekskul_ket: 'Baik', pkl_mitra: '-', pkl_lokasi: '-', pkl_lama: '-', pkl_ket: '-', catatan: 'catatan ganjil hendri' },
    { nis: '1321', sakit: 0, izin: 0, alpa: 3, ekskul_nama: 'Futsal', ekskul_ket: 'Baik', pkl_mitra: '-', pkl_lokasi: '-', pkl_lama: '-', pkl_ket: '-', catatan: 'catatan ganjil jason' },
  ],
  log: [], gagalGetAll: false
};
const HEADER_WALAS = ['nis', 'sakit', 'izin', 'alpa', 'ekskul_nama', 'ekskul_ket', 'pkl_mitra', 'pkl_lokasi', 'pkl_lama', 'pkl_ket', 'catatan'];
function gas(body) {
  db.log.push(body);
  switch (body.action) {
    case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: u, syncToken: 'tok-' + u.username } : { status: 'error', message: 'x' }; }
    case 'getAll':
      if (db.gagalGetAll) throw new Error('offline');
      return { status: 'ok', data: { users, siswa, tpList: db.tp, nilai: db.nilai, walas: db.walas } };
    case 'addTP': db.tp.push({ id_tp: body.id_tp, mapel: body.mapel, deskripsi_tp: body.deskripsi_tp }); return { status: 'ok' };
    case 'saveNilai':
      body.items.forEach(it => {
        const row = { ...it, tp_tercapai: it.tp_tercapai.join(','), tp_bimbingan: it.tp_bimbingan.join(',') };
        const i = db.nilai.findIndex(n => String(n.nis) === String(it.nis) && n.mapel === it.mapel);
        if (i >= 0) db.nilai[i] = row; else db.nilai.push(row);
      });
      return { status: 'ok' };
    case 'saveWalas':
      body.items.forEach(it => {
        const row = Object.fromEntries(HEADER_WALAS.map(h => [h, it[h]]));
        const i = db.walas.findIndex(w => String(w.nis) === String(it.nis));
        if (i >= 0) db.walas[i] = row; else db.walas.push(row);
      });
      return { status: 'ok', message: 'ok' };
    default: return { status: 'ok', entri: [] };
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
async function login(d, u, sem = GANJIL) {
  const doc = d.win.document;
  doc.getElementById('login-semester').value = sem;
  doc.getElementById('login-user').value = u; doc.getElementById('login-pass').value = 'x';
  doc.getElementById('btn-login').click();
  for (let i = 0; i < 100 && doc.getElementById('app-screen').classList.contains('hidden'); i++) await sleep(50);
  if (doc.getElementById('app-screen').classList.contains('hidden')) throw new Error('login gagal ' + u);
}
function nilaiCetak(d, nis) {
  return d.ev(`(() => {
    const s = db.siswa.find(x => x.nis === ${JSON.stringify(nis)}); ensureSiswaDefaults(s);
    const div = document.createElement('div'); div.innerHTML = buildSingleRaporHtml(s, false);
    const tr = [...div.querySelectorAll('.rapor-tabel-akademik tr')].find(r => r.textContent.includes('Akuntansi'));
    return tr ? tr.children[2].textContent.trim() : null;
  })()`);
}
function htmlRapor(d, nis) {
  return d.ev(`(() => { const s = db.siswa.find(x => x.nis === ${JSON.stringify(nis)}); ensureSiswaDefaults(s); return buildSingleRaporHtml(s, false); })()`);
}
let ok = true; const check = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) ok = false; };
const salinGanjil = () => JSON.stringify([db.nilai.filter(n => !String(n.nis).includes('@')), db.walas.filter(w => !String(w.nis).includes('@'))]);
const ganjilAwal = salinGanjil();

// 1. Ganjil (bawaan) tetap seperti sebelumnya
let rapor1320Ganjil;
{
  const d = await device('GANJIL');
  await login(d, 'jauhari.saputra');
  const doc = d.win.document;
  check(doc.getElementById('login-semester').options[0].value === GANJIL && doc.getElementById('badge-semester').textContent === GANJIL, 'Login: Ganjil 2026/2027 tetap pilihan bawaan');
  check(doc.getElementById('banner-semester').classList.contains('hidden'), 'Ganjil: tidak ada pita peringatan semester');
  check(nilaiCetak(d, '1321') === '70' && nilaiCetak(d, '1320') === '70', 'Ganjil: rapor memakai nilai lama (70, 70)');
  rapor1320Ganjil = htmlRapor(d, '1320');
  check(rapor1320Ganjil.includes('desk hendri ganjil') && rapor1320Ganjil.includes('catatan ganjil hendri'), 'Ganjil: deskripsi dan catatan wali kelas lama tercetak');
  d.close();
}

// 2. Genap: kosong, terisi terpisah, baris Ganjil tidak berubah
{
  const d = await device('GENAP-GURU');
  await login(d, 'risma', GENAP);
  const doc = d.win.document;
  check(doc.getElementById('badge-semester').textContent === GENAP, 'Genap: penanda semester di menu samping');
  check(!doc.getElementById('banner-semester').classList.contains('hidden') && /Semester Genap 2026\/2027/.test(doc.getElementById('banner-semester').textContent), 'Genap: pita peringatan semester tampil');
  const awal = d.ev(`db.siswa.map(s => Number(s.nilaiMapel[${JSON.stringify(AKL)}]?.nilai) || 0)`);
  check(JSON.stringify(awal) === '[0,0]', `Genap: nilai Ganjil tidak ikut tampil (${JSON.stringify(awal)})`);
  d.ev(`selectedKelas = 'XI AKL'; selectedMapel = ${JSON.stringify(AKL)}; navigate('input-nilai')`);
  await new Promise(r => setTimeout(r, 50));
  for (const [j, i, v] of [['f', 0, 90], ['f', 1, 90], ['s', 0, 90], ['s', 1, 90], ['s', 2, 90], ['sa', 0, 90]]) d.ev(`updateKomponenAsesmen('1321', '${j}', ${i}, ${v}, false)`);
  await d.ev(`simpanNilaiKeServer()`);
  await new Promise(r => setTimeout(r, 100));
  const kirim = db.log.filter(b => b.action === 'saveNilai').at(-1);
  console.log('  dikirim:', JSON.stringify(kirim?.items.map(i => [i.nis, i.nilai_akhir])));
  check(kirim && kirim.items.some(it => it.nis === '1321@' + GENAP) && kirim.items.every(it => it.nis.endsWith('@' + GENAP)), `Genap: Simpan Nilai mengirim NIS bertanda semester (${kirim?.items.map(i => i.nis)})`);
  check(salinGanjil() === ganjilAwal, 'Genap: baris Nilai dan Walas Ganjil di Sheets tidak berubah');
  const genapRow = db.nilai.find(n => n.nis === '1321@' + GENAP);
  check(genapRow && genapRow.nilai_akhir === 90, `Genap: baris baru Jason Genap = 90 (${genapRow?.nilai_akhir})`);
  check(d.ev(`nilaiRaporSiswa(db.siswa.find(x => x.nis === '1321'), ${JSON.stringify(AKL)}).nilai`) === 90, 'Genap: rapor di perangkat ini langsung 90');
  const kompGanjil = d.win.localStorage.getItem('erapor_smk_komponen_v1');
  check(!kompGanjil || !kompGanjil.includes('"na":90'), 'Genap: cadangan komponen Ganjil di browser tidak tersentuh');
  d.close();
}
{
  const d = await device('GENAP-WALAS');
  await login(d, 'along', GENAP);
  d.ev(`selectedKelas = 'XI AKL'`);
  const walasAwal = d.ev(`JSON.stringify(db.siswa.map(s => [s.absensi.sakit, s.absensi.alpa, s.catatanWalas]))`);
  check(!walasAwal.includes('ganjil') && JSON.parse(walasAwal).every(([s, a]) => s === 0 && a === 0), `Genap: absensi dan catatan Ganjil tidak ikut tampil (${walasAwal})`);
  d.ev(`db.siswa.forEach(s => { s.absensi = { sakit: 1, izin: 0, alpa: 0 }; s.catatanWalas = 'catatan genap ' + s.nis; })`);
  await d.ev(`simpanWalasKeServer()`);
  await new Promise(r => setTimeout(r, 100));
  const kirim = db.log.filter(b => b.action === 'saveWalas').at(-1);
  check(kirim && kirim.items.every(it => it.nis.endsWith('@' + GENAP)), `Genap: Simpan Data Wali Kelas mengirim NIS bertanda (${kirim?.items.map(i => i.nis)})`);
  check(salinGanjil() === ganjilAwal, 'Genap walas: baris Ganjil tetap utuh');
  const html = htmlRapor(d, '1321');
  check(/Semester<\/td><td>:<\/td><td>Genap/.test(html) && html.includes('catatan genap 1321'), 'Genap: rapor bertuliskan Semester Genap dengan catatan Genap');
  d.close();
}

// 3. Kembali ke Ganjil: rapor tercetak sama persis seperti sebelum ada data Genap
{
  const d = await device('GANJIL-LAGI');
  await login(d, 'jauhari.saputra');
  check(nilaiCetak(d, '1321') === '70', `Ganjil lagi: nilai Jason tetap 70 (${nilaiCetak(d, '1321')})`);
  check(htmlRapor(d, '1320') === rapor1320Ganjil, 'Ganjil lagi: HTML rapor Hendri sama persis dengan sebelum ada data Genap');
  check(!htmlRapor(d, '1321').includes('catatan genap'), 'Ganjil lagi: catatan Genap tidak ikut tercetak');
  // Ganti semester dari dalam aplikasi
  d.ev(`gantiSemester()`);
  const doc = d.win.document;
  check(!doc.getElementById('login-screen').classList.contains('hidden') && doc.getElementById('login-semester').value === GENAP && doc.getElementById('login-user').value === 'jauhari.saputra', 'Tombol Ganti: kembali ke login dengan Genap terpilih');
  doc.getElementById('login-pass').value = 'x';
  doc.getElementById('btn-login').click();
  for (let i = 0; i < 100 && doc.getElementById('app-screen').classList.contains('hidden'); i++) await new Promise(r => setTimeout(r, 50));
  check(d.ev(`nilaiRaporSiswa(db.siswa.find(x => x.nis === '1321'), ${JSON.stringify(AKL)}).nilai`) === 90, 'Setelah Ganti ke Genap: nilai Genap 90 dimuat');
  // Ganti ke Ganjil saat Sheets gagal dimuat: data Genap tidak boleh terbawa
  d.ev(`gantiSemester()`);
  db.gagalGetAll = true;
  doc.getElementById('login-pass').value = 'x';
  doc.getElementById('btn-login').click();
  for (let i = 0; i < 100 && doc.getElementById('app-screen').classList.contains('hidden'); i++) await new Promise(r => setTimeout(r, 50));
  const sisa = d.ev(`db.siswa.map(s => [Number(s.nilaiMapel[${JSON.stringify(AKL)}]?.nilai) || 0, s.catatanWalas])`);
  check(JSON.stringify(sisa) === JSON.stringify([[0, ''], [0, '']]), `Sheets gagal dimuat saat ganti semester: data semester lain dikosongkan (${JSON.stringify(sisa)})`);
  db.gagalGetAll = false;
  d.close();
}
console.log(ok ? 'SEMUA LULUS' : 'ADA YANG GAGAL');
process.exit(ok ? 0 : 1);
