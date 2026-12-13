const { request } = require('../../utils/request');

Page({
  data: { user: null, stats: {} },
  onShow() { request('/mine/overview').then((res) => this.setData({ user: res.user, stats: res.stats })); },
  showQr() {
    request('/mine/card-qrcode').then((res) => {
      wx.showModal({ title: '动态入校核验码 (60秒有效)', content: res.qr_payload, showCancel: false });
    });
  },
  goMallOrders() { wx.navigateTo({ url: '/subpackages/mall/index?tab=orders' }); },
  goMallAddress() { wx.navigateTo({ url: '/subpackages/mall/address' }); },
  goApps() { wx.navigateTo({ url: '/pages/mine/applications' }); },
  goMessages() { wx.navigateTo({ url: '/pages/mine/messages' }); },
  goCard() { wx.navigateTo({ url: '/pages/mine/card' }); },
  goInvites() { wx.navigateTo({ url: '/pages/mine/invites' }); },
  goAuth() { wx.navigateTo({ url: '/pages/mine/auth' }); },
  goOrgs() { wx.switchTab({ url: '/pages/organization/index' }); },
  goClasses() { wx.navigateTo({ url: '/subpackages/class-space/index' }); },
  goVotes() { wx.navigateTo({ url: '/pages/mine/votes' }); },
  goRecords(e) { wx.navigateTo({ url: `/pages/mine/my-records?type=${e.currentTarget.dataset.type}` }); },
  goFeedback() { wx.navigateTo({ url: '/pages/mine/feedback' }); },
  goProfile() { wx.navigateTo({ url: '/pages/mine/profile' }); },
  goSettings() { wx.navigateTo({ url: '/pages/mine/settings' }); }
});
