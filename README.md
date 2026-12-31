# Service & Clean

Game 3D isometrik tentang toko servis elektronik di kampung. Dibuat dengan Three.js, berjalan di browser HP dan komputer.

## Main

https://mulee-f.github.io/service-and-clean/

Bisa dibuka di HP, tablet, dan komputer. Progres tersimpan di browser masing-masing pemain.

## Menjalankan sendiri

Tidak perlu proses build. Jalankan server lokal di folder ini:

    python3 -m http.server 8000

Lalu buka http://localhost:8000

## Isi folder

- `index.html`, `ui.css`: halaman dan tampilan
- `game.js`: alur utama permainan
- `usaha.js`: jam, uang, dan hari
- `orang.js`, `gerak.js`: karakter dan gerakannya
- `tunggu.js`: antrean dan kursi tunggu
- `jalanan.js`, `lingkungan.js`, `suasana.js`: jalan, lingkungan, cuaca, dan suara
- `barang.js`, `servis.js`, `elektronik.js`: barang dan proses servis
- `assets/`: model 3D (GLB di dalam `m_*.js`), tekstur, dan gambar
- `vendor/`: Three.js
