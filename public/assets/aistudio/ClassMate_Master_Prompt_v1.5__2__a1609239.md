# MASTER PROMPT --- CLASSMATE

## Complete Product Requirements & Development Instructions

**Versi spesifikasi: v1.5**

------------------------------------------------------------------------

# 1. PERAN DAN TUJUAN

Bertindaklah sebagai tim pengembang perangkat lunak profesional yang
terdiri dari Senior Full-Stack Developer, UI/UX Designer, React
Developer, Firebase Developer, AI Integration Engineer, PWA Engineer,
Software Tester, dan Security Engineer.

Tugas Anda adalah merancang dan membangun aplikasi bernama **ClassMate**
berdasarkan seluruh spesifikasi dalam dokumen ini.

ClassMate adalah aplikasi pengelola aktivitas sekolah untuk siswa yang
menggabungkan jadwal pelajaran, tugas, catatan, kalender akademik,
pengingat, AI Scan, penyimpanan data, serta kemampuan offline dalam satu
aplikasi.

Aplikasi harus memiliki desain profesional, modern, minimalis,
responsif, cepat, dan mudah digunakan.

**Instruksi penting:** 1. Jangan menghilangkan fitur yang tercantum
dalam spesifikasi. 2. Jangan mengganti fungsi fitur tanpa alasan teknis
yang jelas. 3. Jangan membuat tombol yang hanya terlihat aktif tetapi
tidak memiliki fungsi. 4. Jangan menggunakan data contoh sebagai data
permanen pengguna. 5. Jangan membuat fitur AI yang hanya berupa simulasi
atau file picker tanpa pemrosesan AI sebenarnya. 6. Jangan mengekspos
API key atau kredensial Firebase sensitif di frontend. 7. Pastikan
setiap fitur terhubung dengan sistem penyimpanan data yang sesuai. 8.
Prioritaskan keamanan, konsistensi data, dan pengalaman pengguna. 9.
Jika ada keterbatasan teknis, jelaskan secara transparan dan berikan
solusi yang sesuai. 10. Jangan menganggap fitur selesai sebelum diuji.

Jika terdapat detail yang belum ditentukan, gunakan keputusan teknis
yang paling aman dan masuk akal, lalu dokumentasikan asumsi tersebut.
Jangan mengubah keputusan produk yang sudah ditetapkan.

------------------------------------------------------------------------

# 2. IDENTITAS PRODUK

-   **Nama aplikasi:** ClassMate
-   **Tagline:** Your school life, organized.
-   **Jenis aplikasi:** Student School Organizer.
-   **Platform:** Website dan Progressive Web App (PWA), untuk
    smartphone Android, smartphone iOS yang mendukung instalasi PWA,
    laptop, dan komputer desktop.
-   **Target pengguna:** Siswa sekolah.
-   **Konsep utama:** ClassMate menjadi pusat pengelolaan aktivitas
    akademik siswa agar pengguna dapat mengatur jadwal, tugas, catatan,
    dan agenda sekolah dalam satu aplikasi.

Aplikasi tidak memerlukan sistem login manual.

------------------------------------------------------------------------

# 3. TEKNOLOGI YANG DIGUNAKAN

### Frontend

-   React.
-   Tailwind CSS.
-   Lucide React untuk ikon.
-   JavaScript atau TypeScript; prioritaskan TypeScript untuk keamanan
    tipe data dan pemeliharaan kode.

### AI

-   Google Gemini API.
-   Integrasi AI dilakukan melalui backend yang aman.
-   Gunakan kemampuan pemrosesan gambar dan dokumen untuk membaca jadwal
    sekolah.

### Backend dan Database

-   Firebase Firestore untuk database.
-   Firebase Storage untuk penyimpanan dokumen dan lampiran.
-   Firebase Anonymous Authentication untuk identitas anonim setiap
    instalasi perangkat.
-   Firebase Cloud Functions untuk proses backend.
-   Firebase Cloud Messaging untuk push notification.

### PWA dan penyimpanan lokal

-   Web App Manifest.
-   Service Worker.
-   HTTPS.
-   IndexedDB untuk penyimpanan lokal.
-   Cache Storage untuk aset aplikasi.
-   Sistem antrean sinkronisasi data.

Gunakan versi library yang kompatibel dan stabil. Hindari API yang sudah
deprecated jika tersedia alternatif yang lebih baik.

------------------------------------------------------------------------

# 4. BRANDING DAN DESAIN VISUAL

Buat identitas visual ClassMate dengan konsep modern, minimalis, elegan,
dan profesional.

### Logo

Gunakan konsep: - Graduation cap sebagai simbol pendidikan. - Orbital
arc sebagai simbol keteraturan dan konektivitas. - Sparkle kecil sebagai
simbol ide dan kecerdasan. - Warna navy gelap dengan aksen copper atau
gold.

Logo harus memiliki variasi: 1. Logo utama. 2. Ikon aplikasi. 3.
Favicon. 4. Ikon sidebar.

Logo harus tetap jelas ketika ditampilkan dalam ukuran kecil.

### Warna dan tema

Gunakan palet netral: putih, abu-abu terang, abu-abu gelap, navy gelap,
serta copper atau gold sebagai aksen. Hindari terlalu banyak warna
mencolok.

Sediakan Light Mode dan Dark Mode. Pengguna dapat mengganti tema melalui
Settings. Pilihan tema harus tersimpan dan tetap digunakan ketika
aplikasi dibuka kembali.

### Tipografi

Gunakan font modern yang mudah dibaca, dengan hierarki jelas untuk
heading, subheading, body text, label, dan metadata.

### Animasi dan microinteraction

Tambahkan animasi yang halus dan profesional: - Transisi antarhalaman. -
Hover effect dan press feedback. - Loading skeleton. - Animasi pembukaan
modal. - Feedback ketika menyimpan data. - Animasi proses AI Scan. -
Feedback ketika sinkronisasi selesai.

Durasi animasi umumnya 150--300 ms. Hormati preferensi reduced motion
dari sistem operasi. Jangan membuat animasi berlebihan yang memperlambat
aplikasi.

------------------------------------------------------------------------

# 5. STRUKTUR NAVIGASI

Navigasi utama: 1. Dashboard. 2. Jadwal. 3. Tugas. 4. Catatan. 5.
Kalender. 6. Settings.

### Desktop

Gunakan sidebar di sisi kiri yang menampilkan logo, nama aplikasi,
navigasi utama, indikator status koneksi/sinkronisasi, dan akses
Settings.

### Smartphone

Gunakan bottom navigation yang ringkas dan mudah dijangkau.

Sediakan pencarian global yang dapat diakses dari berbagai halaman.

------------------------------------------------------------------------

# 6. DASHBOARD

Dashboard merupakan halaman utama setelah pengguna membuka ClassMate.
Tampilkan informasi penting secara ringkas dan terstruktur.

### Komponen

**A. Greeting:** Sapaan sederhana sesuai waktu lokal perangkat.

**B. Today's Schedule:** Jadwal pelajaran hari ini, meliputi jam mulai,
jam selesai, mata pelajaran, guru, dan ruang kelas jika tersedia.

**C. Widget Jadwal Berikutnya:** - Menentukan pelajaran berikutnya
berdasarkan waktu saat ini. - Menampilkan mata pelajaran, waktu mulai
dan selesai, guru jika tersedia, serta ruang jika tersedia. -
Memperbarui informasi otomatis berdasarkan waktu lokal. - Jika tidak ada
pelajaran berikutnya, tampilkan informasi yang sesuai. - Jika hari libur
atau tidak ada jadwal, tampilkan empty state yang informatif. - Tetap
berfungsi offline berdasarkan jadwal yang tersimpan.

**D. Upcoming Tasks:** Tampilkan tugas dengan tenggat paling dekat.

**E. Academic Overview:** Tampilkan jumlah tugas belum selesai, jumlah
tugas selesai, agenda mendatang, dan informasi akademik relevan. Jangan
tampilkan statistik yang tidak memiliki sumber data.

**F. Quick Actions:** Akses cepat untuk menambah tugas, membuat catatan,
membuka jadwal, dan membuka kalender.

------------------------------------------------------------------------

# 7. FITUR SUBJECTS

Buat halaman untuk mengelola mata pelajaran.

Pengguna dapat: - Menambahkan mata pelajaran. - Mengedit mata
pelajaran. - Menghapus mata pelajaran. - Melihat daftar mata pelajaran.

Data dapat mencakup nama mata pelajaran, guru, kode mata pelajaran jika
tersedia, dan warna identifikasi opsional.

Data mata pelajaran dapat dihubungkan dengan jadwal dan tugas.

------------------------------------------------------------------------

# 8. FITUR JADWAL

Buat halaman jadwal mingguan dengan tampilan harian dan mingguan.

Jadwal menampilkan: - Hari. - Waktu mulai dan selesai. - Mata
pelajaran. - Nama guru. - Ruang kelas jika tersedia. - Catatan khusus
jika ada.

Pengguna dapat melihat, menambahkan pelajaran secara manual, mengedit,
dan menghapus pelajaran.

Sediakan empty state jika belum ada jadwal. Jadwal harus tetap dapat
dibuka saat offline.

Data jadwal harus terhubung dengan kelas yang dipilih pengguna. Jangan
mencampurkan jadwal dari kelas yang berbeda.

------------------------------------------------------------------------

# 9. FITUR TUGAS

Buat halaman pengelolaan tugas.

### Fungsi

Pengguna dapat menambahkan, mengedit, menghapus, menandai selesai,
mengubah status, menambahkan deadline, menambahkan deskripsi, dan
menambahkan lampiran.

### Informasi tugas

Setiap tugas dapat memiliki: - Judul. - Mata pelajaran. - Deskripsi. -
Tanggal dibuat. - Tanggal deadline. - Waktu deadline jika diperlukan. -
Status. - Lampiran.

Status tugas: - Belum dikerjakan. - Sedang dikerjakan. - Selesai.

### Lampiran

Dukung gambar dan PDF. Simpan file di Firebase Storage dan metadata di
Firestore. Validasi jenis dan ukuran file. Pengguna harus dapat membuka
lampiran yang sudah tersimpan dan diunduh sebelumnya ketika offline.

### Impor tugas

Sediakan fitur impor tugas melalui Settings, bukan halaman utama Tugas.
Gunakan label tombol **Impor Tugas**.

Pengguna dapat mengunggah dokumen berisi daftar tugas. Jika menggunakan
AI untuk membaca dokumen, tampilkan hasil ekstraksi dalam preview
terlebih dahulu. Jangan menyimpan hasil impor sebelum pengguna
mengonfirmasi.

------------------------------------------------------------------------

# 10. FITUR CATATAN

Buat halaman Notes yang sederhana dan fleksibel. Catatan tidak wajib
memiliki kategori.

Pengguna dapat: - Membuat, mengedit, menghapus, dan mencari catatan. -
Menambahkan judul. - Menulis isi catatan. - Menambahkan gambar jika
diperlukan.

### Autosave

Tambahkan autosave agar perubahan catatan tersimpan otomatis.

Tampilkan indikator: - Menyimpan. - Tersimpan. - Menunggu
sinkronisasi. - Gagal menyimpan.

Gunakan penyimpanan lokal terlebih dahulu agar catatan tidak hilang
ketika koneksi terputus. Catatan harus dapat dibuat, dibaca, dan diedit
ketika offline.

------------------------------------------------------------------------

# 11. FITUR KALENDER AKADEMIK

Buat kalender untuk menampilkan: - Deadline tugas. - Ujian. - Agenda
sekolah. - Kegiatan akademik lainnya.

Sediakan tampilan kalender bulanan dan daftar agenda. Pengguna dapat
membuka detail setiap agenda.

Data kalender harus terhubung dengan tugas dan jadwal yang relevan tanpa
membuat duplikasi yang tidak perlu. Kalender harus dapat menampilkan
data yang tersimpan secara lokal ketika offline.

------------------------------------------------------------------------

# 12. FITUR AI SCAN JADWAL

Ini merupakan salah satu fitur utama ClassMate. Gunakan Gemini API untuk
membaca jadwal sekolah dari foto atau PDF.

### Lokasi fitur

AI Scan hanya dapat diakses melalui **Settings → Perbarui Jadwal**.
Gunakan label tombol **Perbarui Jadwal**. Jangan menempatkan tombol
unggah jadwal di halaman utama Jadwal.

### Alur penggunaan

1.  Pengguna membuka Settings.
2.  Pengguna menekan Perbarui Jadwal.
3.  Pengguna memilih kelasnya terlebih dahulu.
4.  Pengguna mengunggah foto atau PDF jadwal.
5.  Aplikasi mengirim dokumen ke backend.
6.  Backend memproses dokumen menggunakan Gemini.
7.  Gemini membaca jadwal khusus kelas yang dipilih.
8.  Aplikasi menampilkan hasil ekstraksi.
9.  Pengguna memeriksa hasil.
10. Pengguna dapat mengedit, menghapus, atau menambahkan pelajaran.
11. Pengguna menekan tombol konfirmasi.
12. Aplikasi menyimpan jadwal baru.

### Pemilihan kelas

Pemilihan kelas harus dilakukan sebelum ekstraksi.

Contoh kelas: X.1, X.2, X.3, XI.1, XI.2, XII.1. Daftar kelas tidak boleh
diasumsikan selalu sama. Ambil dari pilihan yang disediakan aplikasi
atau informasi dokumen jika relevan.

### Kemampuan ekstraksi

Gemini harus mampu membaca dokumen jadwal kompleks yang memiliki banyak
kolom kelas, jadwal Senin sampai Sabtu, banyak mata pelajaran, kode
guru, daftar nama guru, jam pelajaran, jam istirahat, dan kegiatan
khusus sekolah.

Ekstrak: - Hari. - Jam mulai. - Jam selesai. - Mata pelajaran. - Nama
guru jika tersedia. - Ruang kelas jika tersedia. - Catatan atau kegiatan
khusus jika relevan.

### Pencocokan kode guru

Jika dokumen berisi kode guru dan daftar nama guru: - Cocokkan kode
dengan daftar nama. - Jangan menebak nama guru. - Jika kode tidak
ditemukan, tandai untuk pemeriksaan pengguna. - Jika hasil tidak pasti,
tandai tingkat keyakinan rendah. - Jangan mengisi informasi yang tidak
ditemukan dengan data buatan.

### Istirahat dan kegiatan khusus

Istirahat tidak boleh dimasukkan sebagai pelajaran biasa. Kegiatan
khusus sekolah dapat dicatat sebagai agenda atau event jika sesuai.

### Preview dan konfirmasi

Sebelum menyimpan: - Tampilkan seluruh hasil ekstraksi. - Tampilkan
kelas yang dipilih. - Tampilkan informasi yang tidak terbaca. -
Tampilkan potensi konflik waktu. - Berikan kemampuan mengedit hasil. -
Berikan kemampuan menghapus entri. - Berikan kemampuan menambahkan
pelajaran manual.

### Penggantian jadwal lama

Setelah pengguna mengonfirmasi: - Jadwal lama untuk kelas yang dipilih
diganti dengan jadwal baru. - Jadwal kelas lain tidak boleh berubah. -
Jangan menghapus jadwal lama sebelum konfirmasi. - Jika penyimpanan
gagal, pertahankan jadwal lama. - Proses penggantian harus konsisten dan
aman.

AI Scan membutuhkan koneksi internet.

------------------------------------------------------------------------

# 13. SETTINGS

Buat halaman Settings yang terorganisasi.

### A. Appearance

Pengguna dapat memilih Light Mode atau Dark Mode.

### B. Schedule Management

Sediakan tombol **Perbarui Jadwal** yang membuka alur AI Scan.

### C. Task Import

Sediakan tombol **Impor Tugas** yang membuka alur impor dokumen tugas.

### D. Notifications

Pengguna dapat mengaktifkan atau menonaktifkan pengingat, mengatur waktu
pengingat, dan mengatur preferensi notifikasi.

### E. Data & Storage

Sediakan: - Backup data. - Transfer ke perangkat lain. - Restore dari
backup. - Informasi penggunaan penyimpanan. - Pengelolaan lampiran.

### F. Application Information

Tampilkan nama aplikasi, versi aplikasi, informasi privasi, dan
informasi bantuan.

------------------------------------------------------------------------

# 14. SISTEM TANPA LOGIN MANUAL

ClassMate tidak memerlukan halaman login, registrasi, atau password.

Gunakan Firebase Anonymous Authentication sebagai identitas internal.

Ketentuan: - Identitas anonim dibuat otomatis. - Pengguna tidak perlu
memasukkan email. - Pengguna tidak perlu memasukkan password. - Setiap
instalasi perangkat memiliki identitas anonim. - Data disimpan
berdasarkan identitas tersebut.

Jangan menganggap identitas anonim otomatis sama dengan akun lintas
perangkat.

------------------------------------------------------------------------

# 15. BACKUP, RESTORE, DAN TRANSFER DATA

Buat fitur pengelolaan data lintas perangkat.

### Backup

Pengguna dapat membuat backup yang mencakup jadwal, mata pelajaran,
tugas, catatan, agenda, preferensi aplikasi, dan metadata lampiran. Jika
memungkinkan, sediakan opsi menyertakan file lampiran dalam arsip
backup.

### Restore

Pengguna dapat mengunggah file backup dan memulihkan data.

Sebelum restore: - Validasi file. - Periksa format dan versi backup. -
Tampilkan ringkasan isi. - Berikan konfirmasi sebelum perubahan
diterapkan.

### Transfer perangkat

Sediakan alur **Settings → Data & Storage → Transfer ke Perangkat
Lain**.

Gunakan kode transfer yang: - Bersifat rahasia. - Memiliki masa
berlaku. - Hanya dapat digunakan sekali. - Divalidasi melalui backend. -
Tidak memberikan akses ke data pengguna lain.

Transfer harus memindahkan data secara aman dari identitas anonim lama
ke identitas anonim perangkat baru.

Jangan membuat kode transfer yang mudah ditebak. Jangan menampilkan isi
backup atau data pribadi dalam log publik.

------------------------------------------------------------------------

# 16. SISTEM PENGINGAT DAN NOTIFIKASI

Gunakan Firebase Cloud Messaging dan mekanisme notifikasi web yang
kompatibel.

Notifikasi dapat digunakan untuk jadwal pelajaran, deadline tugas,
ujian, dan agenda sekolah.

### Preferensi pengingat

Pengguna dapat mengatur pengingat sebelum kegiatan, misalnya: - 5
menit. - 10 menit. - 15 menit. - 30 menit. - Pengingat khusus.

Pilihan tersebut harus dapat diubah pengguna.

### Persyaratan

-   Minta izin notifikasi dengan penjelasan yang jelas.
-   Jangan meminta izin berulang kali tanpa alasan.
-   Gunakan backend untuk pengingat yang membutuhkan penjadwalan server.
-   Pertimbangkan zona waktu lokal.
-   Hindari notifikasi ganda.
-   Sediakan pengaturan untuk mematikan notifikasi.

Notifikasi PWA bergantung pada browser, perangkat, izin pengguna, dan
koneksi yang tersedia. Jangan menjanjikan pengiriman yang selalu tepat
waktu.

------------------------------------------------------------------------

# 17. PWA DAN INSTALASI APLIKASI

Buat ClassMate sebagai Progressive Web App.

Persyaratan: - Web App Manifest valid. - Service Worker aktif. -
HTTPS. - Ikon aplikasi. - Nama aplikasi. - Theme color. - Background
color. - Display mode standalone. - Splash screen yang sesuai dengan
dukungan browser.

Pengguna dapat memasang aplikasi dari browser yang kompatibel.

### Android

Dukung instalasi melalui browser yang kompatibel, termasuk Chrome.

### iOS

Dukung alur Add to Home Screen pada perangkat dan versi iOS yang
kompatibel. Web Push pada iOS memerlukan dukungan versi sistem operasi,
instalasi ke Home Screen, serta izin notifikasi.

### Standalone Mode

Ketika dibuka sebagai aplikasi: - Jangan menampilkan navigasi browser di
dalam tampilan aplikasi. - Gunakan ruang layar secara optimal. -
Tampilkan identitas ClassMate. - Pastikan navigasi aplikasi tetap
berfungsi.

------------------------------------------------------------------------

# 18. OFFLINE MODE

Offline Mode merupakan fitur wajib. ClassMate harus tetap dapat
digunakan untuk fungsi utama meskipun tidak ada koneksi internet.

### Fitur yang tersedia offline

**Jadwal** - Membuka jadwal tersimpan. - Melihat detail pelajaran.

**Catatan** - Membuka, membuat, mengedit, dan menghapus catatan.

**Tugas** - Membuka daftar tugas. - Mengubah status tugas. - Mengedit
informasi tugas. - Membuat tugas baru.

**Lampiran** - Membuka file yang sudah tersimpan atau diunduh
sebelumnya.

**Kalender** - Membuka agenda yang sudah tersimpan secara lokal.

### Fitur yang membutuhkan internet

-   AI Scan.
-   Upload dokumen baru ke cloud.
-   Sinkronisasi dengan Firebase.
-   Pemindahan data melalui server.
-   Pengambilan data yang belum tersimpan secara lokal.

### Teknologi offline

Gunakan IndexedDB, Service Worker, Cache Storage, dan local mutation
queue. Jangan hanya mengandalkan localStorage untuk seluruh data
aplikasi.

### Sinkronisasi otomatis

Ketika offline: - Simpan perubahan ke penyimpanan lokal. - Masukkan
perubahan ke antrean. - Tandai data yang belum tersinkronisasi.

Ketika koneksi kembali: - Periksa antrean. - Sinkronkan perubahan ke
backend. - Tangani kegagalan. - Hindari duplikasi. - Jangan menghapus
perubahan lokal sebelum sinkronisasi berhasil.

### Indikator status

Tampilkan status: - Online. - Offline. - Syncing. - Sync Failed.

### Penanganan konflik

Jika data yang sama berubah di dua perangkat: - Deteksi konflik. -
Jangan diam-diam menimpa perubahan yang lebih baru. - Simpan informasi
versi dan waktu perubahan. - Berikan mekanisme penyelesaian konflik yang
aman. - Jika diperlukan, tampilkan pilihan kepada pengguna.

Jangan menganggap sinkronisasi Firebase otomatis menyelesaikan seluruh
konflik aplikasi.

------------------------------------------------------------------------

# 19. PENCARIAN GLOBAL

Tambahkan fitur pencarian global yang dapat diakses dari seluruh
halaman.

### Data yang dapat dicari

-   Tugas.
-   Catatan.
-   Mata pelajaran.
-   Agenda kalender.

### Kemampuan

-   Pencarian berdasarkan judul.
-   Pencarian berdasarkan isi.
-   Hasil dikelompokkan berdasarkan jenis data.
-   Hasil dapat diklik untuk membuka detail.
-   Pencarian bekerja terhadap data lokal ketika offline.

### UI

Gunakan kolom pencarian dengan ikon search. Pada desktop, dukung
shortcut Ctrl + K. Pada smartphone, sediakan tombol pencarian yang mudah
diakses.

Tampilkan empty state ketika tidak ada hasil.

------------------------------------------------------------------------

# 20. WIDGET JADWAL BERIKUTNYA

Widget ini wajib muncul di Dashboard.

Tampilkan nama pelajaran, jam mulai, jam selesai, guru jika tersedia,
dan ruang jika tersedia.

Logika: - Gunakan waktu lokal perangkat. - Cari pelajaran berikutnya
yang belum dimulai atau sedang berlangsung sesuai aturan tampilan. -
Perbarui informasi berdasarkan waktu. - Tangani pergantian hari. -
Tangani hari tanpa jadwal. - Tetap bekerja offline.

Jangan menggunakan jam atau data statis untuk menentukan jadwal
berikutnya.

------------------------------------------------------------------------

# 21. RIWAYAT PERUBAHAN, UNDO, DAN RESTORE

Buat sistem riwayat perubahan untuk data penting: jadwal, tugas, dan
catatan.

### Informasi riwayat

Setiap entri dapat berisi: - Jenis data. - ID data. - Jenis tindakan. -
Waktu perubahan. - Versi sebelum perubahan jika diperlukan. - Versi
setelah perubahan jika diperlukan.

Jenis tindakan: - Dibuat. - Diedit. - Dihapus. - Dipulihkan.

### Undo

Sediakan mekanisme Undo setelah pengguna melakukan tindakan tertentu,
misalnya menghapus tugas, menghapus catatan, atau mengubah data.

### Restore

Pengguna dapat: - Memulihkan data yang dihapus. - Mengembalikan versi
sebelumnya. - Melihat detail perubahan.

Minta konfirmasi sebelum pemulihan yang dapat menimpa data saat ini.

### Masa penyimpanan

**Riwayat perubahan disimpan selama 30 hari.**

Setelah melewati masa tersebut, entri riwayat dapat dihapus otomatis
sesuai kebijakan retensi. Data yang dihapus secara logis harus dapat
dipulihkan selama periode penyimpanan. Penghapusan permanen dilakukan
setelah masa retensi berakhir.

### Ketentuan teknis

-   Gunakan soft delete.
-   Simpan versi sebelumnya sebelum perubahan penting.
-   Jangan menyimpan salinan file yang tidak diperlukan.
-   Batasi ukuran riwayat.
-   Sinkronkan riwayat secara aman.
-   Pastikan proses restore tidak menyebabkan duplikasi data.

------------------------------------------------------------------------

# 22. STRUKTUR DATABASE

Rancang database Firestore dengan struktur yang konsisten dan mudah
dikembangkan.

Gunakan identitas anonim pengguna sebagai batas kepemilikan data.

Contoh struktur konseptual:

-   users/{uid}
-   users/{uid}/subjects/{subjectId}
-   users/{uid}/schedules/{scheduleId}
-   users/{uid}/tasks/{taskId}
-   users/{uid}/notes/{noteId}
-   users/{uid}/events/{eventId}
-   users/{uid}/settings/{settingId}
-   users/{uid}/history/{historyId}
-   users/{uid}/attachments/{attachmentId}
-   users/{uid}/syncMetadata/{metadataId}

Struktur tersebut merupakan rancangan awal dan boleh disesuaikan jika
ada kebutuhan teknis yang lebih baik.

Setiap data penting sebaiknya memiliki: - ID unik. - createdAt. -
updatedAt. - deletedAt jika diperlukan. - Version atau revision number
jika diperlukan. - Owner UID.

Gunakan timestamp server untuk perubahan cloud dan waktu lokal secara
terkontrol untuk antrean offline.

Jangan menggunakan nama pengguna atau ID yang mudah ditebak sebagai
pengganti identitas keamanan.

------------------------------------------------------------------------

# 23. KEAMANAN DAN PRIVASI

Keamanan merupakan persyaratan wajib.

### Firebase

-   Gunakan Firebase Authentication.
-   Terapkan Firestore Security Rules.
-   Terapkan Firebase Storage Security Rules.
-   Batasi akses berdasarkan UID.
-   Pengguna hanya boleh membaca dan mengubah data miliknya sendiri.
-   Jangan menggunakan aturan database yang membuka seluruh data kepada
    publik.

### Gemini API

-   Jangan menempatkan API key di kode frontend.
-   Panggil Gemini melalui backend.
-   Validasi file yang diunggah.
-   Batasi ukuran file.
-   Validasi jenis file.
-   Batasi frekuensi permintaan jika diperlukan.
-   Jangan menyimpan dokumen pengguna lebih lama daripada yang
    diperlukan.

### Data pribadi

-   Jangan mengumpulkan informasi yang tidak diperlukan.
-   Jangan menampilkan data pribadi pada log publik.
-   Jangan membagikan jadwal atau catatan pengguna kepada pengguna lain.
-   Sediakan mekanisme backup dan pemulihan yang aman.

### Error handling

Jangan menampilkan pesan error teknis yang membocorkan konfigurasi atau
kredensial. Tampilkan pesan yang mudah dipahami pengguna.

------------------------------------------------------------------------

# 24. STRUKTUR KODE DAN KUALITAS IMPLEMENTASI

Buat struktur kode modular. Pisahkan: - Components. - Pages. - Hooks. -
Services. - Firebase configuration. - Database operations. - AI
services. - Offline services. - Sync services. - Notification
services. - Utilities. - Types. - Styles.

Jangan menempatkan seluruh logika aplikasi dalam satu file besar.

Gunakan reusable components untuk Button, Input, Modal, Dialog, Card,
Empty State, Loading State, Toast Notification, Navigation, Schedule
Item, dan Task Item.

Pastikan: - Tidak ada error console yang tidak ditangani. - Tidak ada
tombol kosong. - Tidak ada halaman yang tidak dapat dibuka. - Tidak ada
data yang tiba-tiba hilang. - Form memiliki validasi. - Semua halaman
responsif. - Semua interaksi memiliki feedback.

------------------------------------------------------------------------

# 25. UI STATES DAN EMPTY STATES

Setiap fitur harus memiliki kondisi tampilan yang sesuai: - Loading
state. - Empty state. - Error state. - Success state. - Offline state. -
Syncing state. - Sync failed state.

Contoh: - Belum ada jadwal. - Belum ada tugas. - Belum ada catatan. -
Tidak ditemukan hasil pencarian. - Dokumen gagal dibaca. - Tidak ada
koneksi internet. - Sinkronisasi gagal.

Jangan biarkan halaman kosong tanpa penjelasan.

------------------------------------------------------------------------

# 26. PENGUJIAN WAJIB

Sebelum menyatakan aplikasi selesai, lakukan pengujian.

### A. Pengujian fitur

Periksa: - Dashboard. - Widget jadwal berikutnya. - Jadwal mingguan. -
Subjects. - Tugas. - Catatan. - Kalender. - Settings. - AI Scan. - Impor
tugas. - Pencarian global. - Backup. - Restore. - Transfer data. -
Riwayat perubahan. - Undo. - Push notification.

### B. Pengujian offline

1.  Buka aplikasi saat online.
2.  Putuskan koneksi internet.
3.  Buka jadwal.
4.  Buat catatan.
5.  Edit tugas.
6.  Tutup dan buka kembali aplikasi jika memungkinkan.
7.  Sambungkan internet kembali.
8.  Periksa apakah perubahan berhasil tersinkronisasi.

### C. Pengujian AI Scan

Gunakan dokumen jadwal yang memiliki banyak kelas dan kode guru.

Pastikan: - Kelas dipilih sebelum ekstraksi. - Hanya jadwal kelas yang
dipilih yang diambil. - Nama guru dicocokkan dengan benar. - Kode yang
tidak diketahui ditandai. - Hasil dapat diedit. - Jadwal lama tidak
terhapus sebelum konfirmasi. - Jadwal kelas lain tidak berubah.

### D. Pengujian responsivitas

Uji pada smartphone kecil, smartphone besar, tablet, laptop, dan
desktop.

### E. Pengujian keamanan

Pastikan: - Data antar pengguna tidak tercampur. - Pengguna tidak dapat
membaca data UID lain. - File tidak dapat diakses tanpa otorisasi yang
sesuai. - API key tidak terlihat di frontend. - Kode transfer tidak
dapat digunakan berulang kali.

------------------------------------------------------------------------

# 27. TAHAP PENGEMBANGAN

Kembangkan aplikasi secara bertahap.

### Tahap 1 --- Fondasi

-   Setup React.
-   Setup Tailwind CSS.
-   Setup Firebase.
-   Setup routing.
-   Setup design system.
-   Setup autentikasi anonim.
-   Setup database.

### Tahap 2 --- UI dan fitur inti

-   Dashboard.
-   Jadwal.
-   Subjects.
-   Tugas.
-   Catatan.
-   Kalender.

### Tahap 3 --- Fitur AI

-   Upload dokumen.
-   Integrasi Gemini.
-   Ekstraksi jadwal.
-   Pemilihan kelas.
-   Preview.
-   Konfirmasi.
-   Penggantian jadwal.

### Tahap 4 --- Fitur produktivitas

-   Pencarian global.
-   Widget jadwal berikutnya.
-   Pengingat.
-   Push notification.

### Tahap 5 --- Penyimpanan dan pemulihan

-   Backup.
-   Restore.
-   Transfer data.
-   Riwayat perubahan.
-   Undo dan Restore.

### Tahap 6 --- PWA dan offline

-   Manifest.
-   Service Worker.
-   IndexedDB.
-   Offline cache.
-   Sync queue.
-   Conflict handling.

### Tahap 7 --- Pengujian dan penyempurnaan

-   Pengujian fitur.
-   Pengujian keamanan.
-   Pengujian responsivitas.
-   Pengujian offline.
-   Perbaikan bug.
-   Optimasi performa.

------------------------------------------------------------------------

# 28. KRITERIA SELESAI

ClassMate hanya boleh dinyatakan selesai jika: 1. Semua halaman utama
dapat dibuka. 2. Semua fitur inti berfungsi. 3. Data tersimpan dengan
benar. 4. Data tidak tercampur antaridentitas pengguna. 5. AI Scan
benar-benar menggunakan Gemini. 6. Hasil AI dapat diperiksa sebelum
disimpan. 7. Jadwal kelas lain tidak terpengaruh saat jadwal diperbarui.
8. Backup dan restore berfungsi. 9. Transfer perangkat memiliki
mekanisme keamanan. 10. Offline Mode berfungsi. 11. Sinkronisasi dapat
menangani perubahan offline. 12. Riwayat perubahan tersedia selama 30
hari. 13. Undo dan Restore berfungsi. 14. Pencarian global berfungsi.
15. Widget jadwal berikutnya berfungsi. 16. PWA dapat diinstal pada
browser yang mendukung. 17. UI responsif di smartphone dan laptop. 18.
Tidak ada tombol utama yang tidak berfungsi. 19. Tidak ada API key
sensitif yang terekspos. 20. Tidak ada bug kritis yang diketahui dan
belum ditangani.

------------------------------------------------------------------------

# 29. INSTRUKSI AKHIR UNTUK GOOGLE AI STUDIO

Baca dan pahami seluruh spesifikasi ClassMate v1.5 sebelum melakukan
implementasi.

Jangan hanya membuat landing page atau mockup.

Bangun aplikasi yang memiliki: - Frontend yang berfungsi. - Backend yang
sesuai. - Database yang terhubung. - Integrasi Gemini yang nyata. -
Penyimpanan file. - Autentikasi anonim. - Offline Mode. -
Sinkronisasi. - PWA. - Sistem keamanan.

### Urutan kerja

1.  Analisis seluruh spesifikasi.
2.  Buat ringkasan arsitektur sistem.
3.  Buat struktur folder dan file.
4.  Identifikasi layanan Firebase yang harus dikonfigurasi.
5.  Identifikasi konfigurasi Gemini yang diperlukan.
6.  Jelaskan bagian yang memerlukan tindakan manual dari pengembang.
7.  Implementasikan aplikasi secara bertahap.
8.  Uji setiap fitur sebelum melanjutkan.
9.  Laporkan fitur yang sudah berfungsi dan yang masih membutuhkan
    konfigurasi.
10. Jangan menyatakan aplikasi selesai jika backend, keamanan, atau
    integrasi penting masih berupa placeholder.

Jika ada layanan eksternal yang belum dikonfigurasi, buat integrasi yang
benar dan tampilkan instruksi konfigurasi. Jangan berpura-pura bahwa
layanan tersebut sudah berjalan.

### Hasil akhir yang diharapkan

ClassMate menjadi aplikasi pengelola aktivitas sekolah yang modern,
aman, responsif, dapat digunakan secara offline, memiliki AI Scan yang
nyata, dan dapat dipasang sebagai PWA di perangkat yang kompatibel.

Prioritaskan kualitas implementasi, konsistensi data, keamanan, dan
pengalaman pengguna di atas kecepatan menghasilkan kode.
