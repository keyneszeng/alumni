const { request } = require('../../utils/request');
Page({
  data: { votes: [] },
  onShow() { this.load(); },
  load() { request('/votes').then((votes) => this.setData({ votes })); },
  cast(e) {
    const { vid, idx } = e.currentTarget.dataset;
    request(`/votes/${vid}/cast`, 'POST', { option_index: idx }).then(() => { wx.showToast({ title: '投票成功' }); this.load(); });
  }
});
