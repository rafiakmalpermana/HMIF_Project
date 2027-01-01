# PlanHim — Himpunan Task Tracker

Aplikasi manajemen tugas dan program kerja **Himpunan Mahasiswa Informatika (HMIF) — Kabinet Elevare Adhvara**.
Dibangun dengan **Express.js + MySQL** (backend) dan **React Native + Expo Router + Redux Toolkit** (frontend responsif untuk **Web/Desktop** dan **Android**).

Semua perintah di bawah untuk **PowerShell**, dijalankan dari folder `planhim-mini-project`.

## Fitur Utama
- **Autentikasi & Sesi Aman:** Register, login, dan persistensi sesi JWT.
- **4 Kategori Terstruktur:** `Departemen`, `Divisi`, `Program Kerja`, dan `Timeline Program Kerja`.
- **Kalender Timeline Proker:** Pengaturan tanggal mulai–selesai (`start_date` & `end_date`) melalui pop-up kalender serta tampilan kalender bulanan interaktif.
- **Manajemen Tugas Lengkap:** Filter kategori/status, pencarian cepat, prioritas, lampiran foto (kamera/galeri), dan pengingat lokal.
- **Layout Responsif (Web & Mobile):**
  - **Desktop (`>= 768px`):** Split-screen auth, sidebar navigasi + topbar, Bento Grid statistik, Master-Detail tugas, dan tampilan kalender 2 kolom.
  - **Mobile (`< 768px`):** Header gradasi compact, bottom tab navigation, dan daftar vertikal 1 kolom.

## Prasyarat
- **Laragon** dengan MySQL dalam keadaan **Start All**
- **Node.js** versi LTS (22 / 24 / 26)
- **Browser** (Chrome/Edge) untuk tampilan Web, atau **HP Android** dengan Expo Go / Android Emulator

## 1. Impor Database
```powershell
$mysql = (Get-ChildItem C:\laragon\bin\mysql\*\bin\mysql.exe | Select-Object -Last 1).FullName
$schema = (Resolve-Path .\backend\schema.sql).Path -replace '\\','/'
& $mysql -h 127.0.0.1 -P 3306 -u root -e "source $schema"
& $mysql -u root -e "SHOW TABLES FROM db_planhim"
```
*(Pastikan tabel `categories` memiliki kolom `type ENUM('departemen','divisi','program_kerja','timeline_proker')`, `start_date`, dan `end_date`.)*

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
npx expo start -c
```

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
| `GET` | `/api/health` | Status server dan koneksi MySQL |
| `POST` | `/api/auth/register`, `/api/auth/login` | Daftar dan masuk akun |
| `GET` | `/api/auth/me` | Profil pengguna yang sedang login |
| `GET`, `POST` | `/api/categories` | Daftar & tambah kategori (`departemen`, `divisi`, `program_kerja`, `timeline_proker` + `start_date`, `end_date`) |
| `PUT`, `DELETE` | `/api/categories/:id` | Ubah nama/jadwal kalender & hapus kategori |
| `GET`, `POST` | `/api/tasks` | Daftar (`type`, `status`, `category_id`, `search`) & tambah tugas |
| `GET`, `PUT`, `DELETE` | `/api/tasks/:id` | Detail, ubah, dan hapus tugas |
| `GET`, `POST` | `/api/tasks/:id/photo` | Lihat & unggah foto lampiran (field `photo`, JPG/PNG, maks. 5 MB) |

Format waktu tugas: `YYYY-MM-DD HH:mm:ss` (waktu lokal). Format tanggal timeline: `YYYY-MM-DD`. Akses data milik akun lain menghasilkan `403`.

## Checklist Uji (Web & Android)
- [ ] Register, login, tutup aplikasi/tab lalu buka lagi (sesi tetap tersimpan)
- [ ] Tampilan responsif Web (`>= 768px`: Sidebar, Topbar, Bento Grid, Master-Detail) dan Mobile (`< 768px`: Header compact & Bottom Tab)
- [ ] Tambah dan hapus kategori di keempat jenis: **Departemen**, **Divisi**, **Program Kerja**, dan **Timeline Program Kerja**
- [ ] Atur rentang tanggal melalui pop-up kalender pada **Timeline Program Kerja** dan cek tampilannya di halaman Kalender Timeline
- [ ] Buat tugas dengan lampiran foto dari Kamera dan Galeri, serta uji pembatalan pemilihan foto (tanpa error)
- [ ] Tolak izin kamera/notifikasi di Android (muncul pesan, aplikasi tidak crash)
- [ ] Pengingat: atur 3 menit ke depan, tunggu notifikasi, lalu uji ubah/matikan pengingat.
- [ ] Tandai tugas selesai, edit tugas, dan hapus tugas.
- [ ] Matikan backend lalu refresh (muncul pesan error dengan tombol coba lagi).
- Randra
- Rafi Akmal Permana (@rafiakmalpermana)
