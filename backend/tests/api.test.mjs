import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/server.mjs';
import { DataStore } from '../src/store.mjs';

let server;
let baseUrl;
let alumniToken;
let adminToken;

test.before(async () => {
  const app = createApp(new DataStore(''));
  server = app.server;
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

async function api(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const json = await res.json();
  return { status: res.status, json };
}

test('1. 健康检查与首页聚合接口', async () => {
  const h = await api('/api/health');
  assert.equal(h.status, 200);
  assert.equal(h.json.data.status, 'ok');

  const home = await api('/api/home/overview');
  assert.equal(home.status, 200);
  assert.ok(home.json.data.latest_news.length >= 1);
  assert.ok(home.json.data.featured_events.length >= 1);
});

test('2. 微信登录 + 双轨学籍认证（自动匹配与人工审批）', async () => {
  // 已认证演示账号登录
  const login1 = await api('/api/auth/wx-login', {
    method: 'POST',
    body: JSON.stringify({ code: 'demo_certified' })
  });
  assert.equal(login1.status, 200);
  alumniToken = login1.json.data.token;
  assert.equal(login1.json.data.user.auth_status, 2);

  // 新校友自动匹配学籍库（苏婉清 201504009）
  const login2 = await api('/api/auth/wx-login', {
    method: 'POST',
    body: JSON.stringify({ code: 'new_user_auto' })
  });
  const token2 = login2.json.data.token;
  const verifyAuto = await api('/api/auth/verify-alumni', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token2}` },
    body: JSON.stringify({
      real_name: '苏婉清',
      student_no: '201504009',
      graduation_year: 2019,
      college: '艺术与设计学院'
    })
  });
  assert.equal(verifyAuto.status, 200);
  assert.equal(verifyAuto.json.data.mode, 'AUTO');
  assert.ok(verifyAuto.json.data.alumni_card_no.startsWith('012019'));

  // 未命中基础库 -> 转入人工审核队列，由管理员审批通过
  const login3 = await api('/api/auth/wx-login', {
    method: 'POST',
    body: JSON.stringify({ code: 'new_user_manual' })
  });
  const token3 = login3.json.data.token;
  const verifyManual = await api('/api/auth/verify-alumni', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token3}` },
    body: JSON.stringify({
      real_name: '赵启明',
      graduation_year: 2018,
      college: '物理学院',
      major: '应用物理'
    })
  });
  assert.equal(verifyManual.json.data.mode, 'MANUAL');

  const adminLogin = await api('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ username: 'admin', password: 'Admin@2026' })
  });
  assert.equal(adminLogin.status, 200);
  adminToken = adminLogin.json.data.token;

  const review = await api(`/api/admin/auth-applications/${verifyManual.json.data.application_id}/review`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ decision: 'APPROVED', remark: '核验毕业证通过' })
  });
  assert.equal(review.status, 200);
  assert.equal(review.json.data.status, 'APPROVED');
});

test('3. 字段级隐私脱敏与附近校友 LBS 检索', async () => {
  const nearby = await api('/api/alumni/match?dimension=NEARBY', {
    headers: { Authorization: `Bearer ${alumniToken}` }
  });
  assert.equal(nearby.status, 200);
  assert.ok(nearby.json.data.length >= 2);
  // 校验陈思琪（show_phone=false, show_hometown=false）被正确脱敏
  const chen = nearby.json.data.find((u) => u.real_name === '陈思琪');
  assert.ok(chen);
  assert.match(chen.phone, /\*\*\*\*/);
  assert.equal(chen.hometown, '已隐藏');
  // 校验同城深圳的周子昂距离近于上海的陈思琪
  assert.equal(nearby.json.data[0].real_name, '周子昂');
});

test('4. 组织加入、详情聚合、留言互动与活动报名', async () => {
  const joinRes = await api('/api/organizations/5/join', {
    method: 'POST',
    headers: { Authorization: `Bearer ${alumniToken}` }
  });
  assert.equal(joinRes.status, 200);

  const msgRes = await api('/api/organizations/5/messages', {
    method: 'POST',
    headers: { Authorization: `Bearer ${alumniToken}` },
    body: JSON.stringify({ content: '本周六羽毛球约球！' })
  });
  assert.equal(msgRes.status, 201);

  const detail = await api('/api/organizations/5', {
    headers: { Authorization: `Bearer ${alumniToken}` }
  });
  assert.equal(detail.json.data.joined, true);
  assert.ok(detail.json.data.messages.length >= 1);

  const reg = await api('/api/events/1/register', {
    method: 'POST',
    headers: { Authorization: `Bearer ${alumniToken}` },
    body: JSON.stringify({ remark: '前锋位置' })
  });
  assert.equal(reg.status, 200);
});

test('5. 返校预约、捐赠下单与支付回调闭环', async () => {
  const booking = await api('/api/services/campus-return', {
    method: 'POST',
    headers: { Authorization: `Bearer ${alumniToken}` },
    body: JSON.stringify({
      visit_date: '2026-12-25',
      visitor_count: 15,
      group_name: '软工2016级1班十周年返校',
      contact_phone: '13800138001'
    })
  });
  assert.equal(booking.status, 201);

  const order = await api('/api/donations/orders', {
    method: 'POST',
    headers: { Authorization: `Bearer ${alumniToken}` },
    body: JSON.stringify({ project_id: 1, amount: 200, is_anonymous: false })
  });
  assert.equal(order.status, 201);

  const cb = await api('/api/donations/wxpay-callback', {
    method: 'POST',
    body: JSON.stringify({ order_no: order.json.data.order_no })
  });
  assert.equal(cb.status, 200);
  assert.equal(cb.json.data.pay_status, 'PAID');

  const dash = await api('/api/admin/dashboard', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.equal(dash.status, 200);
  assert.ok(dash.json.data.certified_alumni_count >= 5);
});
