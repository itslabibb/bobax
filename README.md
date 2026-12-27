# Bib_Bux

Etalase Bib_Bux menampilkan kalkulator budget, pilihan paket, dan estimasi stok. Pelanggan bisa membandingkan harga kedua metode lalu mengecek avatar dari username Roblox saat checkout.

| Metode | 100 Robux | 500 Robux | 1.000 Robux |
| --- | ---: | ---: | ---: |
| Via Username | Rp15.000 | Rp75.000 | Rp150.000 |
| Via Gamepass | Rp13.000 | Rp65.000 | Rp130.000 |

Nominal custom dihitung sesuai metode dengan kelipatan 100 Robux. Harga, paket, dan kontak admin bisa diubah di `public/store.js`.

Pembayaran dan pengiriman dikonfirmasi lewat chat. Versi ini tidak membuat invoice, menyimpan pesanan, atau melacak status di situs.

## Jalankan lokal

Gunakan Node.js 20.12 atau lebih baru. Jalankan perintah ini dari folder proyek.

```sh
node dev.mjs
```

Buka <http://127.0.0.1:4321/>. Server lokal menyajikan folder `public` dan endpoint `/api/roblox` tanpa instalasi paket. Tekan Ctrl+C untuk berhenti. Server berkas statis saja tidak menjalankan pencarian Roblox.

## Cek akun Roblox

Masukkan username di checkout. Setelah jeda singkat atau saat tombol **Cek akun** ditekan, situs memanggil `api/roblox.mjs`. Fungsi ini memakai [pencarian username Roblox](https://create.roblox.com/docs/cloud/reference/features/users) dan [thumbnail avatar](https://create.roblox.com/docs/cloud/reference/features/thumbnails). Hanya username yang dipakai untuk mencari akun. Tidak perlu login, cookie Roblox, atau kunci API.

Pelanggan bisa mencocokkan avatar, nama tampilan, dan tautan profil. Jika akun ditemukan, draf WhatsApp memuat username dan ID Roblox. Jika avatar belum tersedia, pelanggan tetap bisa memeriksa profil. Username yang tidak ditemukan harus diperbaiki. Jika layanan tidak bisa dihubungi, pelanggan bisa mencoba lagi atau melanjutkan dengan konfirmasi manual tanpa ID.

## Stok Robux

1. Di [Bibbux Monitor](http://127.0.0.1:4317/), klik **Perbarui semua** untuk mengambil saldo terbaru.
2. Klik dua kali `Perbarui-Stok.cmd` atau jalankan `node update-stock.mjs`. Dengan Node.js 20 atau lebih baru, langkah ini menulis `public/stock.json` yang berisi total saldo tersedia, perkiraan jumlah via Username, dan waktu pengecekan. Robux pending dan data per akun tidak disalin.
3. Untuk versi lokal, muat ulang katalog. Jalankan `node update-stock.mjs --watch` jika ingin katalog lokal mengikuti perubahan data yang terbaca oleh Monitor selama perintah itu berjalan. Opsi ini membaca data yang sudah dimuat Monitor setiap 30 detik.
4. Jika sinkronisasi online belum diaktifkan, salin `public/stock.json` terbaru ke repo jika foldernya berbeda, lalu commit dan push ke branch produksi. Katalog publik memakai data dari deploy terakhir.

Perkiraan via Username membatasi saldo setiap akun dengan sisa limit bulanan akun tersebut, lalu menjumlahkannya. Admin mengonfirmasi limit harian dan ketersediaan sebelum pengiriman.

### Sinkronisasi online setiap 5 menit

1. Siapkan [Vercel Blob dengan akses Public](https://vercel.com/docs/vercel-blob/public-storage) khusus data stok Bib_Bux. Buat file `.env.stock` di folder proyek di komputer ini. Tempel token baca/tulis Blob sebagai `BLOB_READ_WRITE_TOKEN=token_kamu` di file itu. File ini diabaikan Git. Simpan token di komputer.
2. Buka Bibbux Monitor dan nyalakan **Otomatis 5 menit**. Biarkan tab Monitor terbuka dan sesi akun terhubung.
3. Klik dua kali **Mulai-Sinkron-Stok-Online.cmd**. Perlu Node.js 20.12 atau lebih baru. Tunggu pesan **Total stok berhasil dikirim ke Vercel Blob**. Interval bisa disesuaikan dengan menambah `BIBBUX_STOCK_INTERVAL_MINUTES=5` ke `.env.stock` dengan nilai 5–60.
4. Commit dan push versi proyek beserta `vercel.json` dan `public/stock-source.json` yang dibuat pada langkah sebelumnya. Jika repo ada di folder lain, salin isi proyek terbaru tanpa `.env.stock` dan `node_modules`. Setelah deploy pertama ini, stok baru masuk lewat Blob tanpa push GitHub tambahan.

Sinkronisasi membutuhkan komputer ini tetap menyala serta Monitor dan jendela sinkronisasi tetap berjalan. Pengunjung mendapat data online saat membuka katalog dan katalog yang tetap terbuka mengecek setiap 5 menit. Jika sumber online tidak tersedia, katalog menampilkan salinan dari deploy dengan waktu pengecekannya.

Program hanya mengirim total saldo, estimasi Via Username, dan waktu cek. Data yang sama diunggah ulang paling cepat setelah waktu pengecekan maju 45 menit. Penggunaan Blob mengikuti [kuota paket Vercel](https://vercel.com/docs/vercel-blob/usage-and-pricing).

## GitHub dan Vercel

1. Unggah isi folder proyek ke repo GitHub.
2. Impor repo di Vercel dan pilih folder yang berisi `vercel.json` sebagai Root Directory.
3. Gunakan preset **Other** jika diminta. Vercel menyajikan folder `public` tanpa build dan menjalankan [fungsi Node.js](https://vercel.com/docs/functions/runtimes/node-js) di folder `api`. Sertakan kedua folder saat deploy.
4. Uji `/api/roblox?username=Roblox` dan halaman checkout setelah deploy.

Font Plus Jakarta Sans disertakan dengan [lisensi OFL](public/assets/plus-jakarta-sans-license.txt).

