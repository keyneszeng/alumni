const { request } = require('../../utils/request');

Page({
  data: {
    addresses: [],
    form: { receiver_name: '', receiver_phone: '', region: '', detail_address: '' }
  },
  onShow() {
    this.loadAddresses();
  },
  loadAddresses() {
    request('/mall/addresses').then((list) => this.setData({ addresses: list || [] }));
  },
  onInput(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({ [`form.${field}`]: e.detail.value });
  },
  onSave() {
    const f = this.data.form;
    if (!f.receiver_name || !f.receiver_phone || !f.detail_address) {
      wx.showToast({ title: '请填写完整收货信息', icon: 'none' });
      return;
    }
    request('/mall/addresses', 'POST', { ...f, is_default: true }).then(() => {
      wx.showToast({ title: '保存成功', icon: 'success' });
      this.setData({ form: { receiver_name: '', receiver_phone: '', region: '', detail_address: '' } });
      this.loadAddresses();
    });
  }
});
