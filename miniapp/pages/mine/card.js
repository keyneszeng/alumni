const { request } = require('../../utils/request');
Page({
  data: { me: null, cards: [] },
  onShow() {
    request('/mine/overview').then((res) => this.setData({ me: res.user }));
    request('/mine/cards').then((cards) => this.setData({ cards }));
  }
});
