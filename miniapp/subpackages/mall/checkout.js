const { request } = require('../../utils/request');

Page({
  data: {
    payload: { from_cart: false, items: [] },
    addresses: [],
    selectedAddress: null
  },
  onShow() {
    const payload = wx.getStorageSync('mall_checkout_payload') || { from_cart: false, items: [] };
    this.setData({ payload });
    request('/mall/addresses').then((list) => {
      const addrs = list || [];
      const def = addrs.find((a) => a.is_default) || addrs[0] || null;
      this.setData({ addresses: addrs, selectedAddress: def });
    }).catch(() => {});
  },
  goAddress() {
    wx.navigateTo({ url: '/subpackages/mall/address' });
  },
  onSubmitOrder() {
    if (!this.data.selectedAddress) {
      wx.showToast({ title: '请先添加收货地址', icon: 'none' });
      return;
    }
    const { items, from_cart } = this.data.payload;
    if (!items || !items.length) {
      wx.showToast({ title: '商品明细为空', icon: 'none' });
      return;
    }
    request('/mall/orders', 'POST', {
      items,
      from_cart: Boolean(from_cart),
      address_id: this.data.selectedAddress.id
    }).then((res) => {
      const orderNo = res.order.order_no;
      wx.showModal({
        title: '模拟微信商业支付',
        content: `订单 ${orderNo} 实付 ¥${res.order.pay_amount}（商户通道：${res.pay_params.merchant_channel}），是否立即完成支付？`,
        success: (modalRes) => {
          if (modalRes.confirm) {
            request('/mall/wxpay-callback', 'POST', { order_no: orderNo }).then(() => {
              wx.showToast({ title: '支付成功', icon: 'success' });
              wx.redirectTo({ url: `/subpackages/mall/order-detail?orderNo=${orderNo}` });
            });
          } else {
            wx.redirectTo({ url: `/subpackages/mall/order-detail?orderNo=${orderNo}` });
          }
        }
      });
    });
  }
});
