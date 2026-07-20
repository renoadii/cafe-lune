// ====================== ABOUT PAGE: ACCORDION BEAN INFO ======================
const beanItems = document.querySelectorAll('.bean-item');
beanItems.forEach(item => {
    const header = item.querySelector('.bean-header');
    header.addEventListener('click', () => {
        // Tutup semua item lain
        beanItems.forEach(otherItem => {
            if (otherItem !== item) {
                otherItem.classList.remove('active');
            }
        });
        // Toggle item yang diklik
        item.classList.toggle('active');
    });
});

// ====================== MENU PAGE (menu.html) ======================
// Semua logika di bawah ini hanya berjalan jika elemen #productGrid ada di halaman,
// jadi tidak akan error saat script.js dimuat di index.html, about.html, atau contact.html.
const productGrid = document.getElementById('productGrid');

if (productGrid) {

    // ================= DATA STATE KERANJANG =================
    let cart = [];
    let tempItem = null; // Menyimpan sementara data item sebelum dimasukkan ke keranjang

    // ================= AMBIL ELEMEN DOM =================
    const orderModal = document.getElementById('orderModal');
    const modalProductName = document.getElementById('modalProductName');
    const orderQuantityInput = document.getElementById('orderQuantity');
    const drinkTypeContainer = document.getElementById('drinkTypeContainer');
    const foodActionContainer = document.getElementById('foodActionContainer');
    const btnHot = document.getElementById('btnHot');
    const btnIce = document.getElementById('btnIce');
    const btnConfirmFood = document.getElementById('btnConfirmFood');
    const btnCloseModal = document.getElementById('btnCloseModal');

    const cartItemsContainer = document.getElementById('cartItems');
    const totalPaymentElem = document.getElementById('totalPayment');
    const customerModal = document.getElementById("customerModal");
    const sendOrderBtn = document.getElementById("sendOrderBtn");
    const closeCustomerModal = document.getElementById("closeCustomerModal");
    const customerName = document.getElementById("customerName");
    const customerEmail = document.getElementById("customerEmail");
    const customerAddress = document.getElementById("customerAddress");

    // ================= 0. AMBIL DATA MENU DARI BACKEND =================
    loadMenu();

    async function loadMenu() {
        try {
            const res = await fetch('/api/menu');
            if (!res.ok) throw new Error('Gagal mengambil data menu');
            const items = await res.json();
            renderMenu(items);
        } catch (err) {
            productGrid.innerHTML = '<p class="empty-msg">Gagal memuat menu. Pastikan server backend sedang berjalan.</p>';
            console.error(err);
        }
    }

    function renderMenu(items) {
        productGrid.innerHTML = '';

        if (!items || items.length === 0) {
            productGrid.innerHTML = '<p class="empty-msg">Belum ada menu yang tersedia.</p>';
            return;
        }

        items.forEach(item => {
            const card = document.createElement('div');
            card.className = 'product-card';
            card.setAttribute('data-category', item.category);

            const formattedPrice = new Intl.NumberFormat('id-ID').format(item.price);

            card.innerHTML = `
                <div class="product-img">
                    <img src="${item.img}" alt="${item.name}">
                </div>
                <div class="product-detail">
                    <h4>${item.name}</h4>
                    <p class="description">${item.description}</p>
                    <div class="price-row">
                        <span class="price" data-price="${item.price}">Rp ${formattedPrice}</span>
                        <button class="btn-add-order">Order Now</button>
                    </div>
                </div>
            `;

            productGrid.appendChild(card);
        });

        applyActiveCategoryFilter();
    }

    // ================= 1. LOGIKA FILTER KATEGORI MENU =================
    function applyActiveCategoryFilter() {
        const activeCat = document.querySelector('.cat-item.active');
        const targetCategory = activeCat ? activeCat.getAttribute('data-category') : 'all';

        document.querySelectorAll('.product-card').forEach(card => {
            const cardCategory = card.getAttribute('data-category');

            // JIKA klik "All", tampilkan semua KECUALI kategori "bundling"
            if (targetCategory === 'all') {
                card.style.display = cardCategory !== 'bundling' ? 'flex' : 'none';
            }
            // JIKA klik kategori spesifik, cocokkan datanya
            else if (cardCategory === targetCategory) {
                card.style.display = 'flex';
            }
            // Sembunyikan jika tidak cocok
            else {
                card.style.display = 'none';
            }
        });
    }

    document.querySelectorAll('.cat-item').forEach(item => {
        item.addEventListener('click', () => {
            document.querySelector('.cat-item.active').classList.remove('active');
            item.classList.add('active');
            applyActiveCategoryFilter();
        });
    });

    // ================= 2. EVENT TOMBOL "ORDER NOW" (delegasi, karena kartu dibuat dinamis) =================
    productGrid.addEventListener('click', (e) => {
        if (!e.target.classList.contains('btn-add-order')) return;

        const productCard = e.target.closest('.product-card');
        const category = productCard.getAttribute('data-category');
        const name = productCard.querySelector('h4').innerText;
        const price = parseInt(productCard.querySelector('.price').getAttribute('data-price'));
        const img = productCard.querySelector('.product-img img').getAttribute('src');

        // Simpan data dasar produk ke state sementara
        tempItem = { name, price, img, category, type: '' };

        // Atur default tampilan modal kustom
        modalProductName.innerText = name;
        orderQuantityInput.value = 1; // Reset jumlah input ke angka 1

        // Hapus seleksi aktif tombol hot/ice dari pemesanan sebelumnya
        btnHot.classList.remove('selected');
        btnIce.classList.remove('selected');

        // Validasi Jenis Menu: Apakah produk termasuk kategori minuman?
        // Air Mineral (Mineral Water) dan Set Croissant dikecualikan dari opsi Hot/Ice
        const isDrink = (category === 'coffee' || category === 'nonCoffee' || category === 'signature')
            && name !== 'Mineral Water' && name !== 'Moon Croissant Set';

        if (isDrink) {
            // Tampilkan pilihan Hot/Ice untuk minuman, sembunyikan tombol makanan
            drinkTypeContainer.style.display = 'block';
            foodActionContainer.style.display = 'none';
        } else {
            // Sembunyikan pilihan Hot/Ice untuk makanan, tampilkan tombol konfirmasi langsung
            drinkTypeContainer.style.display = 'none';
            foodActionContainer.style.display = 'block';
        }

        // Munculkan pop-up kustom
        orderModal.classList.add('active');
    });

    // ================= 3. LOGIKA PILIHAN MINUMAN (HOT / ICE) =================
    btnHot.addEventListener('click', () => {
        prosesMasukKeranjang('Hot');
    });

    btnIce.addEventListener('click', () => {
        prosesMasukKeranjang('Ice');
    });

    function prosesMasukKeranjang(pilihanSuhu) {
        const qty = parseInt(orderQuantityInput.value);
        if (isNaN(qty) || qty <= 0) {
            alert("Silakan masukkan jumlah pesanan yang valid!");
            return;
        }
        if (tempItem) {
            tempItem.quantity = qty;
            tempItem.type = pilihanSuhu;
            addToCart(tempItem);
        }
    }

    // ================= 4. LOGIKA KONFIRMASI MAKANAN / PASTRY =================
    btnConfirmFood.addEventListener('click', () => {
        const qty = parseInt(orderQuantityInput.value);
        if (isNaN(qty) || qty <= 0) {
            alert("Silakan masukkan jumlah pesanan yang valid!");
            return;
        }
        if (tempItem) {
            tempItem.quantity = qty;
            tempItem.type = ''; // Makanan tidak memiliki tipe Hot/Ice
            addToCart(tempItem);
        }
    });

    // ================= 5. FUNGSI MENUTUP POP-UP (MODAL) =================
    // Menutup ketika tombol silang (X) diklik
    btnCloseModal.addEventListener('click', () => {
        orderModal.classList.remove('active');
        tempItem = null; // Reset data agar tidak bentrok
    });

    // Menutup ketika area hitam di luar kotak pop-up diklik
    orderModal.addEventListener('click', (e) => {
        if (e.target === orderModal) {
            orderModal.classList.remove('active');
            tempItem = null;
        }
    });

    // ================= 6. FUNGSI MEMASUKKAN ITEM KE INVOICE =================
    function addToCart(item) {
        // Cek apakah item dengan nama dan variasi suhu yang sama sudah ada di invoice
        const existingItem = cart.find(cartItem => cartItem.name === item.name && cartItem.type === item.type);

        if (existingItem) {
            // Jika sudah ada, cukup tambahkan jumlahnya saja
            existingItem.quantity += item.quantity;
        } else {
            // Jika belum ada, masukkan sebagai item baru
            cart.push({ ...item });
        }

        // Sembunyikan pop-up dan bersihkan data temporary
        orderModal.classList.remove('active');
        tempItem = null;

        // Perbarui visual invoice secara berkala
        renderInvoice();
    }

    // ================= 7. FUNGSI MENGHAPUS ITEM DARI INVOICE =================
    function removeFromCart(index) {
        cart.splice(index, 1);
        renderInvoice();
    }
    // Diekspos secara global karena dipanggil lewat atribut onclick di HTML yang dibuat dinamis
    window.removeFromCart = removeFromCart;

    // ================= 8. FUNGSI MERENDER TAMPILAN INVOICE =================
    function renderInvoice() {
        // Kosongkan container item sebelum memuat data terbaru
        cartItemsContainer.innerHTML = '';

        if (cart.length === 0) {
            cartItemsContainer.innerHTML = '<p class="empty-msg">Keranjang masih kosong</p>';
            totalPaymentElem.innerText = 'Rp 0';
            return;
        }

        let totalPayment = 0;

        cart.forEach((item, index) => {
            const itemTotal = item.price * item.quantity;
            totalPayment += itemTotal; // Hitung kalkulasi total riil langsung

            const formattedPrice = new Intl.NumberFormat('id-ID').format(item.price);

            // Membuat baris item invoice secara dinamis
            const cartItem = document.createElement('div');
            cartItem.classList.add('cart-item');

            // Menambahkan teks tanda [Hot] atau [Ice] jika item tersebut memilikinya
            const typeLabel = item.type ? ` <span style="color: var(--accent-sage); font-size: 12px; font-weight: 500;">[${item.type}]</span>` : '';

            cartItem.innerHTML = `
                <img src="${item.img}" alt="${item.name}">
                <div class="item-info">
                    <h5>${item.name}${typeLabel}</h5>
                    <span>${item.quantity} x Rp ${formattedPrice}</span>
                </div>
                <button class="btn-remove" onclick="removeFromCart(${index})">X</button>
            `;

            cartItemsContainer.appendChild(cartItem);
        });

        // Menampilkan total belanja langsung ke Total Payment (Menghilangkan subtotal dan pajak secara permanen)
        totalPaymentElem.innerText = `Rp ${new Intl.NumberFormat('id-ID').format(totalPayment)}`;
    }

    // ================= 9. LOGIKA TOMBOL CHECKOUT =================
    document.getElementById('btnCheckout').addEventListener('click', () => {
        if (cart.length === 0) {
            alert("Invoice Anda masih kosong!");
            return;
        }
        customerModal.classList.add("active");
    });

    // TOMBOL CLOSE MODAL
    closeCustomerModal.addEventListener("click", () => {
        customerModal.classList.remove("active");
    });

    // TOMBOL KIRIM PESANAN
    sendOrderBtn.addEventListener("click", async () => {
        const nama = customerName.value.trim();
        const email = customerEmail.value.trim();
        const alamat = customerAddress.value.trim();

        if (!nama || !email || !alamat) {
            alert("Mohon lengkapi data pemesan.");
            return;
        }

        // Simpan pesanan ke backend agar tercatat di Log Pesanan admin
        try {
            await fetch('/api/orders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    customerName: nama,
                    customerEmail: email,
                    customerAddress: alamat,
                    items: cart,
                }),
            });
        } catch (err) {
            console.error('Gagal menyimpan pesanan ke server:', err);
            // Tetap lanjutkan ke WhatsApp meskipun gagal tersimpan, supaya pelanggan tidak terhambat
        }

        let total = 0;
        let message = "🌙 *PESANAN CAFÉ LUNE*%0A%0A";
        message += "👤 Nama: " + nama + "%0A";
        message += "📧 Email: " + email + "%0A";
        message += "📍 Alamat: " + alamat + "%0A%0A";
        message += "━━━━━━━━━━━━%0A";

        cart.forEach(item => {
            const itemTotal = item.price * item.quantity;
            total += itemTotal;

            const typeText = item.type ? ` (${item.type})` : '';

            message += `• ${item.name}${typeText}%0A`;
            message += `${item.quantity} x Rp ${item.price.toLocaleString('id-ID')}%0A%0A`;
        });

        message += "━━━━━━━━━━━━%0A";
        message += `💰 Total: Rp ${total.toLocaleString('id-ID')}`;

        const phoneNumber = "62895372502376";
        const whatsappUrl = `https://wa.me/${phoneNumber}?text=${message}`;

        window.open(whatsappUrl, "_blank");
        customerModal.classList.remove("active");

        // Kosongkan keranjang setelah pesanan berhasil dikirim
        cart = [];
        renderInvoice();
    });

} // akhir blok khusus menu.html
