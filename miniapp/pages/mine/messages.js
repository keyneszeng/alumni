const { request } = require('../../utils/request');
Page({
  data: { keyword: '', list: [] },
  onShow() { this.load(); },
  onKw(e) { this.setData({ keyword: e.detail.value }); },
  load() { request(`/mine/messages?keyword=${encodeURIComponent(this.data.keyword)}`).then((list) => this.setData({ list })); }
});
