const { request } = require('../../utils/request');

Page({
  data: {
    keyword: '',
    activeDim: 'NEARBY',
    list: [],
    dims: [
      { key: 'NEARBY', label: '附近校友' },
      { key: 'INDUSTRY', label: '同行校友' },
      { key: 'INTEREST', label: '同兴趣校友' },
      { key: 'MAJOR', label: '同专业校友' },
      { key: 'YEAR', label: '同年级校友' },
      { key: 'CLASS', label: '同班级校友' }
    ]
  },
  onShow() { this.loadList(); },
  onKeyword(e) { this.setData({ keyword: e.detail.value }); },
  switchDim(e) { this.setData({ activeDim: e.currentTarget.dataset.key }, () => this.loadList()); },
  loadList() {
    request(`/alumni/match?dimension=${this.data.activeDim}&keyword=${encodeURIComponent(this.data.keyword)}`)
      .then((list) => this.setData({ list }));
  },
  exchangeCard(e) {
    request('/mine/cards/exchange', 'POST', { target_user_id: e.currentTarget.dataset.id }).then(() => {
      wx.showToast({ title: '已存入名片夹' });
    });
  }
});
