// Uji: rapor 2 halaman (masukan Wakakur). Halaman 1 = A. Nilai Akademik + B. PKL, halaman 2 = C sampai tanda tangan.
// Bila A + B tidak muat, tabel nilai dirapatkan lalu hurufnya dikecilkan bertahap (paling kecil 10px).
// Bila tetap tidak muat, huruf normal dan C..tanda tangan boleh menyusul di bawahnya (tetap utuh).
// Jalankan: npm install jsdom@26 lalu node tests/rapor-dua-halaman.mjs index.html
import fs from 'node:fs';
const html = fs.readFileSync(process.argv[2], 'utf8');
const TKJ = 'Teknik Jaringan Komputer dan Telekomunikasi';
const users = [
  { username: 'walasx', password: 'x', nama: 'Wali XII', role: 'walas', ampu: 'Wali Kelas XII TKJ' },
];
const siswa = [
  { nis: '1401', nisn: '', nama: 'ANDI', kelas: 'XII TKJ', jurusan: TKJ, status: '' },
];
const walas = [
  { nis: '1401', sakit: 1, izin: 0, alpa: 0, ekskul_nama: '-', ekskul_ket: '-', ekskul_json: '' },
];
const db = { log: [], saveWalas: null };
function gas(body) {
  db.log.push(body.action);
  if (/walas/i.test(body.action || '') && body.items) db.saveWalas = body.items;
  switch (body.action) {
    case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: u, syncToken: 'tok' } : { status: 'error', message: 'x' }; }
    case 'getAll': return { status: 'ok', data: { users, siswa, tpList: [], nilai: [{ nis: '1401', mapel: 'Matematika', nilai_akhir: '80', tp_tercapai: 'TP1', tp_bimbingan: '', deskripsi: 'Baik' }], walas } };
    default: return { status: 'ok' };
  }
}
const { JSDOM, VirtualConsole } = await import('jsdom');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const vc = new VirtualConsole();
vc.on('jsdomError', e => { if (!/Could not load|Not implemented: (navigation|HTMLCanvas)/.test(e.message)) console.log('  jsdomError', e.message.slice(0, 200)); });
const dom = new JSDOM(html.replace(/<script src="[^"]*"[^>]*><\/script>/g, ''), {
  url: 'https://app.test/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(win) {
    win.lucide = { createIcons() {} };
    win.structuredClone = structuredClone;
    win.CSS = win.CSS || { escape: s => String(s).replace(/["\\]/g, '\\$&') };
    win.alert = () => {}; win.confirm = () => true; win.scrollTo = () => {}; win.print = () => {};
    if (!win.HTMLDialogElement.prototype.close) { win.HTMLDialogElement.prototype.close = function(){}; win.HTMLDialogElement.prototype.showModal = function(){}; }
    win.__tinggiNilai = 0;
    const asli = win.Element.prototype.getBoundingClientRect;
    win.Element.prototype.getBoundingClientRect = function () {
      if (this.style && this.style.height === '267mm') return { top: 0, bottom: 1009, height: 1009, width: 680 };
      if (this.classList.contains('rapor-sheet')) return { top: 0, bottom: 2000, height: 2000, width: 680 };
      if (this.classList.contains('rapor-bagian-pkl')) {
        // Tinggi A + B turun bila tabel dirapatkan (x0,9) dan hurufnya dikecilkan (sebanding ukuran huruf).
        const tabel = this.closest('.rapor-sheet').querySelector('.rapor-tabel-akademik');
        const huruf = parseFloat(tabel.style.fontSize) || 12;
        const bawah = win.__tinggiNilai * (huruf / 12) * (tabel.classList.contains('rapor-tabel-rapat') ? 0.9 : 1);
        return { top: bawah - 60, bottom: bawah, height: 60, width: 680 };
      }
      return asli.call(this);
    };
    win.fetch = async (url, opts = {}) => {
      const body = opts.method === 'POST' ? JSON.parse(opts.body) : { action: new URL(url).searchParams.get('action') };
      return { json: async () => structuredClone(gas(body)), ok: true };
    };
  }
});
await sleep(50);
const win = dom.window, doc = win.document, ev = code => win.eval(code);
doc.getElementById('login-user').value = 'walasx'; doc.getElementById('login-pass').value = 'x';
doc.getElementById('btn-login').click();
for (let i = 0; i < 100 && doc.getElementById('app-screen').classList.contains('hidden'); i++) await sleep(50);

let ok = true; const check = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) ok = false; };
const css = [...doc.querySelectorAll('style')].map(x => x.textContent).join('\n');
check(/\.rapor-bagian-pkl\s*\{\s*break-inside:\s*avoid;/.test(css), 'CSS cetak: B. PKL tidak terpotong');
check(/\.rapor-bagian-akhir\s*\{\s*break-before:\s*page;[\s\S]*?break-inside:\s*avoid;/.test(css), 'CSS cetak: C..tanda tangan mulai halaman baru dan tidak terpotong');
check(/\.rapor-bagian-akhir\.rapor-bagian-akhir-lanjut\s*\{\s*break-before:\s*auto;/.test(css), 'CSS cetak: C..tanda tangan boleh menyusul bila nilai bersambung');
check(/\.rapor-tabel-akademik\.rapor-tabel-rapat td\s*\{[^}]*line-height:\s*1\.25/.test(css), 'CSS: tabel rapat berlaku di layar dan cetak');

ev(`navigate('cetak-rapor')`); await sleep(50);
const cetak = (tinggi, halaman = null) => {
  win.__tinggiNilai = tinggi;
  ev(`isiPratinjauRapor([db.siswa.find(s => s.nis === '1401')], false, ${JSON.stringify(halaman)})`);
  const sheet = [...doc.querySelectorAll('#print-area .rapor-sheet')].pop();
  const tabel = sheet.querySelector('.rapor-tabel-akademik');
  const akhir = sheet.querySelector('.rapor-bagian-akhir');
  const pkl = sheet.querySelector('.rapor-bagian-pkl');
  return {
    huruf: tabel ? (tabel.style.fontSize || '12px') : null,
    rapat: tabel ? tabel.classList.contains('rapor-tabel-rapat') : null,
    lanjut: akhir ? akhir.classList.contains('rapor-bagian-akhir-lanjut') : null,
    awal: akhir ? akhir.classList.contains('rapor-bagian-akhir-awal') : null,
    pkl: pkl ? pkl.textContent : '',
    akhir: akhir ? akhir.textContent : '',
    pklSebelumAkhir: !!(pkl && akhir && (pkl.compareDocumentPosition(akhir) & 4)),
  };
};
let r = cetak(500);
check(/B\. PRAKTIK KERJA LAPANGAN/.test(r.pkl) && !/C\. EKSTRAKURIKULER/.test(r.pkl), 'B. PKL ada di bagian halaman 1 (bersama nilai)');
check(/C\. EKSTRAKURIKULER/.test(r.akhir) && /E\. CATATAN WALI KELAS/.test(r.akhir) && !/B\. PRAKTIK/.test(r.akhir), 'C sampai E ada di bagian halaman 2');
check(r.pklSebelumAkhir, 'Urutan: B sebelum C');
check(r.huruf === '12px' && !r.rapat && !r.lanjut, 'A + B muat: ukuran normal, C..E tetap mulai halaman 2');
r = cetak(1050);
check(r.rapat && r.huruf === '12px' && !r.lanjut, 'Sedikit lewat: baris dirapatkan dulu, huruf tetap 12px');
r = cetak(1250);
check(r.rapat && r.huruf === '10px' && !r.lanjut, 'Lebih panjang: huruf dikecilkan sampai muat (10px)');
r = cetak(2000);
check(!r.rapat && r.huruf === '12px' && r.lanjut, 'Tidak muat walau 10px: huruf normal, C..E boleh menyusul');
r = cetak(500);
check(r.huruf === '12px' && !r.rapat && !r.lanjut, 'Pratinjau ulang mengembalikan ukuran normal');
r = cetak(500, { sampul: false, biodata: false, nilai: false, akhir: true });
check(r.pkl === '' && r.awal && /C\. EKSTRAKURIKULER/.test(r.akhir), 'Cetak massal "C sampai Tanda Tangan" saja: tanpa PKL, langsung di awal lembar');
r = cetak(500, { sampul: false, biodata: false, nilai: true, akhir: false });
check(/B\. PRAKTIK/.test(r.pkl) && r.akhir === '', 'Cetak massal "A dan B" saja: nilai + PKL tanpa C..E');
check(ev(`labelBagianTerpilih('XII TKJ', null)`).includes('A. Nilai Akademik dan B. PKL + C sampai Tanda Tangan'), 'Label pilihan cetak massal mengikuti pembagian halaman baru');
check(!doc.body.querySelector('[aria-hidden="true"][style*="-10000px"]'), 'Wadah ukur sementara dibersihkan');
console.log(ok ? 'SEMUA LULUS' : 'ADA YANG GAGAL');
process.exit(ok ? 0 : 1);
