const { request } = require('../../utils/request');

Page({
  data: { form: { real_name: '', student_no: '', graduation_year: '', college: '', major: '' } },
  onInput(e) { this.setData({ [`form.${e.currentTarget.dataset.k}`]: e.detail.value }); },
  onSubmit() {
    request('/auth/verify-alumni', 'POST', this.data.form).then((res) => {
      wx.showModal({
        title: res.mode === 'AUTO' ? '自动认证通过' : '已转人工审核',
        content: res.mode === 'AUTO' ? `您的电子校友卡号：${res.alumni_card_no}` : '管理员将在 1-3 个工作日内完成核验。',
        showCancel: false,
        success: () => wx.navigateBack()
      });
    });
  }
});
