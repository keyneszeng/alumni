const { request } = require('../../utils/request');

Page({
  data: { keyword: '', journals: [] },
  onShow() { this.load(); },
  onKeyword(e) { this.setData({ keyword: e.detail.value }); },
  load() { request(`/services/journals?keyword=${encodeURIComponent(this.data.keyword)}`).then((journals) => this.setData({ journals })); }
});
