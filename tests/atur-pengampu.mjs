// Uji menu "Atur Guru Pengampu": admin menetapkan guru per kelas+mapel, tersimpan di tab TP (addTP),
// dipakai Pengajar Aktif, Progres Rapor, Nilai Belum Diisi & Pengingat, dan izin pengampu.
// Kasus nyata 12 Des 2026: PPJ XI TKJ diampu Pak Romi, tapi Ampu lama Pak Sidiq "ASJ (XII TKJ) & PPJ (XI TKJ)".
// Jalankan: npm install jsdom@26 lalu node tests/atur-pengampu.mjs index.html
import fs from 'node:fs';
const html = fs.readFileSync(process.argv[2], 'utf8');
const users = [
  ['jauhari.saputra', 'Jauhari Saputra, S.Kom.', 'admin', 'DPK, TKBL, TJKN, KJ (X TKJ, XI TKJ, XII TKJ) — Pengganti Pak Daniel'],
  ['mery.monalisa', 'Mery Monalisa, M.Pd', 'walas', 'Wali Kelas XII MPLB | IPAS, Keuangan Kantor, DPK'],
  ['rolin', 'Rolin', 'guru', 'Bahasa Indonesia (Kelas X, XI, XII)'],
  ['siswanto', 'Siswanto', 'guru', 'IPA (Kelas X) & Matematika (Kelas XI, XII)'],
  ['sidiq', 'Sidiq', 'guru', 'ASJ (XII TKJ) & PPJ (XI TKJ)'], // Ampu lama (sebelum diperbaiki)
  ['dharma', 'Dharma', 'guru', 'AIJ (XI, XII TKJ)'],
  ['fajar', 'Fajar Sharon Ginting, S. Pd', 'walas', 'Wali Kelas XI TKJ | PJOK (Kelas X, XI, XII)'],
  ['reweni', 'Reweni', 'walas', 'Wali Kelas XII TKJ | PKn (Kelas X, XI, XII)'],
  ['romi', 'Romi', 'guru', 'Spread Sheet & DPK'],
  ['jss14', 'Jauhari Saputra', 'walas', 'Wali Kelas X TKJ (sesuai info chat walas)'],
].map(([username, nama, role, ampu]) => ({ username, password: 'x', nama, role, ampu }));
const TKJ = 'Teknik Komputer dan Jaringan';
const siswa = [
  ...['A1', 'A2', 'A3'].map((n, i) => ({ nis: String(100 + i), nisn: '', nama: n, kelas: 'X TKJ', jurusan: TKJ, status: '' })),
  ...['B1', 'B2'].map((n, i) => ({ nis: String(200 + i), nisn: '', nama: n, kelas: 'XI TKJ', jurusan: TKJ, status: '' })),
  ...['C1', 'C2'].map((n, i) => ({ nis: String(300 + i), nisn: '', nama: n, kelas: 'XII TKJ', jurusan: TKJ, status: '' })),
];
const PPJ = 'Produk Kreatif & Pemrograman Jaringan', ASJ = 'Administrasi Sistem Jaringan', IPAS = 'Projek Ilmu Pengetahuan Alam dan Sosial';
const MAPEL_KHUSUS = '__erapor_pengampu_v1__';

const { JSDOM, VirtualConsole } = await import('jsdom');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const db = { nilai: [{ nis: '200', mapel: 'Matematika', nilai_akhir: 85, tp_tercapai: '', tp_bimbingan: '', deskripsi: '', komponen_json: '' }],
  tpList: [{ id_tp: 'TP1', mapel: 'Dasar-Dasar Kejuruan', deskripsi_tp: 'memahami proses bisnis' }] };
const kiriman = [];
let gagalkanAddTP = false;
function gas(body) {
  switch (body.action) {
    case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: u, syncToken: 'tok-' + u.username } : { status: 'error', message: 'x' }; }
    case 'getAll': return { status: 'ok', data: { users, siswa, tpList: db.tpList, nilai: db.nilai, walas: [] } };
    case 'addTP':
      kiriman.push(body);
      if (gagalkanAddTP) return { status: 'error', message: 'Uji gagal' };
      db.tpList.push({ id_tp: body.id_tp, mapel: body.mapel, deskripsi_tp: body.deskripsi_tp });
      return { status: 'ok' };
    default: return { status: 'ok' };
  }
}
async function device(name) {
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if (!/Could not load|Not implemented: (navigation|HTMLCanvas|window\.scrollTo)/.test(e.message)) console.log(`  [${name}] jsdomError`, e.message.slice(0, 200)); });
  const dom = new JSDOM(html.replace(/<script src="[^"]*"[^>]*><\/script>/g, ''), {
    url: 'https://app.test/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(win) {
      win.lucide = { createIcons() {} };
      win.structuredClone = structuredClone;
      win.__alert = [];
      win.alert = m => { win.__alert.push(String(m)); };
      win.confirm = () => true;
      win.scrollTo = () => {};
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
const pengampu = (d, kelas, mapel) => d.ev(`pengampuKelasMapel(${J(kelas)}, ${J(mapel)}).map(u => u.username)`);
const baris = (d, kelas, mapel) => d.doc.querySelector(`#tabel-atur-pengampu tr[data-kelas="${kelas}"][data-mapel="${mapel.replace(/&/g, '&')}"]`)
  || [...d.doc.querySelectorAll('#tabel-atur-pengampu tr[data-kelas]')].find(tr => tr.dataset.kelas === kelas && tr.dataset.mapel === mapel);
async function pilih(d, tr, ke, nilai) {
  const sel = tr.querySelector(`select[data-guru-ke="${ke}"]`);
  sel.value = nilai;
  sel.dispatchEvent(new d.win.Event('change', { bubbles: true }));
  await sleep(150);
}

// 1. Sebelum diatur: Ampu lama membuat Sidiq tampil sebagai pengampu PPJ XI TKJ
{
  const d = await device('ADMIN');
  await login(d, 'jauhari.saputra');
  check(!!d.doc.getElementById('nav-atur-pengampu'), 'Menu Atur Guru Pengampu ada di sidebar admin');
  check(d.ev(`bacaAmpuProgres('Spread Sheet, DPK dan PPJ (XI TKJ)').some(a => a.nama.has('ppj') && a.nama.has('dpk'))`),
    'Ampu "Spread Sheet, DPK dan PPJ (XI TKJ)" terbaca sebagai DPK dan PPJ terpisah');
  check(J(pengampu(d, 'XI TKJ', PPJ)) === '["sidiq"]', `Sebelum diatur, PPJ XI TKJ menurut Ampu = Sidiq (${J(pengampu(d, 'XI TKJ', PPJ))})`);
  d.ev(`navigate('atur-pengampu')`);
  const tr = baris(d, 'XI TKJ', PPJ);
  check(!!tr && tr.dataset.statusPengampu === 'ampu', `Baris PPJ XI TKJ ada, status "Dari data Ampu" (${tr?.dataset.statusPengampu})`);
  check(tr?.querySelector('select[data-guru-ke="0"]').value === 'sidiq', 'Isian awal Guru 1 = Sidiq dari Ampu');
  const ipas = baris(d, 'X TKJ', IPAS);
  check(ipas?.dataset.statusPengampu === 'ganda' && ipas.querySelector('select[data-guru-ke="0"]').value === '',
    'Projek IPAS X TKJ (Mery & Siswanto di Ampu) ditandai perlu dipilih, tanpa isian awal');
  const asj = baris(d, 'XI TKJ', ASJ);
  check(asj?.dataset.statusPengampu === 'pilihan', `ASJ XI TKJ tanpa guru & nilai: mapel pilihan belum ada guru (${asj?.dataset.statusPengampu})`);
  d.ev(`filterStatusAturPengampu = 'perlu'; navigate('atur-pengampu')`);
  const perlu = [...d.doc.querySelectorAll('#tabel-atur-pengampu tr[data-kelas]')].map(tr => `${tr.dataset.kelas}|${tr.dataset.mapel}`);
  check(perlu.includes(`X TKJ|${IPAS}`) && !perlu.includes(`XI TKJ|${PPJ}`), `Filter "Perlu dicek" memuat IPAS X TKJ, tidak memuat PPJ XI TKJ (${perlu.length} baris)`);
  d.ev(`filterStatusAturPengampu = 'semua'; navigate('atur-pengampu')`);

  // 2. Admin memilih Romi untuk PPJ XI TKJ
  await pilih(d, baris(d, 'XI TKJ', PPJ), 0, 'romi');
  const k = kiriman.at(-1);
  const isi = k && JSON.parse(k.deskripsi_tp);
  check(k?.action === 'addTP' && k.mapel === MAPEL_KHUSUS && /^PENGAMPU-/.test(k.id_tp) && k.syncToken === 'tok-jauhari.saputra',
    'Pilihan dikirim ke Sheets lewat addTP (baris khusus di tab TP, dengan token admin)');
  check(isi?.kelas === 'XI TKJ' && isi.mapel === PPJ && J(isi.guru) === '["romi"]' && isi.oleh === 'jauhari.saputra', `Isi baris: ${k?.deskripsi_tp}`);
  check(J(pengampu(d, 'XI TKJ', PPJ)) === '["romi"]', 'Setelah diatur, PPJ XI TKJ = Romi');
  const tr2 = baris(d, 'XI TKJ', PPJ);
  check(tr2?.dataset.statusPengampu === 'diatur' && /Tersimpan di database/.test(tr2.textContent), 'Baris berubah jadi "Ditetapkan admin" + "Tersimpan di database"');
  check(J(pengampu(d, 'XII TKJ', ASJ)) === '["sidiq"]', 'Kelas-mapel lain tetap dari Ampu (ASJ XII TKJ = Sidiq)');

  // ASJ XI TKJ -> Sidiq, guru kedua untuk IPAS X TKJ
  await pilih(d, baris(d, 'XI TKJ', ASJ), 0, 'sidiq');
  check(J(pengampu(d, 'XI TKJ', ASJ)) === '["sidiq"]', 'ASJ XI TKJ dapat ditetapkan ke Sidiq');
  await pilih(d, baris(d, 'X TKJ', IPAS), 0, 'siswanto');
  await pilih(d, baris(d, 'X TKJ', IPAS), 1, 'mery monalisa');
  check(J(pengampu(d, 'X TKJ', IPAS).sort()) === '["mery.monalisa","siswanto"]', `Guru kedua tersimpan (IPAS X TKJ: ${J(pengampu(d, 'X TKJ', IPAS))})`);

  // Satu orang dua akun: tetapkan Jauhari (akun admin) -> akun walas jss14 juga dianggap pengampu
  await pilih(d, baris(d, 'X TKJ', 'Informatika'), 0, 'jauhari saputra');
  check(d.ev(`akunMengampuMapel(db.users.find(u => u.username === 'jss14'), 'X TKJ', 'Informatika', true)`), 'Akun kedua orang yang sama (jss14) ikut dianggap pengampu');

  // Gagal simpan: tidak berubah, ada pesan
  gagalkanAddTP = true;
  await pilih(d, baris(d, 'XII TKJ', ASJ), 0, 'romi');
  gagalkanAddTP = false;
  check(J(pengampu(d, 'XII TKJ', ASJ)) === '["sidiq"]' && /Belum tersimpan: Uji gagal/.test(baris(d, 'XII TKJ', ASJ).textContent),
    'Bila Sheets menolak, pilihan tidak berlaku dan baris menampilkan "Belum tersimpan"');
  check(d.ev(`db.tpList.every(t => !t.mapel.startsWith('__erapor_'))`), 'Baris khusus tidak masuk daftar TP biasa');
  d.close();
}

// 3. Perangkat lain (guru Romi): Pengajar Aktif & izin mengikuti database
{
  const d = await device('ROMI');
  await login(d, 'romi');
  check(J(pengampu(d, 'XI TKJ', PPJ)) === '["romi"]', 'Perangkat lain membaca penetapan dari Sheets (PPJ XI TKJ = Romi)');
  const html = d.ev(`htmlPengajarAktif('XI TKJ', ${J(PPJ)})`);
  check(/Romi/.test(html) && !/Sidiq/.test(html) && !/Anda masuk sebagai/.test(html), 'Pengajar Aktif PPJ XI TKJ = Romi, tanpa catatan "Anda masuk sebagai"');
  check(d.ev(`akunMengampuMapel(db.users.find(u => u.username === 'romi'), 'XI TKJ', ${J(PPJ)}, true)`) &&
    !d.ev(`akunMengampuMapel(db.users.find(u => u.username === 'sidiq'), 'XI TKJ', ${J(PPJ)}, true)`), 'Izin pengampu PPJ XI TKJ: Romi ya, Sidiq tidak');
  check(d.ev(`db.tpList.length`) === 1, 'Daftar TP biasa tetap 1 baris (baris khusus disaring)');
  check(!d.doc.getElementById('nav-atur-pengampu'), 'Guru tidak melihat menu Atur Guru Pengampu');
  d.win.__alert.length = 0;
  d.ev(`navigate('atur-pengampu')`);
  check(d.win.__alert.some(a => /ditolak/i.test(a)), 'Navigasi langsung oleh guru ditolak');
  const hasil = await d.ev(`simpanAturPengampu('XI TKJ', ${J(PPJ)}, ['sidiq'])`);
  check(hasil.ok === false, 'Guru tidak bisa menyimpan penetapan');
  d.close();
}

// 4. Wali kelas: pengingat & progres memakai penetapan; pilihan lokal tidak menimpa
{
  const d = await device('WALAS');
  d.win.localStorage.setItem('erapor_smk_pengampu_pengingat_v1', J({ [`XI TKJ||${PPJ}`]: 'sidiq' }));
  await login(d, 'fajar');
  check(J(d.ev(`getKelasBinaan()`)) === '["XI TKJ"]', 'Kelas binaan wali kelas tetap dari awal kolom Ampu');
  d.ev(`navigate('nilai-belum-diisi')`);
  const b = d.ev(`(() => { const b = dataNilaiBelumDiisi(['XI TKJ']).find(b => b.mapel === ${J(PPJ)}); return b && { guru: b.pengampu?.nama, ditetapkan: b.ditetapkan, manual: b.dipilihManual }; })()`);
  check(/^Romi/.test(b?.guru || '') && b.ditetapkan && !b.manual, `Pengingat PPJ XI TKJ ke Romi (penetapan admin mengalahkan pilihan lokal): ${J(b)}`);
  check(/Ditetapkan admin/.test(d.doc.getElementById('main-content').textContent), 'Tabel pengingat menandai "Ditetapkan admin"');
  const prog = d.ev(`dataProgresRapor(['XI TKJ']).find(b => b.mapel === ${J(PPJ)})?.pengampu.map(u => u.nama)`);
  check(prog?.length === 1 && /^Romi/.test(prog[0]), `Progres Rapor PPJ XI TKJ = Romi (${J(prog)})`);
  d.ev(`navigate('input-nilai')`);
  check(d.ev(`wajibTinjauNilai('XI TKJ', ${J(PPJ)})`), 'Walas yang bukan pengampu PPJ tetap mode tinjau');
  d.close();
}

// 5. Baris palsu dari akun non-admin diabaikan; admin bisa kembali ke Ampu; admin di menu pengingat menyimpan ke database
{
  db.tpList.push({ id_tp: 'PENGAMPU-palsu', mapel: MAPEL_KHUSUS, deskripsi_tp: J({ kelas: 'XI TKJ', mapel: 'Administrasi Infrastruktur Jaringan', guru: ['romi'], oleh: 'romi', waktu: '' }) });
  db.tpList.push({ id_tp: 'PENGAMPU-rusak', mapel: MAPEL_KHUSUS, deskripsi_tp: '{bukan json' });
  const d = await device('ADMIN2');
  await login(d, 'jauhari.saputra');
  check(J(pengampu(d, 'XI TKJ', 'Administrasi Infrastruktur Jaringan')) === '["dharma"]', 'Baris dari akun non-admin dan baris rusak diabaikan (AIJ tetap Dharma)');
  d.ev(`navigate('atur-pengampu')`);
  baris(d, 'XI TKJ', ASJ).querySelector('button').click();
  await sleep(150);
  check(J(pengampu(d, 'XI TKJ', ASJ)) === '[]' && JSON.parse(kiriman.at(-1).deskripsi_tp).guru.length === 0, 'Tombol "Kembali ikuti data Ampu" mengirim baris kosong, ASJ XI TKJ kembali ke Ampu');
  const n = kiriman.length;
  d.ev(`kelasPengingat = 'XI TKJ'; navigate('nilai-belum-diisi')`);
  d.ev(`(() => { const sel = [...document.querySelectorAll('#main-content select[data-mapel]')].find(s => s.dataset.mapel === 'Bahasa Indonesia'); sel.value = 'rolin'; pilihPengampuPengingat(sel); })()`);
  await sleep(150);
  const k = kiriman.at(-1);
  check(kiriman.length === n + 1 && JSON.parse(k.deskripsi_tp).mapel === 'Bahasa Indonesia', 'Pilihan admin di menu pengingat tersimpan ke database');
  d.close();
}

// 6. Muat ulang: baris terbaru berlaku
{
  const d = await device('ADMIN3');
  await login(d, 'jauhari.saputra');
  check(J(pengampu(d, 'XI TKJ', ASJ)) === '[]' && J(pengampu(d, 'XI TKJ', PPJ)) === '["romi"]', 'Setelah muat ulang: baris terbaru per kelas-mapel berlaku');
  d.ev(`filterGuruAturPengampu = 'romi'; navigate('atur-pengampu')`);
  const r = [...d.doc.querySelectorAll('#tabel-atur-pengampu tr[data-kelas]')].map(tr => `${tr.dataset.kelas}|${tr.dataset.mapel}`);
  check(r.includes(`XI TKJ|${PPJ}`), `Filter guru Romi menampilkan PPJ XI TKJ (${r.join(', ')})`);
  d.close();
}

console.log(ok ? '\nSEMUA LULUS' : '\nADA YANG GAGAL');
process.exit(ok ? 0 : 1);
