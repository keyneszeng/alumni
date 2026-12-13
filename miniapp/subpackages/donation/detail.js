const { request } = require('../../utils/request');

Page({
  data: { projectId: 1, presets: [50, 100, 200, 500], amount: 100, isAnonymous: false },
  onLoad(opts) { this.setData({ projectId: Number(opts.id || 1) }); },
  pickAmt(e) { this.setData({ amount: Number(e.currentTarget.dataset.val) }); },
  onAnon(e) { this.setData({ isAnonymous: e.detail.value }); },
  onDonate() {
    request('/donations/orders', 'POST', {
      project_id: this.data.projectId,
      amount: this.data.amount,
      is_anonymous: this.data.isAnonymous
    }).then((order) => {
      // 模拟微信支付成功后触发异步回调
      return request('/donations/wxpay-callback', 'POST', { order_no: order.order_no });
    }).then(() => {
      wx.showToast({ title: '感谢您的爱心捐赠！' });
      setTimeout(() => wx.navigateBack(), 800);
    });
  }
});
