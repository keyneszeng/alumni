const { request } = require('../../utils/request');

Page({
  data: {
    product: null,
    selectedSku: null,
    quantity: 1
  },
  onLoad(options) {
    if (options && options.id) {
      this.loadDetail(options.id);
    }
  },
  loadDetail(id) {
    request(`/mall/products/${id}`).then((data) => {
      const firstSku = (data.skus && data.skus.length) ? data.skus[0] : null;
      this.setData({ product: data, selectedSku: firstSku, quantity: 1 });
    });
  },
  onSelectSku(e) {
    const id = Number(e.currentTarget.dataset.id);
    const sku = (this.data.product.skus || []).find((s) => s.id === id);
    if (sku) this.setData({ selectedSku: sku, quantity: 1 });
  },
  decQty() {
    if (this.data.quantity > 1) this.setData({ quantity: this.data.quantity - 1 });
  },
  incQty() {
    const maxStock = this.data.selectedSku ? this.data.selectedSku.stock : 1;
    if (this.data.quantity < maxStock) this.setData({ quantity: this.data.quantity + 1 });
  },
  onAddToCart() {
    if (!this.data.selectedSku) return;
    request('/mall/cart', 'POST', {
      sku_id: this.data.selectedSku.id,
      quantity: this.data.quantity
    }).then(() => {
      wx.showToast({ title: '已加入购物车', icon: 'success' });
    });
  },
  onBuyNow() {
    if (!this.data.selectedSku) return;
    wx.setStorageSync('mall_checkout_payload', {
      from_cart: false,
      items: [{ sku_id: this.data.selectedSku.id, quantity: this.data.quantity }]
    });
    wx.navigateTo({ url: '/subpackages/mall/checkout' });
  }
});
