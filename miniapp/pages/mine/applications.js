const { request } = require('../../utils/request');
Page({
  data: { items: [] },
  onShow() {
    request('/mine/applications').then((d) => {
      const items = [
        ...d.auth_applications.map((a) => ({ id: `a-${a.id}`, label: `学籍认证：${a.real_name}`, status: a.status, detail: `${a.graduation_year}届 ${a.college}` })),
        ...d.campus_return_bookings.map((b) => ({ id: `b-${b.id}`, label: `返校预约：${b.group_name || '个人返校'}`, status: b.status, detail: `日期 ${b.visit_date} · ${b.visitor_count} 人` })),
        ...d.certificate_tickets.map((t) => ({ id: `t-${t.id}`, label: `证书工单：${t.ticket_type}`, status: t.status, detail: t.description || '处理中' }))
      ];
      this.setData({ items });
    });
  }
});
