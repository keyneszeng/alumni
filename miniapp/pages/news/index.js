const { request } = require('../../utils/request');

Page({
  data: {
    activeCat: 'ALL',
    list: [],
    cats: [
      { key: 'ALL', label: '全部' },
      { key: 'NOTICE', label: '通知公告' },
      { key: 'ALUMNI_NEWS', label: '校友会动态' },
      { key: 'SCHOOL_NEWS', label: '母校新闻' }
    ]
  },
  onShow() { this.loadNews(); },
  switchCat(e) { this.setData({ activeCat: e.currentTarget.dataset.key }, () => this.loadNews()); },
  loadNews() { request(`/news?category=${this.data.activeCat}`).then((list) => this.setData({ list })); },
  openDetail(e) {
    request(`/news/${e.currentTarget.dataset.id}`).then((art) => {
      wx.showModal({ title: art.title, content: art.content, showCancel: false });
      this.loadNews();
    });
  }
});
