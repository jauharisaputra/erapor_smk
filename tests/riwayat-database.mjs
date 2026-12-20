// Uji: menu Riwayat & Unduh Database per semester.
// - Wali kelas hanya mengunduh siswa kelas binaannya (tanpa akun guru dan pustaka TP).
// - Admin mengunduh seluruh database tanpa password akun.
// - Arsip daftar kelas semester tersimpan ke tab TP (addTP) dan tetap dipakai setelah data siswa berganti.
// Jalankan: npm install jsdom@26 xlsx@0.18.5 lalu node tests/riwayat-database.mjs index.html
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const XLSX = require('xlsx');
const html = fs.readFileSync(process.argv[2], 'utf8');
const GANJIL = '2026/2027 Ganjil', GENAP = '2026/2027 Genap';
const AKL = 'Konsentrasi Keahlian Akuntansi (AKL)';
const users = [
  { username: 'jauhari.saputra', password: 'rahasia-admin', nama: 'Jauhari Saputra, S.Kom.', role: 'admin', ampu: 'DPK (X TKJ)' },
  { username: 'along', password: 'rahasia-along', nama: 'Along', role: 'walas', ampu: 'Wali Kelas XI AKL | Bahasa Inggris (Kelas XI, XII)' },
  { username: 'sari', password: 'rahasia-sari', nama: 'Sari', role: 'walas', ampu: 'Wali Kelas X TKJ | Matematika' },
  { username: 'risma', password: 'rahasia-risma', nama: 'Risma', role: 'guru', ampu: 'Konsentrasi Keahlian Akuntansi (XI AKL)' },
];
let siswa = [
  { nis: '1320', nisn: '111', nama: 'HENDRI YANTO', kelas: 'XI AKL', jurusan: 'Akuntansi', status: '' },
  { nis: '1321', nisn: '222', nama: 'JASON DWI PUTRA', kelas: 'XI AKL', jurusan: 'Akuntansi', status: '' },
  { nis: '1500', nisn: '333', nama: 'YUVICH LIU', kelas: 'X TKJ', jurusan: 'TKJ', status: '' },
];
const db = {
  tp: [
    { id_tp: 'TP1', mapel: AKL, deskripsi_tp: 'Memproses entri jurnal' },
    { id_tp: 'P1', mapel: '__erapor_pengaturan_penilaian_v1__', deskripsi_tp: JSON.stringify({ semester: GANJIL, kelas: 'XI AKL', mapel: AKL, guru: 'risma', tp: ['Jurnal', 'Kartu utang'], config: { kkm: 70 } }) },
    { id_tp: 'P2', mapel: '__erapor_pengaturan_penilaian_v1__', deskripsi_tp: JSON.stringify({ semester: GANJIL, kelas: 'X TKJ', mapel: 'Matematika', guru: 'sari', tp: ['Bilangan'], config: { kkm: 75 } }) },
    { id_tp: 'TTD', mapel: '__erapor_ttd_kepsek_v1__', deskripsi_tp: 'x'.repeat(44000) },
    // Arsip palsu dari akun bukan admin harus diabaikan.
    { id_tp: 'PALSU', mapel: '__erapor_arsip_semester_v1__', deskripsi_tp: JSON.stringify({ v: 1, id: 'palsu', semester: GANJIL, oleh: 'along', waktu: '2026-12-01T00:00:00Z', bagian: 1, jumlahBagian: 1, siswa: [['1500', '', 'YUVICH LIU', 'XI AKL', '']] }) },
  ],
  nilai: [
    { nis: '1320', mapel: AKL, nilai_akhir: 80, tp_tercapai: 'TP1', tp_bimbingan: '', deskripsi: 'desk hendri ganjil', komponen_json: '{"f":[80]}' },
    { nis: '1321', mapel: AKL, nilai_akhir: 70, tp_tercapai: 'TP1', tp_bimbingan: 'TP2', deskripsi: 'desk jason ganjil', komponen_json: '' },
    { nis: '1500', mapel: 'Matematika', nilai_akhir: 88, tp_tercapai: 'TP1', tp_bimbingan: '', deskripsi: 'desk yuvich ganjil', komponen_json: '' },
    { nis: '1320@' + GENAP, mapel: AKL, nilai_akhir: 91, tp_tercapai: 'TP1', tp_bimbingan: '', deskripsi: 'desk hendri genap', komponen_json: '' },
    { nis: '1500@' + GENAP, mapel: 'Matematika', nilai_akhir: 77, tp_tercapai: 'TP1', tp_bimbingan: '', deskripsi: 'desk yuvich genap', komponen_json: '' },
  ],
  walas: [
    { nis: '1320', sakit: 2, izin: 1, alpa: 0, ekskul_nama: 'Pramuka', ekskul_ket: 'Baik', pkl_mitra: '-', pkl_lokasi: '-', pkl_lama: '-', pkl_ket: '-', catatan: 'catatan ganjil hendri' },
    { nis: '1500', sakit: 0, izin: 0, alpa: 1, ekskul_nama: 'Futsal', ekskul_ket: 'Baik', pkl_mitra: '-', pkl_lokasi: '-', pkl_lama: '-', pkl_ket: '-', catatan: 'catatan ganjil yuvich' },
    { nis: '1321@' + GENAP, sakit: 4, izin: 0, alpa: 0, ekskul_nama: 'Futsal', ekskul_ket: 'A', pkl_mitra: '-', pkl_lokasi: '-', pkl_lama: '-', pkl_ket: '-', catatan: 'catatan genap jason' },
  ],
  log: []
};
function gas(body) {
  db.log.push(body);
  switch (body.action) {
    case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: { ...u, password: undefined }, syncToken: 'tok-' + u.username } : { status: 'error', message: 'x' }; }
    case 'getAll': return { status: 'ok', data: { users, siswa, tpList: db.tp, nilai: db.nilai, walas: db.walas } };
    case 'addTP': db.tp.push({ id_tp: body.id_tp, mapel: body.mapel, deskripsi_tp: body.deskripsi_tp }); return { status: 'ok' };
    case 'saveNilai': case 'saveWalas': throw new Error('Menu riwayat tidak boleh menyimpan nilai');
    default: return { status: 'ok', entri: [] };
  }
}
const { JSDOM, VirtualConsole } = await import('jsdom');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const unduhan = [];
async function device(name) {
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
      if (!win.HTMLDialogElement.prototype.close) { win.HTMLDialogElement.prototype.close = function(){}; win.HTMLDialogElement.prototype.showModal = function(){}; }
      win.XLSX = { ...XLSX, writeFile: (wb, nama) => unduhan.push({ nama, cara: 'writeFile', wb: XLSX.read(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })) }) };
      // Unduhan lewat Blob + tautan (file Excel yang sudah dirapikan tampilannya).
      win.TextEncoder = TextEncoder; win.TextDecoder = TextDecoder; win.Blob = Blob;
      const blobUrl = new Map();
      win.URL.createObjectURL = b => { const u = 'blob:uji/' + blobUrl.size; blobUrl.set(u, b); return u; };
      win.URL.revokeObjectURL = () => {};
      win.HTMLAnchorElement.prototype.click = function () {
        const b = blobUrl.get(this.href);
        if (!b || !this.download) return;
        const t = { nama: this.download, cara: 'blob' };
        unduhan.push(t);
        t.siap = b.arrayBuffer().then(ab => { t.buf = Buffer.from(ab); t.wb = XLSX.read(t.buf); });
      };
      win.fetch = async (url, opts = {}) => {
        const body = opts.method === 'POST' ? JSON.parse(opts.body) : { action: new URL(url).searchParams.get('action') };
        return { json: async () => structuredClone(gas(body)), ok: true };
      };
    }
  });
  await sleep(50);
  const win = dom.window;
  return { win, doc: win.document, ev: code => win.eval(code), close: () => win.close() };
}
async function login(d, u, sem = GANJIL) {
  d.doc.getElementById('login-semester').value = sem;
  d.doc.getElementById('login-user').value = u; d.doc.getElementById('login-pass').value = 'x';
  d.doc.getElementById('btn-login').click();
  for (let i = 0; i < 100 && d.doc.getElementById('app-screen').classList.contains('hidden'); i++) await sleep(50);
  if (d.doc.getElementById('app-screen').classList.contains('hidden')) throw new Error('login gagal ' + u);
}
async function bukaRiwayat(d) {
  d.ev(`navigate('riwayat-database')`);
  for (let i = 0; i < 100 && !d.doc.querySelector('#tabel-riwayat-semester button'); i++) await sleep(30);
}
async function unduh(d, sem) {
  const n = unduhan.length;
  await d.ev(`unduhDatabaseSemester(${JSON.stringify(sem)})`);
  for (let i = 0; i < 100 && unduhan.length === n; i++) await sleep(20);
  const f = unduhan.at(-1);
  if (f && f.siap) await f.siap;
  return f;
}
const lembar = (f, nama) => f.wb.Sheets[nama] ? XLSX.utils.sheet_to_json(f.wb.Sheets[nama], { defval: '' }) : null;
let ok = true; const check = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) ok = false; };

// 1. Pilihan semester login bertambah sendiri tiap tahun ajaran
{
  const d = await device('LOGIN');
  check(JSON.stringify(d.ev(`daftarSemesterLogin(new Date(2026, 11, 20))`)) === JSON.stringify([GANJIL, GENAP]), 'Login Des 2026: pilihan Ganjil dan Genap 2026/2027');
  check(JSON.stringify(d.ev(`daftarSemesterLogin(new Date(2027, 6, 1))`)) === JSON.stringify([GANJIL, GENAP, '2027/2028 Ganjil', '2027/2028 Genap']), 'Login Juli 2027: muncul 2027/2028 Ganjil dan Genap');
  check(d.doc.getElementById('login-semester').options[0].value === GANJIL && d.doc.getElementById('login-semester').value === GANJIL, 'Login: Ganjil 2026/2027 tetap pilihan bawaan');
  d.close();
}

// 2. Guru mapel tidak punya menu ini
{
  const d = await device('GURU');
  await login(d, 'risma');
  check(!d.doc.getElementById('nav-riwayat-database'), 'Guru mapel: menu Riwayat & Unduh Database tidak tampil');
  d.ev(`navigate('riwayat-database')`);
  check(!d.doc.getElementById('tabel-riwayat-semester'), 'Guru mapel: halaman riwayat tidak bisa dibuka');
  d.close();
}

// 3. Admin: tabel semester, unduh Ganjil seluruh database tanpa password
let fileAdminGanjil;
{
  const d = await device('ADMIN');
  await login(d, 'jauhari.saputra');
  check(!!d.doc.getElementById('nav-riwayat-database'), 'Admin: menu Riwayat & Unduh Database tampil');
  await bukaRiwayat(d);
  const baris = [...d.doc.querySelectorAll('#tabel-riwayat-semester tbody tr')].map(tr => tr.textContent.replace(/\s+/g, ' ').trim());
  console.log('  tabel:', JSON.stringify(baris));
  check(baris.length === 2 && /Ganjil 2026\/2027.*3 siswa, 3 nilai.*2 siswa.*Belum ada/.test(baris[0]) && /Genap 2026\/2027.*2 siswa, 2 nilai.*1 siswa/.test(baris[1]), 'Admin: tabel menampilkan Ganjil dan Genap dengan jumlah nilai benar');
  const nSimpanSebelum = db.log.filter(b => b.action === 'addTP').length;
  fileAdminGanjil = await unduh(d, GANJIL);
  check(/^Database_eRapor_SMK_2026-2027_Ganjil_Seluruh_\d{4}-\d{2}-\d{2}\.xlsx$/.test(fileAdminGanjil.nama), `Admin: nama file (${fileAdminGanjil.nama})`);
  const nama = fileAdminGanjil.wb.SheetNames;
  check(JSON.stringify(nama) === JSON.stringify(['Info', 'Siswa', 'Leger', 'Nilai', 'Absensi Ekskul PKL', 'Pengaturan TP KKM', 'Pustaka TP', 'Akun Guru']), `Admin: lembar lengkap (${nama})`);
  const akun = lembar(fileAdminGanjil, 'Akun Guru');
  const semuaTeks = JSON.stringify(Object.values(fileAdminGanjil.wb.Sheets).map(ws => XLSX.utils.sheet_to_csv(ws)));
  check(akun.length === 4 && !Object.keys(akun[0]).some(k => /password/i.test(k)) && !/rahasia-/.test(semuaTeks), 'Admin: akun guru ikut tanpa kolom dan isi password');
  const nilai = lembar(fileAdminGanjil, 'Nilai');
  check(nilai.length === 3 && nilai.every(n => !String(n.NIS).includes('@')) && nilai.some(n => n.Deskripsi === 'desk yuvich ganjil' && n.Kelas === 'X TKJ') && !semuaTeks.includes('genap'), 'Admin Ganjil: 3 nilai Ganjil, NIS tanpa penanda, tanpa data Genap');
  const leger = lembar(fileAdminGanjil, 'Leger');
  const hendri = leger.find(r => String(r.NIS) === '1320');
  check(leger.length === 3 && hendri[AKL] === 80 && hendri['Rata-rata'] === 80, `Admin Ganjil: leger per mapel (${JSON.stringify(hendri)})`);
  const walas = lembar(fileAdminGanjil, 'Absensi Ekskul PKL');
  check(walas.length === 2 && walas.find(w => String(w.NIS) === '1320').Ekstrakurikuler === 'Pramuka - Baik', 'Admin Ganjil: absensi dan ekskul terbaca');
  check(lembar(fileAdminGanjil, 'Pengaturan TP KKM').length === 2, 'Admin Ganjil: pengaturan TP/KKM semester itu ikut');
  const pustaka = lembar(fileAdminGanjil, 'Pustaka TP');
  check(pustaka.length === 1 && pustaka[0]['ID TP'] === 'TP1', 'Admin: pustaka TP tanpa baris khusus aplikasi (TTD, arsip, pengaturan)');
  check(lembar(fileAdminGanjil, 'Siswa').find(s => String(s.NIS) === '1500').Kelas === 'X TKJ', 'Arsip palsu dari wali kelas diabaikan (Yuvich tetap X TKJ)');
  check(db.log.filter(b => b.action === 'addTP').length === nSimpanSebelum && !db.log.some(b => ['saveNilai', 'saveWalas'].includes(b.action)), 'Unduh tidak menulis apa pun ke Sheets');

  // 4. Simpan arsip daftar kelas Ganjil
  d.ev(`simpanArsipSemesterAktif()`);
  for (let i = 0; i < 100 && !/tersimpan di database|BELUM/.test(d.doc.getElementById('riwayat-status')?.textContent || ''); i++) await sleep(30);
  const status = d.doc.getElementById('riwayat-status')?.textContent || '';
  const kirim = db.log.filter(b => b.action === 'addTP' && b.mapel === '__erapor_arsip_semester_v1__');
  check(/tersimpan di database \(3 siswa\)/.test(status) && kirim.length === 1, `Simpan arsip: 1 baris TP terkirim, status "${status}"`);
  const isi = JSON.parse(kirim[0].deskripsi_tp);
  check(isi.semester === GANJIL && isi.oleh === 'jauhari.saputra' && isi.siswa.length === 3, 'Simpan arsip: semester, admin, dan 3 siswa tercatat');
  check(/Ganjil 2026\/2027.*Tersimpan/.test(d.doc.querySelector('#tabel-riwayat-semester tbody tr').textContent.replace(/\s+/g, ' ')), 'Tabel: arsip Ganjil tertulis Tersimpan');
  d.close();
}

// 5. Tahun ajaran baru: data siswa berganti, arsip Ganjil tetap memakai kelas lama
siswa = [
  { nis: '1320', nisn: '111', nama: 'HENDRI YANTO', kelas: 'XII AKL', jurusan: 'Akuntansi', status: '' },
  { nis: '1321', nisn: '222', nama: 'JASON DWI PUTRA', kelas: 'XII AKL', jurusan: 'Akuntansi', status: '' },
  { nis: '1600', nisn: '444', nama: 'SISWA BARU', kelas: 'XI AKL', jurusan: 'Akuntansi', status: '' },
];
{
  const d = await device('ADMIN-THN-BARU');
  await login(d, 'jauhari.saputra', GENAP);
  await bukaRiwayat(d);
  const f = await unduh(d, GANJIL);
  const s = lembar(f, 'Siswa');
  check(s.length === 3 && s.find(x => String(x.NIS) === '1320').Kelas === 'XI AKL' && !s.some(x => String(x.NIS) === '1600'), 'Setelah siswa berganti: unduhan Ganjil memakai kelas dari arsip, siswa baru tidak ikut');
  check(lembar(f, 'Info').some(r => Object.values(r).some(v => /Arsip semester/.test(String(v)))), 'Info: sumber daftar kelas = arsip semester');
  d.close();
}

// 6. Wali kelas XI AKL: hanya siswa kelas binaannya, semua semester
siswa = [
  { nis: '1320', nisn: '111', nama: 'HENDRI YANTO', kelas: 'XI AKL', jurusan: 'Akuntansi', status: '' },
  { nis: '1321', nisn: '222', nama: 'JASON DWI PUTRA', kelas: 'XI AKL', jurusan: 'Akuntansi', status: '' },
  { nis: '1500', nisn: '333', nama: 'YUVICH LIU', kelas: 'X TKJ', jurusan: 'TKJ', status: '' },
];
{
  const d = await device('WALAS');
  await login(d, 'along', GENAP);
  await bukaRiwayat(d);
  check(/Kelas XI AKL/.test(d.doc.getElementById('main-content').textContent), 'Wali kelas: cakupan tertulis Kelas XI AKL');
  const f = await unduh(d, 'SEMUA');
  check(/^Database_eRapor_SMK_Semua_Semester_XI_AKL_/.test(f.nama), `Wali kelas: nama file (${f.nama})`);
  check(!f.wb.SheetNames.includes('Akun Guru') && !f.wb.SheetNames.includes('Pustaka TP'), 'Wali kelas: tanpa lembar Akun Guru dan Pustaka TP');
  const teks = JSON.stringify(Object.values(f.wb.Sheets).map(ws => XLSX.utils.sheet_to_csv(ws)));
  check(!teks.includes('1500') && !teks.includes('YUVICH') && !teks.includes('rahasia-') && !teks.includes('Matematika'), 'Wali kelas: tidak ada data kelas lain atau password');
  const nilai = lembar(f, 'Nilai');
  check(nilai.length === 3 && nilai.some(n => n.Semester === GENAP && n['Nilai Akhir'] === 91) && nilai.some(n => n.Semester === GANJIL && n['Nilai Akhir'] === 80), 'Wali kelas semua semester: nilai Ganjil dan Genap dengan kolom Semester');
  const walas = lembar(f, 'Absensi Ekskul PKL');
  check(walas.length === 2 && walas.some(w => w.Semester === GENAP && w['Catatan Wali Kelas'] === 'catatan genap jason'), 'Wali kelas: data wali kelas tiap semester ikut');
  check(lembar(f, 'Pengaturan TP KKM').length === 1, 'Wali kelas: pengaturan TP/KKM hanya kelasnya');
  d.ev(`simpanArsipSemesterAktif()`);
  await sleep(100);
  check(db.log.filter(b => b.action === 'addTP' && b.mapel === '__erapor_arsip_semester_v1__').length === 1, 'Wali kelas tidak bisa menyimpan arsip semester');
  check(!d.doc.getElementById('main-content').textContent.includes('Simpan Arsip Daftar Kelas'), 'Wali kelas: kotak Simpan Arsip tidak tampil');
  d.ev(`logout()`);
  check(d.ev(`riwayatData`) === null, 'Keluar: data riwayat dihapus dari memori');
  d.close();
}

// 7. Arsip besar dipecah ke beberapa baris TP dan dibaca utuh; arsip tidak lengkap diabaikan
{
  const d = await device('ARSIP-BESAR');
  const r = d.ev(`(() => {
    const siswa = Array.from({ length: 900 }, (_, i) => [String(5000 + i), '00' + i, 'SISWA NOMOR ' + i + ' DENGAN NAMA PANJANG SEKALI', 'XI AKL', 'Akuntansi dan Keuangan Lembaga']);
    const baris = barisArsipSemester('2026/2027 Ganjil', siswa, 'jauhari.saputra', '2026-12-20T00:00:00Z', 'uji');
    const users = [{ username: 'jauhari.saputra', role: 'admin' }];
    const utuh = bacaArsipSemester(baris, users).get('2026/2027 Ganjil');
    const kurang = bacaArsipSemester(baris.slice(1), users).get('2026/2027 Ganjil');
    return { n: baris.length, maks: Math.max(...baris.map(b => b.deskripsi_tp.length)), jumlah: utuh?.siswa.length, akhir: utuh?.siswa.at(-1).nis, kurang: !!kurang };
  })()`);
  check(r.n >= 2 && r.maks <= 45000 && r.jumlah === 900 && r.akhir === '5899' && !r.kurang, `Arsip 900 siswa: ${r.n} baris, terpanjang ${r.maks} karakter, terbaca ${r.jumlah}, bagian hilang diabaikan`);
  d.close();
}
// 8. File terbuka dari baris 1 di semua aplikasi (laporan: tab Leger di HP langsung mulai baris 218
//    dan tidak bisa digulir ke atas). Data seukuran sekolah: 216 siswa, 9 kelas, 14 mapel.
{
  const kelasList = ['X TKJ', 'X AKL', 'X OTKP', 'XI TKJ', 'XI AKL', 'XI OTKP', 'XII TKJ', 'XII AKL', 'XII OTKP'];
  const mapelList = ['Pendidikan Agama', 'Pendidikan Pancasila', 'Bahasa Indonesia', 'PJOK', 'Sejarah', 'Seni Budaya', 'Matematika', 'Bahasa Inggris', 'Informatika', 'IPAS', 'DPK', AKL, 'PKK', 'Bahasa Jepang'];
  siswa = []; db.nilai = []; db.walas = [];
  db.tp = db.tp.filter(t => t.mapel !== '__erapor_arsip_semester_v1__');
  for (let i = 0; i < 216; i++) {
    const nis = String(1235 + i);
    siswa.push({ nis, nisn: '00' + (9000000 + i), nama: 'SISWA NOMOR ' + i, kelas: kelasList[i % 9], jurusan: 'Jurusan', status: i % 50 === 7 ? 'Tidak Aktif' : '' });
    mapelList.forEach((m, j) => { if ((i + j) % 7) db.nilai.push({ nis, mapel: m, nilai_akhir: 70 + (i * j) % 25, tp_tercapai: 'TP1', tp_bimbingan: '', deskripsi: 'Ananda menunjukkan penguasaan yang baik dalam ' + m + '.', komponen_json: '{"f":[80,85]}' }); });
    db.walas.push({ nis, sakit: 1, izin: 0, alpa: 0, ekskul_nama: 'Pramuka', ekskul_ket: 'Baik', pkl_mitra: '-', pkl_lokasi: '-', pkl_lama: '-', pkl_ket: '-', catatan: 'Pertahankan prestasimu.' });
  }
  siswa.push({ nis: '', nisn: 'TOTAL', nama: '216', kelas: 'XII AKL', jurusan: '' });
  const files = [];
  const a = await device('ADMIN-BESAR');
  await login(a, 'jauhari.saputra');
  await bukaRiwayat(a);
  files.push(await unduh(a, 'SEMUA'), await unduh(a, GANJIL), await unduh(a, GENAP));
  a.close();
  const w = await device('WALAS-BESAR');
  await login(w, 'along');
  await bukaRiwayat(w);
  files.push(await unduh(w, 'SEMUA'), await unduh(w, GANJIL));
  w.close();
  check(files.every(f => f.cara === 'blob' && f.buf), 'Unduhan memakai file Excel yang sudah dirapikan (5 file)');
  const masalah = [];
  for (const f of files) {
    const zip = XLSX.CFB.read(f.buf, { type: 'buffer' });
    const baca = jalur => { const i = zip.FullPaths.findIndex(p => p.endsWith('/' + jalur)); return i < 0 ? null : Buffer.from(zip.FileIndex[i].content).toString('utf8'); };
    const buku = baca('xl/workbook.xml');
    if (!/<bookViews><workbookView firstSheet="0" activeTab="0"\/><\/bookViews><sheets>/.test(buku)) masalah.push(f.nama + ': bookViews');
    if (!baca('xl/sharedStrings.xml')) masalah.push(f.nama + ': sharedStrings');
    f.wb.SheetNames.forEach((nama, i) => {
      const xml = baca(`xl/worksheets/sheet${i + 1}.xml`);
      if (!xml) { masalah.push(`${f.nama} ${nama}: lembar hilang`); return; }
      const view = (xml.match(/<sheetViews>[\s\S]*?<\/sheetViews>/) || [''])[0];
      if (!/topLeftCell="A1"/.test(view) || !/<selection activeCell="A1" sqref="A1"\/>/.test(view)) masalah.push(`${f.nama} ${nama}: tidak mulai di A1`);
      if (/<pane|state="frozen"|hidden="1"|zeroHeight/.test(xml)) masalah.push(`${f.nama} ${nama}: ada pane/baris tersembunyi`);
      if ((i === 0) !== /tabSelected="1"/.test(view)) masalah.push(`${f.nama} ${nama}: tabSelected`);
      if (!/<\/sheetViews><sheetFormatPr defaultRowHeight="15"\/>/.test(xml)) masalah.push(`${f.nama} ${nama}: sheetFormatPr`);
      const baris = [...xml.matchAll(/<row ([^>]*)>/g)].map(m => m[1]);
      const nomor = baris.map(b => Number((b.match(/r="(\d+)"/) || [])[1]));
      const akhir = Number((xml.match(/<dimension ref="[A-Z]+\d+:[A-Z]+(\d+)"/) || [0, 1])[1]);
      if (nomor[0] !== 1 || nomor.some((n, k) => n !== k + 1) || nomor.length !== akhir) masalah.push(`${f.nama} ${nama}: baris tidak berurutan dari 1 (${nomor.length}/${akhir})`);
      if (baris.some(b => !/ht="15"/.test(b) || /hidden/.test(b))) masalah.push(`${f.nama} ${nama}: tinggi baris`);
    });
  }
  check(!masalah.length, `Semua tab di 5 file terbuka di A1, baris 1 dst tampil dan berurutan${masalah.length ? ': ' + masalah.slice(0, 5).join('; ') : ''}`);
  const leger = lembar(files[0], 'Leger');
  check(files[0].wb.Sheets.Leger['!ref'].endsWith('217') && leger.length === 216 && leger.some(r => r.NIS === '1235') && lembar(files[0], 'Leger').every(r => r.NIS), `Admin semua semester: Leger 216 siswa di baris 2-217 (${files[0].wb.Sheets.Leger['!ref']})`);
  const legerWalas = lembar(files[3], 'Leger');
  const aktifXiAkl = siswa.filter(x => x.nis && x.kelas === 'XI AKL' && x.status !== 'Tidak Aktif').length;
  check(legerWalas.length === aktifXiAkl && legerWalas.every(r => r.Kelas === 'XI AKL'), `Wali kelas XI AKL: Leger ${legerWalas.length} siswa aktif`);
}

// 9. Bila perapian file gagal, unduhan tetap jalan dengan cara lama
{
  const d = await device('CADANGAN');
  await login(d, 'jauhari.saputra');
  await bukaRiwayat(d);
  d.ev(`XLSX = { ...XLSX, CFB: undefined }`);
  const f = await unduh(d, GANJIL);
  check(f && f.cara === 'writeFile' && f.wb.SheetNames.includes('Leger'), 'Perapian gagal: file tetap terunduh lewat cara lama');
  d.close();
}
console.log(ok ? 'SEMUA LULUS' : 'ADA YANG GAGAL');
process.exit(ok ? 0 : 1);
