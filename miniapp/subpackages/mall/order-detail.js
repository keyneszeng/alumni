const { request } = require('../../utils/request');

Page({
  data: { orderNo: '', order: null },
  onLoad(options) {
    if (options && options.orderNo) {
      this.setData({ orderNo: options.orderNo }, () => this.loadOrder());
    }
  },
  loadOrder() {
    request(`/mall/orders/${this.data.orderNo}`).then((data) => this.setData({ order: data }));
  },
  onPayNow() {
    request('/mall/wxpay-callback', 'POST', { order_no: this.data.orderNo }).then(() => {
      wx.showToast({ title: '支付成功', icon: 'success' });
      this.loadOrder();
    });
  },
  onConfirmReceipt() {
    request(`/mall/orders/${this.data.orderNo}/confirm`, 'POST').then(() => {
      wx.showToast({ title: '已确认收货', icon: 'success' });
      this.loadOrder();
    });
  },
  onApplyRefund() {
    request(`/mall/orders/${this.data.orderNo}/refund`, 'POST', { reason: '校友在小程序端申请售后退款' }).then(() => {
      wx.showToast({ title: '退款申请已提交', icon: 'success' });
      this.loadOrder();
    });
  }
});
