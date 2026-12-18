# Remedial kuis kelas

Migrasi 20261214154550 sudah diterapkan di Supabase KOJAC. Jangan jalankan ulang pada produksi.

## Alur

1. Siswa mengirim jawaban kuis. Nilai kuis tetap menjadi dasar monitoring dan analisis awal.
2. Setelah pengajar menutup kuis, siswa aktif di kelas aktif yang memiliki jawaban salah dapat memilih **Buka remedial**. Ini juga berlaku pada kuis lama yang sudah ditutup. Tidak ada pengiriman pesan otomatis.
3. Server memilih soal yang salah dari kiriman siswa sendiri, sesuai urutan aslinya. Siswa punya satu kesempatan opsional. Server menilai kiriman dan menyimpan hasil terpisah. Pengiriman ulang mengembalikan hasil pertama.
4. Pengajar yang ditugaskan memilih **Lihat rekap** pada kuis tertutup. Rekap hanya mencakup peserta aktif yang pernah menjawab salah. Belum berlatih tidak dihitung sebagai nilai nol.

## Verifikasi

Gunakan kelas uji dengan dua siswa. Beri tiga soal berkunci A, C, D. Kirim B, C, A untuk siswa pertama dan semua benar untuk siswa kedua. Pastikan remedial belum tersedia saat kuis terbuka. Setelah ditutup, hanya siswa pertama mendapatkan soal 1 dan 3. Jawaban A dan D menghasilkan dua benar tanpa mengubah nilai awal 33. Uji kembali setelah memuat ulang, putus koneksi saat menyimpan dan periksa bahwa tidak ada duplikasi.

Pastikan siswa tanpa kiriman, akun terblokir, peserta nonaktif, pengajar kelas lain dan pengganti yang masa tugasnya berakhir tidak mendapat data. Periksa akses anonim ditolak dan tabel privat tidak dapat dibaca langsung oleh authenticated.

## Pemulihan

Kembalikan UI ke versi Bank Soal e219048. Jika perlu menghentikan akses API, jalankan dengan persetujuan produksi. Pertahankan data untuk menjaga riwayat.

```sql
begin;
revoke execute on function public.kojac_quiz_retry(uuid,boolean,jsonb),
  private.kojac_quiz_retry(uuid,boolean,jsonb) from authenticated;
commit;
```

Untuk mengaktifkan kembali setelah verifikasi, berikan EXECUTE pada kedua fungsi tersebut kepada authenticated.
