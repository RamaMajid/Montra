# Montra

> **Understand your money. Own your future.**

Montra adalah aplikasi web manajemen keuangan pribadi dan keluarga. Aplikasi ini membantu pengguna mencatat transaksi, mengelola akun dan anggaran, mengimpor riwayat transaksi, memantau tujuan tabungan, melihat analitik, serta menerima insight keuangan berbasis aturan yang dapat dijelaskan.

Montra memakai Rupiah Indonesia (IDR) sebagai satu-satunya mata uang MVP. Semua nominal disimpan dan dihitung sebagai bilangan bulat Rupiah—bukan `float`.

## Fitur

- Autentikasi, verifikasi email, reset kata sandi, profil, keamanan akun, dan pilihan tema.
- Workspace pribadi dan keluarga, pergantian workspace, undangan anggota, serta peran `owner`, `admin`, `member`, dan `viewer`.
- Akun keuangan: bank, e-wallet, tunai, tabungan, dan lainnya; termasuk saldo awal dan pengarsipan.
- Kategori pemasukan dan pengeluaran per workspace.
- Transaksi pemasukan, pengeluaran, dan transfer dengan pencarian, filter, pengurutan, serta pagination.
- Impor transaksi CSV/XLSX dengan pemetaan kolom, pratinjau, validasi baris, deteksi duplikasi, dan pemrosesan antrean.
- Anggaran bulanan dengan alokasi kategori, realisasi pengeluaran, dan ambang peringatan.
- Dashboard dan analitik: saldo, arus kas, tren, pengeluaran per kategori, distribusi akun, serta transaksi terbaru.
- Target tabungan dan kontribusi yang tidak mengubah saldo akun atau transaksi secara otomatis.
- Insight finansial deterministik berbasis aturan.
- Laporan ringkasan, pemasukan, pengeluaran, kategori, anggaran, dan tabungan; ekspor CSV tersedia untuk tipe laporan yang didukung.

## Stack

| Area | Teknologi |
| --- | --- |
| Backend | PHP 8.3+ dan Laravel 13 |
| Frontend | React 19, Inertia.js 3, TypeScript |
| Styling | Tailwind CSS 4 dan shadcn/ui |
| Database | PostgreSQL |
| Build | Vite Plus |
| Testing | Pest, Vite Plus test runner (Vitest), Playwright |
| Data import | OpenSpout untuk CSV/XLSX |

Arsitektur aplikasi adalah modular monolith: Laravel menangani domain, autentikasi, otorisasi, database, antrean, dan scheduler; React + Inertia menangani antarmuka web.

## Prasyarat

- PHP 8.3+ dengan ekstensi Laravel, PostgreSQL (`pdo_pgsql`), `mbstring`, OpenSSL, tokenizer, XML, ctype, JSON, fileinfo, ZIP, dan XMLReader.
- Composer 2.
- Node.js LTS dan npm.
- PostgreSQL.
- Worker antrean dan scheduler untuk impor serta insight terjadwal.

Periksa kecocokan runtime sebelum deploy:

```bash
composer check-platform-reqs
```

## Menjalankan secara lokal

Jalankan perintah dari folder `Montra-react-starter`.

### 1. Siapkan konfigurasi

```bash
copy .env.example .env
```

Pada macOS/Linux gunakan:

```bash
cp .env.example .env
```

Atur koneksi PostgreSQL di `.env`:

```env
APP_NAME=Montra
APP_URL=http://localhost:8000
APP_TIMEZONE=Asia/Jakarta

DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=montra
DB_USERNAME=postgres
DB_PASSWORD=
```

Buat database `montra` terlebih dahulu di PostgreSQL.

### 2. Instal dependensi dan inisialisasi aplikasi

```bash
composer install
npm install
php artisan key:generate
php artisan migrate
```

`composer run setup` juga tersedia untuk instalasi awal, tetapi menjalankan migrasi dengan `--force`. Gunakan perintah manual di atas bila ingin meninjau konfigurasi database terlebih dahulu.

### 3. Jalankan aplikasi

Terminal pertama:

```bash
php artisan serve
```

Terminal kedua:

```bash
npm run dev
```

Buka `http://localhost:8000`.

Alternatifnya, jalankan proses pengembangan yang disediakan Composer:

```bash
composer run dev
```

### 4. Akun pengembangan opsional

Untuk membuat atau memakai ulang akun lokal dan workspace pribadi:

```bash
php artisan db:seed --class=DevelopmentUserSeeder
```

Seeder ini hanya bekerja saat `APP_ENV=local`. Atur nilai berikut sebelum menjalankannya pertama kali:

```env
MONTRA_DEV_USER_NAME=Montra Developer
MONTRA_DEV_USER_EMAIL=dev@montra.test
MONTRA_DEV_USER_PASSWORD=change-this-local-password
```

Jangan gunakan kredensial contoh tersebut di lingkungan selain lokal.

## Proses latar belakang

Impor dapat diproses melalui database queue. Jalankan worker saat mengembangkan atau men-deploy fitur impor:

```bash
php artisan queue:work database --sleep=3 --tries=3 --timeout=60 --max-time=3600
```

Scheduler membersihkan berkas impor sementara dan menghasilkan insight harian. Untuk pengembangan, jalankan:

```bash
php artisan schedule:work
```

Untuk server, jadwalkan `php artisan schedule:run` setiap menit. Detail operasional tersedia di [`docs/deployment.md`](docs/deployment.md).

## Perintah kualitas

| Tujuan | Perintah |
| --- | --- |
| Format PHP | `composer run lint` |
| Periksa format PHP | `composer run lint:check` |
| Analisis statis PHP | `composer run types:check` |
| Periksa frontend | `npm run check` |
| Periksa TypeScript | `npm run types:check` |
| Jalankan test frontend | `npm run test` |
| Jalankan test backend + quality gate | `composer run test` |
| Jalankan suite Laravel | `php artisan test` |
| Build aset produksi | `npm run build` |
| Test E2E | `npm run e2e` |

Test menggunakan konfigurasi SQLite in-memory pada `phpunit.xml`. Jangan menjalankan setup atau test destruktif terhadap database produksi.

## Aturan domain penting

- Semua entitas finansial berada dalam workspace aktif dan harus melewati otorisasi server.
- Saldo akun berasal dari saldo awal dan transaksi valid:

  ```text
  Saldo = Saldo Awal + Pemasukan - Pengeluaran + Transfer Masuk - Transfer Keluar
  ```

- Transfer adalah satu transaksi domain. Transfer memengaruhi saldo akun asal dan tujuan, tetapi tidak dihitung sebagai pemasukan, pengeluaran, pengeluaran anggaran, atau arus kas bersih.
- Periode laporan menggunakan `transaction_date`, bukan waktu pembuatan record.
- Kontribusi target tabungan adalah record tersendiri; kontribusi tidak otomatis membuat pengeluaran.
- Validasi browser membantu UX, tetapi validasi dan otorisasi Laravel tetap menjadi sumber kebenaran.


## Struktur ringkas

```text
app/            Laravel controllers, requests, policies, services, jobs, dan models
resources/js/   React pages, components, layouts, hooks, dan TypeScript
routes/         Rute web, settings, dan scheduler
database/       Migrasi, factories, dan seeders
tests/          Pest feature, unit, dan concurrency tests
```

## Keamanan dan deployment

- Mulai dari `.env.example`; jangan commit `.env`, kunci aplikasi, atau kredensial.
- Produksi wajib memakai HTTPS, `APP_DEBUG=false`, cookie sesi aman, storage impor privat, dan kredensial database dengan hak minimum.
- Jalankan `npm ci && npm run build` saat membangun aset produksi.
- Jalankan `php artisan migrate --force` hanya terhadap database produksi yang sudah diverifikasi dan memiliki backup.
- Jangan gunakan `migrate:fresh` atau rollback destruktif di produksi.
- Worker queue harus dimulai ulang setelah rilis kode: `php artisan queue:restart`.


## Lisensi

`composer.json` mencantumkan lisensi MIT dari basis Laravel React Starter Kit. Folder aplikasi saat ini belum memiliki file `LICENSE`; konfirmasikan ketentuan lisensi kode Montra dengan pemilik proyek sebelum mendistribusikannya.
