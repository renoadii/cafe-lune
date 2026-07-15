# Café Lune — Server Lokal + Backend Admin

Paket ini berisi:
- Server lokal (Node.js + Express) untuk menjalankan website Café Lune dari laptop Anda.
- Halaman **Admin** (`/admin`) dengan login, untuk **menambah/mengedit/menghapus menu** dan **melihat pesan** yang dikirim dari form di halaman Contact.
- Cara membagikan website ke orang lain lewat internet menggunakan tunnel gratis (Cloudflare Tunnel).

---

## 1. Yang dibutuhkan

- **Node.js** (versi 18 atau lebih baru). Cek dengan `node -v` di terminal. Kalau belum ada, download di https://nodejs.org (pilih versi LTS).

---

## 2. Install & jalankan

Buka terminal di folder `cafe-lune-server`, lalu jalankan satu per satu:

```bash
npm install
```

Buat akun admin (username & password sendiri, hanya sekali — bisa diulang lagi nanti kalau mau ganti):

```bash
npm run setup-admin
```

Jalankan server:

```bash
npm start
```

Lalu buka di browser:

- **Website**: http://localhost:3000
- **Admin**: http://localhost:3000/admin/login.html (login dengan username & password yang dibuat di langkah setup-admin)

Selama terminal ini terbuka dan tidak ditutup, server akan terus berjalan. Tekan `Ctrl + C` di terminal untuk mematikan server.

---

## 4. Fitur Admin

- **Tambah Menu** — isi nama, kategori, harga, deskripsi, dan unggah gambar langsung dari komputer Anda (JPG/PNG/WEBP/GIF, maksimal 5MB). Menu langsung muncul di halaman Menu website tanpa perlu edit kode.
- **Edit / Hapus Menu** — tombol Edit & Hapus tersedia di setiap baris menu. Saat edit, gambar lama otomatis terhapus jika diganti dengan gambar baru.
- **Filter Kategori** — daftar menu di admin bisa disaring per kategori (Signature, Bundling, Coffee, Non Coffee, Pastry).
- **Log Pesanan** — setiap kali pelanggan checkout di halaman Menu, pesanan otomatis tercatat di sini (nama, email, alamat, daftar item, total, waktu pesan). Status pesanan (Baru, Diproses, Siap Diambil/Dikirim, Selesai, Dibatalkan) bisa diubah manual lewat dropdown, dan bisa difilter per status. Pesanan juga bisa dihapus dari log.
- **Kolom Pesan** — semua pesan yang dikirim lewat form di halaman Contact akan muncul di sini, beserta waktu kirim, dan bisa dihapus.

Gambar yang diunggah disimpan di `public/image/uploads/`. Semua data (menu, pesan, pesanan) disimpan di folder `data/` (`menu.json`, `messages.json`, `orders.json`) dalam bentuk file teks biasa, jadi mudah dibuka/diedit manual kalau perlu.

---

## 5. Membagikan link ke orang lain lewat internet

Cara ini memakai **Cloudflare Tunnel** (gratis, tanpa perlu daftar akun) untuk membuat link sementara dari `localhost` Anda agar bisa dibuka siapa pun lewat internet. Pastikan server (`npm start`) sedang berjalan di terminal lain sebelum melakukan ini.

**Install cloudflared:**

- **Windows**: jalankan `winget install --id Cloudflare.cloudflared` di Command Prompt/PowerShell, atau download `.exe` dari https://github.com/cloudflare/cloudflared/releases
- **Mac**: `brew install cloudflared`
- **Linux**: `sudo apt install cloudflared` (atau download binary dari link GitHub di atas)

**Jalankan tunnel** (di terminal baru, server tetap jalan di terminal sebelumnya):

```bash
cloudflared tunnel --url http://localhost:3000
```

Setelah berjalan, akan muncul link seperti:

```
https://contoh-acak-123.trycloudflare.com
```

Bagikan link itu ke siapa saja — mereka bisa membuka website Anda, memesan menu, dan mengirim pesan lewat Contact, semuanya akan masuk ke laptop Anda secara langsung.

**Catatan penting:**
- Link ini **sementara**. Kalau `cloudflared` dimatikan atau dijalankan ulang, link akan berubah.
- Laptop & server (`npm start`) harus **tetap menyala** selama link mau bisa diakses orang lain.
- Halaman admin (`/admin/login.html`) tetap ikut bisa diakses lewat link ini, tapi tetap butuh password — jangan bagikan kredensial admin Anda ke orang lain.
- Kalau ke depannya butuh link **tetap/permanen** (tidak berubah-ubah dan tidak perlu laptop selalu menyala), itu berarti deploy ke layanan hosting (misalnya Render, Railway, atau VPS) — beri tahu saya kalau mau dibantu untuk itu juga.

---

## 6. Struktur folder

```
cafe-lune-server/
├── server.js          ← server utama
├── setup-admin.js      ← script buat akun admin
├── package.json
├── data/
│   ├── menu.json        ← data menu (otomatis terupdate dari Admin)
│   ├── messages.json     ← pesan dari form Contact
│   └── admin.json        ← dibuat otomatis oleh setup-admin.js
└── public/
    ├── index.html, menu.html, about.html, contact.html
    ├── style.css, script.js, admin.css
    ├── image/, logo/      ← taruh asset gambar Anda di sini
    └── admin/
        ├── login.html
        ├── dashboard.html
        └── admin.js
```
