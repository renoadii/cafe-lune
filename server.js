// server.js
// Server lokal untuk website Cafe Lune + API backend (menu & kolom pesan).

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const multer = require('multer');

const app = express();
const PORT = process.env.PORT || 3000;

const DATA_DIR = path.join(__dirname, 'data');
const MENU_FILE = path.join(DATA_DIR, 'menu.json');
const MESSAGES_FILE = path.join(DATA_DIR, 'messages.json');
const ADMIN_FILE = path.join(DATA_DIR, 'admin.json');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');

const ORDER_STATUSES = ['Baru', 'Diproses', 'Siap Diambil/Dikirim', 'Selesai', 'Dibatalkan'];

const UPLOAD_DIR = path.join(__dirname, 'public', 'image', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ===================== UPLOAD GAMBAR MENU (MULTER) =====================
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // maksimal 5MB
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
      return cb(new Error('Format gambar tidak didukung. Gunakan JPG, PNG, WEBP, atau GIF.'));
    }
    cb(null, true);
  },
});

function deleteUploadedImageIfLocal(imgPath) {
  if (!imgPath || !imgPath.startsWith('/image/uploads/')) return; // jangan hapus gambar bawaan/default
  const filePath = path.join(__dirname, 'public', imgPath);
  fs.unlink(filePath, () => {}); // diamkan jika gagal/tidak ada
}

// ===================== HELPER BACA / TULIS JSON =====================
function readJSON(file, fallback) {
  try {
    if (!fs.existsSync(file)) return fallback;
    const raw = fs.readFileSync(file, 'utf-8');
    return raw.trim() ? JSON.parse(raw) : fallback;
  } catch (err) {
    console.error(`Gagal membaca ${file}:`, err.message);
    return fallback;
  }
}

function writeJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8');
}

function nextId(list) {
  return list.length ? Math.max(...list.map((i) => i.id)) + 1 : 1;
}

// ===================== MIDDLEWARE =====================
app.set('trust proxy', 1); // penting saat diakses lewat tunnel (ngrok/cloudflared)
app.use(express.json());

app.use(
  session({
    secret: 'cafe-lune-secret-ganti-jika-perlu', // boleh diganti string apa saja
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      maxAge: 1000 * 60 * 60 * 2, // 2 jam
      sameSite: 'lax',
      secure: false, // tetap false agar tetap berfungsi di http maupun tunnel https
    },
  })
);

app.use(express.static(path.join(__dirname, 'public')));

function requireAuth(req, res, next) {
  if (req.session && req.session.isAdmin) return next();
  return res.status(401).json({ success: false, message: 'Belum login sebagai admin.' });
}

function handleMulterError(err, req, res, next) {
  if (!err) return next();
  if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ success: false, message: 'Ukuran gambar maksimal 5MB.' });
  }
  return res.status(400).json({ success: false, message: err.message || 'Gagal mengunggah gambar.' });
}

// ===================== API: MENU (PUBLIK) =====================
app.get('/api/menu', (req, res) => {
  const menu = readJSON(MENU_FILE, []);
  res.json(menu);
});

// ===================== API: MENU (ADMIN) =====================
app.post('/api/menu', requireAuth, upload.single('imageFile'), handleMulterError, (req, res) => {
  const { name, category, price, description, img } = req.body || {};

  if (!name || !category || price === undefined || price === '') {
    return res.status(400).json({ success: false, message: 'Nama, kategori, dan harga wajib diisi.' });
  }

  const priceNum = Number(price);
  if (Number.isNaN(priceNum) || priceNum < 0) {
    return res.status(400).json({ success: false, message: 'Harga tidak valid.' });
  }

  let imgPath = '/image/bread-highlight.jpg';
  if (req.file) {
    imgPath = `/image/uploads/${req.file.filename}`;
  } else if (img && String(img).trim()) {
    imgPath = String(img).trim();
  }

  const menu = readJSON(MENU_FILE, []);
  const newItem = {
    id: nextId(menu),
    category: String(category),
    name: String(name).trim(),
    description: description ? String(description).trim() : '',
    price: priceNum,
    img: imgPath,
  };

  menu.push(newItem);
  writeJSON(MENU_FILE, menu);
  res.json({ success: true, item: newItem });
});

app.put('/api/menu/:id', requireAuth, upload.single('imageFile'), handleMulterError, (req, res) => {
  const id = Number(req.params.id);
  const menu = readJSON(MENU_FILE, []);
  const item = menu.find((m) => m.id === id);

  if (!item) return res.status(404).json({ success: false, message: 'Menu tidak ditemukan.' });

  const { name, category, price, description, img } = req.body || {};

  if (name !== undefined) item.name = String(name).trim();
  if (category !== undefined) item.category = String(category);
  if (description !== undefined) item.description = String(description).trim();
  if (price !== undefined) {
    const priceNum = Number(price);
    if (Number.isNaN(priceNum) || priceNum < 0) {
      return res.status(400).json({ success: false, message: 'Harga tidak valid.' });
    }
    item.price = priceNum;
  }

  if (req.file) {
    // Hapus gambar lama jika itu hasil upload sebelumnya, lalu pakai gambar baru
    deleteUploadedImageIfLocal(item.img);
    item.img = `/image/uploads/${req.file.filename}`;
  } else if (img !== undefined && String(img).trim()) {
    item.img = String(img).trim();
  }

  writeJSON(MENU_FILE, menu);
  res.json({ success: true, item });
});

app.delete('/api/menu/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  let menu = readJSON(MENU_FILE, []);
  const target = menu.find((m) => m.id === id);

  if (!target) return res.status(404).json({ success: false, message: 'Menu tidak ditemukan.' });

  deleteUploadedImageIfLocal(target.img);
  menu = menu.filter((m) => m.id !== id);
  writeJSON(MENU_FILE, menu);
  res.json({ success: true });
});

// ===================== API: KOLOM PESAN (CONTACT) =====================
// Publik: menerima pesan baru dari contact.html
app.post('/api/contact', (req, res) => {
  const { name, email, subject, message } = req.body || {};

  if (!name || !email || !message) {
    return res.status(400).json({ success: false, message: 'Nama, email, dan pesan wajib diisi.' });
  }

  const messages = readJSON(MESSAGES_FILE, []);
  const newMessage = {
    id: nextId(messages),
    name: String(name).trim(),
    email: String(email).trim(),
    subject: subject ? String(subject).trim() : '(Tanpa subjek)',
    message: String(message).trim(),
    createdAt: new Date().toISOString(),
  };

  messages.push(newMessage);
  writeJSON(MESSAGES_FILE, messages);
  res.json({ success: true });
});

// Admin: melihat & menghapus pesan
app.get('/api/messages', requireAuth, (req, res) => {
  const messages = readJSON(MESSAGES_FILE, []);
  messages.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(messages);
});

app.delete('/api/messages/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  let messages = readJSON(MESSAGES_FILE, []);
  const exists = messages.some((m) => m.id === id);

  if (!exists) return res.status(404).json({ success: false, message: 'Pesan tidak ditemukan.' });

  messages = messages.filter((m) => m.id !== id);
  writeJSON(MESSAGES_FILE, messages);
  res.json({ success: true });
});

// ===================== API: LOG PESANAN (ORDERS) =====================
// Publik: menyimpan pesanan baru saat customer checkout dari halaman Menu
app.post('/api/orders', (req, res) => {
  const { customerName, customerEmail, customerAddress, items } = req.body || {};

  if (!customerName || !customerEmail || !customerAddress) {
    return res.status(400).json({ success: false, message: 'Nama, email, dan alamat wajib diisi.' });
  }

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ success: false, message: 'Keranjang pesanan kosong.' });
  }

  const cleanItems = items.map((it) => ({
    name: String(it.name || '').trim(),
    type: it.type ? String(it.type).trim() : '',
    quantity: Number(it.quantity) || 1,
    price: Number(it.price) || 0,
  }));

  const total = cleanItems.reduce((sum, it) => sum + it.price * it.quantity, 0);

  const orders = readJSON(ORDERS_FILE, []);
  const newOrder = {
    id: nextId(orders),
    customerName: String(customerName).trim(),
    customerEmail: String(customerEmail).trim(),
    customerAddress: String(customerAddress).trim(),
    items: cleanItems,
    total,
    status: 'Baru',
    createdAt: new Date().toISOString(),
  };

  orders.push(newOrder);
  writeJSON(ORDERS_FILE, orders);
  res.json({ success: true, order: newOrder });
});

// Admin: melihat semua pesanan
app.get('/api/orders', requireAuth, (req, res) => {
  const orders = readJSON(ORDERS_FILE, []);
  orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(orders);
});

// Admin: mengubah status pesanan secara manual
app.put('/api/orders/:id/status', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body || {};

  if (!ORDER_STATUSES.includes(status)) {
    return res.status(400).json({ success: false, message: 'Status tidak valid.' });
  }

  const orders = readJSON(ORDERS_FILE, []);
  const order = orders.find((o) => o.id === id);
  if (!order) return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan.' });

  order.status = status;
  writeJSON(ORDERS_FILE, orders);
  res.json({ success: true, order });
});

// Admin: menghapus pesanan
app.delete('/api/orders/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  let orders = readJSON(ORDERS_FILE, []);
  const exists = orders.some((o) => o.id === id);

  if (!exists) return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan.' });

  orders = orders.filter((o) => o.id !== id);
  writeJSON(ORDERS_FILE, orders);
  res.json({ success: true });
});

app.get('/api/orders/statuses', requireAuth, (req, res) => {
  res.json(ORDER_STATUSES);
});

// ===================== API: LOGIN ADMIN =====================
app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body || {};
  const admin = readJSON(ADMIN_FILE, null);

  if (!admin) {
    return res.status(400).json({
      success: false,
      message: 'Akun admin belum dibuat. Jalankan "npm run setup-admin" di terminal terlebih dahulu.',
    });
  }

  if (username !== admin.username) {
    return res.status(401).json({ success: false, message: 'Username atau password salah.' });
  }

  const valid = bcrypt.compareSync(password || '', admin.passwordHash);
  if (!valid) {
    return res.status(401).json({ success: false, message: 'Username atau password salah.' });
  }

  req.session.isAdmin = true;
  req.session.username = admin.username;
  res.json({ success: true });
});

app.post('/api/admin/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ success: true });
  });
});

app.get('/api/admin/session', (req, res) => {
  const loggedIn = !!(req.session && req.session.isAdmin);
  res.json({ loggedIn, username: loggedIn ? req.session.username : null });
});

// ===================== START SERVER =====================
app.listen(PORT, () => {
  console.log('==================================================');
  console.log(`  Café Lune server berjalan di http://localhost:${PORT}`);
  console.log(`  Halaman admin:  http://localhost:${PORT}/admin/login.html`);
  if (!fs.existsSync(ADMIN_FILE)) {
    console.log('  ⚠️  Belum ada akun admin. Jalankan: npm run setup-admin');
  }
  console.log('==================================================');
});
