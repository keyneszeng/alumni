const { request } = require('./utils/request');

App({
  globalData: {
    token: '',
    user: null,
    universityName: '星辰大学'
  },
  onLaunch() {
    const token = wx.getStorageSync('alumni_token');
    if (token) {
      this.globalData.token = token;
      this.refreshUser();
    } else {
      this.autoLogin();
    }
  },
  autoLogin() {
    request('/auth/wx-login', 'POST', { code: 'demo_certified' })
      .then((res) => {
        this.globalData.token = res.token;
        this.globalData.user = res.user;
        wx.setStorageSync('alumni_token', res.token);
      })
      .catch(() => {});
  },
  refreshUser() {
    return request('/mine/overview', 'GET')
      .then((res) => {
        this.globalData.user = res.user;
        return res;
      })
      .catch(() => null);
  }
});
