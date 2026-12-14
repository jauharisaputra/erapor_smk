// Uji masukan guru: pengajar aktif, pengaturan kosong untuk guru baru, kotak ketik TP, halaman cetak.
// Jalankan: npm install jsdom@26 lalu node tests/masukan-guru.mjs index.html
import fs from 'node:fs';
const HTML = process.argv[2];
const html = fs.readFileSync(HTML, 'utf8');
const SEM = '2026/2027 Ganjil';
const IPAS = 'Projek Ilmu Pengetahuan Alam dan Sosial';
const KEY = '__erapor_pengaturan_penilaian_v1__';
const users = [
  { username: 'siswanto', password: 'x', nama: 'Siswanto', role: 'guru', ampu: 'IPA (Kelas X) & Matematika (Kelas XI, XII)' },
  { username: 'rasip', password: 'x', nama: 'Rasip', role: 'walas', ampu: 'Wali Kelas X AKL | Matematika (Kelas X)' },
  { username: 'rolin', password: 'x', nama: 'Rolin', role: 'guru', ampu: 'Bahasa Indonesia (Kelas X, XI, XII)' },
  { username: 'jauhari.saputra', password: 'x', nama: 'Jauhari Saputra, S.Kom.', role: 'admin', ampu: 'DPK, TKBL, TJKN, KJ (X TKJ, XI TKJ, XII TKJ) — Pengganti Pak Daniel' },
];
const siswa = [1,2,3].map(i => ({ nis: '90' + i, nisn: '', nama: 'Siswa ' + i, kelas: 'X AKL', jurusan: 'Akuntansi dan Keuangan Lembaga', status: '' }))
  .concat([{ nis: '801', nisn: '', nama: 'Siswa T', kelas: 'X TKJ', jurusan: 'Teknik Komputer dan Jaringan', status: '' }]);
const nilaiAwal = [{ nis: '901', mapel: IPAS, nilai_akhir: 68, tp_tercapai: 'TP1', tp_bimbingan: '', deskripsi: 'deskripsi guru', komponen_json: '{"f":[70,70],"s":[66,66],"a":68}' }];
const db = { tp: [{ id_tp: 'TP1', mapel: IPAS, deskripsi_tp: 'tp global ipas' }], nilai: structuredClone(nilaiAwal), log: [] };
// seed: an admin test row for Bahasa Indonesia X AKL that should be hidden from walas
db.tp.push({ id_tp: 'PENGATURAN-a', mapel: KEY, deskripsi_tp: JSON.stringify({ semester: SEM, kelas: 'X AKL', mapel: 'Bahasa Indonesia', guru: 'jauhari.saputra', tp: ['a','b'], config: { kkm: 75, jumlahTp: 2, jumlahFormatif: 2, useBobot: false, pakaiSumatifAkhir: true, bobotFormatif: 20, bobotSumatifLm: 50, bobotSumatifAkhir: 30, inputLangsung: false } }) });

function gas(body) {
  db.log.push(body.action);
  switch (body.action) {
    case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: u, syncToken: 'tok-' + u.username } : { status: 'error', message: 'x' }; }
    case 'getAll': return { status: 'ok', data: { users, siswa, tpList: db.tp, nilai: db.nilai, walas: [] } };
    case 'addTP': db.tp.push({ id_tp: body.id_tp, mapel: body.mapel, deskripsi_tp: body.deskripsi_tp }); return { status: 'ok' };
    case 'saveNilai': db.log.push('SAVE:' + JSON.stringify(body.items)); return { status: 'ok' };
    default: return { status: 'error', message: 'tidak ada' };
  }
}

const { JSDOM, VirtualConsole } = await import('jsdom');
const sleep = ms => new Promise(r => setTimeout(r, ms));
function wrap(win, name) {
  const ev = code => win.eval(code);
  return {
    evaluate: async (fn, arg) => win.eval(`(${fn.toString()})(${JSON.stringify(arg)})`),
    textContent: async sel => { const el = win.document.querySelector(sel); if (!el) throw new Error('no ' + sel); return el.textContent; },
    waitForTimeout: sleep, win
  };
}
async function device(name, presetLocal) {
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
      win.fetch = async (url, opts = {}) => {
        const body = opts.method === 'POST' ? JSON.parse(opts.body) : { action: new URL(url).searchParams.get('action') };
        const out = gas(body);
        return { json: async () => structuredClone(out), ok: true };
      };
      if (presetLocal) presetLocal(win);
    }
  });
  await sleep(50);
  const page = wrap(dom.window, name);
  return { ctx: { close: async () => dom.window.close() }, page };
}
async function login(page, u) {
  const d = page.win.document;
  d.getElementById('login-user').value = u; d.getElementById('login-pass').value = 'x';
  d.getElementById('btn-login').click();
  for (let i = 0; i < 100 && d.getElementById('app-screen').classList.contains('hidden'); i++) await sleep(50);
  if (d.getElementById('app-screen').classList.contains('hidden')) throw new Error('login gagal ' + u);
}
async function buka(page, kelas, mapel) {
  await page.evaluate(([k, m]) => { selectedKelas = k; selectedMapel = m; navigate('input-nilai'); }, [kelas, mapel]);
}
const cfg = (page, k, m) => page.evaluate(([k, m]) => ({ ...getPenilaianConfig(k, m) }), [k, m]);
const records = () => db.tp.filter(t => t.mapel === KEY).map(t => JSON.parse(t.deskripsi_tp));
let ok = true; const check = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) ok = false; };
const KOSONG = { kkm: 0, jumlahTp: 0, jumlahFormatif: 0, useBobot: false, pakaiSumatifAkhir: false, bobotFormatif: 0, bobotSumatifLm: 0, bobotSumatifAkhir: 0, inputLangsung: false };
const inti = c => ({ kkm: c.kkm, jumlahTp: c.jumlahTp, jumlahFormatif: c.jumlahFormatif, useBobot: !!c.useBobot, pakaiSumatifAkhir: !!c.pakaiSumatifAkhir, bobotFormatif: c.bobotFormatif, bobotSumatifLm: c.bobotSumatifLm, bobotSumatifAkhir: c.bobotSumatifAkhir, inputLangsung: !!c.inputLangsung });
const pengajar = page => page.textContent('[data-pengajar-aktif]');

// 1. Pengajar Aktif mengikuti mapel yang dipilih
{
  const { ctx, page } = await device('ADM');
  await login(page, 'jauhari.saputra');
  await buka(page, 'X AKL', 'Bahasa Indonesia');
  check((await pengajar(page)).includes('Rolin'), 'Pengajar Aktif: Bahasa Indonesia X AKL -> Rolin');
  await buka(page, 'X AKL', IPAS);
  check((await pengajar(page)).includes('Siswanto'), 'Pengajar Aktif: IPAS X AKL -> Siswanto');
  await buka(page, 'X AKL', 'Matematika');
  const t = await pengajar(page);
  check(t.includes('Rasip') && !t.includes('Siswanto'), 'Pengajar Aktif: Matematika X AKL -> Rasip (Siswanto hanya XI, XII)');
  check(t.includes('Anda masuk sebagai'), 'Pengajar Aktif: admin yang bukan pengampu diberi keterangan akun login');
  // ganti lewat dropdown
  await page.evaluate(() => {
    const sel = [...document.querySelectorAll('#main-content select')].find(s => [...s.options].some(o => o.value === 'Bahasa Indonesia'));
    sel.value = 'Bahasa Indonesia'; sel.dispatchEvent(new Event('change'));
  });
  check((await pengajar(page)).includes('Rolin'), 'Pengajar Aktif: berubah otomatis saat dropdown mapel diganti');
  await ctx.close();
}

// 2. Guru yang belum pernah mengisi: semua 0, kolom nilai belum muncul, tidak bisa simpan
{
  const { ctx, page } = await device('R1');
  const alerts = [];
  await login(page, 'rolin');
  page.win.alert = m => alerts.push(String(m));
  await buka(page, 'X AKL', 'Bahasa Indonesia');
  const c = await cfg(page, 'X AKL', 'Bahasa Indonesia');
  check(JSON.stringify(inti(c)) === JSON.stringify(KOSONG), 'Guru baru: KKM, jumlah TP, formatif, bobot semuanya 0');
  const t = await page.textContent('#main-content');
  check(t.includes('belum diisi') && t.includes('KKM Mapel Ini'), 'Guru baru: kotak pengaturan terbuka dan ada pemberitahuan belum diisi');
  const kkmInput = await page.evaluate(() => document.querySelector('input[oninput*="\'kkm\'"]')?.value);
  check(kkmInput === '0', 'Guru baru: kotak KKM menampilkan 0');
  const kolomNilai = await page.evaluate(() => document.querySelectorAll('input[oninput*="updateKomponenAsesmen"]').length);
  check(kolomNilai === 0, 'Guru baru: kolom nilai siswa belum muncul');
  await page.evaluate(() => simpanNilaiKeServer());
  check(alerts.some(a => a.includes('Isi KKM dan Jumlah TP')) && !db.log.includes('saveNilai'), 'Guru baru: Simpan Nilai ditahan sampai pengaturan diisi');
  await page.waitForTimeout(3000);
  check(!records().some(r => r.guru === 'rolin'), 'Guru baru: membuka mapel tidak menulis apa pun ke database');

  // isi pengaturan
  await page.evaluate(() => { updatePenilaianConfigField('kkm', 70); });
  check(JSON.stringify(inti(await cfg(page, 'X AKL', 'Bahasa Indonesia'))) === JSON.stringify({ ...KOSONG, kkm: 70 }), 'Mengisi KKM saja tidak mengembalikan angka lain ke bawaan lama');
  await page.evaluate(() => { updatePenilaianConfigField('jumlahTp', 3); updatePenilaianConfigField('jumlahFormatif', 1); updatePenilaianConfigField('pakaiSumatifAkhir', true); });
  const kolom2 = await page.evaluate(() => document.querySelectorAll('input[oninput*="updateKomponenAsesmen"]').length);
  check(kolom2 === 3 * (3 + 1 + 1), 'Setelah KKM & 3 TP diisi: kolom nilai muncul (3 siswa x 5 kolom)');
  await page.waitForTimeout(3500);
  const r = records().filter(r => r.guru === 'rolin' && r.kelas === 'X AKL');
  check(r.length >= 1 && r.at(-1).config.kkm === 70 && r.at(-1).config.jumlahTp === 3 && r.at(-1).config.jumlahFormatif === 1, 'Pengaturan yang diisi tersimpan ke database');
  await ctx.close();
}

// 3. Perangkat lain: tampil sama dengan yang terakhir diisi
{
  const { ctx, page } = await device('R2');
  await login(page, 'rolin');
  await buka(page, 'X AKL', 'Bahasa Indonesia');
  const c = await cfg(page, 'X AKL', 'Bahasa Indonesia');
  check(c.kkm === 70 && c.jumlahTp === 3 && c.jumlahFormatif === 1 && c.pakaiSumatifAkhir === true, 'Perangkat lain: memakai pengaturan terakhir (KKM 70, 3 TP, 1 formatif) dari database');
  await ctx.close();
}

// 4. Bawaan lama KKM 75 di laptop yang belum pernah diubah -> jadi 0; guru dengan nilai tersimpan tetap
{
  const preset = win => {
    const k = JSON.stringify(['rolin', SEM]).toLowerCase() + '__X TKJ__bahasa indonesia';
    win.localStorage.setItem('erapor_smk_penilaian_config_v1', JSON.stringify({ [k]: { kkm: 75, useBobot: false, bobotFormatif: 20, bobotSumatifLm: 50, bobotSumatifAkhir: 30, jumlahTp: 2, jumlahFormatif: 2, pakaiSumatifAkhir: true } })); };
  const { ctx, page } = await device('R3', preset);
  await login(page, 'rolin');
  await buka(page, 'X TKJ', 'Bahasa Indonesia');
  check(JSON.stringify(inti(await cfg(page, 'X TKJ', 'Bahasa Indonesia'))) === JSON.stringify(KOSONG), 'Bawaan lama KKM 75 yang tidak pernah diubah tampil 0');
  await ctx.close();
  const s = await device('S');
  await login(s.page, 'siswanto');
  await buka(s.page, 'X AKL', IPAS);
  const c = await cfg(s.page, 'X AKL', IPAS);
  const kolom = await s.page.evaluate(() => document.querySelectorAll('input[oninput*="updateKomponenAsesmen"]').length);
  check(c.kkm === 75 && c.jumlahTp === 2 && kolom > 0, 'Guru yang sudah punya nilai tersimpan tetap memakai pengaturan lamanya (tidak jadi 0)');
  await s.ctx.close();
}

// 5. Kotak ketik TP dan pemberitahuan
{
  const { ctx, page } = await device('R4');
  await login(page, 'rolin');
  await buka(page, 'X AKL', 'Bahasa Indonesia');
  await page.evaluate(() => openModalTP());
  const kotak = await page.evaluate(() => { const el = document.getElementById('new-tp-input'); return el.tagName + '|' + document.querySelector('label[for="new-tp-input"]').textContent.trim(); });
  check(kotak.startsWith('TEXTAREA|Ketik TP Anda di sini'), 'Kotak ketik TP: textarea berlabel jelas');
  await page.evaluate(() => addTP());
  check((await page.textContent('#notif-tp')).includes('Ketik TP terlebih dahulu'), 'Kotak ketik TP kosong: muncul peringatan');
  const sebelum = await page.evaluate(() => getTpListForScope('X AKL', 'Bahasa Indonesia').length);
  await page.evaluate(() => { document.getElementById('new-tp-input').value = 'menulis teks eksposisi\nmenyunting teks'; return addTP(); });
  await page.waitForTimeout(100);
  const notif = await page.textContent('#notif-tp');
  const toast = await page.textContent('#notif-toast');
  check(notif.includes(`2 TP berhasil ditambahkan (TP${sebelum + 1}, TP${sebelum + 2})`) && toast.includes('berhasil ditambahkan'), 'Tambah TP: pemberitahuan jelas di kotak TP dan di pojok layar');
  const sesudah = await page.evaluate(() => getTpListForScope('X AKL', 'Bahasa Indonesia').map(t => t.teks));
  check(sesudah.length === sebelum + 2 && sesudah.includes('menyunting teks'), 'Tambah TP: dua baris jadi dua TP');
  await ctx.close();
}

// 6. Cetak rapor: bagian B sampai tanda tangan di halaman baru
{
  const { ctx, page } = await device('P');
  await login(page, 'jauhari.saputra');
  const hasil = await page.evaluate(() => {
    const s = db.siswa.find(x => x.kelas === 'X AKL'); ensureSiswaDefaults(s);
    const div = document.createElement('div'); div.innerHTML = buildSingleRaporHtml(s, false);
    const akhir = div.querySelector('.rapor-bagian-akhir');
    const css = [...document.querySelectorAll('style')].map(x => x.textContent).join('\n');
    return { ada: !!akhir, teks: akhir?.textContent || '', diSheet: !!akhir?.closest('.rapor-sheet'), luar: div.querySelector('.rapor-sheet').textContent.split('C. EKSTRAKURIKULER')[0],
      css: /\.rapor-bagian-akhir\s*\{[^}]*break-before:\s*page/.test(css) };
  });
  check(hasil.ada && hasil.diSheet && !hasil.teks.includes('B. PRAKTIK') && ['C. EKSTRAKURIKULER', 'D. KETIDAKHADIRAN', 'E. CATATAN WALI KELAS', 'Orang Tua/Wali', 'Kepala Sekolah'].every(x => hasil.teks.includes(x)), 'Cetak: bagian C sampai tanda tangan dalam satu blok (halaman 2)');
  check(!hasil.teks.includes('A. NILAI AKADEMIK') && hasil.luar.includes('A. NILAI AKADEMIK') && hasil.luar.includes('B. PRAKTIK KERJA LAPANGAN'), 'Cetak: nilai akademik (A) dan PKL (B) di halaman sebelumnya');
  check(hasil.css, 'Cetak: blok C mulai di halaman baru (break-before: page)');
  await ctx.close();
}
process.exit(ok ? 0 : 1);
