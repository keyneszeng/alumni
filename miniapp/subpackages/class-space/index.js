const { request } = require('../../utils/request');

Page({
  data: { mode: 'RANKING', classes: [] },
  onShow() { this.load(); },
  switchMode(e) { this.setData({ mode: e.currentTarget.dataset.m }, () => this.load()); },
  load() { request(`/services/classes?mode=${this.data.mode}`).then((classes) => this.setData({ classes })); },
  onCreate() {
    wx.showModal({
      title: '创建班级空间',
      editable: true,
      placeholderText: '请输入班级名称',
      success: (res) => {
        if (res.confirm && res.content) {
          request('/services/classes', 'POST', { name: res.content, graduation_year: 2020 }).then(() => this.load());
        }
      }
    });
  }
});
