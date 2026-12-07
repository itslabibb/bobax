# Bib_Bux

Versi etalase statis dengan tema putih dan biru dari desain Bib_Bux. Pelanggan memilih paket, mengisi username dan metode, lalu membuka draf pesanan langsung di WhatsApp admin.

| Metode | 100 Robux | 500 Robux | 1.000 Robux |
| --- | ---: | ---: | ---: |
| Via Username | Rp15.000 | Rp75.000 | Rp150.000 |
| Via Gamepass | Rp13.000 | Rp65.000 | Rp130.000 |

Nominal custom dihitung sesuai metode dengan kelipatan 100 Robux. Harga, paket, dan kontak admin bisa diubah di `public/store.js`.

Pembayaran dan pengiriman dikonfirmasi lewat chat. Versi ini tidak membuat invoice, menyimpan pesanan, atau melacak status di situs.

## Jalankan lokal

Dari folder proyek, jalankan:

```sh
python -m http.server 4321 --bind 127.0.0.1 --directory public
```

Buka <http://127.0.0.1:4321/>. Halaman menggunakan modul JavaScript, jadi buka melalui server lokal.

## GitHub dan Vercel

1. Unggah isi folder proyek ke repo GitHub.
2. Impor repo di Vercel dan pilih folder yang berisi `vercel.json` sebagai Root Directory.
3. Gunakan preset **Other** jika diminta. Proyek ini menyajikan folder `public` tanpa build.

