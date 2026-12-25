# FlipPlay

## 1. Deskripsi Proyek

FlipPlay adalah aplikasi koleksi media digital untuk menemukan dan mengelola konten film, series, musik, dan podcast. Proyek ini dikembangkan menggunakan Laravel 12 sebagai REST API dan Vite dengan JavaScript modular sebagai antarmuka pengguna. Data media disimpan dalam SQLite dan autentikasi menggunakan JWT.

## 2. Instalasi, Konfigurasi, dan Menjalankan Proyek

### Persyaratan

- PHP 8.2 atau lebih baru
- Composer
- Node.js dan npm
- Ekstensi PHP yang dibutuhkan oleh Laravel

### Langkah instalasi

1. Clone repository dan masuk ke folder proyek:

   ```bash
   git clone <URL_REPOSITORY_GITHUB>
   cd Flip-play
   ```

2. Instal dependency backend dan frontend:

   ```bash
   composer install
   npm install
   ```

3. Buat file konfigurasi dan set aplikasi key:

   ```bash
   copy .env.example .env
   php artisan key:generate
   ```

   Pada Windows PowerShell atau Command Prompt, gunakan perintah `copy` sesuai terminal yang digunakan.

4. Pastikan konfigurasi database pada `.env` menggunakan SQLite:

   ```env
   DB_CONNECTION=sqlite
   ```

   Buat file database jika belum tersedia:

   ```bash
   type nul > database\database.sqlite
   ```

5. Buat secret JWT:

   ```bash
   php artisan jwt:secret
   ```

6. Jalankan migrasi dan data awal:

   ```bash
   php artisan migrate
   php artisan db:seed
   php artisan storage:link
   ```

   Data awal menyediakan contoh media serta akun creator berikut:

   ```text
   Email: creator@flipplay.test
   Password: password123
   ```

7. Pastikan URL API frontend sesuai backend. Nilai bawaan pada `src/js/config.js` adalah `http://127.0.0.1:8000/api`. Untuk alamat lain, tambahkan pada `.env`:

   ```env
   VITE_API_BASE_URL=http://127.0.0.1:8000/api
   ```

### Menjalankan proyek

Terminal 1 - jalankan backend Laravel:

```bash
php artisan serve
```

Backend tersedia di `http://127.0.0.1:8000`.

Terminal 2 - jalankan frontend Vite:

```bash
npm run dev
```

Buka alamat yang ditampilkan Vite, biasanya `http://localhost:5173/index.html`.

Untuk menjalankan build frontend produksi:

```bash
npm run build
```

## 3. Daftar Fitur dan Cara Penggunaan

- **Registrasi akun**  
  Buka halaman Register, isi nama, email, kata sandi, dan konfirmasi kata sandi. Akun yang dibuat melalui registrasi publik otomatis memiliki role `user`.

- **Login dan logout**  
  Buka halaman Login, masukkan email dan kata sandi. Setelah berhasil, status login tersimpan di browser sebagai sesi JWT. Gunakan tombol Logout pada navbar untuk mengakhiri sesi.

- **Melihat katalog media**  
  Buka halaman beranda dan gulir ke bagian Explore. FlipPlay menampilkan katalog film, series, musik, dan podcast dari API.

- **Pencarian dan filter media**  
  Ketik judul pada kolom pencarian untuk mencari media secara langsung, atau pilih jenis film, series, musik, atau podcast pada filter jenis. Gunakan tombol reset untuk menghapus filter.

- **Detail dan relasi koleksi melalui API**  
  Endpoint publik `GET /api/media` menampilkan daftar media dan `GET /api/media/{id}` menampilkan detail media beserta pengguna yang memasukkannya ke koleksi. Katalog dapat difilter dengan parameter `judul`, `jenis`, dan `genre`.

- **Role Based Access Control**  
  Sistem membedakan role `user` dan `creator`. Registrasi publik selalu menghasilkan role `user`, sedangkan akun creator hanya dibuat atau diatur melalui backend/seeder. Creator Studio tidak dapat dibuka oleh user biasa.

- **Creator Studio - tambah media**  
  Login sebagai akun creator lalu buka Creator Studio dari navbar. Isi judul, jenis, genre, tahun rilis, durasi, deskripsi, dan thumbnail, kemudian klik Tambah Media.

- **Creator Studio - edit media**  
  Pada daftar konten, klik tombol Edit pada media yang ingin diubah. Perbarui field atau thumbnail, lalu klik Simpan Perubahan.

- **Creator Studio - hapus media**  
  Klik tombol Hapus pada daftar konten, lalu konfirmasi penghapusan pada dialog. Thumbnail yang terkait juga dihapus dari penyimpanan publik.

- **Upload thumbnail**  
  Pada form Creator Studio, pilih file berformat JPG, JPEG, PNG, atau WEBP dengan ukuran maksimal 10 MB. FlipPlay menampilkan preview sebelum konten disimpan.

- **Pengelolaan koleksi pengguna melalui API**  
  Endpoint yang dilindungi JWT dapat digunakan untuk melihat atau membuat pengguna serta mengelola koleksinya:

  ```text
  GET    /api/pengguna
  POST   /api/pengguna
  GET    /api/pengguna/{id}/koleksi
  POST   /api/pengguna/{id}/koleksi
  DELETE /api/pengguna/{id}/koleksi/{media_id}
  ```

  Untuk endpoint protected, kirim header `Authorization: Bearer <JWT_TOKEN>`.

- **Validasi form kontak**  
  Form kontak pada beranda memvalidasi nama, format email, dan panjang pesan minimal 10 karakter. Pesan belum dikirim ke server karena backend endpoint kontak belum disediakan.
