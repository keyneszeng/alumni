Page({
  data: {
    services: [
      { key: 'card', icon: '卡', label: '电子校友卡', url: '/pages/mine/index', isTab: true },
      { key: 'match', icon: '遇', label: '遇见校友', url: '/pages/alumni/match' },
      { key: 'connect', icon: '联', label: '校友互联', url: '/pages/alumni/match' },
      { key: 'class', icon: '班', label: '班级空间', url: '/subpackages/class-space/index' },
      { key: 'return', icon: '返', label: '校友返校', url: '/pages/campus-return/index' },
      { key: 'mall', icon: '购', label: '校友文创商城', url: '/subpackages/mall/index' },
      { key: 'archive', icon: '档', label: '档案查询', url: '/pages/archive/index' },
      { key: 'cert', icon: '证', label: '证书补办', url: '/pages/archive/index' },
      { key: 'learn', icon: '学', label: '终身学习', url: '/subpackages/learning/index' },
      { key: 'journal', icon: '刊', label: '校友期刊', url: '/pages/journal/index' },
      { key: 'birth', icon: '祝', label: '生日祝福', url: '/pages/birthday/index' },
      { key: 'dir', icon: '录', label: '校友名录查询', url: '/pages/alumni/directory' },
      { key: 'partner', icon: '益', label: '第三方权益合作', external: true }
    ]
  },
  onTapService(e) {
    const { url, tab, ext } = e.currentTarget.dataset;
    if (ext) {
      wx.showModal({ title: '外部合作权益', content: '即将跳转至外部合作品牌专属优惠小程序（需在正式环境配置合作方 AppID）。', showCancel: false });
      return;
    }
    if (tab) wx.switchTab({ url });
    else wx.navigateTo({ url });
  }
});
