const { request } = require('../../utils/request');

Page({
  data: { guide: {}, form: { ticket_type: 'DIPLOMA_REISSUE', shipping_address: '', description: '' } },
  onLoad() { request('/services/archive-guide').then((guide) => this.setData({ guide })); },
  onInput(e) { this.setData({ [`form.${e.currentTarget.dataset.k}`]: e.detail.value }); },
  onSubmit() {
    request('/services/certificate-tickets', 'POST', this.data.form).then(() => wx.showToast({ title: '工单已提交' }));
  }
});
