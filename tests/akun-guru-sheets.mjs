// Uji simpan Akun Guru ke Google Sheets tanpa browser: fungsi diambil dari index.html dan dijalankan di node:vm
// dengan server Apps Script tiruan. Jalankan: node tests/akun-guru-sheets.mjs index.html
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
function ambil(nama) {
  const awal = html.search(new RegExp(`\\n    (async )?function ${nama}\\(`));
  if (awal < 0) throw new Error('tidak ada fungsi ' + nama);
  const akhir = html.indexOf('\n    }\n', awal);
  return html.slice(awal, akhir + 7);
}
function ambilConst(nama) {
  const awal = html.indexOf(`    const ${nama} = `);
  return html.slice(awal, html.indexOf(';\n', awal) + 2);
}

let ok = true;
const check = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) ok = false; };

function buatKonteks(serverUsers, gasImpl) {
  const el = {};
  const elemen = id => el[id] || (el[id] = {
    id, value: '', textContent: '', className: '', innerHTML: '', disabled: false,
    classList: { _s: new Set(['hidden']), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); } }
  });
  const alerts = [];
  const store = new Map();
  const ctx = {
    console, JSON, String, Number, Set, Map, Array, Object, Math, Promise, Error,
    alerts, el, server: serverUsers,
    document: { getElementById: elemen },
    localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    lucide: { createIcons() {} },
    alert: m => alerts.push(String(m)),
    setSyncBadge() {},
    GAS_WEB_APP_URL: 'https://gas.test/exec',
    filterRoleAkun: 'ALL', searchAkunQuery: '', showPasswordsMap: {}, currentUser: { nama: 'Admin', role: 'admin' },
    callGasPost: async body => gasImpl(body, serverUsers),
    // Tiruan bagian akun dari syncFromGoogleSheets (bagian aslinya diperiksa di bawah).
    syncFromGoogleSheets: async () => { ctx.db.users = serverUsers.map(u => ({ ...u })); ctx.hapusOverrideAkunLokal(); return true; },
    store,
  };
  ctx.db = { users: serverUsers.map(u => ({ ...u })) };
  vm.createContext(ctx);
  const kode = [
    ambilConst('DELETED_USERS_STORAGE_KEY'), ambilConst('EDITED_USERS_STORAGE_KEY'),
    'const NAMA_LENGKAP_GURU = new Map([["reweni", ["Reweni", "Reweni, S.Pd"]]]);',
    ...['getDeletedUsernamesLocal', 'addDeletedUsernameLocal', 'removeDeletedUsernameLocal', 'getEditedUsersLocal',
      'saveEditedUserLocal', 'hapusOverrideAkunLokal', 'barisAkunSheets', 'namaTampilGuru', 'teksHtml',
      'openModalEditUser', 'closeModalEditUser', 'tampilkanStatusEditAkun', 'bedaAkunSheets', 'submitEditUser',
      'hapusAkunGuru', 'renderAkunGuru'].map(ambil),
    'globalThis.__f = { openModalEditUser, submitEditUser, hapusAkunGuru, renderAkunGuru };'
  ].join('\n');
  vm.runInContext(kode, ctx);
  return ctx;
}
const awal = () => [
  { username: 'jauhari.saputra', password: 'p1', nama: 'Jauhari Saputra, S.Kom.', role: 'admin', ampu: 'DPK' },
  { username: 'reweni', password: 'p2', nama: 'Reweni', role: 'walas', ampu: 'Wali Kelas XII TKJ | PKn' },
];
async function edit(ctx, idx, nama) {
  ctx.__f.openModalEditUser(idx);
  ctx.el['edit-user-nama'].value = nama;
  await ctx.__f.submitEditUser({ preventDefault() {} });
}
const gasBaik = (b, s) => {
  if (b.action === 'updateUser') { const u = s.find(x => x.username === b.old_username); Object.assign(u, { username: b.username, password: b.password, nama: b.nama, role: b.role, ampu: b.ampu }); return { status: 'ok' }; }
  return { status: 'error', message: 'aksi tidak dikenal' };
};

// 1. Server menyimpan -> pesan berhasil, modal tertutup, data dari Sheets
{
  const ctx = buatKonteks(awal(), gasBaik);
  await edit(ctx, 1, 'Reweni, S.Pd');
  check(ctx.server[1].nama === 'Reweni, S.Pd', '1: updateUser menulis nama baru ke Sheets');
  check(/Tersimpan ke Google Sheets/.test(ctx.alerts.at(-1)) && ctx.alerts.at(-1).includes('Reweni, S.Pd'), '1: pesan berhasil menyebut nama di database');
  check(ctx.el['modal-edit-user'].classList.contains('hidden'), '1: modal tertutup');
  check(!ctx.store.has('erapor_smk_edited_users_v1'), '1: tidak ada salinan akun di browser');
}
// 2. Server menolak updateUser dan addUser -> pesan BELUM, modal tetap terbuka, daftar tetap nama Sheets
{
  const ctx = buatKonteks(awal(), () => ({ status: 'error', message: 'Token tidak valid' }));
  await edit(ctx, 1, 'Reweni, S.Pd');
  check(ctx.server[1].nama === 'Reweni', '2: Sheets tidak berubah');
  check(/BELUM tersimpan/.test(ctx.alerts.at(-1)) && ctx.alerts.at(-1).includes('Nama di Sheets: "Reweni"') && ctx.alerts.at(-1).includes('Token tidak valid'), '2: pesan gagal jelas dengan nama di Sheets dan pesan server');
  check(!ctx.el['modal-edit-user'].classList.contains('hidden') && /Belum tersimpan/.test(ctx.el['edit-user-status'].textContent), '2: modal tetap terbuka dengan status merah');
  check(ctx.db.users[1].nama === 'Reweni' && !ctx.store.has('erapor_smk_edited_users_v1'), '2: aplikasi memakai nama dari Sheets, bukan salinan lokal');
  check(!ctx.alerts.at(-1).includes('p2'), '2: pesan tidak memuat password');
}
// 3. Server menjawab ok tapi tidak menyimpan -> tetap dilaporkan BELUM
{
  const ctx = buatKonteks(awal(), () => ({ status: 'ok' }));
  await edit(ctx, 1, 'Reweni, S.Pd');
  check(/BELUM tersimpan/.test(ctx.alerts.at(-1)), '3: jawaban ok tanpa perubahan di Sheets tetap dilaporkan belum tersimpan');
}
// 4. Code.gs lama: updateUser tidak dikenal, addUser menambah baris ganda -> diberi tahu
{
  const ctx = buatKonteks(awal(), (b, s) => {
    if (b.action === 'addUser') { s.push({ username: b.username, password: b.password, nama: b.nama, role: b.role, ampu: b.ampu }); return { status: 'ok' }; }
    return { status: 'error', message: 'aksi tidak dikenal' };
  });
  await edit(ctx, 1, 'Reweni, S.Pd');
  check(/BELUM tersimpan/.test(ctx.alerts.at(-1)) && ctx.alerts.at(-1).includes('Ada 2 baris dengan username "reweni"'), '4: baris ganda dari addUser dilaporkan');
}
// 5. Code.gs lama: addUser memperbarui baris yang ada -> berhasil
{
  const ctx = buatKonteks(awal(), (b, s) => {
    if (b.action === 'addUser') { Object.assign(s.find(x => x.username === b.username), { nama: b.nama }); return { status: 'ok' }; }
    return { status: 'error', message: 'aksi tidak dikenal' };
  });
  await edit(ctx, 1, 'Reweni, S.Pd');
  check(/Tersimpan ke Google Sheets/.test(ctx.alerts.at(-1)), '5: cadangan addUser yang memperbarui baris dianggap berhasil setelah dicek');
}
// 6. Daftar Akun Guru menampilkan nama dari Sheets + catatan bila menu lain menambah gelar
{
  const ctx = buatKonteks(awal(), gasBaik);
  const wadah = { innerHTML: '' };
  ctx.__f.renderAkunGuru(wadah);
  check(wadah.innerHTML.includes('>Reweni<div') && wadah.innerHTML.includes('Menu lain menampilkan: Reweni, S.Pd. Gelar ini belum ada di database.'), '6: daftar menunjukkan nama Sheets "Reweni" dan catatan gelar belum tersimpan');
  check(!wadah.innerHTML.includes('Menu lain menampilkan: Jauhari'), '6: tidak ada catatan untuk nama yang sama');
}
// 7. Hapus: gagal di server -> akun tetap tampil dan ada pesan
{
  const ctx = buatKonteks(awal(), () => ({ status: 'error', message: 'gagal' }));
  ctx.confirm = () => true;
  await ctx.__f.hapusAkunGuru(1);
  check(ctx.db.users.some(u => u.username === 'reweni') && /BELUM terhapus/.test(ctx.alerts.at(-1)), '7: hapus gagal tidak disembunyikan di browser');
  const ctx2 = buatKonteks(awal(), (b, s) => { if (b.action === 'deleteUser') { s.splice(s.findIndex(x => x.username === b.username), 1); return { status: 'ok' }; } });
  ctx2.confirm = () => true;
  await ctx2.__f.hapusAkunGuru(1);
  check(!ctx2.db.users.some(u => u.username === 'reweni') && ctx2.alerts.length === 0, '7: hapus berhasil tanpa pesan galat');
}
// 8. syncFromGoogleSheets asli: akun dari Sheets saja, salinan lokal dibuang
{
  const sync = ambil('syncFromGoogleSheets');
  check(!sync.includes('getEditedUsersLocal') && !sync.includes('getDeletedUsernamesLocal') && sync.includes('hapusOverrideAkunLokal()'), '8: muat dari Sheets tidak lagi ditimpa salinan akun di browser');
}
process.exit(ok ? 0 : 1);
