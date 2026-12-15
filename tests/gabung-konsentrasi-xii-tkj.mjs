// Uji: di XII TKJ, Konsentrasi Keahlian TKJ (KK), Administrasi Infrastruktur Jaringan (AIJ, Pak Dharma) dan
// Administrasi Sistem Jaringan (ASJ, Pak Sidiq) dicetak sebagai satu mapel Konsentrasi Keahlian dengan NA rata-rata
// ketiganya (dibulatkan) dan deskripsi gabungan. Input nilai tetap per mapel sumber, Sheets tidak diubah, kelas lain tetap.
// Jalankan: npm install jsdom@26 lalu node tests/gabung-konsentrasi-xii-tkj.mjs index.html
import fs from 'node:fs';
const html = fs.readFileSync(process.argv[2], 'utf8');
const KK = 'Konsentrasi Keahlian Teknik Komputer dan Jaringan (TKJ)';
const AIJ = 'Administrasi Infrastruktur Jaringan', ASJ = 'Administrasi Sistem Jaringan';
const TKJ = 'Teknik Komputer dan Jaringan';
const users = [
  { username: 'jauhari.saputra', password: 'x', nama: 'Jauhari Saputra, S.Kom.', role: 'admin', ampu: 'DPK, TKBL, TJKN, KJ (X TKJ, XI TKJ, XII TKJ)' },
  { username: 'dharma', password: 'x', nama: 'Dharma', role: 'guru', ampu: 'AIJ (XI, XII TKJ)' },
  { username: 'sidiq', password: 'x', nama: 'Sidiq', role: 'guru', ampu: 'ASJ (XII TKJ)' },
];
const siswa = [
  { nis: '1267', nisn: '', nama: 'Lengkap', kelas: 'XII TKJ', jurusan: TKJ, status: '' },
  { nis: '1268', nisn: '', nama: 'Kurang', kelas: 'XII TKJ', jurusan: TKJ, status: '' },
  { nis: '1100', nisn: '', nama: 'Sebelas', kelas: 'XI TKJ', jurusan: TKJ, status: '' },
];
const n = (nis, mapel, nilai_akhir, deskripsi = '') => ({ nis, mapel, nilai_akhir, tp_tercapai: '', tp_bimbingan: '', deskripsi, komponen_json: '' });
const db = {
  nilai: [
    n('1267', KK, 85, 'Menunjukkan penguasaan yang baik dalam mengonfigurasi routing.'),
    n('1267', AIJ, 90),
    n('1267', ASJ, 79, 'Menunjukkan penguasaan yang baik dalam menginstalasi services. Perlu pendampingan lebih lanjut dalam mengamankan server.'),
    n('1267', 'Matematika', 80),
    n('1268', KK, 82), n('1268', AIJ, 73),
    n('1100', AIJ, 77), n('1100', 'Matematika', 70),
  ],
  log: []
};
function gas(body) {
  db.log.push(body.action);
  switch (body.action) {
    case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: u, syncToken: 'tok-' + u.username } : { status: 'error', message: 'x' }; }
    case 'getAll': return { status: 'ok', data: { users, siswa, tpList: [], nilai: db.nilai, walas: [] } };
    default: return { status: 'ok' };
  }
}
const { JSDOM, VirtualConsole } = await import('jsdom');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function device(name, presetLocal) {
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if (!/Could not load|Not implemented: (navigation|HTMLCanvas|window\.scrollTo)/.test(e.message)) console.log(`  [${name}] jsdomError`, e.message.slice(0, 200)); });
  const dom = new JSDOM(html.replace(/<script src="[^"]*"[^>]*><\/script>/g, ''), {
    url: 'https://app.test/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(win) {
      win.lucide = { createIcons() {} };
      win.structuredClone = structuredClone;
      win.CSS = win.CSS || { escape: s => String(s).replace(/["\\]/g, '\\$&') };
      win.alert = () => {};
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
  return { win, doc: win.document, ev: code => win.eval(code), close: () => win.close() };
}
async function login(d, u) {
  const doc = d.doc;
  doc.getElementById('login-user').value = u; doc.getElementById('login-pass').value = 'x';
  doc.getElementById('btn-login').click();
  for (let i = 0; i < 100 && doc.getElementById('app-screen').classList.contains('hidden'); i++) await sleep(50);
  if (doc.getElementById('app-screen').classList.contains('hidden')) throw new Error('login gagal ' + u);
  await sleep(100);
}
let ok = true; const check = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) ok = false; };
const J = JSON.stringify;
const barisRapor = (d, nis) => d.ev(`(() => { const s = db.siswa.find(x => x.nis === ${J(nis)}); ensureSiswaDefaults(s);
  const div = document.createElement('div'); div.innerHTML = buildSingleRaporHtml(s, false);
  return [...div.querySelectorAll('.rapor-tabel-akademik tr')].map(r => r.textContent.replace(/\\s+/g, ' ').trim()); })()`);

{
  const d = await device('ADMIN');
  await login(d, 'jauhari.saputra');
  const rapor = barisRapor(d, '1267');
  const kkBaris = rapor.filter(r => /Konsentrasi Keahlian/.test(r));
  check(kkBaris.length === 1, `Rapor XII TKJ punya satu baris Konsentrasi Keahlian (${kkBaris.length})`);
  check(/\b85\b/.test(kkBaris[0] || ''), `NA Konsentrasi Keahlian = rata-rata 85, 90, 79 = 84,67 dibulatkan 85 (${kkBaris[0]})`);
  check(!rapor.some(r => r.includes(AIJ) || r.includes(ASJ)), 'AIJ dan ASJ tidak dicetak terpisah di rapor XII TKJ');
  const desk = kkBaris[0] || '';
  check(/mengonfigurasi routing/.test(desk) && /menginstalasi services/.test(desk) && /mengamankan server/.test(desk), 'Deskripsi KK memuat capaian dari KK dan ASJ');
  check((desk.match(/Menunjukkan penguasaan yang baik dalam/g) || []).length === 1, 'Kalimat "Menunjukkan penguasaan yang baik" tidak diulang');
  check(rapor.some(r => /Matematika/.test(r)), 'Mapel lain (Matematika) tetap dicetak');

  const kurang = barisRapor(d, '1268');
  check(!kurang.some(r => /Konsentrasi Keahlian|Administrasi/.test(r)), 'Siswa yang ASJ-nya belum diisi: Konsentrasi Keahlian belum dicetak');
  check(J(d.ev(`nilaiRaporSiswa(db.siswa.find(x => x.nis === '1268'), ${J(KK)}).gabunganBelumLengkap`)) === J([ASJ]), 'Mapel yang kurang tercatat (ASJ)');

  const leger = d.ev(`dataLeger('XII TKJ')`);
  check(leger.mapel.includes(KK) && !leger.mapel.includes(AIJ) && !leger.mapel.includes(ASJ), `Leger XII TKJ: kolom KK saja, tanpa AIJ/ASJ (${J(leger.mapel)})`);
  const b1 = leger.baris.find(b => b.s.nis === '1267');
  check(b1.nilai[leger.mapel.indexOf(KK)] === 85, 'Leger: nilai KK siswa lengkap 85');
  check(b1.total === 165, `Jumlah nilai menghitung KK sekali (85 + 80 = ${b1.total})`);

  check(d.ev(`getMapelForContext('XII TKJ', ${J(TKJ)})`).includes(AIJ), 'Input nilai XII TKJ tetap menawarkan AIJ');
  d.ev(`selectedKelas = 'XII TKJ'; selectedMapel = ${J(AIJ)}; navigate('input-nilai')`);
  await sleep(50);
  const catatan = d.doc.querySelector('[data-catatan-gabungan-rapor]');
  check(!!catatan && /dicetak sebagai satu mapel/.test(catatan.textContent), 'Halaman input AIJ XII TKJ menampilkan catatan gabungan');
  d.ev(`selectedMapel = 'Matematika'; navigate('input-nilai')`);
  await sleep(50);
  check(!d.doc.querySelector('[data-catatan-gabungan-rapor]'), 'Mapel lain tanpa catatan gabungan');

  check(d.ev(`db.siswa.find(x => x.nis === '1267').nilaiMapel[${J(AIJ)}]?.nilai`) === 90, 'Nilai AIJ tetap ada di data (90)');
  const sebelas = barisRapor(d, '1100');
  check(sebelas.some(r => r.includes(AIJ)), 'Rapor XI TKJ tetap mencetak AIJ terpisah');
  check(!db.log.some(a => /save|delete|hapus/i.test(a)), `Tidak ada data yang dikirim/dihapus ke Sheets (${J([...new Set(db.log)])})`);
  d.close();
}
process.exit(ok ? 0 : 1);
