const { request } = require('../../utils/request');

Page({
  data: { tab: 'HOME', overview: { total_raised: 0, total_donors: 0, recent_thanks: [], projects: [] }, directory: [], myDonations: [] },
  onShow() { this.loadAll(); },
  loadAll() {
    request('/donations/overview').then((overview) => this.setData({ overview }));
    request('/donations/directory').then((directory) => this.setData({ directory }));
    request('/donations/mine').then((myDonations) => this.setData({ myDonations })).catch(() => {});
  },
  switchTab(e) { this.setData({ tab: e.currentTarget.dataset.tab }); },
  showIntro() { wx.showModal({ title: '教育发展基金简介', content: '所有校友捐赠款项专款专用，全部用于母校基础设施建设、助学金与学科发展。', showCancel: false }); },
  onInKind() {
    wx.showModal({
      title: '实物捐赠登记',
      editable: true,
      placeholderText: '请简述拟捐赠物品（如图书/器材）',
      success: (res) => {
        if (res.confirm && res.content) {
          request('/donations/orders', 'POST', { project_id: 1, donation_type: 'IN_KIND', item_desc: res.content }).then(() => {
            wx.showToast({ title: '实物捐赠已登记' });
            this.loadAll();
          });
        }
      }
    });
  },
  goDetail(e) { wx.navigateTo({ url: `/subpackages/donation/detail?id=${e.currentTarget.dataset.id}` }); }
});
