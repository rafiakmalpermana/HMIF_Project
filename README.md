# PlanHim — Himpunan Task Tracker

Aplikasi manajemen tugas dan program kerja **Himpunan Mahasiswa Informatika (HMIF) — Kabinet Elevare Adhvara**.
Dibangun dengan **Express.js + MySQL** (backend) dan **React Native + Expo Router + Redux Toolkit + React Native Reanimated** (frontend responsif untuk **Web/Desktop** dan **Android**).

Semua perintah di bawah untuk **PowerShell**, dijalankan dari folder root `planhim-mini-project`.

## Fitur Utama
- **Autentikasi & Sesi Aman:** Register, login, dan persistensi sesi JWT (`SecureStore` di Android, `AsyncStorage` di Web) dengan validasi klaim token ketat.
- **Sinkronisasi Multi-Kategori (4 Dimensi):** Satu tugas dapat ditautkan sekaligus ke `Departemen`, `Divisi`, `Program Kerja`, dan `Timeline Program Kerja` (maks. 1 per jenis) melalui tabel pivot `task_categories`. Tugas yang sama otomatis muncul dan tersinkron di semua menu terkait tanpa duplikasi; menghapus satu kategori tidak menghapus tugas yang masih terhubung ke kategori lain.
- **Kalender Timeline Proker:** Pengaturan rentang tanggal mulai–selesai (`start_date` & `end_date`) melalui pop-up kalender serta tampilan kalender bulanan interaktif yang tersinkron dengan daftar tugas dan pencarian.
- **Pencarian Cepat & Filter Terpadu:** Pencarian menyeluruh (judul, deskripsi, dan nama kategori), *custom focus ring* aksen emas HMIF tanpa *outline* ganda di Web, shortcut **`Ctrl + K`** / **`/`** untuk fokus cepat dan **`Escape`** untuk reset/keluar, banner status pencarian aktif, serta reset filter otomatis saat berpindah menu.
- **Manajemen Tugas Lengkap:** Centang selesai langsung di kartu tugas, prioritas, lampiran foto (kamera/galeri dengan validasi *magic bytes* JPG/PNG & sinkronisasi instan ke state), dan pengingat lokal.
- **Layout Responsif (Web & Mobile):**
  - **Desktop Wide (`>= 1200px`):** Split-screen auth, sidebar navigasi + topbar lengkap, Bento Grid 4 kolom, Master-Detail tugas, dan kalender 2 kolom.
  - **Desktop Compact (`768px–1199px`):** Sidebar lebih ringkas, topbar adaptif anti-overflow, dan Bento Grid 2×2.
  - **Mobile (`< 768px`):** Header gradasi compact, bottom tab navigation, FAB tambah tugas, dan daftar vertikal 1 kolom.
- **Sistem Motion UI (Web & Android):** Mikro-interaksi berbasis `react-native-reanimated` (`ease-out` 150–240ms, *exit animation* cepat 150ms, *spring* pada checkbox/tombol/sheet, *morph button*, *stagger* maks. 8 item + *layout animation*, *rolling numbers* statistik, serta dukungan global **Reduced Motion**).

## Arsitektur Modul Utama
- **Database & Backend (`backend/`):**
  - `schema.sql` & `migrate_multi_category.sql` — Skema `users`, `categories` (dengan `start_date`/`end_date`), `tasks`, dan tabel pivot `task_categories`.
  - `src/config/initDb.js` — Pemeriksaan dan *backfill* skema idempoten otomatis saat server menyala.
  - `src/controllers/taskController.js` & `categoryController.js` — Transaksi MySQL untuk multi-kategori (`category_ids[]` + fallback `category_id`), batch query kategori tanpa N+1, filter `EXISTS` tanpa duplikasi baris, serta penghapusan kategori yang mempertahankan tugas multi-kategori.
- **Motion UI & State (`frontend/`):**
  - `constants/motion.ts` — Standar durasi (`150–240ms`), kurva easing, preset fisika (`SPRING_SNAPPY`, `SPRING_SHEET`), hook global `useMotionConfig()` (*Reduced Motion*), dan `useSafeTimeout()`.
  - `components/motion/` — `MorphButton`, `MotionListItem`, `AnimatedCheckbox`, `RollingNumber`, `MotionModal`, `MotionFadeSlide`, dan `AnimatedCategoryTabs`.
  - `src/store/taskSlice.ts` — Sinkronisasi instan untuk `createTask`, `updateTask`, `deleteTask`, `syncTask` (foto lampiran), `updateCategory`, dan `removeCategory`.

## Prasyarat
- **Laragon** dengan MySQL dalam keadaan **Start All**
- **Node.js** versi LTS (20 / 22 / 24 / 26)
- **Browser** (Chrome/Edge) untuk tampilan Web, atau **HP Android** dengan Expo Go / Android Emulator

## 1. Impor / Migrasi Database

### Instalasi Baru (Database Kosong)
```powershell
$mysql = (Get-ChildItem "D:\laragon\bin\mysql\*\bin\mysql.exe", "C:\laragon\bin\mysql\*\bin\mysql.exe" -ErrorAction SilentlyContinue | Select-Object -Last 1).FullName
$schema = (Resolve-Path .\backend\schema.sql).Path -replace '\\','/'
& $mysql -h 127.0.0.1 -P 3306 -u root -e "source $schema"
& $mysql -h 127.0.0.1 -P 3306 -u root -e "SHOW TABLES FROM db_planhim"
```

### Update dari Database Lama (Menjaga Data Sebelumnya)
Jika `db_planhim` sudah berisi data lama, jalankan skrip migrasi idempoten berikut untuk menambahkan tabel `task_categories` dan menyalin relasi lama secara aman:
```powershell
$mysql = (Get-ChildItem "D:\laragon\bin\mysql\*\bin\mysql.exe", "C:\laragon\bin\mysql\*\bin\mysql.exe" -ErrorAction SilentlyContinue | Select-Object -Last 1).FullName
$migrate = (Resolve-Path .\backend\migrate_multi_category.sql).Path -replace '\\','/'
& $mysql -h 127.0.0.1 -P 3306 -u root -e "source $migrate"
& $mysql -h 127.0.0.1 -P 3306 -u root -e "SHOW TABLES FROM db_planhim"
```
*(Pastikan hasil `SHOW TABLES` menampilkan 4 tabel: `categories`, `task_categories`, `tasks`, dan `users`. Backend juga menjalankan pemeriksaan skema otomatis melalui `initDb.js` saat menyala.)*

## 2. Jalankan Backend (Terminal Pertama)
```powershell
cd backend
npm install
Copy-Item .env.example .env
$secret = node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
(Get-Content .env) -replace '^JWT_SECRET=.*', "JWT_SECRET=$secret" | Set-Content .env -Encoding ascii
npm run dev
```
Cek status API di terminal lain:
```powershell
Invoke-RestMethod http://localhost:3000/api/health
```

## 3. Jalankan Aplikasi Frontend (Terminal Kedua)
```powershell
cd frontend
npm install
Copy-Item .env.example .env
notepad .env
npx expo start --web -c
```

> **Catatan setelah `git pull`:**
> 1. Jalankan `npm install` di `frontend/` (untuk memastikan `react-native-reanimated` terpasang).
> 2. Jalankan migrasi database `backend/migrate_multi_category.sql` jika sebelumnya memakai skema lama.
> 3. Verifikasi cepat sebelum jalan: `npx tsc --noEmit` di `frontend/` dan `node --check backend/src/server.js` di root.
> 4. Mulai ulang Expo dengan flag `-c` (`npx expo start --web -c` atau `npx expo start -c`) agar cache Metro/Babel bersih.

Isi `EXPO_PUBLIC_API_URL` di `frontend/.env` sesuai perangkat:

| Perangkat | Alamat `EXPO_PUBLIC_API_URL` | Cara Membuka |
|---|---|---|
| **Web / Browser Laptop** | `http://localhost:3000/api` | Jalankan `npx expo start --web -c` atau tekan `w` |
| **Android Emulator** | `http://10.0.2.2:3000/api` | Tekan `a` di terminal Expo |
| **HP Fisik (Satu Wi-Fi)** | `http://IP-KOMPUTER:3000/api` | Scan QR dengan Expo Go |
| **HP Fisik (Kabel USB / ADB)** | `http://localhost:3000/api` | Jalankan `adb reverse tcp:3000 tcp:3000`, lalu scan QR |

Untuk cek IP komputer (mode Wi-Fi), jalankan `ipconfig` (lihat IPv4 pada adapter Wi-Fi). Agar HP dapat mengakses backend lewat Wi-Fi, jalankan sekali di PowerShell **Administrator** (profil jaringan Wi-Fi harus *Private*):
```powershell
New-NetFirewallRule -DisplayName "PlanHim API" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private
```

## Notifikasi & Development Build
- Di Expo Go Android akan muncul peringatan soal push notification. Aplikasi ini hanya memakai notifikasi **lokal**.
- Jika pengingat tidak muncul di Expo Go, gunakan development build (butuh Android Studio):
  ```powershell
  cd frontend
  npx expo run:android
  ```
- Android dapat menunda notifikasi terjadwal beberapa menit karena penghemat baterai.

## Endpoint API
| Method | Path | Keterangan |
|---|---|---|
| `GET` | `/api/health` | Status server, koneksi MySQL, dan kesiapan skema |
| `POST` | `/api/auth/register`, `/api/auth/login` | Daftar dan masuk akun |
| `GET` | `/api/auth/me` | Profil pengguna yang sedang login |
| `GET`, `POST` | `/api/categories` | Daftar & tambah kategori (`departemen`, `divisi`, `program_kerja`, `timeline_proker` + `start_date`, `end_date`) |
| `PUT`, `DELETE` | `/api/categories/:id` | Ubah nama/jadwal kalender & hapus kategori (tugas dengan kategori lain tetap dipertahankan) |
| `GET`, `POST` | `/api/tasks` | Daftar (`type`, `status`, `category_id`, `search`) & tambah tugas (mendukung `category_ids[]` multi-kategori + fallback `category_id`) |
| `GET`, `PUT`, `DELETE` | `/api/tasks/:id` | Detail (termasuk array `categories[]`), ubah, dan hapus tugas |
| `GET`, `POST` | `/api/tasks/:id/photo` | Lihat & unggah foto lampiran (field `photo`, JPG/PNG, maks. 5 MB) |

Format waktu tugas: `YYYY-MM-DD HH:mm:ss` (waktu lokal). Format tanggal timeline: `YYYY-MM-DD`. Akses data milik akun lain menghasilkan `403`.

## Checklist Uji (Web & Android)
- [ ] Register, login, tutup aplikasi/tab lalu buka lagi (sesi tetap tersimpan)
- [ ] Tampilan responsif Web (`>= 1200px` 4 kolom Bento, `768px–1199px` compact desktop anti-overflow) dan Mobile (`< 768px`: Header compact & Bottom Tab)
- [ ] Tambah, ubah, dan hapus kategori di keempat jenis: **Departemen**, **Divisi**, **Program Kerja**, dan **Timeline Program Kerja**
- [ ] **Sinkronisasi Multi-Kategori:** Buat/edit 1 tugas dan pilih sekaligus Departemen, Divisi, Program Kerja, dan Timeline Program Kerja → pastikan tugas muncul sinkron di keempat menu, serta toggle selesai/edit langsung tercermin lintas menu
- [ ] Hapus 1 kategori dari tugas yang memiliki >1 kategori → tugas hilang dari tab kategori yang dihapus tetapi tetap bertahan di kategori lainnya
- [ ] Atur rentang tanggal melalui pop-up kalender pada **Timeline Program Kerja** dan cek tampilannya di halaman Kalender Timeline (termasuk status error jika backend mati)
- [ ] Pencarian (judul, deskripsi, nama kategori) + fokus Search rapi tanpa kotak hitam ganda, shortcut Web `Ctrl+K` / `/` / `Escape`, serta reset filter otomatis saat pindah menu
- [ ] Buat/edit tugas dengan lampiran foto dari Kamera dan Galeri (foto baru langsung tampil di detail/dashboard), serta uji pembatalan pemilihan foto (tanpa error)
- [ ] Pengingat: atur 3 menit ke depan, tunggu notifikasi, lalu uji ubah/matikan pengingat
- [ ] Motion UI: angka Bento Grid bergulir (*rolling numbers*), indikator tab filter meluncur mulus, tombol *morph* saat submit/error, modal kalender responsif, dan mode **Reduced Motion**
- [ ] Akses URL detail/edit tidak valid di Web (mis. `/task/abc`) menampilkan pesan error aman, dan mematikan backend menampilkan tombol **Coba Lagi**

## Tim Pengembang
- Moch Randra Pramudya (2430511075)
- Rafi Akmal Permana (2430511065) ([@rafiakmalpermana](https://github.com/rafiakmalpermana))
- Nafhan Falah (2430511069)
- Daffa Wicaksono (2430511079)