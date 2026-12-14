# Bank Soal KOJAC

Migrasi 20261214153715 diterapkan pada 14 Desember 2026 WIB. Tidak perlu dijalankan ulang. Tabel privat tidak dapat dibaca langsung oleh akun aplikasi. Fungsi memeriksa profil, status kelas dan penugasan aktif pada setiap permintaan.

## Menyiapkan latihan sebelum Zoom

1. Pilih kelas pada Tugas Pengajar. Buka Buat kuis pilihan ganda.
2. Pilih Tersimpan untuk mengambil soal berdasarkan bab dan kategori. Kuis lama menampilkan kembali soal dari kelas ini. Perlu ulasan mengurutkan soal berdasarkan jumlah respons salah. Pertimbangkan juga jumlah kiriman karena ukuran kelompok bisa berbeda.
3. Tambahkan soal yang dibutuhkan. Setiap penambahan mengisi ruang kosong pertama atau menambah baris, maksimal sepuluh. Periksa kembali kunci dan konteks. Draf hanya ada selama editor masih dimuat untuk kelas tersebut.
4. Untuk menyimpan tanpa menerbitkan, pilih nomor bab dan kategori yang sama bagi semua soal di draf lalu tekan Simpan soal. Simpan per kelompok jika bab atau kategori berbeda. Soal identik dengan urutan opsi, kunci, bab dan kategori yang sama tidak disimpan dua kali. Mengubah isi atau urutan pilihan menghasilkan versi terpisah.
5. Gunakan Acak soal atau Acak pilihan bila perlu. Pengacakan terjadi pada draf sebelum terbit. Siswa menerima urutan yang sama. Gunakan awalan judul seperti “Bab 24 · Latihan” untuk kuis satu bab agar riwayat Monitoring dapat mengelompokkannya.
6. Periksa isi lalu pilih Terbitkan kuis hanya jika siap untuk kelas tersebut. Menyimpan ke bank dan menerbitkan adalah dua tindakan terpisah. Soal dari kuis lama tidak disalin ke bank secara otomatis.

Untuk menilai manfaat, bandingkan waktu membuat lima soal dari awal dengan waktu merakit lima soal dari bank. Catat waktu hingga pemeriksaan terakhir sebelum penerbitan.

## Verifikasi

- Jalankan node --test scripts/question-bank.test.mjs. Pada kelas uji, periksa soal tiga dan empat pilihan, kecocokan kunci setelah pengacakan, penyimpanan berulang, filter, data kosong, gagal simpan dan percobaan ulang.
- Pastikan siswa, staf tanpa tugas, pengajar kelas lain dan pengganti di luar masa tugas tidak bisa memanggil list atau save untuk kelas tersebut. Periksa ulang dengan akun uji setelah deployment.
- Pastikan penyimpanan bank tidak mengubah kuis aktif maupun nilai. Gunakan data simulasi untuk contoh.

## Pemulihan

Kembalikan aplikasi ke versi 5f495c4. Bila akses bank juga perlu dinonaktifkan, jalankan berikut dengan izin perubahan produksi. Pertahankan tabel beserta soal yang tersimpan.

```sql
begin;
revoke execute on function public.class_question_bank(text,uuid,jsonb),
  private.class_question_bank(text,uuid,jsonb) from authenticated;
commit;
```

Untuk mengaktifkan kembali setelah verifikasi, gunakan GRANT EXECUTE pada kedua fungsi yang sama kepada authenticated.
