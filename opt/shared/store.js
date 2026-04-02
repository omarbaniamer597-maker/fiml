import { db } from '../shared/firebase-config.js';
import { collection, getDocs, query, orderBy } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// متغيرات عامة
let allProducts = [];
let cart = JSON.parse(localStorage.getItem('cart')) || [];
let currentFilter = 'all';
let currentSearch = '';
let currentSort = 'newest';

// تهيئة الصفحة
document.addEventListener('DOMContentLoaded', () => {
    loadProducts();
    setupEventListeners();
    updateCartDisplay();
    updateCartCount();
});

// تحميل المنتجات من Firebase
async function loadProducts() {
    try {
        const productsCollection = collection(db, 'products');
        const querySnapshot = await getDocs(query(productsCollection, orderBy('createdAt', 'desc')));
        allProducts = [];
        querySnapshot.forEach((doc) => {
            allProducts.push({
                id: doc.id,
                ...doc.data()
            });
        });
        filterAndDisplayProducts();
    } catch (error) {
        console.error('خطأ في تحميل المنتجات:', error);
        showNotification('حدث خطأ في تحميل المنتجات', 'error');
    }
}

// إعداد مستمعي الأحداث
function setupEventListeners() {
    const searchInput = document.getElementById('searchProduct');
    searchInput.addEventListener('input', (e) => {
        currentSearch = e.target.value.toLowerCase();
        filterAndDisplayProducts();
    });
    
    const sortSelect = document.getElementById('sortBy');
    sortSelect.addEventListener('change', (e) => {
        currentSort = e.target.value;
        filterAndDisplayProducts();
    });
    
    // فلترة الفئات
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.dataset.category;
            filterAndDisplayProducts();
        });
    });
    
    // مودال إتمام الطلب
    const modal = document.getElementById('checkoutModal');
    const closeModal = document.querySelector('.close-modal');
    closeModal.onclick = () => modal.classList.remove('show');
    window.onclick = (e) => {
        if (e.target === modal) modal.classList.remove('show');
    };
    
    const checkoutForm = document.getElementById('checkoutForm');
    checkoutForm.addEventListener('submit', submitOrder);
}

// فلترة وعرض المنتجات
function filterAndDisplayProducts() {
    let filtered = allProducts;
    
    if (currentFilter !== 'all') {
        filtered = filtered.filter(p => p.category === currentFilter);
    }
    
    if (currentSearch) {
        filtered = filtered.filter(p => 
            p.name.toLowerCase().includes(currentSearch) ||
            (p.description && p.description.toLowerCase().includes(currentSearch))
        );
    }
    
    switch(currentSort) {
        case 'priceAsc':
            filtered.sort((a, b) => a.price - b.price);
            break;
        case 'priceDesc':
            filtered.sort((a, b) => b.price - a.price);
            break;
        case 'nameAsc':
            filtered.sort((a, b) => a.name.localeCompare(b.name));
            break;
        default:
            filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }
    
    displayProducts(filtered);
}

// عرض المنتجات
function displayProducts(products) {
    const container = document.getElementById('productsContainer');
    
    if (products.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-box-open"></i>
                <p>لا توجد منتجات</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = products.map(product => {
        const stockStatus = product.stock === 0 ? 'out-of-stock' : 
                           product.stock < 5 ? 'low-stock' : '';
        const stockText = product.stock === 0 ? 'غير متوفر' :
                          product.stock < 5 ? `تبقى ${product.stock} قطع فقط` :
                          `متوفر: ${product.stock} قطعة`;
        
        return `
            <div class="product-card">
                <img src="${product.imageUrl || 'https://via.placeholder.com/300x200?text=No+Image'}" 
                     alt="${product.name}" class="product-image">
                ${product.stock < 5 && product.stock > 0 ? '<div class="product-badge">كمية محدودة</div>' : ''}
                <div class="product-info">
                    <h3 class="product-title">${product.name}</h3>
                    <span class="product-category">${product.category}</span>
                    <p class="product-description">${product.description || 'لا يوجد وصف'}</p>
                    <div class="product-price">${product.price} د.أ</div>
                    <div class="product-stock ${stockStatus}">
                        <i class="fas ${product.stock === 0 ? 'fa-times-circle' : 'fa-check-circle'}"></i>
                        ${stockText}
                    </div>
                    <button class="add-to-cart-btn" 
                            onclick="addToCart('${product.id}')"
                            ${product.stock === 0 ? 'disabled' : ''}>
                        <i class="fas fa-shopping-cart"></i> 
                        ${product.stock === 0 ? 'غير متوفر' : 'أضف إلى السلة'}
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

// إضافة إلى السلة
window.addToCart = function(productId) {
    const product = allProducts.find(p => p.id === productId);
    if (!product || product.stock === 0) return;
    
    const existingItem = cart.find(item => item.id === productId);
    if (existingItem) {
        if (existingItem.quantity < product.stock) {
            existingItem.quantity++;
        } else {
            showNotification('الكمية المطلوبة غير متوفرة', 'error');
            return;
        }
    } else {
        cart.push({
            id: product.id,
            name: product.name,
            price: product.price,
            quantity: 1,
            imageUrl: product.imageUrl
        });
    }
    
    localStorage.setItem('cart', JSON.stringify(cart));
    updateCartDisplay();
    updateCartCount();
    showNotification('تم إضافة المنتج إلى السلة', 'success');
};

// تحديث عرض السلة
function updateCartDisplay() {
    const cartItemsContainer = document.getElementById('cartItems');
    const cartTotalSpan = document.getElementById('cartTotal');
    
    if (cart.length === 0) {
        cartItemsContainer.innerHTML = '<div class="empty-cart">سلة المشتريات فارغة</div>';
        cartTotalSpan.textContent = '0 د.أ';
        return;
    }
    
    let total = 0;
    cartItemsContainer.innerHTML = cart.map((item, index) => {
        const itemTotal = item.price * item.quantity;
        total += itemTotal;
        
        return `
            <div class="cart-item">
                <img src="${item.imageUrl}" alt="${item.name}" class="cart-item-image">
                <div class="cart-item-details">
                    <div class="cart-item-title">${item.name}</div>
                    <div class="cart-item-price">${item.price} د.أ</div>
                    <div class="cart-item-quantity">
                        <button class="quantity-btn" onclick="updateQuantity(${index}, -1)">-</button>
                        <span>${item.quantity}</span>
                        <button class="quantity-btn" onclick="updateQuantity(${index}, 1)">+</button>
                    </div>
                    <div class="remove-item" onclick="removeFromCart(${index})">إزالة</div>
                </div>
            </div>
        `;
    }).join('');
    
    cartTotalSpan.textContent = `${total.toFixed(2)} د.أ`;
}

// تحديث عدد العناصر في السلة
function updateCartCount() {
    const count = cart.reduce((sum, item) => sum + item.quantity, 0);
    document.getElementById('cartCount').textContent = count;
}

// تحديث كمية منتج في السلة
window.updateQuantity = function(index, change) {
    const item = cart[index];
    const product = allProducts.find(p => p.id === item.id);
    
    const newQuantity = item.quantity + change;
    if (newQuantity < 1) {
        cart.splice(index, 1);
    } else if (product && newQuantity <= product.stock) {
        item.quantity = newQuantity;
    } else {
        showNotification('الكمية المطلوبة غير متوفرة', 'error');
        return;
    }
    
    localStorage.setItem('cart', JSON.stringify(cart));
    updateCartDisplay();
    updateCartCount();
};

// إزالة منتج من السلة
window.removeFromCart = function(index) {
    cart.splice(index, 1);
    localStorage.setItem('cart', JSON.stringify(cart));
    updateCartDisplay();
    updateCartCount();
    showNotification('تم إزالة المنتج من السلة', 'success');
};

// فتح/إغلاق السلة
window.toggleCart = function() {
    const cartSidebar = document.getElementById('cartSidebar');
    cartSidebar.classList.toggle('open');
};

// إتمام الطلب
window.checkout = function() {
    if (cart.length === 0) {
        showNotification('سلة المشتريات فارغة', 'error');
        return;
    }
    
    const modal = document.getElementById('checkoutModal');
    const orderSummary = document.getElementById('orderSummary');
    
    let total = 0;
    orderSummary.innerHTML = cart.map(item => {
        const itemTotal = item.price * item.quantity;
        total += itemTotal;
        return `
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                <span>${item.name} x ${item.quantity}</span>
                <span>${itemTotal.toFixed(2)} د.أ</span>
            </div>
        `;
    }).join('');
    
    orderSummary.innerHTML += `
        <hr style="margin: 10px 0;">
        <div style="display: flex; justify-content: space-between; font-weight: bold;">
            <span>المجموع الكلي:</span>
            <span>${total.toFixed(2)} د.أ</span>
        </div>
    `;
    
    modal.classList.add('show');
};

// تقديم الطلب
async function submitOrder(e) {
    e.preventDefault();
    
    const orderData = {
        customerName: document.getElementById('customerName').value,
        customerPhone: document.getElementById('customerPhone').value,
        customerAddress: document.getElementById('customerAddress').value,
        items: cart,
        total: cart.reduce((sum, item) => sum + (item.price * item.quantity), 0),
        orderDate: new Date().toISOString(),
        status: 'pending'
    };
    
    try {
        console.log('تم تقديم الطلب:', orderData);
        
        cart = [];
        localStorage.setItem('cart', JSON.stringify(cart));
        updateCartDisplay();
        updateCartCount();
        
        document.getElementById('checkoutModal').classList.remove('show');
        document.getElementById('checkoutForm').reset();
        
        showNotification('تم تقديم الطلب بنجاح! سنتواصل معك قريباً', 'success');
        document.getElementById('cartSidebar').classList.remove('open');
    } catch (error) {
        console.error('خطأ في تقديم الطلب:', error);
        showNotification('حدث خطأ في تقديم الطلب', 'error');
    }
}

// عرض الإشعارات
function showNotification(message, type) {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        background: ${type === 'success' ? '#28a745' : '#dc3545'};
        color: white;
        padding: 12px 20px;
        border-radius: 8px;
        z-index: 1300;
        font-family: 'Cairo', sans-serif;
        display: flex;
        align-items: center;
        gap: 10px;
        box-shadow: 0 2px 10px rgba(0,0,0,0.2);
        animation: slideIn 0.3s ease;
    `;
    notification.innerHTML = `
        <i class="fas ${type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'}"></i>
        <span>${message}</span>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}
