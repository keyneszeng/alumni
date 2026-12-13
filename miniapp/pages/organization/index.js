const { request } = require('../../utils/request');

Page({
  data: {
    keyword: '',
    activeCategory: 'ALL',
    sortBy: 'activity',
    total: 0,
    items: [],
    categories: [
      { key: 'ALL', label: '全部' },
      { key: 'MINE', label: '我的组织' },
      { key: 'GENERAL', label: '校友总会' },
      { key: 'REGIONAL', label: '地方校友会' },
      { key: 'COLLEGE', label: '院系校友会' },
      { key: 'SPECIALTY', label: '专项校友会' }
    ]
  },
  onShow() { this.loadOrgs(); },
  onSearchInput(e) { this.setData({ keyword: e.detail.value }); },
  switchCategory(e) { this.setData({ activeCategory: e.currentTarget.dataset.key }, () => this.loadOrgs()); },
  switchSort(e) { this.setData({ sortBy: e.currentTarget.dataset.sort }, () => this.loadOrgs()); },
  loadOrgs() {
    const { activeCategory, keyword, sortBy } = this.data;
    request(`/organizations?category=${activeCategory}&sort=${sortBy}&keyword=${encodeURIComponent(keyword)}`)
      .then((res) => this.setData({ total: res.total, items: res.items }));
  },
  toggleJoin(e) {
    const { id, joined } = e.currentTarget.dataset;
    if (joined) return;
    request(`/organizations/${id}/join`, 'POST').then(() => {
      wx.showToast({ title: '已加入组织' });
      this.loadOrgs();
    });
  },
  goDetail(e) {
    wx.navigateTo({ url: `/pages/organization/detail?id=${e.currentTarget.dataset.id}` });
  },
  onCreateOrg() {
    wx.showModal({
      title: '申请创建新组织',
      editable: true,
      placeholderText: '请输入拟创建组织名称',
      success: (res) => {
        if (res.confirm && res.content) {
          request('/organizations', 'POST', { name: res.content, category: 'SPECIALTY' }).then(() => {
            wx.showToast({ title: '申请已提交审核' });
          });
        }
      }
    });
  }
});
