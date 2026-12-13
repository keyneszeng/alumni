const { request } = require('../../utils/request');
Page({
  data: { content: '' },
  onInput(e) { this.setData({ content: e.detail.value }); },
  onSubmit() {
    request('/mine/feedback', 'POST', { content: this.data.content }).then(() => {
      wx.showToast({ title: '反馈已提交' });
      setTimeout(() => wx.navigateBack(), 600);
    });
  }
});
