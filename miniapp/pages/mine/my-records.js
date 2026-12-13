const { request } = require('../../utils/request');
const TITLES = { events: '我的活动', albums: '我的相册', 'my-messages': '我的留言', learning: '我的学习' };
Page({
  data: { list: [] },
  onLoad(opts) {
    const type = opts.type || 'events';
    wx.setNavigationBarTitle({ title: TITLES[type] || '我的记录' });
    request(`/mine/${type}`).then((list) => this.setData({ list }));
  }
});
