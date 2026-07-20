// setup-admin.js
// Jalankan sekali lewat terminal untuk membuat (atau mengganti) akun admin:
//   npm run setup-admin

const path = require('path');
const fs = require('fs');
const readline = require('readline');
const bcrypt = require('bcryptjs');

const ADMIN_FILE = path.join(__dirname, 'data', 'admin.json');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

function ask(question) {
  return new Promise((resolve) => rl.question(question, resolve));
}

(async () => {
  console.log('=== Setup Akun Admin Café Lune ===');
  console.log('(Catatan: password akan terlihat saat diketik di terminal ini, pastikan tidak ada orang lain yang melihat)\n');

  if (fs.existsSync(ADMIN_FILE)) {
    const overwrite = await ask('Akun admin sudah ada. Ganti dengan akun baru? (y/n): ');
    if (overwrite.trim().toLowerCase() !== 'y') {
      console.log('Dibatalkan. Akun admin tidak diubah.');
      rl.close();
      return;
    }
  }

  let username = '';
  while (!username) {
    username = (await ask('Username admin: ')).trim();
    if (!username) console.log('Username tidak boleh kosong.');
  }

  let password = '';
  while (!password || password.length < 6) {
    password = (await ask('Password admin (minimal 6 karakter): ')).trim();
    if (!password || password.length < 6) console.log('Password minimal 6 karakter.');
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  fs.mkdirSync(path.dirname(ADMIN_FILE), { recursive: true });
  fs.writeFileSync(ADMIN_FILE, JSON.stringify({ username, passwordHash }, null, 2), 'utf-8');

  console.log(`\n✅ Akun admin "${username}" berhasil dibuat/diperbarui.`);
  console.log('Sekarang jalankan server dengan: npm start');
  rl.close();
})();
