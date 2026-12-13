const { request } = require('../../utils/request');

Page({
  data: {
    universityName: '星辰大学',
    greeting: '你好，校友',
    banners: [],
    latestNews: [],
    featuredEvents: [],
    spotlights: []
  },
  onShow() {
    this.loadOverview();
  },
  loadOverview() {
    request('/home/overview').then((data) => {
      this.setData({
        universityName: data.university_name,
        greeting: data.greeting,
        banners: data.banners || [],
        latestNews: data.latest_news || [],
        featuredEvents: data.featured_events || [],
        spotlights: data.alumni_spotlights || []
      });
    });
  },
  goCard() { wx.switchTab({ url: '/pages/mine/index' }); },
  goReturn() { wx.navigateTo({ url: '/pages/campus-return/index' }); },
  goMatch() { wx.navigateTo({ url: '/pages/alumni/match' }); },
  goDonation() { wx.navigateTo({ url: '/subpackages/donation/index' }); },
  goMall() { wx.navigateTo({ url: '/subpackages/mall/index' }); },
  goNews() { wx.navigateTo({ url: '/pages/news/index' }); },
  goActivities() { wx.switchTab({ url: '/pages/activity/index' }); },
  goSpotlights() { wx.navigateTo({ url: '/pages/spotlight/index' }); }
});
