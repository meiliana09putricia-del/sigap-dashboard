SIGAP Dashboard — paket siap deploy ke GitHub Pages

ISI:
- index.html
- style.css
- dashboard-data.js
- js/*.js

CARA DEPLOY:
1. Buat repository baru di GitHub, misalnya sigap-dashboard.
2. Upload seluruh ISI folder ini (bukan folder luarnya) ke root repository.
   Pastikan index.html berada langsung di root repository.
3. Buka repository > Settings > Pages.
4. Pada Build and deployment, pilih Deploy from a branch.
5. Pilih Branch: main dan Folder: /(root), lalu Save.
6. Tunggu proses deployment selesai. URL akan muncul di halaman Settings > Pages.
7. Buka URL tersebut untuk memeriksa dashboard.

CATATAN:
- Paket ini adalah dashboard HTML/CSS/JavaScript yang sudah ada, bukan aplikasi Streamlit.
- GitHub Pages meng-host file statis; Python tidak dijalankan di server.
- Jika mengubah data/konfigurasi, jalankan pipeline Python di komputer/Colab,
  hasilkan ulang dashboard/dashboard-data.js, lalu ganti file dashboard-data.js
  di repository GitHub dan commit perubahan.
- Dashboard saat ini menggunakan data sintetis/dummy. Jangan unggah data personel
  atau insiden yang nyata/rahasia ke repository publik.
- Peta dan beberapa library memakai CDN, sehingga browser memerlukan internet.
