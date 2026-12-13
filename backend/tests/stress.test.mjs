import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverEntry = path.resolve(__dirname, '../src/server.mjs');
const TEST_PORT = 34600 + Math.floor(Math.random() * 1000);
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
  throw new Error('Stress test server failed to start');
}

async function req(route, options = {}) {
  const t0 = performance.now();
  const res = await fetch(`${BASE_URL}${route}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const text = await res.text();
  const elapsedMs = performance.now() - t0;
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, json, elapsedMs };
}

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Number(sorted[idx].toFixed(2));
}

async function createCertifiedUsers(count, prefix, adminToken) {
  const tokens = [];
  const records = [];
  for (let i = 0; i < count; i++) {
    records.push({
      student_no: `${prefix}${String(i).padStart(4, '0')}`,
      real_name: `压测校友${prefix}_${i}`,
      graduation_year: 2022,
      college: '计算机与人工智能学院',
      major: '软件工程'
    });
  }
  const imp = await req('/api/admin/registry/import', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ records })
  });
  assert.equal(imp.status, 200);

  for (let i = 0; i < count; i++) {
    const login = await req('/api/auth/wx-login', {
      method: 'POST',
      body: JSON.stringify({ code: `stress_${prefix}_${i}` })
    });
    const token = login.json.data.token;
    const ver = await req('/api/auth/verify-alumni', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        real_name: records[i].real_name,
        student_no: records[i].student_no,
        graduation_year: 2022,
        college: '计算机与人工智能学院'
      })
    });
    assert.equal(ver.json.data.mode, 'AUTO');
    tokens.push(token);
  }
  return tokens;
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

test('ST-01: 混合读接口高并发压测 (500 请求 / 50 并发，统计 QPS 与 P50/P95/P99)', async () => {
  const login = await req('/api/auth/wx-login', {
    method: 'POST',
    body: JSON.stringify({ code: 'demo_certified' })
  });
  const auth = { Authorization: `Bearer ${login.json.data.token}` };

  const endpoints = [
    ['/api/home/overview', {}],
    ['/api/organizations?sort=activity', auth],
    ['/api/events?status=ALL', auth],
    ['/api/donations/overview', {}],
    ['/api/alumni/match?dimension=NEARBY', auth]
  ];

  const TOTAL = 500;
  const CONCURRENCY = 50;
  const latencies = [];
  let okCount = 0;
  let nextIdx = 0;

  const tStart = performance.now();
  async function worker() {
    while (true) {
      const idx = nextIdx++;
      if (idx >= TOTAL) break;
      const [url, headers] = endpoints[idx % endpoints.length];
      const r = await req(url, { headers });
      latencies.push(r.elapsedMs);
      if (r.status === 200) okCount++;
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  const totalSec = (performance.now() - tStart) / 1000;

  latencies.sort((a, b) => a - b);
  const avg = Number((latencies.reduce((s, v) => s + v, 0) / latencies.length).toFixed(2));
  const qps = Number((TOTAL / totalSec).toFixed(1));
  const p50 = percentile(latencies, 50);
  const p95 = percentile(latencies, 95);
  const p99 = percentile(latencies, 99);
  const max = Number(latencies[latencies.length - 1].toFixed(2));

  console.log(
    `[STRESS METRICS] total=${TOTAL}, concurrency=${CONCURRENCY}, ok=${okCount}/${TOTAL}, QPS=${qps} req/s, avg=${avg}ms, P50=${p50}ms, P95=${p95}ms, P99=${p99}ms, max=${max}ms`
  );

  assert.equal(okCount, TOTAL, 'All 500 concurrent requests must succeed');
  assert.ok(p95 < 500, `P95 latency too high: ${p95}ms`);
});

test('ST-02: 活动限额并发抢报防超卖压测 (20 并发抢 4 剩余名额)', async () => {
  const adminLogin = await req('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ username: 'admin', password: 'Admin@2026' })
  });
  const adminToken = adminLogin.json.data.token;

  const creatorLogin = await req('/api/auth/wx-login', {
    method: 'POST',
    body: JSON.stringify({ code: 'demo_certified' })
  });
  const creatorToken = creatorLogin.json.data.token;

  // 创建限额 5 人活动（发起人占 1 席，剩余 4 席）
  const evRes = await req('/api/events', {
    method: 'POST',
    headers: { Authorization: `Bearer ${creatorToken}` },
    body: JSON.stringify({
      title: '限量校友闭门晚餐',
      location: '校友之家',
      start_time: '2026-12-29 18:00',
      end_time: '2026-12-29 21:00',
      capacity: 5
    })
  });
  assert.equal(evRes.status, 201);
  const eventId = evRes.json.data.id;

  const userTokens = await createCertifiedUsers(20, 'EV', adminToken);
  const results = await Promise.all(
    userTokens.map((tk) =>
      req(`/api/events/${eventId}/register`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tk}` },
        body: JSON.stringify({ remark: '抢报' })
      })
    )
  );

  const successCount = results.filter((r) => r.status === 200).length;
  const fullCount = results.filter((r) => r.status === 400).length;
  assert.equal(successCount, 4, `Expected exactly 4 winners, got ${successCount}`);
  assert.equal(fullCount, 16, `Expected exactly 16 rejections, got ${fullCount}`);

  const list = await req('/api/events?status=ALL');
  const updatedEv = list.json.data.find((e) => e.id === eventId);
  assert.equal(updatedEv.registered_count, 5, 'Event must not oversell beyond capacity');
});

test('ST-03: 微信支付并发重复回调幂等压测 (30 并发同时回调同一订单)', async () => {
  const login = await req('/api/auth/wx-login', {
    method: 'POST',
    body: JSON.stringify({ code: 'demo_certified' })
  });
  const auth = { Authorization: `Bearer ${login.json.data.token}` };

  const before = (await req('/api/donations/overview')).json.data;
  const order = await req('/api/donations/orders', {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({ project_id: 2, amount: 188.88 })
  });
  const orderNo = order.json.data.order_no;

  const cbResults = await Promise.all(
    Array.from({ length: 30 }, () =>
      req('/api/donations/wxpay-callback', {
        method: 'POST',
        body: JSON.stringify({ order_no: orderNo })
      })
    )
  );
  assert.ok(cbResults.every((r) => r.status === 200));

  const after = (await req('/api/donations/overview')).json.data;
  assert.equal(after.total_raised, Number((before.total_raised + 188.88).toFixed(2)));
  assert.equal(after.total_donors, before.total_donors + 1);
});

test('ST-04: 校友投票同用户 20 并发防刷票压测', async () => {
  const login = await req('/api/auth/wx-login', {
    method: 'POST',
    body: JSON.stringify({ openid: 'wx_openid_demo_002' })
  });
  const auth = { Authorization: `Bearer ${login.json.data.token}` };

  const beforeVotes = (await req('/api/votes')).json.data;
  const beforeOpt2 = beforeVotes[0].options[2].count;

  const resList = await Promise.all(
    Array.from({ length: 20 }, () =>
      req('/api/votes/1/cast', {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({ option_index: 2 })
      })
    )
  );
  assert.equal(resList.filter((r) => r.status === 200).length, 1);
  assert.equal(resList.filter((r) => r.status === 409).length, 19);

  const afterVotes = (await req('/api/votes')).json.data;
  assert.equal(afterVotes[0].options[2].count, beforeOpt2 + 1);
});

test('ST-05: 同一学号 15 并发争抢认证防重复签发压测', async () => {
  const adminLogin = await req('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ username: 'admin', password: 'Admin@2026' })
  });
  const adminToken = adminLogin.json.data.token;

  await req('/api/admin/registry/import', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      records: [
        { student_no: '202499999', real_name: '并发唯一学籍', graduation_year: 2024, college: '法学院', major: '法学' }
      ]
    })
  });

  const guestTokens = [];
  for (let i = 0; i < 15; i++) {
    const l = await req('/api/auth/wx-login', {
      method: 'POST',
      body: JSON.stringify({ code: `race_claim_${i}` })
    });
    guestTokens.push(l.json.data.token);
  }

  const claimResults = await Promise.all(
    guestTokens.map((tk) =>
      req('/api/auth/verify-alumni', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tk}` },
        body: JSON.stringify({
          real_name: '并发唯一学籍',
          student_no: '202499999',
          graduation_year: 2024,
          college: '法学院'
        })
      })
    )
  );

  const autoApproved = claimResults.filter((r) => r.json?.data?.mode === 'AUTO').length;
  const routedManual = claimResults.filter((r) => r.json?.data?.mode === 'MANUAL').length;
  assert.equal(autoApproved, 1, `Only 1 user may auto-claim student_no, got ${autoApproved}`);
  assert.equal(routedManual, 14, `Remaining 14 must route to manual review, got ${routedManual}`);
});

test('ST-06: 商城限量 SKU 25 并发抢购防超卖压测 (25 并发抢 5 件库存)', async () => {
  const adminLogin = await req('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ username: 'admin', password: 'Admin@2026' })
  });
  const adminAuth = { Authorization: `Bearer ${adminLogin.json.data.token}` };

  // 上架限量 5 件的校庆典藏 SKU
  const prodRes = await req('/api/admin/mall/products', {
    method: 'POST',
    headers: adminAuth,
    body: JSON.stringify({
      category_id: 1,
      title: '校庆限量编号纪念章',
      subtitle: '全球限量 5 套',
      skus: [{ spec_name: '典藏编号版', public_price: 299, alumni_price: 199, stock: 5 }]
    })
  });
  assert.equal(prodRes.status, 201);
  const limitedProductId = prodRes.json.data.id;
  const limitedSkuId = prodRes.json.data.skus[0].id;

  // 创建 25 个并发买家并同步抢购
  const buyerTokens = [];
  for (let i = 0; i < 25; i++) {
    const l = await req('/api/auth/wx-login', {
      method: 'POST',
      body: JSON.stringify({ code: `mall_flash_${i}` })
    });
    buyerTokens.push(l.json.data.token);
  }

  const orderResults = await Promise.all(
    buyerTokens.map((tk, idx) =>
      req('/api/mall/orders', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tk}` },
        body: JSON.stringify({
          items: [{ sku_id: limitedSkuId, quantity: 1 }],
          receiver_name: `并发买家${idx}`,
          receiver_phone: '13800001111',
          shipping_address: '北京市海淀区星辰路 1 号'
        })
      })
    )
  );

  const okOrders = orderResults.filter((r) => r.status === 201).length;
  const soldOutOrders = orderResults.filter((r) => r.status === 400).length;
  assert.equal(okOrders, 5, `Expected exactly 5 successful orders, got ${okOrders}`);
  assert.equal(soldOutOrders, 20, `Expected exactly 20 sold-out rejections, got ${soldOutOrders}`);

  const detail = (await req(`/api/mall/products/${limitedProductId}`)).json.data;
  const finalSku = detail.skus.find((s) => s.id === limitedSkuId);
  assert.equal(finalSku.stock, 0, 'Final stock must be strictly 0 without overselling');
});

test('ST-07: 商城订单 30 并发重复支付回调幂等压测', async () => {
  const login = await req('/api/auth/wx-login', {
    method: 'POST',
    body: JSON.stringify({ code: 'demo_certified' })
  });
  const auth = { Authorization: `Bearer ${login.json.data.token}` };

  const beforeSales = (await req('/api/mall/products/4', { headers: auth })).json.data.skus.find((s) => s.id === 5).sales_count;
  const ord = await req('/api/mall/orders', {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({ items: [{ sku_id: 5, quantity: 2 }], address_id: 1 })
  });
  assert.equal(ord.status, 201);
  const orderNo = ord.json.data.order.order_no;

  const cbList = await Promise.all(
    Array.from({ length: 30 }, () =>
      req('/api/mall/wxpay-callback', {
        method: 'POST',
        body: JSON.stringify({ order_no: orderNo })
      })
    )
  );
  assert.ok(cbList.every((r) => r.status === 200));

  const afterSales = (await req('/api/mall/products/4', { headers: auth })).json.data.skus.find((s) => s.id === 5).sales_count;
  assert.equal(afterSales, beforeSales + 2, 'Sales count must increment exactly once under 30 concurrent callbacks');
});
