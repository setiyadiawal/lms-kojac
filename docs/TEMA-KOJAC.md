# Panduan UI dan UX KOJAC LMS

14 Desember 2026 WIB · Acuan pengembangan dan pratinjau lms.kojac.id

Mulai dengan halaman yang paling dekat dengan pekerjaan pengguna. Buka komponen dan CSS yang dipakai, lalu gunakan kembali struktur, kelas dan perilakunya. Jika tampilan lama berbeda-beda, ikuti tema global, standar warna KOJAC, dan pola halaman sejenis yang paling mudah digunakan.

## Peta acuan

Semua lokasi berikut relatif terhadap `src/`. Acuan visual mencakup tampilan kuis `99513e5` dan Monitoring Kuis Kelas `8d59b8f`. Gunakan versi komponen terkini saat mengembangkan fitur baru.

| Kebutuhan | Buka | Pola yang dipakai |
| --- | --- | --- |
| Navigasi dan tata letak | `components/AppShell.tsx`, `styles.css` | Menu sesuai peran, halaman aktif, navigasi ponsel, fokus saat menu dibuka, Escape untuk menutup |
| Memilih kelas dan melihat prioritas | `pages/TeacherDashboardPage.tsx`, `teacher-dashboard.css` | Identitas kelas, ringkasan singkat, tindakan yang relevan dengan kelas terpilih |
| Memilih latihan | `pages/PracticePage.tsx`, `pages/practice-page.css` | Rekomendasi fokus, penjelasan singkat dan satu langkah berikutnya |
| Mengirim atau menilai tugas | `pages/StudentAssignmentsPage.tsx`, `pages/TeacherAssignmentsPage.tsx`, `assignment-system.css` | Ringkasan per peran, formulir berlabel, tombol utama dan sekunder, hasil pengiriman |
| Menandai kondisi akademik | `features/monitoring/monitoring.css` | Teks status, ikon dan warna terbatas |

## Tema visual yang sudah digunakan

Gunakan variabel di `:root` dalam `styles.css`. Kode warna di bawah membantu pemeriksaan visual. Dalam CSS gunakan nama variabel agar perubahan tema berlaku bersama.

| Variabel | Warna | Fungsi |
| --- | --- | --- |
| `--maroon` | #7a1f2b | Aksi utama, ikon, penanda bagian |
| `--maroon-dark` | #55141d | Tombol utama saat kursor diarahkan |
| `--cream` | #f7f4f3 | Latar halaman |
| `--white` | #fff | Panel, kartu dan teks tombol utama |
| `--ink` | #22191a | Judul, soal, jawaban dan informasi utama |
| `--muted` | #746a6b | Petunjuk dan informasi pendukung |
| `--line` | #e7ddde | Garis pemisah dan batas kontrol |
| `--soft` | #f1e7e8 | Latar ikon dan penekanan ringan |

Pengecualian warna berlaku khusus untuk status. Ikuti `.ma-positive` untuk **Positif** (hijau) dan `.ma-check` untuk **Cek** (jingga). Selalu sertakan label. Untuk keadaan seperti Terbuka, Ditutup, Belum ada data dan Sedang memuat, gunakan palet utama. Ketiadaan aktivitas LMS tidak cukup untuk menyimpulkan kemampuan atau motivasi siswa.

### Susunan dan ukuran

- Pertahankan font Inter dan cadangan sistem dari tema global. Gunakan ikon Lucide seperti halaman sejenis. Pastikan kana dan kanji terbaca, termasuk ketika baris terbungkus.
- Gunakan `.page` dengan lebar maksimum 1300 px dan padding desktop 42 px. Ikuti aturan responsif yang sudah ada. Hindari pembungkus kedua yang menggandakan padding.
- Urutkan label konteks `.eyebrow`, satu judul utama `.title-icon` dan satu kalimat yang menjelaskan tindakan. Label konteks 11 px, tebal 800. Judul desktop Tugas dan Dashboard Pengajar 31–32 px. Sisakan sekitar 20 px sebelum isi.
- Gunakan `.panel` untuk satu kelompok pekerjaan. Acuan dasar berupa latar putih, garis 1 px, radius 18 px dan padding 24 px. Kartu ringkasan Tugas memakai radius 15 px, padding 15 px dan jarak 11 px. Tampilkan angka hanya jika membantu pengguna mengambil keputusan.
- Gunakan tombol utama marun berteks putih dan tombol sekunder putih bergaris dengan teks marun. Acuan tombol Tugas dan Dashboard sekitar 39–40 px, radius 10 px. Di layar sentuh, buat seluruh baris pilihan bisa diketuk.

## Panduan interaksi untuk fitur berikutnya

1. **Tetapkan tujuan per peran.** Siswa perlu tahu apa yang harus dikerjakan, cara mengirim dan hasilnya. Pengajar perlu tahu kelas aktif, siapa yang sudah merespons, dan tindak lanjut. Pertahankan pembatasan akses kelas di server.
2. **Tentukan satu aksi utama per bagian.** Gunakan kata kerja spesifik seperti “Mulai kuis”, “Kirim jawaban” atau “Lihat hasil”. Letakkan “Muat ulang” dan tindakan pendukung sebagai aksi sekunder. Tampilkan konsekuensi sebelum menerbitkan atau menutup kuis.
3. **Tampilkan kondisi dengan jelas.** Bedakan sedang memuat, data kosong, akses terbatas, gagal memuat dan gagal menyimpan. Saat proses berlangsung cegah pengiriman ganda. Saat gagal, pertahankan isian dan beri cara mencoba lagi. Gunakan pesan status yang dapat dibaca pembaca layar.
4. **Jaga konteks.** Tampilkan identitas kelas sebelum tindakan pengajar. Saat berpindah kelas, cegah data atau draf kelas sebelumnya muncul di kelas baru. Saat mengubah draf yang sudah terisi, beri kesempatan membatalkan.
5. **Buat interaksi dapat diakses.** Gunakan label yang tetap terlihat, fokus keyboard yang jelas, tombol dengan nama tindakan, serta `fieldset` dan `legend` untuk pilihan tunggal. Ikuti perilaku menu AppShell dan preferensi pengurangan gerak.

## Pola Monitoring Akademik dan Kuis Kelas

Gunakan `features/monitoring/Monitoring.tsx`, `monitoring.css`, `QuizHistoryPanel.tsx` dan `quizHistory.css` di direktori yang sama sebagai contoh untuk laporan kelas.

- Pertahankan pemilih kelas dan tombol muat ulang di kepala halaman. Tab utama memakai ikon, label dan garis marun untuk pilihan aktif. Gunakan `aria-pressed` agar status dapat dibaca teknologi bantu.
- Letakkan filter peserta dan bab sebelum hasil. Di layar sempit, susun vertikal jika label atau pilihan terpotong.
- Gunakan `.ma-overview` untuk satu ringkasan utama. Lingkaran `.ma-ring` menunjukkan bagian dari jumlah keseluruhan. Sertakan angka dan penjelasan dalam teks. Tempatkan prioritas tindakan di `.ma-aside` berwarna marun gelap.
- Gunakan kartu putih untuk nilai dengan satuan dan jumlah kiriman. Letakkan rincian di daftar `.ma-roster` yang dapat dibuka per baris. Jelaskan waktu dalam WIB. Bedakan nilai nol dari data yang belum tersedia.
- Sesuaikan pola dengan fungsi halaman. Formulir singkat cukup memakai panel dan satu tindakan utama. Gunakan indikator progres hanya jika jumlah keseluruhannya jelas.

## Contoh penerapan pada kuis Bab 24

Lihat `pages/QuizPanel.tsx` dan `pages/QuizPanel.css`. Tampilkan satu soal per layar, progres, navigasi nomor soal dan kesempatan meninjau jawaban sebelum mengirim.

| Bagian | Tampilan atau perilaku yang dituju |
| --- | --- |
| Tugas Saya | “Kerjakan kuis, kirim tugas teks atau foto, dan lihat hasilnya.” |
| Kartu kuis | Tampilkan kelas sebagai konteks, judul kuis sebagai informasi utama, lalu “5 soal · 1 kesempatan” dan status Terbuka. Bedakan nilai kuis dari rekap tugas biasa. |
| Soal | Tempatkan nomor dan pertanyaan di atas opsi. Sejajarkan radio, huruf A–D dan teks dalam satu baris. Baris lanjutan rata dengan awal teks. Gunakan marun dan latar lembut untuk opsi terpilih. |
| Pengiriman | Tampilkan jumlah soal terjawab. Jika ada yang kosong, arahkan ke soal pertama yang belum dijawab. Konfirmasi satu kali sebelum pengiriman final. |
| Hasil | Tonjolkan nilai dan status terkirim. Siswa hanya melihat nilainya sendiri. Pengajar melihat rekap kelas sesuai kewenangan. |

## Pemeriksaan sebelum rilis

- [ ] Bandingkan dengan halaman acuan pada lebar yang sama. Periksa judul, ikon, kartu, tombol, status dan ruang antarelemen.
- [ ] Periksa lebar 320, 360, 768 dan 1280 px. Navigasi AppShell berubah pada 1024 px. Ikuti breakpoint masing-masing modul untuk isi halaman.
- [ ] Coba judul panjang, teks Jepang, opsi beberapa baris, data kosong, koneksi gagal dan pengiriman ulang. Pastikan teks tidak terpotong dan halaman tidak bergulir horizontal.
- [ ] Uji dengan keyboard dan sentuhan. Pastikan fokus, pilihan dan pesan berhasil atau gagal dapat dikenali tanpa mengandalkan warna.
- [ ] Gunakan data simulasi untuk pratinjau. Pisahkan hasil uji simulasi, akun terautentikasi dan produksi. Untuk kuis, periksa bahwa simulasi tidak menghabiskan kesempatan siswa.
- [ ] Untuk perubahan aplikasi, jalankan build dan catat apa yang sudah diuji. Ukur manfaat yang relevan, misalnya waktu siswa menemukan kuis atau jumlah langkah pengajar membuka hasil kelas. Jangan mengklaim peningkatan sebelum ada pengukuran.
