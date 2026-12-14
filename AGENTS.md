# Pedoman kerja KOJAC LMS

## Standar untuk setiap fitur, revisi antarmuka dan pratinjau

1. Baca [Tema dan interaksi KOJAC](docs/TEMA-KOJAC.md) sebelum merancang. Pilih halaman acuan dengan peran dan tugas yang paling dekat. Periksa komponen serta CSS aslinya.
2. Gunakan kembali komponen, tata letak, ikon Lucide, tipografi dan variabel tema di `src/styles.css`. Jangan tambahkan warna baru. Hijau hanya untuk Positif dan jingga hanya untuk Cek, selalu bersama label.
3. Ikuti pola interaksi halaman acuan. Pertahankan hak akses per kelas, konteks siswa atau pengajar, isian saat gagal simpan, dan progres yang sudah ada.
4. Sebelum menyatakan pekerjaan selesai, jalankan daftar pemeriksaan di panduan. Untuk perubahan aplikasi jalankan `npm run build`. Laporkan halaman acuan, ukuran layar dan alur yang diuji, serta bagian yang belum terverifikasi.
5. Jika standar berubah, perbarui panduan di repositori dan salinan di folder Dokumen induk bila tersedia. Gunakan data simulasi tanpa identitas siswa untuk contoh dan pratinjau.

Jika tersedia, ikuti juga [panduan ruang kerja induk](../../AGENTS.md). Perubahan lokal, push GitHub dan publikasi produksi merupakan langkah terpisah. Ikuti lingkup izin yang diberikan untuk setiap langkah.
