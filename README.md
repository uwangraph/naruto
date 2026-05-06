# NARUTO Web AR

Aplikasi Web AR sederhana yang menggunakan pelacakan tangan (hand tracking) untuk memunculkan efek kekuatan Naruto (Rasengan) dan Sasuke (Chidori).

## Fitur Utama
- **Pelacakan Tangan Real-time**: Menggunakan MediaPipe untuk mendeteksi posisi tangan secara akurat.
- **Efek Visual Dinamis**: Menampilkan efek Rasengan dan Chidori yang mengikuti posisi tangan.
- **Sistem Audio**: Efek suara yang menyesuaikan dengan kekuatan chakra.
- **Kage Bunshin Mode**: Fitur klon bayangan yang dapat diaktifkan melalui gerakan tangan tertentu.
- **Struktur Kode Bersih**: File CSS dan JavaScript dipisahkan untuk kemudahan pemeliharaan.

## Cara Penggunaan
1. Pastikan Anda memiliki koneksi internet untuk memuat library MediaPipe.
2. Buka `index.html` di browser pilihan Anda (Chrome/Edge direkomendasikan).
3. Berikan izin akses kamera saat diminta.

## Kontrol
- **Tangan Terbuka (Kanan)**: Mengaktifkan kekuatan Chidori (Sasuke).
- **Tangan Terbuka (Kiri)**: Mengaktifkan kekuatan Rasengan (Naruto).
- **Kedua Tangan Mengepal & Bersentuhan**: Mengaktifkan/Menonaktifkan **Kage Bunshin Mode** (membutuhkan chakra yang cukup).
- **Adu Kekuatan**: Dekatkan kedua tangan yang sedang terbuka untuk menciptakan efek benturan chakra.

## Struktur Proyek
- `index.html`: Struktur utama halaman web.
- `style.css`: Berisi semua gaya visual dan animasi.
- `script.js`: Berisi logika pelacakan tangan, sistem partikel, dan efek audio.
- `assets/`: Folder berisi aset video untuk efek visual.

## Catatan
- Aplikasi ini membutuhkan kamera yang berfungsi dengan baik.
- Untuk performa terbaik, gunakan di lingkungan dengan pencahayaan yang cukup.