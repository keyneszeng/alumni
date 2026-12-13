const { request } = require('../../utils/request');

Page({
  data: {
    activeTab: 'home',
    categories: [],
    selectedCat: 'ALL',
    keyword: '',
    products: [],
    cartItems: [],
    cartTotal: '0.00',
    orderTabs: [
      { key: 'ALL', label: '全部' },
      { key: 'UNPAID', label: '待付款' },
      { key: 'PAID', label: '待发货' },
      { key: 'SHIPPED', label: '待收货' },
      { key: 'COMPLETED', label: '已完成' },
      { key: 'REFUND', label: '退款/售后' }
    ],
    orderStatus: 'ALL',
    orders: []
  },
  onLoad(options) {
    if (options && options.tab) {
      this.setData({ activeTab: options.tab });
    }
    this.loadCategories();
  },
  onShow() {
    this.loadProducts();
    this.loadCart();
    if (this.data.activeTab === 'orders') {
      this.loadOrders();
    }
  },
  loadCategories() {
    request('/mall/categories').then((list) => this.setData({ categories: list || [] }));
  },
  loadProducts() {
    const q = [];
    if (this.data.selectedCat !== 'ALL') q.push(`category_id=${this.data.selectedCat}`);
    if (this.data.keyword.trim()) q.push(`keyword=${encodeURIComponent(this.data.keyword.trim())}`);
    const queryStr = q.length ? `?${q.join('&')}` : '';
    request(`/mall/products${queryStr}`).then((list) => this.setData({ products: list || [] }));
  },
  loadCart() {
    request('/mall/cart').then((list) => {
      const items = list || [];
      const total = items.reduce((s, it) => s + Number(it.unit_price) * Number(it.quantity), 0);
      this.setData({ cartItems: items, cartTotal: total.toFixed(2) });
    }).catch(() => {});
  },
  loadOrders() {
    request(`/mall/orders?status=${this.data.orderStatus}`).then((list) => this.setData({ orders: list || [] })).catch(() => {});
  },
  onKeywordInput(e) {
    this.setData({ keyword: e.detail.value });
  },
  onSelectCat(e) {
    this.setData({ selectedCat: e.currentTarget.dataset.id }, () => this.loadProducts());
  },
  switchMallTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ activeTab: tab });
    if (tab === 'cart') this.loadCart();
    if (tab === 'orders') this.loadOrders();
  },
  goDetail(e) {
    wx.navigateTo({ url: `/subpackages/mall/detail?id=${e.currentTarget.dataset.id}` });
  },
  onRemoveCart(e) {
    const skuId = e.currentTarget.dataset.sku;
    request(`/mall/cart/${skuId}`, 'DELETE').then(() => this.loadCart());
  },
  goCartCheckout() {
    if (!this.data.cartItems.length) return;
    const items = this.data.cartItems.map((c) => ({ sku_id: c.sku_id, quantity: c.quantity }));
    wx.setStorageSync('mall_checkout_payload', { from_cart: true, items });
    wx.navigateTo({ url: '/subpackages/mall/checkout' });
  },
  onSelectOrderStatus(e) {
    this.setData({ orderStatus: e.currentTarget.dataset.status }, () => this.loadOrders());
  },
  goOrderDetail(e) {
    wx.navigateTo({ url: `/subpackages/mall/order-detail?orderNo=${e.currentTarget.dataset.no}` });
  }
});
