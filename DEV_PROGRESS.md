# Progres e-Rapor SMK

## Gabungkan Nilai 2 Guru

- Fitur tersedia di **Nilai Akademik & TP → Impor Nilai melalui Excel → Gabungkan Nilai 2 Guru** untuk admin dan guru yang mengampu kelas serta mapel pilihan. Wali kelas dapat menggunakannya melalui ampuan mengajar.
- Aplikasi mencocokkan NIS, memvalidasi kelas dan mapel, menandai nilai kosong, NIS duplikat, nilai di luar skala, dan siswa yang hanya muncul di salah satu file.
- Bobot awal 50:50. Pratinjau menampilkan nilai kedua guru, komponen gabungan, nilai akhir, dan catatan. Komponen yang tersedia pada satu file memakai nilai guru tersebut. Kolom yang tersedia pada kedua file memerlukan dua nilai.
- **Terapkan Nilai** mengisi draf di tabel. **Simpan Nilai** memakai alur pengiriman yang sudah ada. Hasil bisa diunduh sebagai Excel.

## File dan hasil pengujian

- `index.html` memuat antarmuka, validasi, kalkulasi, draf, dan ekspor. Di workspace, `apps-script/RuangKerja.gs` juga memvalidasi struktur draf komponen untuk integrasi Apps Script baru.
- Kedua contoh X TKJ diuji melalui browser. Salinan file kedua diberi NIS, kelas, dan mapel dari kecocokan nama tepat yang disetujui. Pemetaan TP file kedua hanya ke TP2. Pada bobot 50:50, 24 siswa cocok dan menghasilkan 72 nilai komponen. Sebanyak 22 siswa memenuhi KKM 70.
- Uji meliputi urutan berbeda, nilai kosong, nol, duplikat, NIS asing, bobot, perbedaan kelas atau mapel, pembatasan ampuan, batal, unduhan, draf sesudah muat ulang, tampilan HP, dan pengiriman sebagian ke server simulasi. Uji regresi mencakup impor Excel, nilai akhir langsung, remedial, dan progres rapor.
- Uji progres lama mengharapkan label konfirmasi untuk pengampu khusus. Ekspektasi tersebut sudah berbeda pada versi rilis sebelumnya. Setelah memakai perilaku rilis sebagai acuan, pengujian progres lulus sebelum dan setelah perubahan.

## Rilis dan tindak lanjut

- Commit web sebelum fitur ini adalah `dc6d433`. Gunakan `git log --oneline -- index.html DEV_PROGRESS.md` untuk melihat commit penggabungan terbaru.
- Pengujian penyimpanan dilakukan dengan server simulasi. Pengiriman nilai siswa di produksi memerlukan peninjauan dan tindakan **Simpan Nilai** oleh pengguna.
- Apps Script lama mendukung pengiriman nilai resmi melalui alur yang ada. Draf lintas perangkat dan validasi draf di server mengikuti aktivasi Apps Script baru yang masih tertunda.

## TTD Kepala Sekolah Bersama

- TTD kepala sekolah yang diunggah atau digores admin di **Cetak Rapor → Tanda Tangan Digital** disimpan ke tab TP sebagai baris khusus (`__erapor_ttd_kepsek_v1__`) melalui aksi `addTP` yang sudah ada, sehingga tidak perlu deploy Apps Script baru.
- Saat login atau **Muat Ulang Nilai**, semua akun memakai baris terbaru dari akun admin. Baris dari akun lain diabaikan. Hapus TTD menyimpan baris kosong.
- Gambar diperkecil otomatis agar muat dalam satu sel (maks. 45.000 karakter). Bila server gagal, TTD menunggu di browser admin dan dikirim ulang otomatis.
- Uji: `node tests/ttd-kepsek-bersama.mjs index.html`.

## Mapel yang Tidak Diajarkan per Kelas

- `MAPEL_TIDAK_DIAJARKAN_PER_KELAS` di `index.html` menyaring mapel bawaan per kelas. Saat ini XI TKJ tidak memakai Sejarah, Konsentrasi Keahlian TKJ, Koding dan Kecerdasan Artifisial, serta Spreadsheet / Pengolah Angka, dan X TKJ tidak memakai Keamanan Jaringan karena hanya punya satu mapel kejuruan TKJ, Dasar-Dasar Teknik Jaringan Komputer dan Telekomunikasi (keputusan admin 13 Des 2026). Keamanan Jaringan tetap ada di XI dan XII TKJ.
- Berlaku untuk input nilai, Progres Rapor, Nilai Belum Diisi & Pengingat, Atur Guru Pengampu, Leger, dan Cetak Rapor. Pengaturan Kelola Mapel lokal tidak bisa memunculkannya lagi. Nilai lama di Sheets tidak dihapus.
- Uji: `node tests/mapel-tidak-diajarkan.mjs index.html`.

## Catatan Wali Kelas Otomatis

- Menu **Absensi, Ekskul & PKL** punya tombol **Buat Catatan Otomatis**. Satu klik menyusun catatan seluruh siswa kelas terpilih tanpa layanan AI luar (aturan + templat di `TEMPLAT_CATATAN`).
- Bahan: nilai akhir tersimpan (rata-rata, mapel terkuat, mapel di bawah KKM; KKM dari pengaturan penilaian bersama, lalu KKTP, lalu batas minimum Rentang Nilai), sakit/izin/tanpa keterangan, ekskul + predikat (Sangat Baik/A, Baik/B/aktif, Cukup/C, Kurang/D), dan mitra PKL. Mapel PKL tidak dihitung dalam rata-rata.
- Variasi: tiap bagian kalimat dipilih dari beberapa templat; yang paling jarang dipakai di kelas itu didahulukan (urutan acak tetap per NIS + putaran), urutan kalimat kehadiran/kegiatan diselang-seling. Panjang maks. 520 karakter.
- Pilihan **Isi yang masih kosong saja** (kosong, "-", atau kalimat bawaan aplikasi) atau **Timpa semua** (perlu konfirmasi, juga untuk variasi lain). Tiap siswa punya tautan **Buat otomatis / Buat ulang otomatis**. Hasil ditandai ungu dan baru tersimpan setelah **Simpan Data Wali Kelas**.
- Uji: `node tests/catatan-walas-otomatis.mjs index.html`.

## Atur Halaman Cetak Rapor

- Tombol **Atur Halaman Cetak** di menu Cetak Rapor membuka panel per kelas: pilihan cepat **Bawaan** (A + B halaman 1, C sampai TTD halaman 2), **Nilai sendiri** (A halaman 1, B sampai TTD halaman 2), **Satu halaman**, atau atur sendiri (jumlah halaman 1-4, halaman untuk A, B, C, D, E, Tanda Tangan). Juga ukuran huruf tabel nilai (Otomatis dikecilkan sampai 10px / Normal) dan logo latar sekolah (pakai / tidak).
- Tata letak bawaan dengan huruf Otomatis memakai jalur cetak lama tanpa perubahan. Tata letak lain memakai `.rapor-halaman-atur` (lembar baru per halaman) dan `.rapor-blok-atur` (C, D, E, TTD tidak terpotong). Bila satu halaman tidak muat, isinya berlanjut tanpa terpotong, halaman berikutnya menyusul di bawahnya, dan muncul peringatan di atas pratinjau (`#peringatan-tata-letak`).
- Pengaturan disimpan per kelas ke tab TP (`__erapor_atur_cetak_v1__`, aksi `addTP`) oleh admin atau wali kelas itu; baris terbaru berlaku di semua laptop, juga disimpan sebagai cache browser. Perubahan yang belum disimpan hanya berlaku di sesi itu.
- Cetak Massal mengikuti pengaturan: tata letak bawaan tetap "A dan B" / "C sampai Tanda Tangan", tata letak lain memakai "Laporan Halaman 1, 2, ...".
- Uji: `node tests/atur-halaman-cetak.mjs index.html`.

## Logo latar per halaman di pratinjau (14 Des 2026)
- Masukan Wakakur: logo latar tidak di tengah dan terbelah di dua halaman. Sebab: di pratinjau layar logo dipasang sekali
  (`.rapor-sheet::before`) di tengah satu lembar layar yang berisi dua halaman cetak, jadi logo jatuh di batas halaman 1 dan 2.
- `pasangLogoLatarPratinjau()` (dipanggil di akhir `aturPemisahBagianAkhirRapor`, saat gambar TTD selesai dimuat, dan saat ukuran
  jendela berubah) membuat pratinjau seperti kertas: setiap halaman cetak diberi tinggi satu halaman A4 (isi 180 x 267 mm,
  diskalakan ke lebar isi lembar layar), garis "Halaman 2" untuk tata letak bawaan, dan satu `.rapor-logo-layar` di tengah setiap halaman.
  Semua tambahan `no-print`; tinggi lembar memakai variabel `--rapor-tinggi-layar` di `@media screen` saja.
- Cetak tidak berubah: `#watermark-rapor` (position: fixed) tetap diulang Chrome di tengah setiap halaman.

## Catatan setelan cetak Chrome di Cetak Rapor (15 Des 2026)
- Bu Marry (Wakakur) mencetak halaman C sampai TTD sangat kecil di satu pita atas kertas A4. Penyebab: Skala di jendela cetak Chrome laptopnya kecil (Chrome mengingat setelan terakhir). Uji Chrome: skala 30% sama dengan foto; skala default normal. Aplikasi tidak salah.
- Ditambahkan kotak catatan (no-print, di luar #print-area) di bawah tombol Cetak: kertas A4, halaman per lembar 1, margin Default, Skala Default (100), lewat Setelan lainnya; periksa Skala bila cetakan kecil.
- Uji: tests/atur-halaman-cetak.mjs +1 cek (39 lulus); 15 file uji lulus. Cetak PDF XII MPLB tetap 2 halaman, catatan tidak ikut tercetak.

## Konsentrasi Keahlian gabungan XII TKJ (15 Des 2026)
- Permintaan guru XII TKJ: mapel Pak Dharma (Administrasi Infrastruktur Jaringan) dan Pak Sidiq (Administrasi Sistem Jaringan) digabung dengan Konsentrasi Keahlian TKJ jadi satu mapel di rapor. Cara hitung dipilih admin: rata-rata 3 nilai, bobot sama.
- Aturan ada di `MAPEL_GABUNGAN_RAPOR_PER_KELAS` (mapel tujuan + mapel sumber dan bobot). `nilaiRaporSiswa` memberi nilai gabungan untuk mapel tujuan dan menyembunyikan mapel sumber lain, jadi rapor, Cetak Massal, leger, jumlah/peringkat dan catatan otomatis ikut.
- NA gabungan = rata-rata berbobot NA sumber, dibulatkan; baru muncul bila semua sumber terisi. Deskripsi: bagian "Menunjukkan penguasaan yang baik dalam ..." dan "Perlu pendampingan lebih lanjut dalam ..." dari tiap sumber disatukan.
- Input nilai, Progres, Nilai Belum Diisi dan Atur Guru Pengampu tetap per mapel sumber; halaman input menampilkan catatan bahwa mapel ini digabung di rapor. Nilai di Sheets tidak diubah.
- Uji: `node tests/gabung-konsentrasi-xii-tkj.mjs index.html`.

## Akun Guru tersimpan ke Google Sheets (15 Des 2026)
- Kasus: Akun Guru menampilkan walas XII TKJ "Reweni, S.Pd", rapor mencetak "Reweni". Sebab: (1) daftar Akun Guru memakai `namaTampilGuru` (peta `NAMA_LENGKAP_GURU`, gelar hanya di tampilan) sedangkan cetak rapor memakai nama di Sheets; (2) Edit akun menyimpan dulu ke localStorage (`erapor_smk_edited_users_v1`), lalu `updateUser`, cadangan `addUser` dan galat ditelan; selalu muncul "berhasil", dan salinan lokal menimpa data Sheets setiap muat.
- Sekarang: Simpan Perubahan mengirim `updateUser` (cadangan `addUser` hanya bila username tidak berubah), lalu memuat ulang dari Sheets dan membandingkan baris akun (nama, role, ampu; password bila dikirim server). Hasil: "Tersimpan ke Google Sheets" + nama di database, atau "BELUM tersimpan" + alasannya (nama di Sheets, baris ganda, pesan server), modal tetap terbuka.
- Hapus akun juga dicek ulang ke Sheets; gagal tidak lagi disembunyikan di browser.
- Data akun saat muat dari Sheets tidak lagi ditimpa salinan lokal; kunci edit/hapus lokal dihapus dan tidak lagi disalin dari kunci lama bersama SMP. Mode tanpa Apps Script tetap menyimpan di browser.
- Daftar Akun Guru menampilkan nama dari Sheets; bila menu lain menampilkan nama bergelar dari `NAMA_LENGKAP_GURU`, muncul catatan kuning "Gelar ini belum ada di database".
- Uji: `node tests/akun-guru-sheets.mjs index.html` (node:vm, tanpa jsdom).

## PKL Dikosongkan Tersimpan Utuh

- Menu **Absensi, Ekskul & PKL** kini menampilkan keempat kolom PKL (Mitra, Lokasi, Lamanya, Keterangan) dan tombol **Kosongkan PKL**. Sebelumnya hanya Mitra dan Keterangan yang tampil, sehingga Lokasi dan Lamanya lama ikut tersimpan lagi (kasus Apriyanto XII TKJ: "Pemangkat", "6 Bulan" dari data contoh bawaan).
- Kolom kosong disimpan sebagai "-" (konvensi tab Walas). Rapor mencetak PKL hanya bila Mitra terisi; tanpa Mitra, baris PKL dicetak strip semua.
- Uji: `node tests/pkl-kosong-tersimpan.mjs index.html`.

## Data rapor per semester (17 Des 2026)
- Masalah: tab Nilai (nis+mapel) dan Walas (nis) tidak punya kolom semester, jadi Semester Genap akan menimpa Ganjil.
- Cara: tanpa ubah Apps Script dan tanpa kolom baru. Baris lama (NIS polos) = Semester Ganjil 2026/2027 (`SEMESTER_DASAR`). Semester lain disimpan di tab yang sama dengan NIS bertanda, misalnya `1267@2026/2027 Genap` (`nisSimpanSemester`). Karena Apps Script mencocokkan baris dengan NIS (+ mapel), baris Ganjil tidak pernah tersentuh.
- Muat: `barisSemesterAktif` hanya mengambil baris semester yang dipilih saat login dan membuang penandanya. Simpan: `itemSemesterAktif` untuk saveNilai dan saveWalas.
- Per semester: nilai, absensi, ekskul, PKL, catatan wali kelas, pengaturan bersama TP/KKM (sudah berkunci semester), ruang kerja, pengaturan TP/KKM lokal guru, cadangan komponen nilai di browser.
- Bersama untuk semua semester: akun guru, data siswa, TTD kepala sekolah, logo, Atur Guru Pengampu, Atur Halaman Cetak, pustaka TP, biodata, Rentang Nilai.
- Tampilan: tombol "Ganti" di samping penanda semester (kembali ke login dengan semester lain terpilih) dan pita kuning saat membuka semester selain Ganjil 2026/2027. Pindah semester mengosongkan data semester lain meski Sheets gagal dimuat.
- Uji: `node tests/semester-terpisah.mjs index.html`. Data Nilai+TP asli 17 Des (212 siswa aktif): HTML rapor Ganjil sama persis antara main dan cabang ini.
- Belum diuji dengan Apps Script asli: bila server menolak NIS yang tidak ada di tab Siswa, simpan Genap akan gagal (Ganjil tetap aman).

## Riwayat & Unduh Database per Semester (20 Des 2026)
- Menu baru **Riwayat & Unduh Database** (wali kelas dan admin). Tabel per semester: jumlah nilai tersimpan, data wali kelas, status arsip daftar kelas, tombol **Unduh Excel**; tombol **Unduh Semua Semester** membuat satu file dengan kolom Semester.
- Data diambil segar lewat `getAll` (semua semester sudah ada di tab Nilai/Walas, NIS bertanda dari PR #31). Tidak ada perubahan Apps Script dan unduhan tidak menulis apa pun ke Sheets.
- Isi file: Info, Siswa, Leger (nilai akhir per mapel tersimpan), Nilai (lengkap dengan TP dan deskripsi), Absensi Ekskul PKL, Pengaturan TP KKM semester itu. Admin juga mendapat Pustaka TP (tanpa baris khusus `__erapor_*`) dan Akun Guru **tanpa password**.
- Cakupan: wali kelas hanya siswa yang sekarang ada di kelas binaannya (`getKelasBinaan`); admin seluruh database.
- **Arsip daftar kelas**: tab Siswa dipakai bersama semua semester dan akan berganti di tahun ajaran baru. Admin menekan **Simpan Arsip <semester aktif>**; NIS, NISN, nama, kelas, jurusan siswa aktif disimpan ke tab TP (`__erapor_arsip_semester_v1__`, aksi `addTP`), dipecah per ~40.000 karakter bila perlu. Hanya arsip dari akun admin yang dipakai; arsip terbaru yang lengkap berlaku. Unduhan semester lama memakai kelas dari arsip; tanpa arsip memakai kelas di data siswa sekarang (tertulis di lembar Info).
- Pilihan semester di layar login bertambah otomatis tiap tahun ajaran (mulai Juli), dari 2026/2027. Ganjil 2026/2027 tetap pilihan bawaan.
- Uji: `node tests/riwayat-database.mjs index.html` (perlu jsdom@26 dan xlsx).

## Perbaikan: file Excel Riwayat terbuka di bawah data (21 Des 2026)
- Laporan admin: di aplikasi penampil Excel HP, tab Leger file semua semester langsung mulai baris 218 (baris pertama sesudah data) dan tidak bisa digulir ke baris 1.
- Penyebab: SheetJS versi gratis tidak menulis posisi layar awal, sel aktif, tinggi baris bawaan, maupun bookViews. Excel/LibreOffice memakai bawaan sendiri, tetapi sebagian penampil di HP menebak dan membuka lembar di bawah data.
- Perbaikan (`rapikanTampilanXlsx`, `tulisExcelRiwayat`): file disusun ulang lewat XLSX.CFB, tiap lembar diberi sheetView topLeftCell A1 + selection A1 (lembar Info tabSelected), sheetFormatPr defaultRowHeight 15, bookViews activeTab 0, shared strings, dan tinggi baris 15 pt eksplisit. Unduhan lewat Blob; bila perapian gagal, kembali ke `XLSX.writeFile` biasa.
- Uji: `tests/riwayat-database.mjs` bagian 8 (216 siswa, 5 file admin/wali kelas, semua tab dicek XML-nya) dan bagian 9 (cadangan).
