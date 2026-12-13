// Uji menu "Nilai Belum Diisi & Pengingat": daftar nilai kosong/0 per kelas-mapel dan pesan WA per guru.
// Kasus nyata X TKJ (12 Des 2026): mapel pilihan 0 untuk 4 siswa, Projek IPAS 0 untuk 4, Bahasa Indonesia 1 belum ada baris.
// Sejak 13 Des 2026 Keamanan Jaringan tidak diajarkan di X TKJ, jadi contoh mapel pilihan memakai Koding dan Kecerdasan Artifisial (Liliana).
// Jalankan: npm install jsdom@26 lalu node tests/nilai-belum-diisi.mjs index.html
import fs from 'node:fs';
const html = fs.readFileSync(process.argv[2], 'utf8');
// Data Ampu sesuai tab Users (kata sandi diganti).
const users = [
  ['ShiChin', 'Shi Chin, S.Ak.,M.Pd', 'guru', 'Myob & Ak. Pemerintah (Kelas XI, XII AKL)'],
  ['jauhari.saputra', 'Jauhari Saputra, S.Kom.', 'admin', 'DPK, TKBL, TJKN, KJ (X TKJ, XI TKJ, XII TKJ) — Pengganti Pak Daniel'],
  ['mery.monalisa', 'Mery Monalisa, M.Pd', 'walas', 'Wali Kelas XII MPLB | IPAS, Keuangan Kantor, DPK'],
  ['rolin', 'Rolin', 'guru', 'Bahasa Indonesia (Kelas X, XI, XII)'],
  ['siswanto', 'Siswanto', 'guru', 'IPA (Kelas X) & Matematika (Kelas XI, XII)'],
  ['risma', 'Risma', 'walas', 'Wali Kelas XII AKL | DPK, Pajak, Ak. Keuangan, Praktik Akuntansi'],
  ['reweni', 'Reweni', 'walas', 'Wali Kelas XII TKJ | PKn (Kelas X, XI, XII)'],
  ['along', 'Along', 'walas', 'Wali Kelas XI AKL | Bahasa Inggris (Kelas XI, XII)'],
  ['novelia', 'Novelia', 'guru', 'Bahasa Mandarin (Kelas X, XI, XII)'],
  ['nursela', 'NURSELLA, S. A. P', 'walas', 'Wali Kelas XI OTKP | KWU (XI OTKP)'],
  ['yayan', 'Yayan', 'guru', 'DPK, Kepegawaian, Humas/MPLB'],
  ['teresya', 'Teresya', 'guru', 'Dasar-Dasar Program Keashlian/Konsentrasi Keahlian'],
  ['rasip', 'Rasip', 'walas', 'Wali Kelas X AKL | Matematika (Kelas X)'],
  ['suviria', 'Suviria', 'guru', 'Bahasa Inggris (Kelas X)'],
  ['sidiq', 'Sidiq', 'guru', 'ASJ (XII TKJ) & PPJ (XI TKJ)'],
  ['dharma', 'Dharma', 'guru', 'AIJ (XI, XII TKJ)'],
  ['liliana', 'Liliana', 'guru', 'Codeing (Kelas X) & KWU (XII TKJ)'],
  ['fajar', 'Fajar Sharon Ginting, S. Pd', 'walas', 'Wali Kelas XI TKJ | PJOK (Kelas X, XI, XII)'],
  ['surianto', 'Surianto', 'guru', 'Mapel Jam 3jp (Kelas XI, XII) & Seni (Kelas X)'],
  ['nina', 'Nina', 'guru', 'Sejarah (Kelas X)'],
  ['lena', 'Lena Sadikin, S. kom', 'guru', 'KWU (Kelas XI)'],
  ['romi', 'Romi', 'guru', 'Spread Sheet & DPK'],
  ['peter', 'Peter Julianto, M. Div', 'guru', 'AGAMA Kelas X'],
  ['jss14', 'Jauhari Saputra', 'walas', 'Wali Kelas X TKJ (sesuai info chat walas)'],
  ['Suvi', 'Suviria, S.S.', 'walas', 'Wali Kelas X OTKP'],
  ['nursella', 'NURSELLA, S. A. P', 'walas', 'Wali Kelas XI OTKP | Dasar-Dasar Program Keahlian/Konsentrasi Keahlian (XI OTKP)'],
].map(([username, nama, role, ampu]) => ({ username, password: 'x', nama, role, ampu }));
const TKJ = 'Teknik Komputer dan Jaringan';
const namaXTkj = { 1429: 'ALVINO', 1430: 'ANITA', 1431: 'ARIES FERNANDO', 1432: 'ARWHEND', 1433: 'BILLY', 1434: 'BONG JESIKA',
  1435: 'DAVID BRANSON', 1436: 'DIKSON', 1437: 'EDVINDO', 1438: 'ERIC HON', 1439: 'ERIC JENSENS', 1440: 'FELIX',
  1441: 'FELIX ALVARO', 1442: 'FRANSISCO JUVINDO', 1443: 'HENDRI', 1444: 'HENDY SIWANTO', 1445: 'IRFAN', 1446: 'KEVIN KERUN CU',
  1447: 'LEO', 1448: 'LIM FINDY', 1449: 'LUIS FERNANDO', 1450: 'MARVELLS CANDRA KIRANA', 1451: 'MICHEL PRANATA',
  1452: 'REYNALDO', 1453: 'RYONNEL ALTALU BONG', 1454: 'SURIANTO', 1455: 'WILLY ANDREAN', 1456: 'YUVICH LIU' };
const tidakAktif = new Set(['1434', '1437', '1444', '1447']);
const siswa = Object.entries(namaXTkj).map(([nis, nama]) => ({ nis, nisn: '', nama, kelas: 'X TKJ', jurusan: TKJ, status: tidakAktif.has(nis) ? 'Tidak Aktif' : '' }));
siswa.push({ nis: '1342', nisn: '', nama: 'AGUSTINUS RIO KELVIN', kelas: 'XI TKJ', jurusan: TKJ, status: '' });
siswa.push({ nis: '1', nisn: 'KRISTEN', nama: '2', kelas: 'XII AKL', jurusan: 'Akuntansi dan Keuangan Lembaga', status: '' }); // baris rekap agama di Sheets

const { JSDOM, VirtualConsole } = await import('jsdom');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let db = { nilai: [] };
function gas(body) {
  switch (body.action) {
    case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: u, syncToken: 'tok-' + u.username } : { status: 'error', message: 'x' }; }
    case 'getAll': return { status: 'ok', data: { users, siswa, tpList: [], nilai: db.nilai, walas: [] } };
    default: return { status: 'ok' };
  }
}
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
      win.__salin = [];
      Object.defineProperty(win.navigator, 'clipboard', { value: { writeText: async t => { win.__salin.push(t); } } });
      win.fetch = async (url, opts = {}) => {
        const body = opts.method === 'POST' ? JSON.parse(opts.body) : { action: new URL(url).searchParams.get('action') };
        return { json: async () => structuredClone(gas(body)), ok: true };
      };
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

// Nama kunci mapel X TKJ dari struktur aplikasi
const awal = await device('STRUKTUR');
const mapelX = awal.ev(`getMapelForContext('X TKJ', ${JSON.stringify(TKJ)})`);
const mapelXI = awal.ev(`getMapelForContext('XI TKJ', ${JSON.stringify(TKJ)})`);
awal.close();
const KJ = 'Koding dan Kecerdasan Artifisial', IPAS = 'Projek Ilmu Pengetahuan Alam dan Sosial', BI = 'Bahasa Indonesia';
check(mapelX.includes(KJ) && mapelX.includes(IPAS) && mapelX.includes(BI), 'Struktur X TKJ memuat Koding, Projek IPAS, Bahasa Indonesia');
const kosongKJ = ['1449', '1456', '1452', '1436'], kosongIPAS = ['1456', '1453', '1455', '1454'];
for (const s of siswa.filter(s => s.kelas === 'X TKJ')) {
  for (const mapel of mapelX) {
    if (mapel === 'Praktik Kerja Lapangan') continue;
    if (mapel === BI && s.nis === '1438') continue; // tidak ada baris sama sekali
    let nilai = 80;
    if (mapel === KJ && kosongKJ.includes(s.nis)) nilai = 0;
    if (mapel === IPAS && kosongIPAS.includes(s.nis)) nilai = 0;
    if (tidakAktif.has(s.nis)) nilai = 0; // siswa tidak aktif tidak boleh dihitung
    db.nilai.push({ nis: s.nis, mapel, nilai_akhir: nilai, tp_tercapai: '', tp_bimbingan: '', deskripsi: '', komponen_json: '' });
  }
  db.nilai.push({ nis: s.nis, mapel: 'Dasar-Dasar Kejuruan', nilai_akhir: 0, tp_tercapai: '', tp_bimbingan: '', deskripsi: '', komponen_json: '' });
}
// XI TKJ: semua kosong kecuali Matematika
db.nilai.push({ nis: '1342', mapel: 'Matematika', nilai_akhir: 85, tp_tercapai: '', tp_bimbingan: '', deskripsi: '', komponen_json: '' });

// 1. Admin melihat semua kelas
{
  const d = await device('ADMIN');
  await login(d, 'jauhari.saputra');
  const menu = d.win.document.getElementById('nav-nilai-belum-diisi');
  check(!!menu, 'Menu Nilai Belum Diisi & Pengingat ada di sidebar admin');
  d.ev(`kelasPengingat = 'X TKJ'; navigate('nilai-belum-diisi')`);
  const baris = d.ev(`dataNilaiBelumDiisi(['X TKJ']).map(b => ({ mapel: b.mapel, nis: b.kosong.map(s => s.nis).sort(), total: b.total, pilihan: b.pilihan, guru: b.pengampu?.nama || null, kandidat: b.kandidat.map(g => g.nama) }))`);
  const cari = m => baris.find(b => b.mapel === m);
  check(baris.length === 3, `X TKJ: tepat 3 kelas-mapel belum lengkap (${baris.map(b => b.mapel).join(' | ')})`);
  check(JSON.stringify(cari(KJ)?.nis) === JSON.stringify([...kosongKJ].sort()) && cari(KJ)?.pilihan, 'Koding: 4 siswa, ditandai mapel pilihan');
  check(JSON.stringify(cari(IPAS)?.nis) === JSON.stringify([...kosongIPAS].sort()), 'Projek IPAS: 4 siswa bernilai 0');
  check(JSON.stringify(cari(BI)?.nis) === '["1438"]', 'Bahasa Indonesia: Eric Hon (tidak ada baris nilai)');
  check(cari(KJ)?.total === 24, `Siswa Tidak Aktif tidak dihitung (total ${cari(KJ)?.total} siswa aktif)`);
  check(!baris.some(b => b.mapel === 'Dasar-Dasar Kejuruan'), 'Mapel lama Dasar-Dasar Kejuruan tidak dihitung (sama seperti leger)');
  check(cari(KJ)?.guru === 'Lilina Sari, S.Kom', `Pengampu Koding X TKJ dari Ampu ("Codeing (Kelas X)"): ${cari(KJ)?.guru}`);
  check(/^Rolin/.test(cari(BI)?.guru || ''), `Pengampu Bahasa Indonesia: ${cari(BI)?.guru}`);
  console.log('  info: kandidat Projek IPAS X TKJ =', JSON.stringify(cari(IPAS)?.kandidat), 'terpilih =', cari(IPAS)?.guru);

  const doc = d.win.document;
  const teks = doc.getElementById('main-content').textContent.replace(/\s+/g, ' ');
  check(teks.includes('LUIS FERNANDO') && teks.includes('ERIC HON'), 'Tabel menampilkan nama siswa yang belum diisi');
  check(!teks.includes('BONG JESIKA'), 'Siswa Tidak Aktif tidak muncul');
  const kartu = [...doc.querySelectorAll('[data-pengingat-guru]')];
  check(kartu.length >= 2, `Ada kartu pesan per guru (${kartu.length})`);
  const pesanJauhari = d.ev(`pesanPengingat[kelompokPengingat(dataNilaiBelumDiisi(['X TKJ'])).findIndex(k => k.nama === 'Lilina Sari, S.Kom')]`);
  check(/Bapak\/Ibu Lilina Sari, S\.Kom,/.test(pesanJauhari) && pesanJauhari.includes('*X TKJ - Koding dan Kecerdasan Artifisial*') &&
    pesanJauhari.includes('1. ') && pesanJauhari.includes('DIKSON') && pesanJauhari.includes('mapel pilihan'), 'Pesan WA untuk Liliana berisi kelas, mapel, daftar siswa, catatan mapel pilihan');
  check(pesanJauhari.includes('menu Nilai Akademik & TP') && /Salam,\n/.test(pesanJauhari), 'Pesan WA berisi langkah mengisi dan nama pengirim');
  check(!pesanJauhari.includes('ERIC HON'), 'Pesan Liliana tidak berisi mapel guru lain');

  // Salin
  const i = d.ev(`kelompokPengingat(dataNilaiBelumDiisi(['X TKJ'])).findIndex(k => /^Rolin/.test(k.nama))`);
  const btn = kartu[i].querySelector('button');
  btn.click(); await sleep(20);
  const tersalin = d.win.__salin.at(-1) || '';
  check(/Bapak\/Ibu Rolin/.test(tersalin) && tersalin.includes('ERIC HON'), 'Tombol Salin menyalin pesan untuk Rolin');
  check(btn.textContent === 'Tersalin', 'Tombol berubah jadi Tersalin');
  const wa = kartu[i].querySelector('a[href^="https://wa.me/?text="]');
  check(!!wa && decodeURIComponent(wa.href.split('text=')[1]).includes('ERIC HON'), 'Tautan Buka WhatsApp berisi pesan (tanpa nomor, guru dipilih sendiri)');

  // Pilih pengampu manual untuk IPAS
  d.ev(`(() => { const sel = [...document.querySelectorAll('select[data-mapel]')].find(s => s.dataset.mapel === ${JSON.stringify(IPAS)}); sel.value = 'siswanto'; pilihPengampuPengingat(sel); })()`);
  await sleep(150); // admin: pilihan disimpan ke database (menu Atur Guru Pengampu)
  const ipas = d.ev(`dataNilaiBelumDiisi(['X TKJ']).find(b => b.mapel === ${JSON.stringify(IPAS)}).pengampu?.nama`);
  check(/Siswanto/.test(ipas || ''), `Pengampu IPAS dapat dipilih dan tersimpan (${ipas})`);
  const pesanSiswanto = d.ev(`kelompokPengingat(dataNilaiBelumDiisi(['X TKJ'])).find(k => /Siswanto/.test(k.nama))?.baris.length`);
  check(pesanSiswanto === 1, 'Setelah dipilih, IPAS masuk ke pesan Siswanto');

  // Semua kelas
  d.ev(`kelasPengingat = 'ALL'; navigate('nilai-belum-diisi')`);
  const semua = d.ev(`dataNilaiBelumDiisi(getKelasBinaan()).filter(b => b.kelas === 'XI TKJ').map(b => b.mapel)`);
  check(semua.length > 0 && !semua.includes('Matematika'), `Semua kelas: XI TKJ ikut, Matematika yang terisi tidak muncul (${semua.length} mapel)`);
  const xiKosongSemua = d.ev(`pesanPengingat.some(p => /XI TKJ - .*: semua siswa \\(1\\)/.test(p))`);
  check(xiKosongSemua, 'Mapel yang kosong untuk semua siswa ditulis "semua siswa" di pesan');
  // pengampu Ampu untuk semua kelas-mapel X TKJ & XI TKJ (informasi)
  const peta = d.ev(`dataNilaiBelumDiisi(getKelasBinaan()).filter(b => b.kelas === 'XI TKJ').map(b => b.mapel + ' -> ' + (b.pengampu?.nama || (b.kandidat.length ? 'pilih: ' + b.kandidat.map(g => g.nama).join(', ') : 'belum ditemukan')))`);
  console.log('  info XI TKJ:\n   ' + peta.join('\n   '));
  d.close();
}

// 2. Wali kelas hanya melihat kelas binaannya
{
  const d = await device('WALAS');
  await login(d, 'fajar');
  d.ev(`navigate('nilai-belum-diisi')`);
  const opsi = [...d.win.document.querySelectorAll('#pilih-kelas-pengingat option')].map(o => o.value);
  check(JSON.stringify(opsi) === '["XI TKJ"]', `Walas XI TKJ hanya melihat kelasnya (${JSON.stringify(opsi)})`);
  const kelas = d.ev(`[...new Set(dataNilaiBelumDiisi(getDaftarKelas()).map(b => b.kelas))]`);
  check(JSON.stringify(kelas) === '["XI TKJ"]', 'Data kelas lain tidak ikut walaupun diminta');
  d.close();
}

// 3. Guru biasa tidak punya menu ini
{
  const d = await device('GURU');
  await login(d, 'rolin');
  check(!d.win.document.getElementById('nav-nilai-belum-diisi'), 'Guru mapel tidak melihat menu ini');
  let ditolak = '';
  d.win.alert = m => { ditolak = m; };
  d.ev(`navigate('nilai-belum-diisi')`);
  check(/ditolak/i.test(ditolak), 'Navigasi langsung oleh guru ditolak');
  d.close();
}

// 4. Kelas lengkap menampilkan keterangan lengkap
{
  db.nilai = db.nilai.map(n => ({ ...n, nilai_akhir: n.mapel === 'Dasar-Dasar Kejuruan' ? 0 : 80 }));
  for (const s of siswa.filter(s => s.kelas === 'X TKJ')) db.nilai.push({ nis: s.nis, mapel: BI, nilai_akhir: 80, tp_tercapai: '', tp_bimbingan: '', deskripsi: '', komponen_json: '' });
  const d = await device('LENGKAP');
  await login(d, 'jss14');
  d.ev(`navigate('nilai-belum-diisi')`);
  check(!!d.win.document.querySelector('[data-pengingat-lengkap]'), 'Kelas yang sudah lengkap: muncul keterangan semua nilai terisi');
  d.close();
}
process.exit(ok ? 0 : 1);
