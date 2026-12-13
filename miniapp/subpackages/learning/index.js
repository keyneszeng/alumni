const { request } = require('../../utils/request');
Page({
  data: {
    activeCat: 'ALL',
    featured: [],
    latest: [],
    cats: [
      { key: 'ALL', label: '全部课程' },
      { key: 'IT', label: 'IT/互联网' },
      { key: 'DESIGN', label: '设计/创作' },
      { key: 'MARKETING', label: '电商/营销' },
      { key: 'CERTIFICATION', label: '职业/考证' }
    ]
  },
  onShow() { this.load(); },
  switchCat(e) { this.setData({ activeCat: e.currentTarget.dataset.key }, () => this.load()); },
  load() { request(`/services/courses?category=${this.data.activeCat}`).then((d) => this.setData({ featured: d.featured, latest: d.latest })); },
  onEnroll(e) {
    request(`/services/courses/${e.currentTarget.dataset.id}/enroll`, 'POST', {}).then(() => {
      wx.showToast({ title: '已加入学习计划' });
      this.load();
    });
  }
});
