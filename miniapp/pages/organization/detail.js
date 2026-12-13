const { request } = require('../../utils/request');

Page({
  data: { orgId: '', org: null, msgInput: '' },
  onLoad(options) { this.setData({ orgId: options.id }, () => this.loadDetail()); },
  loadDetail() { request(`/organizations/${this.data.orgId}`).then((org) => this.setData({ org })); },
  showIntro() { wx.showModal({ title: '组织简介', content: this.data.org.description || '暂无简介', showCancel: false }); },
  showContact() { wx.showModal({ title: '联系方式', content: `联系人：${this.data.org.contact_name}\n电话：${this.data.org.contact_phone}`, showCancel: false }); },
  showMembers() { wx.showModal({ title: '组织成员', content: `当前共有 ${this.data.org.member_count} 位认证校友成员。`, showCancel: false }); },
  onAddAlbum() {
    wx.showModal({
      title: '新建组织相册',
      editable: true,
      placeholderText: '请输入相册标题',
      success: (res) => {
        if (res.confirm && res.content) {
          request(`/organizations/${this.data.orgId}/albums`, 'POST', { title: res.content }).then(() => this.loadDetail());
        }
      }
    });
  },
  onMsgInput(e) { this.setData({ msgInput: e.detail.value }); },
  submitMsg() {
    if (!this.data.msgInput.trim()) return;
    request(`/organizations/${this.data.orgId}/messages`, 'POST', { content: this.data.msgInput }).then(() => {
      this.setData({ msgInput: '' });
      this.loadDetail();
    });
  },
  onLeave() {
    request(`/organizations/${this.data.orgId}/leave`, 'POST').then(() => {
      wx.showToast({ title: '已退出组织' });
      this.loadDetail();
    });
  }
});
