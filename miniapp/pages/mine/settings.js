const { request } = require('../../utils/request');

Page({
  data: { phone: '', privacy: {} },
  onLoad() {
    request('/mine/overview').then((res) => this.setData({ phone: res.user.phone }));
    request('/mine/privacy').then((privacy) => this.setData({ privacy }));
  },
  onToggle(e) {
    const k = e.currentTarget.dataset.k;
    const val = e.detail.value;
    this.setData({ [`privacy.${k}`]: val });
    request('/mine/privacy', 'PUT', { [k]: val }).then(() => wx.showToast({ title: '已更新', icon: 'none' }));
  },
  onChangePwd() {
    wx.showModal({
      title: '修改登录密码',
      editable: true,
      placeholderText: '请输入至少 8 位新密码',
      success: (res) => {
        if (res.confirm && res.content) {
          request('/mine/password', 'PUT', { new_password: res.content }).then(() => wx.showToast({ title: '密码已更新' }));
        }
      }
    });
  },
  onBindPhone() {
    wx.showModal({
      title: '绑定手机号',
      editable: true,
      placeholderText: '请输入 11 位手机号',
      success: (res) => {
        if (res.confirm && res.content) {
          request('/mine/phone', 'PUT', { phone: res.content }).then((d) => {
            this.setData({ phone: d.phone });
            wx.showToast({ title: '绑定成功' });
          });
        }
      }
    });
  },
  showDoc(e) {
    wx.showModal({ title: e.currentTarget.dataset.t, content: '本平台严格遵循《个人信息保护法》及微信小程序隐私保护规范，所有校友敏感字段均支持自主关闭展示。', showCancel: false });
  },
  onLogout() {
    wx.removeStorageSync('alumni_token');
    wx.showToast({ title: '已退出登录' });
  }
});
