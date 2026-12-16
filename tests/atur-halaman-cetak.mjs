// Uji: menu Atur Halaman Cetak (pilih bagian per halaman, jumlah halaman, huruf tabel nilai, logo latar),
// disimpan per kelas ke tab TP (semua laptop), dipakai Cetak Siswa Ini dan Cetak Massal.
// Jalankan: npm install jsdom@26 lalu node tests/atur-halaman-cetak.mjs index.html
import fs from 'node:fs';
const html = fs.readFileSync(process.argv[2], 'utf8');
const TKJ = 'Teknik Jaringan Komputer dan Telekomunikasi';
const users = [
  { username: 'walasxii', password: 'x', nama: 'Wali XII', role: 'walas', ampu: 'Wali Kelas XII TKJ' },
  { username: 'guru1', password: 'x', nama: 'Guru Biasa', role: 'guru', ampu: 'Matematika (XII TKJ)' },
  { username: 'walasxi', password: 'x', nama: 'Wali XI', role: 'walas', ampu: 'Wali Kelas XI AKL' },
];
const siswa = [
  { nis: '1401', nisn: '1', nama: 'ANDI', kelas: 'XII TKJ', jurusan: TKJ, status: '' },
  { nis: '1402', nisn: '2', nama: 'BUDI', kelas: 'XII TKJ', jurusan: TKJ, status: '' },
  { nis: '1320', nisn: '3', nama: 'CICI', kelas: 'XI AKL', jurusan: 'Akuntansi dan Keuangan Lembaga', status: '' },
];
const walas = siswa.map(s => ({ nis: s.nis, sakit: 1, izin: 0, alpa: 0, ekskul_nama: '-', ekskul_ket: '-', ekskul_json: '', catatan: 'Catatan ' + s.nama }));
const nilai = siswa.flatMap(s => ['Matematika', 'Bahasa Inggris'].map(mapel => ({ nis: s.nis, mapel, nilai_akhir: '80', tp_tercapai: '', tp_bimbingan: '', deskripsi: 'Baik' })));

function buatServer(tpAwal = []) {
  const srv = { log: [], tp: structuredClone(tpAwal) };
  srv.gas = body => {
    srv.log.push(body);
    switch (body.action) {
      case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: u, syncToken: 'tok' } : { status: 'error', message: 'x' }; }
      case 'getAll': return { status: 'ok', data: { users, siswa, tpList: srv.tp, nilai, walas } };
      case 'addTP': srv.tp.push({ id_tp: body.id_tp, mapel: body.mapel, deskripsi_tp: body.deskripsi_tp }); return { status: 'ok' };
      default: return { status: 'ok' };
    }
  };
  return srv;
}
const { JSDOM, VirtualConsole } = await import('jsdom');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function buka(srv, user) {
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if (!/Could not load|Could not parse CSS|Not implemented: (navigation|HTMLCanvas)/.test(e.message)) console.log('  jsdomError', e.message.slice(0, 300)); });
  const dom = new JSDOM(html.replace(/<script src="[^"]*"[^>]*><\/script>/g, ''), {
    url: 'https://app.test/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(win) {
      win.lucide = { createIcons() {} };
      win.structuredClone = structuredClone;
      win.CSS = win.CSS || { escape: s => String(s).replace(/["\\]/g, '\\$&') };
      win.alert = () => {}; win.confirm = () => true; win.scrollTo = () => {}; win.print = () => {};
      if (!win.HTMLDialogElement.prototype.close) { win.HTMLDialogElement.prototype.close = function(){}; win.HTMLDialogElement.prototype.showModal = function(){}; }
      // Tinggi tiap halaman laporan (px, 267mm = 1009px). Halaman berisi tabel nilai mengecil bila tabel dirapatkan / huruf dikecilkan.
      win.__tinggiHal = {};
      const asli = win.Element.prototype.getBoundingClientRect;
      win.Element.prototype.getBoundingClientRect = function () {
        if (this.style && this.style.height === '267mm') return { top: 0, bottom: 1009, height: 1009, width: 680 };
        if (this.classList.contains('rapor-halaman-atur')) {
          let h = win.__tinggiHal[this.dataset.halaman] || 300;
          const tabel = this.querySelector('.rapor-tabel-akademik');
          if (tabel) h = h * ((parseFloat(tabel.style.fontSize) || 12) / 12) * (tabel.classList.contains('rapor-tabel-rapat') ? 0.9 : 1);
          return { top: 0, bottom: h, height: h, width: 680 };
        }
        return asli.call(this);
      };
      win.fetch = async (url, opts = {}) => {
        const body = opts.method === 'POST' ? JSON.parse(opts.body) : { action: new URL(url).searchParams.get('action') };
        return { json: async () => structuredClone(srv.gas(body)), ok: true };
      };
    }
  });
  await sleep(50);
  const win = dom.window, doc = win.document;
  win.eval(`GAS_WEB_APP_URL = GAS_WEB_APP_URL || 'https://gas.test/exec'`);
  doc.getElementById('login-user').value = user; doc.getElementById('login-pass').value = 'x';
  doc.getElementById('btn-login').click();
  for (let i = 0; i < 100 && doc.getElementById('app-screen').classList.contains('hidden'); i++) await sleep(50);
  await sleep(100);
  return { win, doc, ev: code => win.eval(code) };
}

let ok = true; const check = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) ok = false; };
const srv = buatServer([{ id_tp: 'T1', mapel: 'Matematika', deskripsi_tp: 'TP biasa' }]);
let { win, doc, ev } = await buka(srv, 'walasxii');
const css = [...doc.querySelectorAll('style')].map(x => x.textContent).join('\n');
check(/\.rapor-halaman-atur\s*\{\s*break-before:\s*page;/.test(css), 'CSS cetak: setiap halaman pilihan mulai di lembar baru');
check(/\.rapor-blok-atur\s*\{\s*break-inside:\s*avoid;/.test(css), 'CSS cetak: C, D, E, tanda tangan tidak terpotong');
check(!/rapor-halaman-lanjut/.test(css), 'CSS cetak: tidak ada pengecualian, halaman sesudah halaman yang melimpah tetap mulai di lembar baru');
check(/#print-area\.tanpa-logo-latar \.rapor-logo-layar\s*\{\s*display:\s*none/.test(css) && /:has\(#print-area\.tanpa-logo-latar \.rapor-sheet\) #watermark-rapor\s*\{\s*display:\s*none !important/.test(css), 'CSS: logo latar bisa dimatikan di layar dan cetak');

ev(`navigate('cetak-rapor')`); await sleep(50);
const area = () => doc.getElementById('print-area');
const grup = () => [...area().querySelectorAll('.rapor-halaman-atur')];
const tombolAtur = () => [...doc.querySelectorAll('button')].find(b => /Atur Halaman Cetak/.test(b.textContent));
check(!!tombolAtur() && !/Diubah/.test(tombolAtur().textContent), 'Tombol Atur Halaman Cetak ada di menu Cetak Rapor');
check(!grup().length && !!area().querySelector('.rapor-bagian-akhir') && !area().classList.contains('tanpa-logo-latar'), 'Tanpa pengaturan: tata letak bawaan (A+B halaman 1, C..TTD halaman 2) dan logo dipakai');

// Pratinjau tetap siswa yang dipilih setelah pengaturan diubah.
ev(`onChangeSelectSiswaRapor('1402')`); await sleep(20);
ev(`toggleAturHalamanPanel()`); await sleep(20);
const panel = () => doc.getElementById('atur-halaman-panel');
check(!!panel() && panel().querySelectorAll('[data-atur-preset]').length === 4 && panel().querySelectorAll('[data-atur-bagian]').length === 6 && !!panel().querySelector('[data-atur-logo]') && !!panel().querySelector('[data-atur-jumlah]'), 'Panel: 3 pilihan cepat + atur sendiri, 6 bagian, jumlah halaman, logo');
check(panel().querySelector('[data-atur-preset="bawaan"]').className.includes('bg-teal-700'), 'Pilihan cepat Bawaan aktif');
check(doc.getElementById('atur-tombol-simpan').disabled, 'Belum ada perubahan: tombol simpan nonaktif');

ev(`aturCetakPilihPreset('nilai-sendiri')`); await sleep(20);
let g = grup();
check(g.length === 2 && /ANDI|BUDI/.test(area().textContent) && /BUDI/.test(area().querySelector('.rapor-sheet').dataset.namaSiswa), 'Nilai sendiri: 2 halaman, pratinjau tetap siswa terpilih (BUDI)');
check(/LAPORAN HASIL BELAJAR/.test(g[0].textContent) && /A\. NILAI AKADEMIK/.test(g[0].textContent) && !/B\. PRAKTIK/.test(g[0].textContent), 'Halaman 1: kop + A saja');
check(/B\. PRAKTIK/.test(g[1].textContent) && /C\. EKSTRAKURIKULER/.test(g[1].textContent) && /E\. CATATAN/.test(g[1].textContent) && /Kepala Sekolah/.test(g[1].textContent) && !/LAPORAN HASIL BELAJAR/.test(g[1].textContent), 'Halaman 2: B sampai tanda tangan');
check(g[0].classList.contains('rapor-halaman-atur-awal') && !g[1].classList.contains('rapor-halaman-atur-awal') && !g[1].classList.contains('rapor-halaman-lanjut'), 'Halaman 2 mulai di lembar baru');
check(!doc.getElementById('atur-tombol-simpan').disabled && /belum disimpan/.test(doc.getElementById('atur-status').textContent) && /Diubah/.test(tombolAtur().textContent), 'Perubahan: tombol simpan aktif, status belum disimpan');

// Atur sendiri: 3 halaman, E dan tanda tangan di halaman 3
ev(`aturCetakUbahJumlah(3)`); ev(`aturCetakUbahBagian('E', 3)`); ev(`aturCetakUbahBagian('T', 3)`); await sleep(20);
g = grup();
check(panel().querySelector('[data-atur-preset="sendiri"]').className.includes('bg-teal-700'), 'Atur sendiri aktif setelah memilih halaman per bagian');
check(g.length === 3 && /E\. CATATAN/.test(g[2].textContent) && /Kepala Sekolah/.test(g[2].textContent) && !/E\. CATATAN/.test(g[1].textContent), 'Atur sendiri: 3 halaman, E + TTD di halaman 3');
check(/Halaman 3:<\/b> E\. Catatan Wali Kelas, Tanda Tangan/.test(doc.getElementById('atur-ringkasan').innerHTML), 'Ringkasan isi tiap halaman');
check(area().querySelectorAll('.rapor-pemisah-halaman.no-print').length === 2, 'Pratinjau layar menandai batas halaman (tidak ikut dicetak)');
ev(`aturCetakUbahJumlah(2)`); await sleep(20);
check(grup().length === 2 && ev(`aturCetakKelas('XII TKJ').halaman.E`) === 2, 'Jumlah halaman dikurangi: bagian di halaman 3 pindah ke halaman 2');

// Satu halaman + huruf otomatis
ev(`aturCetakPilihPreset('satu')`); await sleep(20);
const tabel = () => area().querySelector('.rapor-tabel-akademik');
check(grup().length === 1 && !doc.getElementById('peringatan-tata-letak').textContent && (tabel().style.fontSize || '12px') === '12px', 'Satu halaman yang muat: 1 halaman, huruf normal, tanpa peringatan');
win.__tinggiHal = { 1: 1150 }; ev(`updatePreviewRapor('1402')`); await sleep(10);
check(tabel().style.fontSize === '11px' && tabel().classList.contains('rapor-tabel-rapat') && doc.getElementById('peringatan-tata-letak').classList.contains('hidden'), `Sedikit lewat: huruf tabel dikecilkan sampai muat (${tabel().style.fontSize})`);
win.__tinggiHal = { 1: 2000 }; ev(`updatePreviewRapor('1402')`); await sleep(10);
const per = doc.getElementById('peringatan-tata-letak');
check(!per.classList.contains('hidden') && /Halaman 1 tidak muat/.test(per.textContent) && /tanpa terpotong/.test(per.textContent) && !tabel().style.fontSize, 'Tidak muat walau dikecilkan: huruf normal kembali dan ada peringatan');

// Satu halaman melimpah: tidak ada halaman sesudahnya, peringatan tidak menyebut lembar baru
const teksPer = () => doc.getElementById('peringatan-tata-letak').textContent;
check(!/halaman sesudahnya/.test(teksPer()), 'Satu halaman melimpah: peringatan tidak menyebut halaman sesudahnya');

// Nilai sendiri, halaman 1 melimpah: halaman 2 tetap mulai di lembar baru (masukan Bu Nursella)
ev(`aturCetakPilihPreset('nilai-sendiri')`); win.__tinggiHal = { 1: 2000, 2: 400 }; ev(`updatePreviewRapor('1402')`); await sleep(10);
check(!grup()[1].classList.contains('rapor-halaman-atur-awal') && !grup()[1].className.includes('lanjut') && /Halaman 1 tidak muat/.test(teksPer()) && /halaman sesudahnya tetap mulai di lembar baru/.test(teksPer()), 'Halaman 1 melimpah: halaman 2 tetap mulai di lembar baru, peringatan menjelaskannya');
// Atur sendiri seperti Bu Nursella: A di halaman 1, B..TTD di halaman 3 (halaman 2 kosong), huruf normal
ev(`aturCetakUbahJumlah(3)`); for (const k of ['B','C','D','E','T']) ev(`aturCetakUbahBagian('${k}', 3)`); ev(`aturCetakUbahHuruf('normal')`); win.__tinggiHal = { 1: 1300, 3: 400 }; ev(`updatePreviewRapor('1402')`); await sleep(10);
check(grup().length === 2 && grup()[1].dataset.halaman === '3' && !grup()[1].classList.contains('rapor-halaman-atur-awal') && /B\. PRAKTIK/.test(grup()[1].textContent) && /halaman sesudahnya tetap mulai di lembar baru/.test(teksPer()), 'A di halaman 1 melimpah: B..TTD (halaman 3) tetap mulai di lembar baru');
ev(`aturCetakPilihPreset('nilai-sendiri')`); ev(`aturCetakUbahHuruf('otomatis')`); win.__tinggiHal = { 1: 2000, 2: 400 }; ev(`updatePreviewRapor('1402')`); await sleep(10);
// Huruf normal: tidak dikecilkan
win.__tinggiHal = { 1: 1150, 2: 400 }; ev(`aturCetakUbahHuruf('normal')`); await sleep(10);
check(!tabel().style.fontSize && !tabel().classList.contains('rapor-tabel-rapat') && /Halaman 1 tidak muat/.test(doc.getElementById('peringatan-tata-letak').textContent), 'Huruf Normal: tabel tidak dikecilkan, sisanya berlanjut dengan peringatan');
ev(`aturCetakUbahHuruf('otomatis')`); await sleep(10);
check(tabel().style.fontSize === '11px' && doc.getElementById('peringatan-tata-letak').classList.contains('hidden'), 'Huruf Otomatis lagi: muat setelah dikecilkan');

// Nilai lanjut ke lembar baru mulai mapel tertentu (masukan Bu Nursella: B nomor 3 dan 4 ke lembar 2, semua rapor sama)
check(/\.rapor-tabel-akademik \.rapor-putus-lembar\s*\{\s*break-before:\s*page;/.test(css), 'CSS cetak: tempat pindah lembar di tabel nilai mulai di lembar baru');
const pilihPutus = () => panel().querySelector('[data-atur-putus]');
check(!!pilihPutus() && pilihPutus().value === '' && /Otomatis/.test(pilihPutus().options[0].textContent), 'Panel: pilihan Nilai lanjut ke lembar baru, bawaan Otomatis');
const opsiPutus = JSON.parse(ev(`JSON.stringify(pilihanPutusAturCetak('XII TKJ'))`));
check(opsiPutus.length === 1 && opsiPutus[0].mapel === 'Bahasa Inggris' && /^B nomor 2: Bahasa Inggris$/.test(opsiPutus[0].label), `Pilihan mapel bernomor seperti di rapor, tanpa mapel pertama tabel (${opsiPutus.map(p => p.label)})`);
check(!area().querySelector('.rapor-putus-lembar'), 'Otomatis: tidak ada tempat pindah lembar tetap');
const simpanSebelumPutus = ev(`JSON.stringify(aturCetakKelas('XII TKJ'))`);
pilihPutus().value = 'Bahasa Inggris'; pilihPutus().dispatchEvent(new win.Event('change')); await sleep(20);
let putusEl = [...area().querySelectorAll('.rapor-putus-lembar')];
check(putusEl.length === 1 && putusEl[0].tagName === 'TR' && /Bahasa Inggris/.test(putusEl[0].textContent) && ev(`aturCetakKelas('XII TKJ').putus`) === 'Bahasa Inggris', 'Pilih Bahasa Inggris: baris Bahasa Inggris mulai lembar baru saat dicetak');
check(pilihPutus().value === 'Bahasa Inggris' && /Semua rapor kelas ini pindah ke lembar baru tepat sebelum mapel ini/.test(panel().textContent) && !doc.getElementById('atur-tombol-simpan').disabled, 'Panel menampilkan pilihan dan tombol simpan aktif');
// Lembar sebelum tempat pindah terisi penuh: tabel dilonggarkan dan hurufnya dibesarkan selama tetap muat
win.__tinggiHal = { 1: 800, 2: 400 }; ev(`updatePreviewRapor('1402')`); await sleep(10);
check(tabel().style.fontSize === '13.5px' && tabel().classList.contains('rapor-tabel-longgar') && doc.getElementById('peringatan-tata-letak').classList.contains('hidden'), `Banyak sisa ruang: huruf tabel dibesarkan sampai lembar penuh (${tabel().style.fontSize})`);
win.__tinggiHal = { 1: 940, 2: 400 }; ev(`updatePreviewRapor('1402')`); await sleep(10);
check(!tabel().style.fontSize && tabel().classList.contains('rapor-tabel-longgar'), 'Sisa ruang sedikit: hanya dilonggarkan, huruf tetap 12px');
check(/\.rapor-tabel-akademik\.rapor-tabel-longgar td\s*\{\s*line-height:\s*1\.5;/.test(css), 'CSS: tabel longgar memakai spasi baris 1,5');
win.__tinggiHal = { 1: 1150, 2: 400 }; ev(`updatePreviewRapor('1402')`); await sleep(10);
check(!tabel().classList.contains('rapor-tabel-longgar'), 'Tidak ada sisa ruang: tabel tidak dilonggarkan');
win.__tinggiHal = {};
ev(`aturCetakUbahPutus('Matematika')`); await sleep(20);
check(!area().querySelector('.rapor-putus-lembar'), 'Mapel pertama tabel tidak pernah dipindah sendirian ke lembar baru');
ev(`aturCetakUbahPutus('Pendidikan Agama dan Budi Pekerti')`); await sleep(20);
check(!area().querySelector('.rapor-putus-lembar') && pilihPutus().value === 'Pendidikan Agama dan Budi Pekerti', 'Mapel yang tidak ada di rapor: tidak ada tempat pindah, pilihan tetap terlihat');
ev(`aturCetakUbahPutus('')`); await sleep(20);
check(!area().querySelector('.rapor-putus-lembar') && ev(`JSON.stringify(aturCetakKelas('XII TKJ'))`) === simpanSebelumPutus, 'Kembali Otomatis: sama seperti sebelumnya');
win.__tinggiHal = { 1: 800, 2: 400 }; ev(`updatePreviewRapor('1402')`); await sleep(10);
check(!tabel().style.fontSize && !tabel().classList.contains('rapor-tabel-longgar'), 'Tanpa tempat pindah tetap: huruf tabel tidak dibesarkan');
win.__tinggiHal = {};
// Logo latar
ev(`aturCetakUbahLogo(false)`); await sleep(10);
check(area().classList.contains('tanpa-logo-latar') && !panel().querySelector('[data-atur-logo]').checked, 'Logo latar dimatikan');

// Simpan ke database
srv.log.length = 0;
await ev(`tombolSimpanAturCetak(document.getElementById('atur-tombol-simpan'))`); await sleep(20);
const kirim = srv.log.find(b => b.action === 'addTP');
const isi = kirim ? JSON.parse(kirim.deskripsi_tp) : {};
check(kirim && kirim.mapel === '__erapor_atur_cetak_v1__' && isi.kelas === 'XII TKJ' && isi.halaman.A === 1 && isi.halaman.B === 2 && isi.logo === false && isi.huruf === 'otomatis' && isi.oleh === 'walasxii', 'Simpan: satu baris TP khusus berisi pengaturan kelas XII TKJ');
check(/tersimpan di database dan dipakai semua laptop/.test(doc.getElementById('atur-status').textContent) && doc.getElementById('atur-tombol-simpan').disabled, 'Setelah simpan: status tersimpan di database');
check(!(await ev(`simpanAturCetakKelas('XI AKL')`)).ok, 'Wali kelas lain tidak bisa menyimpan pengaturan kelas XI AKL');

// Cetak massal mengikuti pengaturan halaman
ev(`toggleCetakMassalPanel()`); await sleep(20);
const pilihan = [...doc.querySelectorAll('[data-cm-halaman]')].map(x => x.dataset.cmHalaman);
check(JSON.stringify(pilihan) === '["hal1","hal2"]', `Cetak Massal: pilihan halaman mengikuti pengaturan (${pilihan})`);
const hal1 = doc.querySelector('[data-cm-halaman="hal1"]'); hal1.checked = false; hal1.dispatchEvent(new win.Event('change'));
ev(`cetakRaporMassal(false)`); await sleep(20);
const paket = [...area().querySelectorAll('.rapor-paket')];
check(paket.length === 2 && paket.every(p => p.querySelectorAll('.rapor-halaman-atur').length === 1 && /B\. PRAKTIK/.test(p.textContent) && !/A\. NILAI AKADEMIK/.test(p.textContent)), 'Cetak Massal hanya Laporan Halaman 2: B sampai TTD untuk 2 siswa');
check(area().classList.contains('tanpa-logo-latar') && /Laporan Halaman 2/.test(doc.getElementById('print-status-text').textContent), 'Cetak Massal: tanpa logo, label halaman benar');
hal1.checked = true; hal1.dispatchEvent(new win.Event('change'));

// Laptop lain (sesi baru, cache kosong): pengaturan dimuat dari database, baris khusus tidak masuk daftar TP
const tpDb = srv.tp.slice();
const srv2 = buatServer([...tpDb, { id_tp: 'CETAK-x', mapel: '__erapor_atur_cetak_v1__', deskripsi_tp: JSON.stringify({ kelas: 'XII TKJ', halaman: { A: 1, B: 1, C: 1, D: 1, E: 1, T: 1 }, jumlah: 1, huruf: 'normal', logo: true, oleh: 'guru1', waktu: '2026-12-14T10:00:00Z' }) }]);
win.close();
({ win, doc, ev } = await buka(srv2, 'walasxii'));
ev(`localStorage.clear()`);
check(ev(`db.tpList.every(t => t.mapel !== '__erapor_atur_cetak_v1__') && db.tpList.length === 1`), 'Baris pengaturan cetak tidak masuk daftar TP mapel');
const cfg2 = ev(`JSON.stringify(aturCetakKelas('XII TKJ'))`);
check(/"B":2/.test(cfg2) && /"logo":false/.test(cfg2), `Laptop lain memakai pengaturan tersimpan; baris dari akun guru biasa diabaikan (${cfg2})`);
ev(`navigate('cetak-rapor')`); await sleep(30);
check(doc.querySelectorAll('#print-area .rapor-halaman-atur').length === 2 && doc.getElementById('print-area').classList.contains('tanpa-logo-latar'), 'Laptop lain: pratinjau langsung 2 halaman (A | B..TTD), tanpa logo');
check(ev(`JSON.stringify(aturCetakKelas('XI AKL'))`) === ev(`JSON.stringify(aturCetakBawaan())`), 'Kelas lain tetap bawaan');

// Kembalikan ke bawaan
ev(`toggleAturHalamanPanel()`); ev(`aturCetakKembalikanBawaan()`); await sleep(20);
check(!doc.querySelectorAll('#print-area .rapor-halaman-atur').length && !!doc.querySelector('#print-area .rapor-bagian-akhir') && !doc.getElementById('print-area').classList.contains('tanpa-logo-latar') && !doc.getElementById('atur-tombol-simpan').disabled, 'Kembalikan ke Bawaan: tata letak lama + logo, bisa disimpan');
check(!doc.body.querySelector('[aria-hidden="true"][style*="-10000px"]'), 'Wadah ukur sementara dibersihkan');
const catatan = doc.querySelector('[data-catatan-setelan-cetak]');
check(!!catatan && catatan.classList.contains('no-print') && !doc.getElementById('print-area').contains(catatan) && /A4/.test(catatan.textContent) && /Skala Default \(100\)/.test(catatan.textContent) && /Setelan lainnya/.test(catatan.textContent), 'Catatan setelan cetak Chrome (A4, Skala Default, Setelan lainnya) tampil di Cetak Rapor, tidak ikut tercetak');
console.log(ok ? 'SEMUA LULUS' : 'ADA YANG GAGAL');
process.exit(ok ? 0 : 1);
