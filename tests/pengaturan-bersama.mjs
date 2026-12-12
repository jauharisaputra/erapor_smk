// Uji alur pengaturan KKM/bobot/TP bersama dengan server Apps Script tiruan.
// Jalankan: npm install jsdom@26 lalu node tests/pengaturan-bersama.mjs index.html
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

// 1. Siswanto device A sets KKM 60 for IPAS X AKL -> auto-saved
{
  const { ctx, page } = await device('A');
  await login(page, 'siswanto');
  console.log('  ampu nyata IPAS X AKL:', await page.evaluate(m => sayaMengampuNyata('X AKL', m), IPAS));
  await buka(page, 'X AKL', IPAS);
  check(records().filter(r => r.guru === 'siswanto').length === 0, 'A: membuka dengan pengaturan bawaan tidak menulis ke database');
  await page.evaluate(() => { updatePenilaianConfigField('kkm', 60); updatePenilaianConfigField('useBobot', true); });
  await page.waitForTimeout(3500);
  const r = records().filter(r => r.guru === 'siswanto' && r.mapel === IPAS);
  check(r.length === 1 && r[0].config.kkm === 60 && r[0].config.useBobot === true && r[0].kelas === 'X AKL', 'A: KKM 60 + bobot tersimpan otomatis (1 baris)');
  const status = await page.textContent('[data-status-pengaturan-bersama]').catch(e => String(e));
  console.log('  status:', status);
  await page.evaluate(() => updatePenilaianConfigField('kkm', 60));
  await page.waitForTimeout(3000);
  check(records().filter(r => r.guru === 'siswanto').length === 1, 'A: nilai sama tidak menambah baris');
  await ctx.close();
}
// 2. Siswanto device B (fresh) -> follows DB
{
  const { ctx, page } = await device('B');
  await login(page, 'siswanto');
  await buka(page, 'X AKL', IPAS);
  const c = await cfg(page, 'X AKL', IPAS);
  check(c.kkm === 60 && c.useBobot === true, 'B: perangkat baru otomatis memakai KKM 60 dari database');
  await page.waitForTimeout(3000);
  check(records().filter(r => r.guru === 'siswanto').length === 1, 'B: tidak menulis ulang');
  await ctx.close();
}
// 3. Walas Rasip sees KKM 60
{
  const { ctx, page } = await device('W');
  await login(page, 'rasip');
  await buka(page, 'X AKL', IPAS);
  const t = await page.textContent('#main-content');
  check(t.includes('KKM 60'), 'Walas: melihat KKM 60 dari guru');
  await buka(page, 'X AKL', 'Bahasa Indonesia');
  const t2 = await page.textContent('#main-content');
  check(!t2.includes('KKM 75') && t2.includes('belum tersimpan di database'), 'Walas: baris uji admin (bukan pengampu) tidak tampil untuk B. Indonesia');
  await ctx.close();
}
// 4. Device D with stale custom local config -> banner, no overwrite of DB, no silent change
{
  const preset = win => {
    const k = JSON.stringify(['siswanto', SEM]).toLowerCase() + '__X AKL__' + IPAS.toLowerCase();
    win.localStorage.setItem('erapor_smk_penilaian_config_v1', JSON.stringify({ [k]: { kkm: 65, useBobot: false, bobotFormatif: 20, bobotSumatifLm: 50, bobotSumatifAkhir: 30, jumlahTp: 2, jumlahFormatif: 2, pakaiSumatifAkhir: true } })); };
  const { ctx, page } = await device('D', preset);
  await login(page, 'siswanto');
  await buka(page, 'X AKL', IPAS);
  await page.waitForTimeout(3000);
  const t = await page.textContent('#main-content');
  check(t.includes('berbeda dengan yang tersimpan di database'), 'D: pemberitahuan perbedaan tampil');
  check((await cfg(page, 'X AKL', IPAS)).kkm === 65, 'D: pengaturan perangkat tidak diganti diam-diam');
  check(records().filter(r => r.guru === 'siswanto').length === 1, 'D: database tidak ditimpa otomatis');
  await page.evaluate(() => { window.confirm = () => true; pakaiPengaturanDatabase(); });
  check((await cfg(page, 'X AKL', IPAS)).kkm === 60, 'D: tombol Pakai dari Database mengganti ke KKM 60');
  await ctx.close();
}
// 5. Migration: Rolin has local custom config (KKM 65, 3 TP) and nothing in DB -> saved on open
{
  const preset = win => {
    const t = JSON.stringify(['rolin', SEM]).toLowerCase();
    const k = t + '__X AKL__bahasa indonesia';
    win.localStorage.setItem('erapor_smk_penilaian_config_v1', JSON.stringify({ [k]: { kkm: 65, useBobot: false, bobotFormatif: 20, bobotSumatifLm: 50, bobotSumatifAkhir: 30, jumlahTp: 3, jumlahFormatif: 2, pakaiSumatifAkhir: true } }));
    win.localStorage.setItem('erapor_smk_tp_scope_v1', JSON.stringify(['observasi','lawakan tunggal','hikayat'].map((teks,i)=>({id:'TP'+(i+1),mapel:'Bahasa Indonesia',teks,teacherKey:t,kelas:'X AKL'})))); };
  const { ctx, page } = await device('R', preset);
  await login(page, 'rolin');
  await buka(page, 'X AKL', 'Bahasa Indonesia');
  await page.waitForTimeout(1500);
  const r = records().filter(r => r.guru === 'rolin');
  check(r.length === 1 && r[0].config.kkm === 65 && r[0].tp.join('|') === 'observasi|lawakan tunggal|hikayat', 'Rolin: pengaturan lama di laptop pindah ke database saat dibuka');
  await ctx.close();
  const w = await device('W2'); await login(w.page, 'rasip'); await buka(w.page, 'X AKL', 'Bahasa Indonesia');
  const t = await w.page.textContent('#main-content');
  check(t.includes('KKM 65') && t.includes('hikayat') && t.includes('Rolin'), 'Walas: melihat KKM 65 + 3 TP Rolin');
  await w.ctx.close();
}
// 6. Admin not teaching IPAS follows teacher, writes nothing
{
  const { ctx, page } = await device('ADM');
  await login(page, 'jauhari.saputra');
  const n = records().length;
  await buka(page, 'X AKL', IPAS);
  check((await cfg(page, 'X AKL', IPAS)).kkm === 60, 'Admin: membuka IPAS memakai KKM 60 guru, bukan 75');
  await page.evaluate(() => updatePenilaianConfigField('kkm', 80));
  await page.waitForTimeout(3000);
  check(records().length === n, 'Admin bukan pengampu tidak menulis pengaturan ke database');
  await ctx.close();
}
// 7. Simpan Nilai triggers save; existing Nilai untouched by open flows
{
  check(JSON.stringify(db.nilai) === JSON.stringify(nilaiAwal) && !db.log.some(l => l === 'saveNilai'), 'Nilai: tidak ada saveNilai dan baris Nilai utuh selama alur buka/ubah pengaturan');
}
// 8. Teacher on defaults presses Simpan Nilai -> settings used for grades saved; admin real ampu check
{
  const { ctx, page } = await device('S');
  await login(page, 'siswanto');
  await buka(page, 'X AKL', 'Bahasa Indonesia');
  const n0 = records().length;
  await buka(page, 'X AKL', IPAS);
  await page.evaluate(() => simpanNilaiKeServer());
  await page.waitForTimeout(1500);
  console.log('  (tidak ada perubahan nilai, jadi saveNilai mungkin tidak terkirim)');
  const adm = await page.evaluate(() => akunMengampuMapel(db.users.find(u => u.username === 'jauhari.saputra'), 'X TKJ', NAMA_DASAR_PROGRAM.TKJ || 'Dasar-Dasar Teknik Jaringan Komputer dan Telekomunikasi', true));
  check(adm === true, 'Admin Jauhari tetap terhitung mengampu DPK TKJ (pengaturannya tetap tampil untuk walas)');
  await ctx.close();
}
console.log('actions:', [...new Set(db.log.filter(l => !l.startsWith('SAVE')))].join(','));
process.exit(ok ? 0 : 1);
