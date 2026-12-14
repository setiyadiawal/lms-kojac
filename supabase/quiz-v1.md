# Kuis otomatis V1

Migrasi 20261214140239 sudah diterapkan pada 14 Desember 2026 WIB. Gunakan kelas dan akun uji terpisah saat memeriksa alur lengkap. Pratinjau lokal memakai basis data produksi.

## Verifikasi

1. Pastikan anon tidak dapat menjalankan public.kojac_quiz dan authenticated tidak dapat membaca kedua tabel private secara langsung.
2. Dengan pengajar yang ditugaskan, terbitkan dua soal dengan kunci A dan B. Periksa akun siswa aktif menerima soal tanpa kunci, siswa kelas lain tidak menerima kuis, dan staf biasa tidak dapat membaca rekap.
3. Kirim A dan C. Nilai siswa dan rekap pengajar harus sama-sama 50. Pengiriman kedua ditolak. Tutup kuis dan pastikan siswa kedua tidak dapat mengirim.
4. Periksa pengajar pengganti hanya pada masa tugas dan manajemen dapat membaca melalui fungsi dengan ID kelas. Pilihan kelas di halaman tetap mengikuti daftar kelas pengajar.
5. Bandingkan menit koreksi per sesi sebelum dan sesudah kuis menggantikan satu latihan kosakata rutin. Nilai tidak masuk rekap tugas umum.

## Pemulihan

Jika perlu menghentikan fitur, kembalikan aplikasi ke versi sebelumnya dan hentikan akses fungsi dalam satu transaksi. Pertahankan tabel untuk menjaga nilai. Jalankan hanya dengan persetujuan perubahan produksi.

```sql
begin;
revoke execute on function public.kojac_quiz(text,uuid,jsonb), private.kojac_quiz(text,uuid,jsonb) from authenticated;
commit;
```

Untuk mengaktifkan kembali, gunakan GRANT EXECUTE dengan daftar fungsi yang sama dan TO authenticated setelah verifikasi.

## Pilihan D opsional

Uji satu kuis dengan kunci D dan satu soal A–C. Pastikan D diterima hanya untuk soal empat pilihan, dan nilai kuis lama tetap sama. Untuk pemulihan, kembalikan UI lebih dahulu. Pertahankan fungsi baru selama ada soal empat pilihan. Jika tidak ada soal tersebut, pulihkan definisi private.kojac_quiz dari migrasi 20261214140239 dengan CREATE OR REPLACE FUNCTION tanpa menjalankan ulang pembuatan tabel.

## Analisis per soal

Migrasi 20261214151101 menambahkan analysis hanya ke hasil list dengan kelas yang diizinkan. Urutan objek mengikuti urutan soal. keyIndex dimulai dari nol. counts berisi jumlah pemilih untuk setiap opsi sesuai urutan asli. Perhitungan mengikuti cakupan rekap hasil dan tidak menambahkan peserta tanpa kiriman. Respons siswa tidak berisi analysis.

Ketiga migrasi kuis sudah diterapkan di Supabase KOJAC. Jangan menjalankan ulang migrasi lama pada produksi. Dua berkas awal disertakan kembali dari branch fitur untuk menjaga riwayat dan pemulihan.

### Uji pada basis data terisolasi

1. Buat dua soal dengan tiga dan empat opsi. Gunakan kunci B dan D. Sebelum ada jawaban, semua hitungan harus nol dan panel tidak menyarankan soal.
2. Kirim B dan A dari satu siswa, B dan D dari siswa lain. Rekap harus menunjukkan nilai 50 dan 100. Distribusi soal pertama [0,2,0] dan soal kedua [1,0,0,1]. Soal kedua harus muncul paling atas, dengan nomor asli 2.
3. Pastikan akun siswa tidak menerima analysis, results atau kunci. Pengajar yang tidak ditugaskan tidak bisa membaca hasil kelas. Periksa akses manajemen dan masa tugas pengganti dengan akun uji.
4. Periksa kuis lama, kuis tertutup, jumlah salah yang sama dan semua jawaban benar. Pastikan data individual tidak dimuat ulang per soal.

### Pemulihan

Kembalikan UI ke versi 99513e5 jika dibutuhkan. Untuk membatalkan hanya analisis, gunakan migrasi pemulihan baru yang menyalin definisi fungsi dari 20261214140919_kojac_quiz_option_d.sql setelah memeriksa tidak ada perubahan fungsi lain yang lebih baru. Pastikan nilai lama tetap sama dan list siswa tetap tidak memuat kunci. Tidak perlu menghapus tabel atau hasil.

## Monitoring Akademik · Kuis kelas

Migrasi 20261214151923 sudah diterapkan. Fungsi get_my_class_quiz_history memakai aturan penugasan pengajar dan kelas aktif yang sama dengan monitoring kosakata. Data hanya mencakup peserta aktif saat laporan dibuka. Rekap Tugas dapat berbeda karena juga menyimpan hasil peserta lama. Nomor soal yang salah dikirim sebagai indeks mulai nol, tanpa kunci atau pilihan siswa.

Gunakan pola judul “Bab 24 · Nama materi”. Pengelompokan berdasarkan awalan judul bersifat perkiraan. Gunakan judul tanpa awalan tersebut untuk kuis lintas bab. Kuis tanpa penanda tetap muncul dalam riwayat. Rerata dibulatkan dari semua nilai terkirim dalam satu bab, termasuk nilai nol. Bahan Zoom mengambil soal dengan jumlah salah tertinggi dari kuis dengan kiriman terbaru yang memiliki kesalahan dalam filter. Jika seri, nomor terkecil muncul lebih dahulu. Periksa tanggal sebelum memutuskan pembahasan.

Verifikasi di kelas uji dengan dua peserta bernama sama, satu peserta nonaktif, nilai nol, kuis terbuka dan kuis ditutup. Cocokkan ID dan waktu kiriman WIB. Uji penolakan pengajar kelas berbeda, pengganti di luar masa tugas, akun diblokir dan siswa. Pastikan akun anonim tidak memiliki EXECUTE. Jalankan node --test scripts/quiz-history.test.mjs dan uji perpindahan kelas, data kosong serta coba lagi setelah koneksi gagal.

Untuk pemulihan, kembalikan antarmuka ke a15c976 terlebih dahulu. Jika fungsi baca perlu dicabut, jalankan dengan izin produksi dalam satu transaksi. Tidak ada perubahan pada hasil atau soal.

BEGIN;
DROP FUNCTION public.get_my_class_quiz_history(uuid);
DROP FUNCTION private.get_my_class_quiz_history(uuid);
COMMIT;
