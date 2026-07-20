// public/admin/admin.js
// Dipakai bersama oleh login.html dan dashboard.html

const loginForm = document.getElementById('loginForm');
const menuForm = document.getElementById('menuForm');

// ===================== HALAMAN LOGIN =====================
if (loginForm) {
    const loginError = document.getElementById('loginError');

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        loginError.classList.remove('show');

        const username = document.getElementById('username').value.trim();
        const password = document.getElementById('password').value;

        try {
            const res = await fetch('/api/admin/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password }),
            });
            const data = await res.json();

            if (data.success) {
                window.location.href = 'dashboard.html';
            } else {
                loginError.textContent = data.message || 'Username atau password salah.';
                loginError.classList.add('show');
            }
        } catch (err) {
            loginError.textContent = 'Tidak bisa terhubung ke server.';
            loginError.classList.add('show');
        }
    });
}

// ===================== HALAMAN DASHBOARD =====================
if (menuForm) {

    const whoLabel = document.getElementById('whoLabel');
    const logoutBtn = document.getElementById('logoutBtn');

    const sidebarLinks = document.querySelectorAll('.sidebar-link');
    const adminViews = document.querySelectorAll('.admin-view');

    const categoryFilterBar = document.getElementById('categoryFilterBar');
    const menuCountLabel = document.getElementById('menuCountLabel');
    let allMenuItems = [];
    let currentCategoryFilter = 'all';

    const menuFormTitle = document.getElementById('menuFormTitle');
    const menuIdInput = document.getElementById('menuId');
    const menuExistingImgInput = document.getElementById('menuExistingImg');
    const menuNameInput = document.getElementById('menuName');
    const menuCategoryInput = document.getElementById('menuCategory');
    const menuPriceInput = document.getElementById('menuPrice');
    const menuDescriptionInput = document.getElementById('menuDescription');
    const menuImageFileInput = document.getElementById('menuImageFile');
    const menuImagePreview = document.getElementById('menuImagePreview');
    const menuError = document.getElementById('menuError');
    const menuSubmitBtn = document.getElementById('menuSubmitBtn');
    const menuCancelEdit = document.getElementById('menuCancelEdit');
    const menuListEl = document.getElementById('menuList');
    const messageListEl = document.getElementById('messageList');

    const orderStatusFilterBar = document.getElementById('orderStatusFilterBar');
    const orderCountLabel = document.getElementById('orderCountLabel');
    const orderListEl = document.getElementById('orderList');
    let allOrders = [];
    let currentOrderStatusFilter = 'all';

    const ORDER_STATUSES = ['Baru', 'Diproses', 'Siap Diambil/Dikirim', 'Selesai', 'Dibatalkan'];

    const CATEGORY_LABEL = {
        signature: 'Signature',
        bundling: 'Bundling',
        coffee: 'Coffee',
        nonCoffee: 'Non Coffee',
        pastry: 'Pastry',
    };

    // ---------- SIDEBAR: NAVIGASI ANTAR HALAMAN ----------
    sidebarLinks.forEach((link) => {
        link.addEventListener('click', () => {
            const target = link.getAttribute('data-view'); // "menu" | "messages"

            sidebarLinks.forEach((l) => l.classList.remove('active'));
            link.classList.add('active');

            adminViews.forEach((view) => {
                view.classList.toggle('active', view.id === `view${target.charAt(0).toUpperCase()}${target.slice(1)}`);
            });
        });
    });

    // ---------- FILTER KATEGORI PADA DAFTAR MENU ----------
    categoryFilterBar.addEventListener('click', (e) => {
        const chip = e.target.closest('.filter-chip');
        if (!chip) return;

        categoryFilterBar.querySelectorAll('.filter-chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');

        currentCategoryFilter = chip.getAttribute('data-filter');
        renderMenuList(allMenuItems);
    });

    // ---------- FILTER STATUS PADA LOG PESANAN ----------
    orderStatusFilterBar.addEventListener('click', (e) => {
        const chip = e.target.closest('.filter-chip');
        if (!chip) return;

        orderStatusFilterBar.querySelectorAll('.filter-chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');

        currentOrderStatusFilter = chip.getAttribute('data-status-filter');
        renderOrderList(allOrders);
    });

    init();

    async function init() {
        const ok = await checkSession();
        if (!ok) {
            window.location.href = 'login.html';
            return;
        }
        loadMenu();
        loadMessages();
        loadOrders();
    }

    async function checkSession() {
        try {
            const res = await fetch('/api/admin/session');
            const data = await res.json();
            if (data.loggedIn && data.username) {
                whoLabel.textContent = `Masuk sebagai ${data.username}`;
            }
            return data.loggedIn;
        } catch (err) {
            return false;
        }
    }

    logoutBtn.addEventListener('click', async () => {
        await fetch('/api/admin/logout', { method: 'POST' });
        window.location.href = 'login.html';
    });

    // ---------- MENU: LOAD & RENDER ----------
    async function loadMenu() {
        try {
            const res = await fetch('/api/menu');
            const items = await res.json();
            allMenuItems = items || [];
            renderMenuList(allMenuItems);
        } catch (err) {
            menuListEl.innerHTML = '<p class="admin-empty">Gagal memuat menu.</p>';
        }
    }

    function renderMenuList(items) {
        const filtered = currentCategoryFilter === 'all'
            ? items
            : items.filter((item) => item.category === currentCategoryFilter);

        updateMenuCountLabel(items.length, filtered.length);

        if (!filtered || filtered.length === 0) {
            menuListEl.innerHTML = items.length === 0
                ? '<p class="admin-empty">Belum ada menu. Tambahkan menu pertama lewat formulir di atas.</p>'
                : '<p class="admin-empty">Tidak ada menu pada kategori ini.</p>';
            return;
        }

        menuListEl.innerHTML = '';
        filtered.forEach((item) => {
            const formattedPrice = new Intl.NumberFormat('id-ID').format(item.price);
            const row = document.createElement('div');
            row.className = 'menu-row';
            row.innerHTML = `
                <img src="${item.img}" alt="${item.name}">
                <div class="menu-name-wrap">
                    <div class="menu-name">${item.name}</div>
                    <div class="menu-desc">${item.description || ''}</div>
                </div>
                <span class="category-badge">${CATEGORY_LABEL[item.category] || item.category}</span>
                <span class="menu-price">Rp ${formattedPrice}</span>
                <div class="menu-actions">
                    <button class="admin-btn outline small" data-action="edit">Edit</button>
                    <button class="admin-btn danger small" data-action="delete">Hapus</button>
                </div>
            `;

            row.querySelector('[data-action="edit"]').addEventListener('click', () => startEdit(item));
            row.querySelector('[data-action="delete"]').addEventListener('click', () => deleteMenu(item.id, item.name));

            menuListEl.appendChild(row);
        });
    }

    function updateMenuCountLabel(total, shown) {
        if (currentCategoryFilter === 'all') {
            menuCountLabel.textContent = `Menampilkan semua ${total} menu.`;
        } else {
            const label = CATEGORY_LABEL[currentCategoryFilter] || currentCategoryFilter;
            menuCountLabel.textContent = `Menampilkan ${shown} menu pada kategori ${label}.`;
        }
    }

    // ---------- MENU: TAMBAH / EDIT ----------
    function startEdit(item) {
        menuIdInput.value = item.id;
        menuExistingImgInput.value = item.img || '';
        menuNameInput.value = item.name;
        menuCategoryInput.value = item.category;
        menuPriceInput.value = item.price;
        menuDescriptionInput.value = item.description || '';
        menuImageFileInput.value = '';

        if (item.img) {
            menuImagePreview.src = item.img;
            menuImagePreview.style.display = 'block';
        } else {
            menuImagePreview.style.display = 'none';
        }

        menuFormTitle.textContent = `Edit Menu: ${item.name}`;
        menuSubmitBtn.textContent = 'Update Menu';
        menuCancelEdit.style.display = 'inline-block';
        menuForm.scrollIntoView({ behavior: 'smooth' });
    }

    function resetForm() {
        menuForm.reset();
        menuIdInput.value = '';
        menuExistingImgInput.value = '';
        menuImagePreview.style.display = 'none';
        menuImagePreview.src = '';
        menuFormTitle.textContent = 'Tambah Menu Baru';
        menuSubmitBtn.textContent = 'Simpan Menu';
        menuCancelEdit.style.display = 'none';
        menuError.classList.remove('show');
    }

    menuCancelEdit.addEventListener('click', resetForm);

    // Pratinjau gambar saat file baru dipilih dari komputer
    menuImageFileInput.addEventListener('change', () => {
        const file = menuImageFileInput.files && menuImageFileInput.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            menuImagePreview.src = e.target.result;
            menuImagePreview.style.display = 'block';
        };
        reader.readAsDataURL(file);
    });

    menuForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        menuError.classList.remove('show');

        const formData = new FormData();
        formData.append('name', menuNameInput.value.trim());
        formData.append('category', menuCategoryInput.value);
        formData.append('price', menuPriceInput.value);
        formData.append('description', menuDescriptionInput.value.trim());

        const file = menuImageFileInput.files && menuImageFileInput.files[0];
        if (file) {
            formData.append('imageFile', file);
        } else if (menuExistingImgInput.value) {
            formData.append('img', menuExistingImgInput.value);
        }

        const id = menuIdInput.value;
        const isEdit = !!id;

        try {
            const res = await fetch(isEdit ? `/api/menu/${id}` : '/api/menu', {
                method: isEdit ? 'PUT' : 'POST',
                body: formData, // jangan set Content-Type manual, browser akan mengatur boundary multipart secara otomatis
            });
            const data = await res.json();

            if (!data.success) {
                menuError.textContent = data.message || 'Gagal menyimpan menu.';
                menuError.classList.add('show');
                return;
            }

            resetForm();
            loadMenu();
        } catch (err) {
            menuError.textContent = 'Tidak bisa terhubung ke server.';
            menuError.classList.add('show');
        }
    });

    async function deleteMenu(id, name) {
        if (!confirm(`Hapus menu "${name}"? Tindakan ini tidak bisa dibatalkan.`)) return;

        try {
            const res = await fetch(`/api/menu/${id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                loadMenu();
            } else {
                alert(data.message || 'Gagal menghapus menu.');
            }
        } catch (err) {
            alert('Tidak bisa terhubung ke server.');
        }
    }

    // ---------- PESAN: LOAD & RENDER ----------
    async function loadMessages() {
        try {
            const res = await fetch('/api/messages');
            const messages = await res.json();
            renderMessages(messages);
        } catch (err) {
            messageListEl.innerHTML = '<p class="admin-empty">Gagal memuat pesan.</p>';
        }
    }

    function renderMessages(messages) {
        if (!messages || messages.length === 0) {
            messageListEl.innerHTML = '<p class="admin-empty">Belum ada pesan masuk dari pelanggan.</p>';
            return;
        }

        messageListEl.innerHTML = '';
        messages.forEach((msg) => {
            const date = new Date(msg.createdAt);
            const formattedDate = date.toLocaleString('id-ID', {
                dateStyle: 'medium',
                timeStyle: 'short',
            });

            const card = document.createElement('div');
            card.className = 'message-card';
            card.innerHTML = `
                <div class="message-top">
                    <div>
                        <div class="message-from">${msg.name} · ${msg.email}</div>
                        <div class="message-meta">${formattedDate}</div>
                    </div>
                    <button class="admin-btn danger small" data-action="delete">Hapus</button>
                </div>
                <div class="message-subject">${msg.subject || '(Tanpa subjek)'}</div>
                <div class="message-body">${msg.message}</div>
            `;

            card.querySelector('[data-action="delete"]').addEventListener('click', () => deleteMessage(msg.id));
            messageListEl.appendChild(card);
        });
    }

    async function deleteMessage(id) {
        if (!confirm('Hapus pesan ini?')) return;
        try {
            const res = await fetch(`/api/messages/${id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                loadMessages();
            } else {
                alert(data.message || 'Gagal menghapus pesan.');
            }
        } catch (err) {
            alert('Tidak bisa terhubung ke server.');
        }
    }

    // ---------- LOG PESANAN: LOAD & RENDER ----------
    async function loadOrders() {
        try {
            const res = await fetch('/api/orders');
            const orders = await res.json();
            allOrders = orders || [];
            renderOrderList(allOrders);
        } catch (err) {
            orderListEl.innerHTML = '<p class="admin-empty">Gagal memuat pesanan.</p>';
        }
    }

    function statusToClass(status) {
        return 'status-' + status
            .toLowerCase()
            .replace(/\//g, '-')
            .replace(/\s+/g, '-');
    }

    function renderOrderList(orders) {
        const filtered = currentOrderStatusFilter === 'all'
            ? orders
            : orders.filter((o) => o.status === currentOrderStatusFilter);

        updateOrderCountLabel(orders.length, filtered.length);

        if (!filtered || filtered.length === 0) {
            orderListEl.innerHTML = orders.length === 0
                ? '<p class="admin-empty">Belum ada pesanan masuk dari pelanggan.</p>'
                : '<p class="admin-empty">Tidak ada pesanan dengan status ini.</p>';
            return;
        }

        orderListEl.innerHTML = '';
        filtered.forEach((order) => {
            const date = new Date(order.createdAt);
            const formattedDate = date.toLocaleString('id-ID', {
                dateStyle: 'medium',
                timeStyle: 'short',
            });
            const formattedTotal = new Intl.NumberFormat('id-ID').format(order.total);

            const itemsHtml = order.items.map((item) => {
                const typeText = item.type ? ` (${item.type})` : '';
                const itemFormattedPrice = new Intl.NumberFormat('id-ID').format(item.price);
                return `
                    <div class="order-item-row">
                        <span>${item.name}${typeText}</span>
                        <span class="item-qty">${item.quantity} x Rp ${itemFormattedPrice}</span>
                    </div>
                `;
            }).join('');

            const statusOptionsHtml = ORDER_STATUSES.map((s) =>
                `<option value="${s}" ${s === order.status ? 'selected' : ''}>${s}</option>`
            ).join('');

            const card = document.createElement('div');
            card.className = 'order-card';
            card.innerHTML = `
                <div class="order-top">
                    <div>
                        <div class="order-customer">#${order.id} · ${order.customerName}</div>
                        <div class="order-meta">${order.customerEmail} · ${formattedDate}</div>
                        <div class="order-address">📍 ${order.customerAddress}</div>
                    </div>
                    <span class="status-badge ${statusToClass(order.status)}">${order.status}</span>
                </div>

                <div class="order-items">
                    ${itemsHtml}
                </div>

                <div class="order-total">
                    <span>Total</span>
                    <span class="amount">Rp ${formattedTotal}</span>
                </div>

                <div class="order-actions">
                    <select class="order-status-select" data-action="status">
                        ${statusOptionsHtml}
                    </select>
                    <button class="admin-btn danger small" data-action="delete">Hapus</button>
                </div>
            `;

            card.querySelector('[data-action="status"]').addEventListener('change', (e) => {
                updateOrderStatus(order.id, e.target.value);
            });
            card.querySelector('[data-action="delete"]').addEventListener('click', () => deleteOrder(order.id));

            orderListEl.appendChild(card);
        });
    }

    function updateOrderCountLabel(total, shown) {
        if (currentOrderStatusFilter === 'all') {
            orderCountLabel.textContent = `Menampilkan semua ${total} pesanan.`;
        } else {
            orderCountLabel.textContent = `Menampilkan ${shown} pesanan dengan status ${currentOrderStatusFilter}.`;
        }
    }

    async function updateOrderStatus(id, status) {
        try {
            const res = await fetch(`/api/orders/${id}/status`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status }),
            });
            const data = await res.json();
            if (data.success) {
                loadOrders();
            } else {
                alert(data.message || 'Gagal mengubah status pesanan.');
                loadOrders(); // kembalikan dropdown ke status sebenarnya
            }
        } catch (err) {
            alert('Tidak bisa terhubung ke server.');
            loadOrders();
        }
    }

    async function deleteOrder(id) {
        if (!confirm(`Hapus pesanan #${id}? Tindakan ini tidak bisa dibatalkan.`)) return;

        try {
            const res = await fetch(`/api/orders/${id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                loadOrders();
            } else {
                alert(data.message || 'Gagal menghapus pesanan.');
            }
        } catch (err) {
            alert('Tidak bisa terhubung ke server.');
        }
    }
}
