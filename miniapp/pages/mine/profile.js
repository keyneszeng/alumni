const { request } = require('../../utils/request');

Page({
  data: { form: {} },
  onLoad() {
    request('/mine/overview').then((res) => this.setData({ form: res.user }));
  },
  onInput(e) { this.setData({ [`form.${e.currentTarget.dataset.k}`]: e.detail.value }); },
  onSave() {
    request('/mine/profile', 'PUT', this.data.form).then(() => {
      wx.showToast({ title: '保存成功' });
      setTimeout(() => wx.navigateBack(), 600);
    });
  }
});
