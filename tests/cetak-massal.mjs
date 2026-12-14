// Uji: cetak massal rapor (pilih siswa dan halaman), dan Cetak Siswa Ini / Cetak Semua Kelas tetap seperti biasa.
// Jalankan: npm install jsdom@26 lalu node tests/cetak-massal.mjs index.html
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
function isi(d, nis, halaman) {
  return d.ev(`(() => {
    const s = db.siswa.find(x => x.nis === ${JSON.stringify(nis)}); ensureSiswaDefaults(s);
    const div = document.createElement('div'); div.innerHTML = buildSingleRaporHtml(s, true, ${JSON.stringify(halaman)});
    const teks = div.textContent;
    return { lembar: div.querySelectorAll('.rapor-sheet').length, sampul: div.querySelectorAll('.rapor-sampul').length,
      identitas: teks.includes('IDENTITAS PESERTA DIDIK'), nilai: teks.includes('A. NILAI AKADEMIK'), pkl: teks.includes('B. PRAKTIK KERJA LAPANGAN'), akhir: teks.includes('C. EKSTRAKURIKULER'),
      ttd: teks.includes('Kepala Sekolah'), akhirAwal: div.querySelectorAll('.rapor-bagian-akhir-awal').length };
  })()`);
}
async function tunggu(ms) { await sleep(ms); }
{
  const d = await device('ADMIN');
  await login(d, 'jauhari.saputra');
  const semua = isi(d, '1401', null);
  check(semua.lembar === 3 && semua.sampul === 1 && semua.identitas && semua.nilai && semua.pkl && semua.akhir && semua.akhirAwal === 0, `Kelas X tanpa pilihan: sampul + identitas + nilai + PKL + C..ttd (${JSON.stringify(semua)})`);
  const akhir = isi(d, '1401', { sampul: false, biodata: false, nilai: false, akhir: true });
  check(akhir.lembar === 1 && !akhir.nilai && !akhir.pkl && akhir.akhir && akhir.ttd && !akhir.identitas && akhir.akhirAwal === 1, `Hanya C..tanda tangan: 1 lembar tanpa halaman kosong (${JSON.stringify(akhir)})`);
  const nilai = isi(d, '1320', { sampul: true, biodata: true, nilai: true, akhir: false });
  check(nilai.lembar === 1 && nilai.nilai && nilai.pkl && !nilai.akhir && nilai.sampul === 0, `Kelas XI, hanya nilai + PKL: tanpa C..E dan tanpa sampul (${JSON.stringify(nilai)})`);
  const sampul = isi(d, '1402', { sampul: true, biodata: false, nilai: false, akhir: false });
  check(sampul.lembar === 1 && sampul.sampul === 1, `Kelas X, hanya sampul (${JSON.stringify(sampul)})`);
  const kosong = isi(d, '1320', { sampul: true, biodata: true, nilai: false, akhir: false });
  check(kosong.lembar === 0, 'Kelas XI dengan hanya sampul/identitas dicentang: tidak ada lembar');
  d.close();
}
{
  const d = await device('WALAS X', win => { win.__print = 0; win.print = () => { win.__print++; }; });
  await login(d, 'walasx');
  d.ev(`navigate('cetak-rapor')`);
  check(d.ev(`selectedKelas`) === 'X TKJ', 'Wali kelas X TKJ membuka Cetak Rapor kelasnya');
  d.ev(`toggleCetakMassalPanel()`);
  const doc = d.win.document;
  check(!!doc.getElementById('cetak-massal-panel'), 'Panel Cetak Massal tampil');
  check(doc.querySelectorAll('[data-cm-nis]').length === 3, 'Panel hanya berisi 3 siswa kelas X TKJ');
  check(doc.querySelectorAll('[data-cm-halaman]').length === 4, 'Kelas X punya 4 pilihan halaman');
  check(doc.querySelectorAll('[data-cm-nis]:checked').length === 3, 'Semua siswa tercentang di awal');
  // Pilih 2 siswa dan hanya halaman B..tanda tangan
  const cb = doc.querySelector('[data-cm-nis="1402"]'); cb.checked = false; cb.dispatchEvent(new d.win.Event('change'));
  for (const k of ['sampul', 'biodata', 'nilai']) { const h = doc.querySelector(`[data-cm-halaman="${k}"]`); h.checked = false; h.dispatchEvent(new d.win.Event('change')); }
  check(/2 siswa/.test(doc.getElementById('cm-ringkasan').textContent), `Ringkasan: ${doc.getElementById('cm-ringkasan').textContent.trim()}`);
  d.ev(`cetakRaporMassal(true)`);
  await tunggu(300);
  const paket = [...doc.querySelectorAll('#print-area .rapor-paket')];
  check(paket.length === 2, `Pratinjau berisi 2 paket siswa (${paket.length})`);
  check(paket.every(p => p.querySelectorAll('.rapor-sheet').length === 1 && p.textContent.includes('C. EKSTRAKURIKULER') && !p.textContent.includes('B. PRAKTIK') && !p.textContent.includes('A. NILAI AKADEMIK')), 'Tiap paket hanya halaman C..tanda tangan');
  check(paket[0].textContent.includes('ANDI') && paket[1].textContent.includes('CICI'), 'Urutan siswa mengikuti daftar kelas, BUDI dilewati');
  const aturan = doc.getElementById('aturan-halaman-rapor').textContent;
  check(/rapor-siswa-0/.test(aturan) && /rapor-siswa-1/.test(aturan) && /ANDI/.test(aturan) && /CICI/.test(aturan), 'Nama siswa tetap di kaki setiap halaman (halaman bernama per siswa)');
  check(d.win.__print === 1, `Dialog cetak dibuka sekali (${d.win.__print})`);
  // Pilih semua lagi -> Kosongkan -> tombol cetak nonaktif
  d.ev(`cmPilihSemuaSiswa(false)`);
  check(doc.getElementById('cm-tombol-cetak').disabled, 'Tanpa siswa tercentang, tombol Cetak Terpilih nonaktif');
  d.ev(`cmPilihSemuaSiswa(true)`);
  check(doc.querySelectorAll('[data-cm-nis]:checked').length === 3 && !doc.getElementById('cm-tombol-cetak').disabled, 'Pilih Semua mencentang lagi 3 siswa');
  // Cetak Siswa Ini tetap lengkap
  d.ev(`cetakRaporSatuan()`);
  const satu = [...doc.querySelectorAll('#print-area .rapor-paket')];
  check(satu.length === 1 && satu[0].querySelectorAll('.rapor-sheet').length === 3 && satu[0].textContent.includes('A. NILAI AKADEMIK'), 'Cetak Siswa Ini tetap mencetak rapor lengkap');
  // Cetak Semua Kelas tetap lengkap
  d.ev(`cetakRaporSekelas()`);
  await tunggu(300);
  const sekelas = [...doc.querySelectorAll('#print-area .rapor-paket')];
  check(sekelas.length === 3 && sekelas.every(p => p.querySelectorAll('.rapor-sheet').length === 3), 'Cetak Semua Kelas tetap lengkap untuk 3 siswa');
  // Akses: wali kelas X tidak bisa mencetak kelas lain lewat cetak massal
  const sebelum = d.win.__print;
  d.ev(`selectedKelas = 'XI AKL'; cetakMassal.nis = new Set(['1320']); cetakRaporMassal(true)`);
  await tunggu(300);
  check(d.win.__print === sebelum && !doc.querySelector('#print-area').textContent.includes('HENDRI'), 'Wali kelas X tidak bisa mencetak XI AKL');
  d.close();
}
process.exit(ok ? 0 : 1);
