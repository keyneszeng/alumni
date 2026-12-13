const { request } = require('../../utils/request');

Page({
  data: { form: { title: '', location: '', start_time: '2026-12-28 09:00', end_time: '2026-12-28 17:00', capacity: 100 } },
  onInput(e) { this.setData({ [`form.${e.currentTarget.dataset.k}`]: e.detail.value }); },
  onSubmit() {
    request('/events', 'POST', this.data.form).then(() => {
      wx.showToast({ title: '活动发布成功' });
      setTimeout(() => wx.navigateBack(), 800);
    });
  }
});
