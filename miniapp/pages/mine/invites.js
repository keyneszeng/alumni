const { request } = require('../../utils/request');
Page({
  data: { list: [] },
  onShow() { this.load(); },
  load() { request('/mine/invites').then((list) => this.setData({ list })); },
  genCode() { request('/mine/invites/generate', 'POST', {}).then(() => { wx.showToast({ title: '已生成邀请码' }); this.load(); }); }
});
