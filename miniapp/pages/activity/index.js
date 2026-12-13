const { request } = require('../../utils/request');

Page({
  data: {
    keyword: '',
    activeStatus: 'ALL',
    events: [],
    statuses: [
      { key: 'ALL', label: '全部' },
      { key: 'ONGOING', label: '进行中' },
      { key: 'UPCOMING', label: '未开始' },
      { key: 'ENDED', label: '已结束' }
    ]
  },
  onShow() { this.loadEvents(); },
  onSearchInput(e) { this.setData({ keyword: e.detail.value }); },
  switchStatus(e) { this.setData({ activeStatus: e.currentTarget.dataset.key }, () => this.loadEvents()); },
  loadEvents() {
    request(`/events?status=${this.data.activeStatus}&keyword=${encodeURIComponent(this.data.keyword)}`)
      .then((events) => this.setData({ events }));
  },
  onRegister(e) {
    request(`/events/${e.currentTarget.dataset.id}/register`, 'POST', {}).then(() => {
      wx.showToast({ title: '报名成功' });
      this.loadEvents();
    });
  },
  goCreate() { wx.navigateTo({ url: '/pages/activity/create' }); }
});
