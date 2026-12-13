// Uji: tombol "Buat Catatan Otomatis" di menu Absensi, Ekskul & PKL (wali kelas).
// Catatan disusun dari nilai mapel tersimpan, KKM, ketidakhadiran, ekskul + predikat, dan PKL;
// bervariasi antarsiswa; catatan yang sudah ditulis tidak tertimpa kecuali "Timpa semua" dikonfirmasi;
// hasil belum tersimpan sampai Simpan Data Wali Kelas. Data siswa di bawah adalah data contoh.
// Jalankan: npm install jsdom@26 lalu node tests/catatan-walas-otomatis.mjs index.html
import fs from 'node:fs';
const html = fs.readFileSync(process.argv[2], 'utf8');
const TKJ = 'Teknik Jaringan Komputer dan Telekomunikasi';
const SEM = '2026/2027 Ganjil';
const KEY = '__erapor_pengaturan_penilaian_v1__';
const M = {
  agama: 'Pendidikan Agama dan Budi Pekerti', pp: 'Pendidikan Pancasila', bindo: 'Bahasa Indonesia',
  mtk: 'Matematika', bing: 'Bahasa Inggris', dpk: 'Dasar-Dasar Teknik Jaringan Komputer dan Telekomunikasi'
};
const users = [{ username: 'walasx', password: 'x', nama: 'Wali X', role: 'walas', ampu: 'Wali Kelas X TKJ | DPK (X TKJ)' }];
const siswa = [
  { nis: '9001', nama: 'ANISA PUTRI' }, { nis: '9002', nama: 'M. RIZKI PRATAMA' }, { nis: '9003', nama: 'CITRA LESTARI' },
  { nis: '9004', nama: 'DODI SAPUTRA' }, { nis: '9005', nama: 'EKA WULANDARI' }, { nis: '9006', nama: 'FARHAN MAULANA' },
].map(s => ({ ...s, nisn: '', kelas: 'X TKJ', jurusan: TKJ, status: '' }));
// Tambahan 24 siswa contoh untuk menguji keragaman kalimat di satu kelas.
for (let i = 0; i < 24; i++) siswa.push({ nis: String(9100 + i), nisn: '', nama: `SISWA CONTOH ${String.fromCharCode(65 + i)}`, kelas: 'X TKJ', jurusan: TKJ, status: '' });
const nilaiRow = (nis, mapel, na) => ({ nis, mapel, nilai_akhir: na, tp_tercapai: '', tp_bimbingan: '', deskripsi: '' });
const isiNilai = (nis, arr) => Object.values(M).map((m, i) => nilaiRow(nis, m, arr[i]));
const nilai = [
  ...isiNilai('9001', [94, 92, 95, 93, 91, 96]),   // istimewa
  ...isiNilai('9002', [72, 70, 68, 52, 60, 74]),   // perlu, Matematika & B. Inggris di bawah KKM
  ...isiNilai('9003', [84, 82, 86, 80, 83, 88]),   // baik
  ...isiNilai('9004', [80, 79, 81, 77, 82, 90]),   // baik, nilai DPK menonjol
  ...isiNilai('9005', [86, 87, 85, 88, 84, 89]),   // tulisan wali kelas sudah ada
  // 9006 belum punya nilai tersimpan
];
for (let i = 0; i < 24; i++) nilai.push(...isiNilai(String(9100 + i), Object.values(M).map((_, j) => 65 + ((i * 7 + j * 5) % 31))));
const pengaturan = (mapel, kkm) => ({ id_tp: `PENGATURAN-${mapel}`, mapel: KEY, deskripsi_tp: JSON.stringify({ semester: SEM, kelas: 'X TKJ', mapel, guru: 'guru',
  tp: ['TP satu', 'TP dua'], config: { kkm, jumlahTp: 2, jumlahFormatif: 2, useBobot: false, pakaiSumatifAkhir: true, bobotFormatif: 20, bobotSumatifLm: 50, bobotSumatifAkhir: 30, inputLangsung: false } }) });
const walas = [
  { nis: '9001', sakit: 0, izin: 0, alpa: 0, ekskul_nama: 'Paskibra', ekskul_ket: 'Sangat Baik', ekskul_json: '', catatan: '' },
  { nis: '9002', sakit: 1, izin: 2, alpa: 4, ekskul_nama: '-', ekskul_ket: '-', ekskul_json: '', catatan: '' },
  { nis: '9003', sakit: 5, izin: 0, alpa: 0, ekskul_nama: 'Pramuka | Futsal', ekskul_ket: 'Baik | Cukup', ekskul_json: '', catatan: '-' },
  { nis: '9004', sakit: 0, izin: 1, alpa: 0, ekskul_nama: 'Futsal', ekskul_ket: 'Cukup', ekskul_json: '', catatan: 'Tetap semangat belajar dan jaga kedisiplinan.' },
  { nis: '9005', sakit: 0, izin: 0, alpa: 0, ekskul_nama: 'PMR', ekskul_ket: 'B', ekskul_json: '', catatan: 'Catatan tulisan wali kelas sendiri.' },
  { nis: '9006', sakit: 0, izin: 0, alpa: 1, ekskul_nama: 'Pramuka', ekskul_ket: 'Baik', ekskul_json: '', catatan: '' },
];
for (let i = 0; i < 24; i++) walas.push({ nis: String(9100 + i), sakit: i % 5, izin: (i * 3) % 6, alpa: i % 7 === 0 ? 2 : 0,
  ekskul_nama: i % 3 ? ['Pramuka', 'Futsal', 'PMR', 'Seni Tari'][i % 4] : '-', ekskul_ket: ['A', 'Baik', 'Cukup', 'Sangat Baik'][i % 4], ekskul_json: '', catatan: '' });
const db = { saveWalas: null };
function gas(body) {
  switch (body.action) {
    case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: u, syncToken: 'tok' } : { status: 'error', message: 'x' }; }
    case 'getAll': return { status: 'ok', data: { users, siswa, tpList: [pengaturan(M.mtk, 75), pengaturan(M.bing, 75)], nilai, walas } };
    case 'saveWalas': db.saveWalas = body.items; return { status: 'ok', message: 'ok' };
    default: return { status: 'ok' };
  }
}
const { JSDOM, VirtualConsole } = await import('jsdom');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const vc = new VirtualConsole();
vc.on('jsdomError', e => { if (!/Could not load|Not implemented: (navigation|HTMLCanvas)/.test(e.message)) console.log('  jsdomError', e.message.slice(0, 200)); });
let jawabConfirm = true; const konfirmasi = [];
const dom = new JSDOM(html.replace(/<script src="[^"]*"[^>]*><\/script>/g, ''), {
  url: 'https://app.test/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(win) {
    win.lucide = { createIcons() {} };
    win.structuredClone = structuredClone;
    win.CSS = win.CSS || { escape: s => String(s).replace(/["\\]/g, '\\$&') };
    win.alert = () => {}; win.confirm = m => { konfirmasi.push(m); return jawabConfirm; }; win.scrollTo = () => {}; win.print = () => {};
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
const catatan = nis => ev(`db.siswa.find(s => s.nis === '${nis}').catatanWalas`);

check(Object.values(M).every(m => ev(`getMapelForContext('X TKJ').includes(${JSON.stringify(m)})`)), 'Mapel contoh ada di struktur X TKJ');
check(ev(`namaSapaanSiswa('M. RIZKI PRATAMA')`) === 'Rizki' && ev(`namaSapaanSiswa('MUHAMMAD FARHAN')`) === 'Farhan' && ev(`namaSapaanSiswa('ANISA PUTRI')`) === 'Anisa', 'Nama sapaan wajar');

ev(`navigate('walas-input')`);
const tombol = [...doc.querySelectorAll('#main-content button')].find(b => /Buat Catatan Otomatis/.test(b.textContent));
check(!!tombol, 'Tombol "Buat Catatan Otomatis" ada');
tombol.click();
const modal = doc.getElementById('modal-catatan-otomatis');
check(!!modal && /Isi yang masih kosong saja<\/b> \(29 siswa\)/.test(modal.innerHTML), 'Dialog: 29 kosong (termasuk "-" dan kalimat bawaan), 1 sudah ditulis');
check(modal.querySelector('input[value=kosong]').checked, 'Pilihan bawaan: isi yang kosong saja');
[...modal.querySelectorAll('button')].find(b => /Buat Catatan/.test(b.textContent)).click();
check(!doc.getElementById('modal-catatan-otomatis'), 'Dialog tertutup');
check(catatan('9005') === 'Catatan tulisan wali kelas sendiri.', 'Catatan yang sudah ditulis tidak tertimpa');
check(db.saveWalas === null, 'Belum ada yang tersimpan ke Sheets sebelum tombol Simpan');
check(/29 siswa/.test(doc.getElementById('info-catatan-otomatis')?.textContent || ''), 'Pemberitahuan jumlah catatan dibuat tampil');

const semua = siswa.map(s => s.nis).filter(n => n !== '9005').map(n => catatan(n));
check(semua.every(t => t && !/[{}]|undefined|NaN/.test(t)), 'Tidak ada sisa placeholder / undefined');
check(semua.every(t => t.length <= 520 && t.length >= 120), `Panjang catatan wajar (${Math.min(...semua.map(t => t.length))}–${Math.max(...semua.map(t => t.length))} karakter)`);
check(new Set(semua).size === semua.length, 'Semua catatan berbeda');
const pembuka = new Set(semua.map(t => t.split(/[.!]/)[0].replace(/Ananda \w+|\d+([.,]\d+)?/g, '')));
check(pembuka.size >= 8, `Kalimat pembuka bervariasi (${pembuka.size} bentuk)`);
check(!/bodoh|malas|nakal|buruk/i.test(semua.join(' ')), 'Tanpa kata yang merendahkan');

const a = catatan('9001'), r = catatan('9002'), c = catatan('9003'), d = catatan('9004'), f = catatan('9006');
check(/Anisa/.test(a) && /istimewa|membanggakan|Luar biasa/i.test(a) && /Paskibra/.test(a), 'Siswa istimewa: pujian + Paskibra');
check(/Rizki/.test(r) && /Matematika/.test(r) && /Bahasa Inggris/.test(r) && /4 hari/.test(r) && /orang tua/i.test(r), 'Siswa perlu bimbingan: mapel di bawah KKM 75, 4 hari alpa, ajakan orang tua');
check(/ekstrakurikuler/i.test(r), 'Siswa tanpa ekskul diajak ikut ekstrakurikuler');
check(/sakit/.test(c) && /5 hari/.test(c) && /Pramuka dan Futsal/.test(c), 'Siswa sering sakit: 5 hari sakit, Pramuka dan Futsal');
check(!/Tetap semangat belajar dan jaga kedisiplinan\.$/.test(d) && /Dasar-Dasar Teknik Jaringan/.test(d), 'Kalimat bawaan diganti; mapel terkuat DPK disebut');
check(/Farhan/.test(f) && !/rata-rata|mata pelajaran/i.test(f.split('.')[0]) && /tanpa keterangan/.test(f), 'Siswa tanpa nilai: tanpa penilaian mapel, alpa disebut');
check(/29 siswa/.test(doc.getElementById('info-catatan-otomatis').textContent) && /1 siswa belum punya nilai/.test(doc.getElementById('info-catatan-otomatis').textContent), 'Pemberitahuan menyebut siswa tanpa nilai');

// Textarea menampilkan hasil dan bisa diedit sebelum disimpan
const ta = [...doc.querySelectorAll('#main-content textarea')][0];
check(ta.value === a && ta.className.includes('bg-violet-50'), 'Kotak catatan menampilkan hasil, ditandai ungu');
ta.value = a + ' Tambahan dari wali kelas.'; ta.dispatchEvent(new win.Event('change'));
check(catatan('9001').endsWith('Tambahan dari wali kelas.'), 'Hasil bisa diedit');

// Klik lagi dengan "isi yang kosong saja": tidak ada yang kosong, bawaan jadi "Timpa semua"
ev(`bukaCatatanOtomatis()`);
check(doc.querySelector('#modal-catatan-otomatis input[value=kosong]').disabled && doc.querySelector('#modal-catatan-otomatis input[value=semua]').checked, 'Semua sudah terisi: pilihan kosong nonaktif');
jawabConfirm = false; konfirmasi.length = 0;
ev(`jalankanCatatanOtomatis()`);
check(konfirmasi.length === 1 && catatan('9005') === 'Catatan tulisan wali kelas sendiri.', 'Timpa semua dibatalkan: tidak ada yang berubah');
jawabConfirm = true;
const sebelum = catatan('9003');
ev(`jalankanCatatanOtomatis()`);
check(catatan('9005') !== 'Catatan tulisan wali kelas sendiri.' && /PMR/.test(catatan('9005')), 'Timpa semua setelah konfirmasi mengganti catatan');
check(catatan('9003') !== sebelum, 'Putaran berikutnya memberi variasi kalimat lain');

// Buat ulang satu siswa
const satu = catatan('9002');
ev(`buatUlangCatatanSiswa('9002')`);
check(catatan('9002') !== satu && /Matematika/.test(catatan('9002')), 'Buat ulang otomatis satu siswa');

await ev(`simpanWalasKeServer()`); await sleep(200);
const kirim = db.saveWalas || [];
check(kirim.length === 30 && kirim.find(x => x.nis === '9002').catatan === catatan('9002'), 'Simpan Data Wali Kelas mengirim catatan');
check(!doc.getElementById('info-catatan-otomatis') && ![...doc.querySelectorAll('#main-content textarea')].some(t => t.className.includes('bg-violet-50')), 'Setelah tersimpan, tanda ungu hilang');

// Contoh untuk laporan
if (process.env.TAMPIL) for (const n of ['9001', '9002', '9003', '9006']) console.log(`\n[${n}] ${catatan(n)}`);
win.close();
process.exit(ok ? 0 : 1);
