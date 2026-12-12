// Uji: nilai akhir di cetak rapor sama dengan NA di halaman pengisian dan yang tersimpan di Google Sheets.
// Kasus nyata XI AKL: Jason (NIS 1321) dan Hendri (NIS 1320), KKM 70, bobot 30/50/20, NA 70 (Tuntas).
// Jalankan: npm install jsdom@26 lalu node tests/cetak-nilai-tersimpan.mjs index.html
import fs from 'node:fs';
const html = fs.readFileSync(process.argv[2], 'utf8');
const SEM = '2026/2027 Ganjil';
const KEY = '__erapor_pengaturan_penilaian_v1__';
const AKL = 'Konsentrasi Keahlian Akuntansi (AKL)';
const users = [
  { username: 'risma', password: 'x', nama: 'Risma', role: 'guru', ampu: 'Konsentrasi Keahlian Akuntansi (XI AKL, XII AKL)' },
  { username: 'jauhari.saputra', password: 'x', nama: 'Jauhari Saputra, S.Kom.', role: 'admin', ampu: 'DPK, TKBL, TJKN, KJ (X TKJ, XI TKJ, XII TKJ)' },
];
const JUR = 'Akuntansi dan Keuangan Lembaga';
const siswa = [
  { nis: '1320', nisn: '', nama: 'HENDRI YANTO', kelas: 'XI AKL', jurusan: JUR, status: '' },
  { nis: '1321', nisn: '', nama: 'JASON DWI PUTRA', kelas: 'XI AKL', jurusan: JUR, status: '' },
];
const db = {
  tp: [{ id_tp: 'PENGATURAN-x', mapel: KEY, deskripsi_tp: JSON.stringify({ semester: SEM, kelas: 'XI AKL', mapel: AKL, guru: 'risma',
    tp: ['Memproses Entri Jurnal', 'Mengelola kartu utang', 'Menganalisis konsep dasar perbankan'],
    config: { kkm: 70, jumlahTp: 3, jumlahFormatif: 2, useBobot: true, pakaiSumatifAkhir: true, bobotFormatif: 30, bobotSumatifLm: 50, bobotSumatifAkhir: 20, inputLangsung: false } }) }],
  nilai: [
    { nis: '1320', mapel: AKL, nilai_akhir: 70, tp_tercapai: 'TP1,TP2,TP3', tp_bimbingan: '', deskripsi: 'desk hendri', komponen_json: '{"f":[75,74],"s":[85,85,83],"a":28,"awal":null,"perbaikan":null}' },
    { nis: '1321', mapel: AKL, nilai_akhir: 70, tp_tercapai: 'TP1,TP2,TP3', tp_bimbingan: '', deskripsi: 'desk jason', komponen_json: '{"f":[70,80],"s":[75,80,85],"a":35,"awal":null,"perbaikan":null}' },
  ],
  log: []
};
function gas(body) {
  db.log.push(body.action);
  switch (body.action) {
    case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: u, syncToken: 'tok-' + u.username } : { status: 'error', message: 'x' }; }
    case 'getAll': return { status: 'ok', data: { users, siswa, tpList: db.tp, nilai: db.nilai, walas: [] } };
    case 'addTP': db.tp.push({ id_tp: body.id_tp, mapel: body.mapel, deskripsi_tp: body.deskripsi_tp }); return { status: 'ok' };
    case 'saveNilai':
      body.items.forEach(it => {
        const row = { ...it, tp_tercapai: it.tp_tercapai.join(','), tp_bimbingan: it.tp_bimbingan.join(',') };
        const i = db.nilai.findIndex(n => n.nis === it.nis && n.mapel === it.mapel);
        if (i >= 0) db.nilai[i] = row; else db.nilai.push(row);
      });
      return { status: 'ok' };
    default: return { status: 'error', message: 'tidak ada' };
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
// Nilai di baris mapel AKL pada halaman nilai rapor yang akan dicetak
function nilaiCetak(d, nis) {
  return d.ev(`(() => {
    const s = db.siswa.find(x => x.nis === ${JSON.stringify(nis)}); ensureSiswaDefaults(s);
    const div = document.createElement('div'); div.innerHTML = buildSingleRaporHtml(s, false);
    const tr = [...div.querySelectorAll('.rapor-tabel-akademik tr')].find(r => r.textContent.includes('Akuntansi'));
    return tr ? tr.children[2].textContent.trim() : null;
  })()`);
}
let ok = true; const check = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) ok = false; };

// 1. Halaman pengisian (laptop guru): NA Jason dan Hendri = 70 (Tuntas) dengan bobot 30/50/20
{
  const d = await device('GURU');
  await login(d, 'risma');
  d.ev(`selectedKelas = 'XI AKL'; selectedMapel = ${JSON.stringify(AKL)}; navigate('input-nilai')`);
  await sleep(50);
  const na = d.ev(`getFilteredSiswa().map(s => { const cfg = getPenilaianConfig('XI AKL', ${JSON.stringify(AKL)}); return [s.nis, hitungNilaiAkhirFleksibel(nilaiEditor(s, ${JSON.stringify(AKL)}, cfg), cfg).nilaiAkhir]; })`);
  check(JSON.stringify(na) === JSON.stringify([['1320', 70], ['1321', 70]]), `Pengisian: NA Hendri dan Jason = 70 (${JSON.stringify(na)})`);
  const teks = d.win.document.getElementById('main-content').textContent.replace(/\s+/g, ' ');
  check((teks.match(/NA: 70 \(Tuntas\)/g) || []).length === 2, 'Pengisian: halaman menampilkan "NA: 70 (Tuntas)" untuk keduanya');
  d.close();
}

// 2. Laptop pencetak yang masih menyimpan cadangan draf lama (NA 66 dari bobot bawaan 20/50/30)
{
  const preset = win => win.localStorage.setItem('erapor_smk_komponen_v1', JSON.stringify({
    ['1320||' + AKL]: { f: [75, 74], s: [85, 85, 83], a: 28, awal: null, perbaikan: null, na: 66, dirty: true },
    ['1321||' + AKL]: { f: [70, 80], s: [75, 80, 85], a: 35, awal: null, perbaikan: null, na: 66, dirty: true },
  }));
  const d = await device('CETAK', preset);
  await login(d, 'jauhari.saputra');
  const j = nilaiCetak(d, '1321'), h = nilaiCetak(d, '1320');
  check(j === '70', `Cetak rapor Jason: ${j} (harus 70, bukan Perlu remedial)`);
  check(h === '70', `Cetak rapor Hendri: ${h} (harus 70, bukan Perlu remedial)`);
  const ringkas = d.ev(`hitungRingkasNilai(db.siswa.find(x => x.nis === '1321'), { hanyaNilaiRapor: true })`);
  check(ringkas.total === 70 && ringkas.jml === 1, 'Cetak rapor: total dan rata-rata memakai nilai tersimpan');
  const leger = d.ev(`dataLeger('XI AKL').baris.map(b => b.nilai[0])`);
  check(JSON.stringify(leger) === '[70,70]', `Leger: memakai nilai tersimpan (${JSON.stringify(leger)})`);
  d.ev(`navigate('cetak-rapor')`);
  const info = d.win.document.querySelector('[data-sumber-nilai-rapor]')?.textContent || '';
  check(info.includes('Google Sheets') && info.includes('Muat Ulang Nilai'), 'Cetak rapor: ada keterangan sumber nilai dan tombol Muat Ulang Nilai');

  // Guru mengubah nilai dari laptop lain; Muat Ulang Nilai di laptop pencetak mengambil nilai baru
  db.nilai[1] = { ...db.nilai[1], nilai_akhir: 74 };
  check(nilaiCetak(d, '1321') === '70', 'Sebelum Muat Ulang: rapor masih nilai saat dimuat');
  const tombol = d.win.document.querySelector('button[onclick^="muatUlangNilaiCetak"]');
  tombol.click();
  await sleep(200);
  check(nilaiCetak(d, '1321') === '74', 'Sesudah Muat Ulang Nilai: rapor memakai nilai terbaru di Google Sheets');
  db.nilai[1] = { ...db.nilai[1], nilai_akhir: 70 };
  d.close();
}

// 3. Nilai di bawah rentang tetap tertulis Perlu remedial (aturan rapor tidak berubah)
{
  const simpan = db.nilai[0].nilai_akhir;
  db.nilai[0].nilai_akhir = 65;
  const d = await device('CETAK2');
  await login(d, 'jauhari.saputra');
  check(nilaiCetak(d, '1320') === 'Perlu remedial', 'Nilai tersimpan 65 (< 70): tetap "Perlu remedial"');
  db.nilai[0].nilai_akhir = simpan;
  d.close();
}

// 4. Simpan Nilai di perangkat yang sama langsung terbawa ke nilai rapor tanpa muat ulang
{
  const d = await device('GURU2');
  await login(d, 'risma');
  d.ev(`selectedKelas = 'XI AKL'; selectedMapel = ${JSON.stringify(AKL)}; navigate('input-nilai')`);
  await sleep(50);
  d.ev(`updateKomponenAsesmen('1321', 'sa', 0, 60)`);
  await d.ev(`simpanNilaiKeServer()`);
  await sleep(100);
  const server = db.nilai.find(n => n.nis === '1321').nilai_akhir;
  const rapor = d.ev(`nilaiRaporSiswa(db.siswa.find(x => x.nis === '1321'), ${JSON.stringify(AKL)}).nilai`);
  check(server === 75 && rapor === 75, `Simpan Nilai: Sheets ${server}, nilai rapor di perangkat ini ${rapor} (keduanya 75)`);
  d.close();
}
process.exit(ok ? 0 : 1);
