const { request } = require('../../utils/request');

Page({
  data: { date: '', stars: [] },
  onShow() { this.load(); },
  load() { request('/services/birthdays/today').then((d) => this.setData({ date: d.date, stars: d.stars })); },
  sendWish(e) {
    request('/services/birthdays/wish', 'POST', { receiver_id: e.currentTarget.dataset.id }).then(() => {
      wx.showToast({ title: '祝福已送达' });
      this.load();
    });
  }
});
