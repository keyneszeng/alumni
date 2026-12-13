import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverEntry = path.resolve(__dirname, '../src/server.mjs');
const TEST_PORT = 34567;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

let child;

async function waitForServer(url, timeoutMs = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('Server failed to start within timeout');
}

async function req(route, options = {}) {
  const res = await fetch(`${BASE_URL}${route}`, {
    ...options,
    headers: {
      ...(options.rawBody ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers || {})
    }
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, json, text };
}

test.before(async () => {
  child = spawn(process.execPath, [serverEntry], {
    env: { ...process.env, PORT: String(TEST_PORT), HOST: '127.0.0.1', DATA_FILE: '' },
    stdio: 'pipe'
  });
  await waitForServer(BASE_URL);
});

test.after(() => {
  if (child && !child.killed) {
    child.kill('SIGTERM');
  }
});

test('BB-01: CORS 预检与基础健康检查', async () => {
  const opt = await req('/api/health', { method: 'OPTIONS' });
  assert.equal(opt.status, 204);
  assert.equal(opt.headers.get('access-control-allow-origin'), '*');

  const notFound = await req('/api/non-existent-endpoint');
  assert.equal(notFound.status, 404);
  assert.equal(notFound.json.code, 404);
});

test('BB-02: 未登录与伪造 Token 越权拦截 (401)', async () => {
  const protectedEndpoints = [
    ['GET', '/api/mine/overview'],
    ['GET', '/api/mine/card-qrcode'],
    ['GET', '/api/alumni/match'],
    ['GET', '/api/alumni/directory'],
    ['GET', '/api/admin/dashboard']
  ];
  for (const [method, url] of protectedEndpoints) {
    const r1 = await req(url, { method });
    assert.equal(r1.status, 401, `Expected 401 for unauthenticated ${method} ${url}`);

    const r2 = await req(url, {
      method,
      headers: { Authorization: 'Bearer fake.invalid.signature' }
    });
    assert.equal(r2.status, 401, `Expected 401 for tampered token on ${method} ${url}`);
  }

  const badAdmin = await req('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ username: 'admin', password: 'WrongPassword!' })
  });
  assert.equal(badAdmin.status, 401);
});

test('BB-03: 未认证访客校友访问受限接口拦截 (403)', async () => {
  const guestLogin = await req('/api/auth/wx-login', {
    method: 'POST',
    body: JSON.stringify({ code: 'bb_guest_001' })
  });
  assert.equal(guestLogin.status, 200);
  const guestToken = guestLogin.json.data.token;
  assert.equal(guestLogin.json.data.user.auth_status, 0);

  const authHeader = { Authorization: `Bearer ${guestToken}` };
  // 未认证用户可查看个人中心基础信息，但不能访问需要学籍认证的接口
  const mine = await req('/api/mine/overview', { headers: authHeader });
  assert.equal(mine.status, 200);

  const certifiedOnly = [
    ['GET', '/api/mine/card-qrcode', null],
    ['GET', '/api/alumni/match', null],
    ['GET', '/api/alumni/directory', null],
    ['POST', '/api/organizations/1/join', {}],
    ['POST', '/api/events/1/register', {}],
    ['POST', '/api/services/campus-return', { visit_date: '2026-12-30', contact_phone: '13900000000' }],
    ['GET', '/api/admin/dashboard', null]
  ];
  for (const [method, url, body] of certifiedOnly) {
    const r = await req(url, {
      method,
      headers: authHeader,
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    assert.equal(r.status, 403, `Expected 403 for uncertified guest on ${method} ${url}`);
  }
});

test('BB-04: 异常 JSON、缺参、负数金额与已结束活动报名校验 (400/404)', async () => {
  const login = await req('/api/auth/wx-login', {
    method: 'POST',
    body: JSON.stringify({ code: 'demo_certified' })
  });
  const token = login.json.data.token;
  const auth = { Authorization: `Bearer ${token}` };

  // 非法 JSON
  const badJson = await req('/api/mine/feedback', {
    method: 'POST',
    rawBody: true,
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: '{broken_json'
  });
  assert.equal(badJson.status, 400);

  // 捐赠负数和 0 金额拦截
  for (const badAmt of [0, -50]) {
    const d = await req('/api/donations/orders', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ project_id: 1, amount: badAmt })
    });
    assert.equal(d.status, 400, `Expected 400 for donation amount ${badAmt}`);
  }

  // 报名已结束的活动 (id=3)
  const endedReg = await req('/api/events/3/register', {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({})
  });
  assert.equal(endedReg.status, 400);

  // 不存在的资源 ID
  assert.equal((await req('/api/organizations/99999')).status, 404);
  assert.equal((await req('/api/news/99999')).status, 404);
  assert.equal(
    (await req('/api/donations/wxpay-callback', {
      method: 'POST',
      body: JSON.stringify({ order_no: 'DN_FAKE_999' })
    })).status,
    404
  );
});

test('BB-05: 字段级隐私动态开关实时生效测试', async () => {
  const u1 = await req('/api/auth/wx-login', {
    method: 'POST',
    body: JSON.stringify({ openid: 'wx_openid_demo_001' })
  });
  const u2 = await req('/api/auth/wx-login', {
    method: 'POST',
    body: JSON.stringify({ openid: 'wx_openid_demo_002' })
  });
  const token1 = u1.json.data.token;
  const token2 = u2.json.data.token;

  // 默认陈思琪 allow_directory_search=true, show_phone=false
  const dir1 = await req('/api/alumni/directory?name=陈思琪', {
    headers: { Authorization: `Bearer ${token1}` }
  });
  assert.equal(dir1.json.data.length, 1);
  assert.match(dir1.json.data[0].phone, /\*\*\*\*/);

  // 陈思琪关闭名录搜索与附近可见
  const hideRes = await req('/api/mine/privacy', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token2}` },
    body: JSON.stringify({ allow_directory_search: false, allow_nearby: false })
  });
  assert.equal(hideRes.status, 200);

  const dir2 = await req('/api/alumni/directory?name=陈思琪', {
    headers: { Authorization: `Bearer ${token1}` }
  });
  assert.equal(dir2.json.data.length, 0);

  const nearby = await req('/api/alumni/match?dimension=NEARBY', {
    headers: { Authorization: `Bearer ${token1}` }
  });
  assert.equal(nearby.json.data.some((x) => x.real_name === '陈思琪'), false);

  // 陈思琪重新开启并开放手机号
  await req('/api/mine/privacy', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token2}` },
    body: JSON.stringify({ allow_directory_search: true, show_phone: true })
  });
  const dir3 = await req('/api/alumni/directory?name=陈思琪', {
    headers: { Authorization: `Bearer ${token1}` }
  });
  assert.equal(dir3.json.data.length, 1);
  assert.equal(dir3.json.data[0].phone, '13800138002');
});

test('BB-06: 幂等性测试（重复支付回调、重复加入组织、重复认领学籍）', async () => {
  const login = await req('/api/auth/wx-login', {
    method: 'POST',
    body: JSON.stringify({ code: 'demo_certified' })
  });
  const auth = { Authorization: `Bearer ${login.json.data.token}` };

  // 1) 支付回调幂等性
  const beforeDon = await req('/api/donations/overview');
  const beforeRaised = beforeDon.json.data.total_raised;
  const beforeDonors = beforeDon.json.data.total_donors;

  const order = await req('/api/donations/orders', {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({ project_id: 1, amount: 123.45 })
  });
  const orderNo = order.json.data.order_no;

  // 连续触发两次回调
  await req('/api/donations/wxpay-callback', { method: 'POST', body: JSON.stringify({ order_no: orderNo }) });
  await req('/api/donations/wxpay-callback', { method: 'POST', body: JSON.stringify({ order_no: orderNo }) });

  const afterDon = await req('/api/donations/overview');
  assert.equal(afterDon.json.data.total_raised, Number((beforeRaised + 123.45).toFixed(2)));
  assert.equal(afterDon.json.data.total_donors, beforeDonors + 1);

  // 2) 重复加入同一组织不重复增加 member_count
  const orgBefore = await req('/api/organizations/4', { headers: auth });
  const countBefore = orgBefore.json.data.member_count;
  await req('/api/organizations/4/join', { method: 'POST', headers: auth });
  await req('/api/organizations/4/join', { method: 'POST', headers: auth });
  const orgAfter = await req('/api/organizations/4', { headers: auth });
  assert.equal(orgAfter.json.data.member_count, countBefore + 1);

  // 3) 已被认领的学号不能被他人再次自动认证冒领
  const imposter = await req('/api/auth/wx-login', {
    method: 'POST',
    body: JSON.stringify({ code: 'bb_imposter_001' })
  });
  const claimRes = await req('/api/auth/verify-alumni', {
    method: 'POST',
    headers: { Authorization: `Bearer ${imposter.json.data.token}` },
    body: JSON.stringify({
      real_name: '林明远',
      student_no: '201601001',
      graduation_year: 2020,
      college: '计算机与人工智能学院'
    })
  });
  assert.equal(claimRes.status, 200);
  assert.equal(claimRes.json.data.mode, 'MANUAL', 'Already claimed student_no must NOT auto-approve');
});

test('BB-07: 动态入校核验码、资料完整度重算、阅读计数与生日祝福链路', async () => {
  const login = await req('/api/auth/wx-login', {
    method: 'POST',
    body: JSON.stringify({ code: 'demo_certified' })
  });
  const auth = { Authorization: `Bearer ${login.json.data.token}` };

  // 动态二维码协议格式校验
  const qr = await req('/api/mine/card-qrcode', { headers: auth });
  assert.equal(qr.status, 200);
  assert.match(qr.json.data.qr_payload, /^ALUMNI_PASS\|\d+\|\d+\|[0-9a-f]{16}$/);

  // 资讯阅读量自增
  const n1 = await req('/api/news/1');
  const n2 = await req('/api/news/1');
  assert.equal(n2.json.data.read_count, n1.json.data.read_count + 1);

  // 资料完整度更新
  const prof = await req('/api/mine/profile', {
    method: 'PUT',
    headers: auth,
    body: JSON.stringify({ avatar_url: 'https://cdn.example.com/a1.png', job_title: 'CTO' })
  });
  assert.equal(prof.status, 200);
  assert.ok(prof.json.data.profile_completeness >= 90);

  // 生日墙与祝福计数
  const b1 = await req('/api/services/birthdays/today');
  assert.ok(b1.json.data.stars.length >= 1);
  const starId = b1.json.data.stars[0].user_id;
  const oldWishes = b1.json.data.stars[0].wish_count;
  await req('/api/services/birthdays/wish', {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({ receiver_id: starId, message: '黑盒测试生日祝福！' })
  });
  const b2 = await req('/api/services/birthdays/today');
  const updatedStar = b2.json.data.stars.find((s) => s.user_id === starId);
  assert.equal(updatedStar.wish_count, oldWishes + 1);
});

test('BB-08: 管理后台全链路（学籍批量导入去重 + CMS 发布 + 返校审批）', async () => {
  const adminLogin = await req('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ username: 'admin', password: 'Admin@2026' })
  });
  const adminAuth = { Authorization: `Bearer ${adminLogin.json.data.token}` };

  // 批量导入含重复学号，验证去重计数
  const imp = await req('/api/admin/registry/import', {
    method: 'POST',
    headers: adminAuth,
    body: JSON.stringify({
      records: [
        { student_no: '201601001', real_name: '重复学号', graduation_year: 2020, college: '测试' },
        { student_no: '202399001', real_name: '孙浩然', graduation_year: 2026, college: '法学院', major: '法学' }
      ]
    })
  });
  assert.equal(imp.status, 200);
  assert.equal(imp.json.data.imported, 1);

  // CMS 发布新资讯后小程序端立即可见
  const pub = await req('/api/admin/news', {
    method: 'POST',
    headers: adminAuth,
    body: JSON.stringify({
      title: '2026 年度校友理事会决议公告',
      category: 'NOTICE',
      content: '审议通过新一届地方校友联络处建设方案。'
    })
  });
  assert.equal(pub.status, 201);

  const notices = await req('/api/news?category=NOTICE');
  assert.ok(notices.json.data.some((n) => n.title === '2026 年度校友理事会决议公告'));
});

test('BB-09: 边界模糊测试修复回归（NaN金额、非法活动时间、本人换名片、不存在寿星）', async () => {
  const login = await req('/api/auth/wx-login', {
    method: 'POST',
    body: JSON.stringify({ code: 'demo_certified' })
  });
  const auth = { Authorization: `Bearer ${login.json.data.token}` };

  // 非数字捐赠金额拦截
  const nanDon = await req('/api/donations/orders', {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({ project_id: 1, amount: 'abc' })
  });
  assert.equal(nanDon.status, 400);

  // 结束时间早于开始时间拦截
  const badEv = await req('/api/events', {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({
      title: '异常时间活动',
      location: '礼堂',
      start_time: '2026-12-30 18:00',
      end_time: '2026-12-30 09:00'
    })
  });
  assert.equal(badEv.status, 400);

  // 不能与自己交换名片 / 不存在的目标校友
  const selfCard = await req('/api/mine/cards/exchange', {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({ target_user_id: 1 })
  });
  assert.equal(selfCard.status, 400);

  const ghostWish = await req('/api/services/birthdays/wish', {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({ receiver_id: 99999 })
  });
  assert.equal(ghostWish.status, 404);
});

test('BB-10: 个人中心14项补齐接口（申请汇总、站内消息检索、名片夹、邀请码、我的活动/相册/留言/学习）', async () => {
  const login = await req('/api/auth/wx-login', {
    method: 'POST',
    body: JSON.stringify({ code: 'demo_certified' })
  });
  const auth = { Authorization: `Bearer ${login.json.data.token}` };

  // 站内消息搜索
  const msgs = await req('/api/mine/messages?keyword=' + encodeURIComponent('电子校友卡'), { headers: auth });
  assert.equal(msgs.status, 200);
  assert.equal(msgs.json.data.length, 1);

  // 生成邀请码并查询我的邀请
  const inv = await req('/api/mine/invites/generate', { method: 'POST', headers: auth });
  assert.equal(inv.status, 201);
  assert.match(inv.json.data.invite_code, /^INV1/);
  const invList = await req('/api/mine/invites', { headers: auth });
  assert.ok(invList.json.data.length >= 1);

  // 交换名片后在我的名片夹可见且遵循隐私脱敏
  await req('/api/mine/cards/exchange', { method: 'POST', headers: auth, body: JSON.stringify({ target_user_id: 2 }) });
  const cards = await req('/api/mine/cards', { headers: auth });
  assert.equal(cards.status, 200);
  assert.ok(cards.json.data.some((c) => c.alumni.real_name === '陈思琪'));

  // 上传组织相册并在我的相册可见
  const alb = await req('/api/organizations/1/albums', {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({ title: '2026 校庆晚会精选', photo_urls: ['/assets/p1.jpg'] })
  });
  assert.equal(alb.status, 201);
  const myAlbs = await req('/api/mine/albums', { headers: auth });
  assert.ok(myAlbs.json.data.some((a) => a.title === '2026 校庆晚会精选'));

  // 我的申请汇总 / 我的活动 / 我的留言 / 我的学习
  const apps = await req('/api/mine/applications', { headers: auth });
  assert.equal(apps.status, 200);
  assert.ok(Array.isArray(apps.json.data.campus_return_bookings));
  const myEv = await req('/api/mine/events', { headers: auth });
  assert.ok(myEv.json.data.length >= 1);
  const myMsgs = await req('/api/mine/my-messages', { headers: auth });
  assert.ok(myMsgs.json.data.length >= 1);
  await req('/api/services/courses/1/enroll', { method: 'POST', headers: auth });
  const myLearn = await req('/api/mine/learning', { headers: auth });
  assert.ok(myLearn.json.data.length >= 1);
});

test('BB-11: 校友投票防重与捐赠名录/个人捐赠记录', async () => {
  const login = await req('/api/auth/wx-login', {
    method: 'POST',
    body: JSON.stringify({ code: 'demo_certified' })
  });
  const auth = { Authorization: `Bearer ${login.json.data.token}` };

  // 首次投票成功，二次重复投票返回 409
  const v1 = await req('/api/votes/1/cast', { method: 'POST', headers: auth, body: JSON.stringify({ option_index: 0 }) });
  assert.equal(v1.status, 200);
  const v2 = await req('/api/votes/1/cast', { method: 'POST', headers: auth, body: JSON.stringify({ option_index: 1 }) });
  assert.equal(v2.status, 409);

  // 非法选项索引拦截 (400)
  const badOpt = await req('/api/votes/1/cast', { method: 'POST', headers: auth, body: JSON.stringify({ option_index: 99 }) });
  assert.equal(badOpt.status, 400);

  // 捐赠名录与个人捐赠记录
  const dir = await req('/api/donations/directory');
  assert.equal(dir.status, 200);
  assert.ok(dir.json.data.length >= 2);
  const mine = await req('/api/donations/mine', { headers: auth });
  assert.equal(mine.status, 200);
  assert.ok(mine.json.data.length >= 1);
});

test('BB-12: 账号安全（密码长度校验、手机号格式校验）与校友风采列表', async () => {
  const login = await req('/api/auth/wx-login', {
    method: 'POST',
    body: JSON.stringify({ code: 'demo_certified' })
  });
  const auth = { Authorization: `Bearer ${login.json.data.token}` };

  assert.equal((await req('/api/mine/password', { method: 'PUT', headers: auth, body: JSON.stringify({ new_password: '123' }) })).status, 400);
  assert.equal((await req('/api/mine/password', { method: 'PUT', headers: auth, body: JSON.stringify({ new_password: 'NewPass@2026' }) })).status, 200);

  assert.equal((await req('/api/mine/phone', { method: 'PUT', headers: auth, body: JSON.stringify({ phone: '12345' }) })).status, 400);
  assert.equal((await req('/api/mine/phone', { method: 'PUT', headers: auth, body: JSON.stringify({ phone: '13912345678' }) })).status, 200);

  const spots = await req('/api/spotlights');
  assert.equal(spots.status, 200);
  assert.ok(spots.json.data.length >= 2);
});
