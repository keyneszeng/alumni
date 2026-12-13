const { request } = require('../../utils/request');

Page({
  data: { rules: {}, form: { visit_date: '2026-12-26', visitor_count: 10, group_name: '', contact_phone: '' } },
  onLoad() { request('/services/campus-return/rules').then((rules) => this.setData({ rules })); },
  onInput(e) { this.setData({ [`form.${e.currentTarget.dataset.k}`]: e.detail.value }); },
  onSubmit() {
    request('/services/campus-return', 'POST', this.data.form).then(() => {
      wx.showToast({ title: '预约已提交审核' });
    });
  }
});
