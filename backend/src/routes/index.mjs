import crypto from 'node:crypto';
import { config } from '../config.mjs';
import {
  signToken,
  requireAuth,
  requireCertified,
  requireAdmin
} from '../middleware/auth.mjs';
import { sanitizeAlumniProfile } from '../middleware/privacy.mjs';
import { calcDistanceKm } from '../services/geo.mjs';
import {
  calculateProfileCompleteness,
  generateAlumniCardNo,
  recalculateOrgActivityScore
} from '../store.mjs';

function computeEventStatus(ev) {
  const now = new Date();
  const start = new Date(ev.start_time.replace(' ', 'T'));
  const end = new Date(ev.end_time.replace(' ', 'T'));
  if (now < start) return 'UPCOMING';
  if (now > end) return 'ENDED';
  return 'ONGOING';
}

export function registerAllRoutes(router, store) {
  function pushUserMessage(userId, title, content, msgType = 'SYSTEM') {
    store.userMessages.unshift({
      id: store.nextId(store.userMessages),
      user_id: userId,
      title,
      content,
      msg_type: msgType,
      is_read: false,
      created_at: new Date().toISOString()
    });
  }

  // 健康检查
  router.get('/api/health', (ctx) => {
    ctx.json(200, { code: 0, data: { status: 'ok', university: config.universityName, timestamp: new Date().toISOString() } });
  });

  // ==========================================================================
  // 1. 认证与登录 (微信登录 / 管理员登录 / 学籍自动比对与人工认证)
  // ==========================================================================
  router.post('/api/auth/wx-login', (ctx) => {
    const { code, openid: customOpenid } = ctx.body;
    const openid = customOpenid || (code === 'demo_certified' ? 'wx_openid_demo_001' : `wx_${code || 'guest_' + Date.now()}`);
    let user = store.users.find((u) => u.openid === openid);
    if (!user) {
      const id = store.nextId(store.users);
      user = {
        id,
        openid,
        phone: '',
        real_name: '微信校友',
        avatar_url: '',
        id_photo_url: '',
        gender: 0,
        birthday: null,
        nationality: '中国',
        hometown: '',
        ethnicity: '',
        political_status: '',
        email: '',
        company: '',
        job_title: '',
        industry: '',
        interests: '',
        address: '',
        city: '',
        latitude: null,
        longitude: null,
        graduation_year: null,
        college: '',
        major: '',
        class_name: '',
        alumni_card_no: null,
        auth_status: 0,
        role: 'ALUMNI',
        profile_completeness: 15,
        created_at: new Date().toISOString()
      };
      store.users.push(user);
      store.privacySettings[id] = {
        user_id: id,
        show_phone: false,
        show_email: false,
        show_company: true,
        show_hometown: true,
        show_birthday: true,
        allow_nearby: true,
        allow_directory_search: true
      };
      store.save();
    }
    const token = signToken({ sub: user.id, role: user.role });
    ctx.json(200, { code: 0, data: { token, user: sanitizeAlumniProfile(user, store.privacySettings[user.id], user) } });
  });

  router.post('/api/admin/login', (ctx) => {
    const { username, password } = ctx.body;
    if (username !== config.adminUsername || password !== config.adminPassword) {
      return ctx.json(401, { code: 401, message: '管理员账号或密码错误' });
    }
    const token = signToken({ sub: 'admin', role: 'SUPER_ADMIN' });
    ctx.json(200, { code: 0, data: { token, admin: { username, role: 'SUPER_ADMIN', name: '校友办系统管理员' } } });
  });

  router.post('/api/auth/verify-alumni', (ctx) => {
    if (!requireAuth(ctx)) return;
    const { real_name, student_no, graduation_year, college, major, class_name, proof_image_url } = ctx.body;
    if (!real_name || !graduation_year || !college) {
      return ctx.json(400, { code: 400, message: '请填写完整的姓名、毕业届数与学院信息' });
    }
    const matched = store.alumniRegistry.find(
      (r) =>
        !r.is_claimed &&
        r.real_name === real_name &&
        Number(r.graduation_year) === Number(graduation_year) &&
        (student_no ? r.student_no === student_no : r.college === college)
    );

    const appId = store.nextId(store.authApplications);
    if (matched) {
      matched.is_claimed = true;
      matched.claimed_user_id = ctx.user.id;
      ctx.user.real_name = matched.real_name;
      ctx.user.graduation_year = matched.graduation_year;
      ctx.user.college = matched.college;
      ctx.user.major = matched.major;
      ctx.user.class_name = matched.class_name;
      ctx.user.auth_status = 2;
      ctx.user.alumni_card_no = generateAlumniCardNo(matched.graduation_year, ctx.user.id);
      ctx.user.profile_completeness = calculateProfileCompleteness(ctx.user);

      // 自动加入校友总会
      if (!store.organizationMembers.some((m) => m.org_id === 1 && m.user_id === ctx.user.id)) {
        store.organizationMembers.push({ org_id: 1, user_id: ctx.user.id, member_role: 'MEMBER', joined_at: new Date().toISOString() });
        const generalOrg = store.organizations.find((o) => o.id === 1);
        if (generalOrg) generalOrg.member_count += 1;
      }

      store.authApplications.push({
        id: appId,
        user_id: ctx.user.id,
        real_name,
        student_no: student_no || matched.student_no,
        graduation_year: Number(graduation_year),
        college: matched.college,
        major: matched.major,
        class_name: matched.class_name,
        proof_image_url: proof_image_url || '',
        match_mode: 'AUTO',
        status: 'APPROVED',
        review_remark: '学籍基础库自动比对通过',
        created_at: new Date().toISOString(),
        reviewed_at: new Date().toISOString()
      });
      pushUserMessage(ctx.user.id, '电子校友卡已签发', `恭喜您通过学籍自动认证，电子校友卡号：${ctx.user.alumni_card_no}，并已自动加入校友总会。`, 'AUTH');
      store.save();
      return ctx.json(200, {
        code: 0,
        message: '学籍库自动匹配成功，已为您签发电子校友卡',
        data: { mode: 'AUTO', auth_status: 2, alumni_card_no: ctx.user.alumni_card_no }
      });
    }

    ctx.user.auth_status = 1;
    const application = {
      id: appId,
      user_id: ctx.user.id,
      real_name,
      student_no: student_no || '',
      graduation_year: Number(graduation_year),
      college,
      major: major || '',
      class_name: class_name || '',
      proof_image_url: proof_image_url || '',
      match_mode: 'MANUAL',
      status: 'PENDING',
      review_remark: '',
      created_at: new Date().toISOString(),
      reviewed_at: null
    };
    store.authApplications.push(application);
    store.save();
    ctx.json(200, {
      code: 0,
      message: '未在基础库自动匹配到学籍，已转入校友办人工审核队列',
      data: { mode: 'MANUAL', auth_status: 1, application_id: appId }
    });
  });

  // ==========================================================================
  // 2. 首页与资讯模块
  // ==========================================================================
  router.get('/api/home/overview', (ctx) => {
    const news = store.newsArticles
      .filter((a) => a.is_published && a.category !== 'SPOTLIGHT')
      .slice(0, 3);
    const spotlights = store.newsArticles
      .filter((a) => a.is_published && a.category === 'SPOTLIGHT')
      .slice(0, 5);
    const events = store.events
      .filter((e) => e.audit_status === 'APPROVED')
      .map((e) => ({ ...e, status: computeEventStatus(e) }))
      .slice(0, 5);

    ctx.json(200, {
      code: 0,
      data: {
        university_name: config.universityName,
        greeting: `你好，${config.universityName}校友`,
        banners: [
          { id: 1, title: `${config.universityName}校友会欢迎您回家`, subtitle: '薪火相传 · 聚力同行' },
          { id: 2, title: '2026 年度校友返校季正式开启', subtitle: '凭电子校友卡便捷入校' }
        ],
        latest_news: news,
        featured_events: events,
        alumni_spotlights: spotlights
      }
    });
  });

  router.get('/api/news', (ctx) => {
    const { category, keyword } = ctx.query;
    let list = store.newsArticles.filter((a) => a.is_published && a.category !== 'SPOTLIGHT');
    if (category && category !== 'ALL') {
      list = list.filter((a) => a.category === category);
    }
    if (keyword) {
      list = list.filter((a) => a.title.includes(keyword) || a.summary.includes(keyword));
    }
    ctx.json(200, { code: 0, data: list });
  });

  router.get('/api/news/:id', (ctx) => {
    const item = store.newsArticles.find((a) => a.id === Number(ctx.params.id));
    if (!item) return ctx.json(404, { code: 404, message: '资讯不存在' });
    item.read_count += 1;
    store.save();
    ctx.json(200, { code: 0, data: item });
  });

  // ==========================================================================
  // 3. 组织模块 (多维分类、活跃度/成员数排序、详情聚合、加入/退出、留言)
  // ==========================================================================
  router.get('/api/organizations', (ctx) => {
    const { category, keyword, sort = 'activity' } = ctx.query;
    const myOrgIds = new Set(
      ctx.user ? store.organizationMembers.filter((m) => m.user_id === ctx.user.id).map((m) => m.org_id) : []
    );

    let list = store.organizations.filter((o) => o.status === 'ACTIVE');
    if (category === 'MINE') {
      list = list.filter((o) => myOrgIds.has(o.id));
    } else if (category && category !== 'ALL') {
      list = list.filter((o) => o.category === category);
    }
    if (keyword) {
      list = list.filter((o) => o.name.includes(keyword));
    }

    list = list.map((o) => ({ ...o, joined: myOrgIds.has(o.id) }));
    if (sort === 'members') {
      list.sort((a, b) => b.member_count - a.member_count);
    } else {
      list.sort((a, b) => b.activity_score - a.activity_score);
    }
    ctx.json(200, { code: 0, data: { total: list.length, items: list } });
  });

  router.get('/api/organizations/:id', (ctx) => {
    const orgId = Number(ctx.params.id);
    const org = store.organizations.find((o) => o.id === orgId);
    if (!org) return ctx.json(404, { code: 404, message: '组织不存在' });
    const joined = ctx.user
      ? store.organizationMembers.some((m) => m.org_id === orgId && m.user_id === ctx.user.id)
      : false;
    const news = store.newsArticles.filter((n) => n.org_id === orgId && n.is_published);
    const events = store.events
      .filter((e) => e.org_id === orgId && e.audit_status === 'APPROVED')
      .map((e) => ({ ...e, status: computeEventStatus(e) }));
    const albums = store.organizationAlbums.filter((a) => a.org_id === orgId);
    const messages = store.organizationMessages.filter((m) => m.org_id === orgId);
    const members = store.organizationMembers
      .filter((m) => m.org_id === orgId)
      .map((m) => {
        const u = store.users.find((x) => x.id === m.user_id);
        return u ? sanitizeAlumniProfile(u, store.privacySettings[u.id], ctx.user) : null;
      })
      .filter(Boolean);

    ctx.json(200, {
      code: 0,
      data: { ...org, joined, news, events, albums, messages, members }
    });
  });

  router.post('/api/organizations', (ctx) => {
    if (!requireCertified(ctx)) return;
    const { name, category, description, contact_phone } = ctx.body;
    if (!name || !category) return ctx.json(400, { code: 400, message: '请填写组织名称与分类' });
    const org = {
      id: store.nextId(store.organizations),
      name,
      category,
      description: description || '',
      contact_name: ctx.user.real_name,
      contact_phone: contact_phone || ctx.user.phone,
      member_count: 1,
      event_count: 0,
      activity_score: 2.0,
      creator_id: ctx.user.id,
      status: 'PENDING'
    };
    store.organizations.push(org);
    store.organizationMembers.push({ org_id: org.id, user_id: ctx.user.id, member_role: 'PRESIDENT', joined_at: new Date().toISOString() });
    store.save();
    ctx.json(201, { code: 0, message: '创建组织申请已提交，等待校友办审核', data: org });
  });

  router.post('/api/organizations/:id/join', (ctx) => {
    if (!requireCertified(ctx)) return;
    const orgId = Number(ctx.params.id);
    const org = store.organizations.find((o) => o.id === orgId && o.status === 'ACTIVE');
    if (!org) return ctx.json(404, { code: 404, message: '组织不存在' });
    if (!store.organizationMembers.some((m) => m.org_id === orgId && m.user_id === ctx.user.id)) {
      store.organizationMembers.push({ org_id: orgId, user_id: ctx.user.id, member_role: 'MEMBER', joined_at: new Date().toISOString() });
      org.member_count += 1;
      org.activity_score = recalculateOrgActivityScore(
        org,
        store.organizationAlbums.filter((a) => a.org_id === orgId).length,
        store.organizationMessages.filter((m) => m.org_id === orgId).length
      );
      store.save();
    }
    ctx.json(200, { code: 0, message: '已加入该校友组织', data: { org_id: orgId, member_count: org.member_count } });
  });

  router.post('/api/organizations/:id/leave', (ctx) => {
    if (!requireAuth(ctx)) return;
    const orgId = Number(ctx.params.id);
    const org = store.organizations.find((o) => o.id === orgId);
    if (!org) return ctx.json(404, { code: 404, message: '组织不存在' });
    const idx = store.organizationMembers.findIndex((m) => m.org_id === orgId && m.user_id === ctx.user.id);
    if (idx !== -1) {
      store.organizationMembers.splice(idx, 1);
      org.member_count = Math.max(0, org.member_count - 1);
      store.save();
    }
    ctx.json(200, { code: 0, message: '已退出该组织' });
  });

  router.post('/api/organizations/:id/messages', (ctx) => {
    if (!requireCertified(ctx)) return;
    const orgId = Number(ctx.params.id);
    const { content } = ctx.body;
    if (!content) return ctx.json(400, { code: 400, message: '留言内容不能为空' });
    const org = store.organizations.find((o) => o.id === orgId);
    if (!org) return ctx.json(404, { code: 404, message: '组织不存在' });
    const msg = {
      id: store.nextId(store.organizationMessages),
      org_id: orgId,
      user_id: ctx.user.id,
      user_name: ctx.user.real_name,
      content,
      created_at: new Date().toISOString()
    };
    store.organizationMessages.unshift(msg);
    org.activity_score = recalculateOrgActivityScore(
      org,
      store.organizationAlbums.filter((a) => a.org_id === orgId).length,
      store.organizationMessages.filter((m) => m.org_id === orgId).length
    );
    store.save();
    ctx.json(201, { code: 0, data: msg });
  });

  // ==========================================================================
  // 4. 活动模块 (广场筛选、自主发起、报名)
  // ==========================================================================
  router.get('/api/events', (ctx) => {
    const { status = 'ALL', keyword } = ctx.query;
    let list = store.events
      .filter((e) => e.audit_status === 'APPROVED')
      .map((e) => ({
        ...e,
        status: computeEventStatus(e),
        registered: ctx.user
          ? store.eventRegistrations.some((r) => r.event_id === e.id && r.user_id === ctx.user.id && r.status === 'REGISTERED')
          : false
      }));
    if (status !== 'ALL') {
      list = list.filter((e) => e.status === status);
    }
    if (keyword) {
      list = list.filter((e) => e.title.includes(keyword) || e.org_name.includes(keyword));
    }
    ctx.json(200, { code: 0, data: list });
  });

  router.post('/api/events', (ctx) => {
    if (!requireCertified(ctx)) return;
    const { title, org_id, location, start_time, end_time, capacity, description } = ctx.body;
    if (!title || !location || !start_time || !end_time) {
      return ctx.json(400, { code: 400, message: '请填写完整的活动标题、地点及起止时间' });
    }
    if (new Date(end_time.replace(' ', 'T')) <= new Date(start_time.replace(' ', 'T'))) {
      return ctx.json(400, { code: 400, message: '活动结束时间必须晚于开始时间' });
    }
    const org = store.organizations.find((o) => o.id === Number(org_id));
    const ev = {
      id: store.nextId(store.events),
      title,
      org_id: org ? org.id : 1,
      org_name: org ? org.name : '校友总会',
      location,
      start_time,
      end_time,
      capacity: Number(capacity || 100),
      registered_count: 1,
      description: description || '',
      creator_id: ctx.user.id,
      audit_status: 'APPROVED'
    };
    store.events.unshift(ev);
    if (org) org.event_count += 1;
    store.eventRegistrations.push({
      id: store.nextId(store.eventRegistrations),
      event_id: ev.id,
      user_id: ctx.user.id,
      remark: '活动发起人',
      status: 'REGISTERED',
      created_at: new Date().toISOString()
    });
    store.save();
    ctx.json(201, { code: 0, message: '活动发布成功', data: { ...ev, status: computeEventStatus(ev) } });
  });

  router.post('/api/events/:id/register', (ctx) => {
    if (!requireCertified(ctx)) return;
    const eventId = Number(ctx.params.id);
    const ev = store.events.find((e) => e.id === eventId);
    if (!ev) return ctx.json(404, { code: 404, message: '活动不存在' });
    if (computeEventStatus(ev) === 'ENDED') {
      return ctx.json(400, { code: 400, message: '该活动已结束，无法报名' });
    }
    if (ev.registered_count >= ev.capacity) {
      return ctx.json(400, { code: 400, message: '活动名额已满' });
    }
    const exists = store.eventRegistrations.find((r) => r.event_id === eventId && r.user_id === ctx.user.id);
    if (!exists) {
      store.eventRegistrations.push({
        id: store.nextId(store.eventRegistrations),
        event_id: eventId,
        user_id: ctx.user.id,
        remark: ctx.body.remark || '',
        status: 'REGISTERED',
        created_at: new Date().toISOString()
      });
      ev.registered_count += 1;
      store.save();
    }
    ctx.json(200, { code: 0, message: '报名成功', data: { event_id: eventId, registered_count: ev.registered_count } });
  });

  // ==========================================================================
  // 5. 服务大厅 (返校预约、遇见校友、名录查询、班级空间、终身学习、期刊、生日墙、档案/证书)
  // ==========================================================================
  router.get('/api/services/campus-return/rules', (ctx) => {
    ctx.json(200, {
      code: 0,
      data: {
        individual_rule: '已通过学籍认证的校友，入校时出示「电子校友卡」核验即可通行，无需额外预约。',
        group_rule: '班级聚会或 5 人以上集体返校，请提前 3 天通过「集体返校预约」提交申请，审核通过后凭审批回执入校。',
        notice: '高校为教学科研单位，不向任何机构或个人收取参观费用，请自觉遵守校园管理规定。'
      }
    });
  });

  router.post('/api/services/campus-return', (ctx) => {
    if (!requireCertified(ctx)) return;
    const { visit_date, visitor_count, group_name, contact_phone, visit_purpose } = ctx.body;
    if (!visit_date || !contact_phone) {
      return ctx.json(400, { code: 400, message: '请填写返校日期和联系电话' });
    }
    const booking = {
      id: store.nextId(store.campusReturnBookings),
      user_id: ctx.user.id,
      user_name: ctx.user.real_name,
      booking_type: Number(visitor_count || 1) > 1 ? 'GROUP' : 'INDIVIDUAL',
      visit_date,
      visitor_count: Number(visitor_count || 1),
      group_name: group_name || '',
      contact_phone,
      visit_purpose: visit_purpose || '',
      status: 'PENDING',
      created_at: new Date().toISOString()
    };
    store.campusReturnBookings.unshift(booking);
    store.save();
    ctx.json(201, { code: 0, message: '返校预约已提交，请等待审核', data: booking });
  });

  router.get('/api/alumni/match', (ctx) => {
    if (!requireCertified(ctx)) return;
    const { dimension = 'ALL', keyword, lat, lng } = ctx.query;
    const myLat = lat ? Number(lat) : ctx.user.latitude;
    const myLng = lng ? Number(lng) : ctx.user.longitude;
    const myInterests = (ctx.user.interests || '').split(',').filter(Boolean);

    let candidates = store.users.filter((u) => u.id !== ctx.user.id && u.auth_status === 2);
    if (keyword) {
      candidates = candidates.filter((u) => u.real_name.includes(keyword));
    }

    if (dimension === 'NEARBY') {
      candidates = candidates.filter((u) => (store.privacySettings[u.id]?.allow_nearby ?? true));
    } else if (dimension === 'INDUSTRY') {
      candidates = candidates.filter((u) => u.industry && u.industry === ctx.user.industry);
    } else if (dimension === 'INTEREST') {
      candidates = candidates.filter((u) => {
        const other = (u.interests || '').split(',').filter(Boolean);
        return other.some((tag) => myInterests.includes(tag));
      });
    } else if (dimension === 'MAJOR') {
      candidates = candidates.filter((u) => u.major && u.major === ctx.user.major);
    } else if (dimension === 'YEAR') {
      candidates = candidates.filter((u) => u.graduation_year && u.graduation_year === ctx.user.graduation_year);
    } else if (dimension === 'CLASS') {
      candidates = candidates.filter((u) => u.class_name && u.class_name === ctx.user.class_name);
    }

    const result = candidates.map((u) => {
      const profile = sanitizeAlumniProfile(u, store.privacySettings[u.id], ctx.user);
      const distance_km = calcDistanceKm(myLat, myLng, u.latitude, u.longitude);
      return { ...profile, distance_km };
    });

    if (dimension === 'NEARBY') {
      result.sort((a, b) => (a.distance_km ?? 99999) - (b.distance_km ?? 99999));
    }
    ctx.json(200, { code: 0, data: result });
  });

  router.get('/api/alumni/directory', (ctx) => {
    if (!requireCertified(ctx)) return;
    const { name, graduation_year, college, major } = ctx.query;
    let list = store.users.filter(
      (u) => u.auth_status === 2 && (store.privacySettings[u.id]?.allow_directory_search ?? true)
    );
    if (name) list = list.filter((u) => u.real_name.includes(name));
    if (graduation_year) list = list.filter((u) => String(u.graduation_year) === String(graduation_year));
    if (college) list = list.filter((u) => u.college.includes(college));
    if (major) list = list.filter((u) => u.major.includes(major));

    const items = list.map((u) => sanitizeAlumniProfile(u, store.privacySettings[u.id], ctx.user));
    ctx.json(200, { code: 0, data: items });
  });

  router.get('/api/services/classes', (ctx) => {
    const { mode = 'ALL', keyword } = ctx.query;
    const myClassIds = new Set(
      ctx.user ? store.classMembers.filter((m) => m.user_id === ctx.user.id).map((m) => m.class_id) : []
    );
    let list = [...store.classes];
    if (mode === 'MINE') list = list.filter((c) => myClassIds.has(c.id));
    if (keyword) list = list.filter((c) => c.name.includes(keyword) || c.college.includes(keyword));
    if (mode === 'RANKING') list.sort((a, b) => b.cohesion_score - a.cohesion_score);
    ctx.json(200, { code: 0, data: list.map((c) => ({ ...c, joined: myClassIds.has(c.id) })) });
  });

  router.post('/api/services/classes', (ctx) => {
    if (!requireCertified(ctx)) return;
    const { name, graduation_year, college, major } = ctx.body;
    if (!name || !graduation_year) return ctx.json(400, { code: 400, message: '请填写班级名称与毕业届数' });
    const cls = {
      id: store.nextId(store.classes),
      name,
      graduation_year: Number(graduation_year),
      college: college || ctx.user.college,
      major: major || ctx.user.major,
      member_count: 1,
      cohesion_score: 100,
      creator_id: ctx.user.id
    };
    store.classes.push(cls);
    store.classMembers.push({ class_id: cls.id, user_id: ctx.user.id, joined_at: new Date().toISOString() });
    store.save();
    ctx.json(201, { code: 0, data: cls });
  });

  router.post('/api/services/classes/:id/join', (ctx) => {
    if (!requireCertified(ctx)) return;
    const classId = Number(ctx.params.id);
    const cls = store.classes.find((c) => c.id === classId);
    if (!cls) return ctx.json(404, { code: 404, message: '班级不存在' });
    if (!store.classMembers.some((m) => m.class_id === classId && m.user_id === ctx.user.id)) {
      store.classMembers.push({ class_id: classId, user_id: ctx.user.id, joined_at: new Date().toISOString() });
      cls.member_count += 1;
      cls.cohesion_score += 5;
      store.save();
    }
    ctx.json(200, { code: 0, message: '已加入班级空间', data: cls });
  });

  router.get('/api/services/archive-guide', (ctx) => {
    ctx.json(200, {
      code: 0,
      data: {
        consult_phone: config.archiveConsultPhone,
        service_hours: '工作日 08:30 - 11:30，14:00 - 17:00',
        steps: [
          '准备本人身份证正反面及毕业证书编号信息',
          '拨打校档案馆咨询电话或在线提交档案查询/证书补办工单',
          '审核通过后可选择到馆自取或顺丰到付寄送'
        ]
      }
    });
  });

  router.post('/api/services/certificate-tickets', (ctx) => {
    if (!requireCertified(ctx)) return;
    const { ticket_type, delivery_method, shipping_address, description } = ctx.body;
    if (!ticket_type) return ctx.json(400, { code: 400, message: '请选择办理类型' });
    const ticket = {
      id: store.nextId(store.certificateTickets),
      user_id: ctx.user.id,
      user_name: ctx.user.real_name,
      ticket_type,
      delivery_method: delivery_method || 'EXPRESS',
      shipping_address: shipping_address || ctx.user.address,
      description: description || '',
      status: 'PENDING',
      created_at: new Date().toISOString()
    };
    store.certificateTickets.unshift(ticket);
    store.save();
    ctx.json(201, { code: 0, message: '补办工单已提交', data: ticket });
  });

  router.get('/api/services/courses', (ctx) => {
    const { category } = ctx.query;
    let list = [...store.learningCourses];
    if (category && category !== 'ALL') {
      list = list.filter((c) => c.category === category);
    }
    ctx.json(200, {
      code: 0,
      data: {
        featured: list.filter((c) => c.is_featured),
        latest: list
      }
    });
  });

  router.post('/api/services/courses/:id/enroll', (ctx) => {
    if (!requireAuth(ctx)) return;
    const courseId = Number(ctx.params.id);
    const course = store.learningCourses.find((c) => c.id === courseId);
    if (!course) return ctx.json(404, { code: 404, message: '课程不存在' });
    if (!store.courseEnrollments.some((e) => e.course_id === courseId && e.user_id === ctx.user.id)) {
      store.courseEnrollments.push({ course_id: courseId, user_id: ctx.user.id, enrolled_at: new Date().toISOString() });
      course.learner_count += 1;
      store.save();
    }
    ctx.json(200, { code: 0, message: '已加入学习计划', data: course });
  });

  router.get('/api/services/journals', (ctx) => {
    const { keyword } = ctx.query;
    let list = [...store.journals];
    if (keyword) list = list.filter((j) => j.title.includes(keyword) || j.issue_no.includes(keyword));
    ctx.json(200, { code: 0, data: list });
  });

  router.get('/api/services/birthdays/today', (ctx) => {
    const today = new Date().toISOString().slice(0, 10);
    const mmdd = today.slice(5);
    const stars = store.users
      .filter((u) => u.auth_status === 2 && u.birthday && u.birthday.slice(5) === mmdd && (store.privacySettings[u.id]?.show_birthday ?? true))
      .map((u) => ({
        user_id: u.id,
        real_name: u.real_name,
        graduation_year: u.graduation_year,
        major: u.major,
        wish_count: store.birthdayWishes.filter((w) => w.receiver_id === u.id && w.wish_date === today).length
      }));
    ctx.json(200, { code: 0, data: { date: today, stars } });
  });

  router.post('/api/services/birthdays/wish', (ctx) => {
    if (!requireAuth(ctx)) return;
    const { receiver_id, message } = ctx.body;
    const receiver = store.users.find((u) => u.id === Number(receiver_id));
    if (!receiver) return ctx.json(404, { code: 404, message: '目标校友不存在' });
    const today = new Date().toISOString().slice(0, 10);
    const wish = {
      id: store.nextId(store.birthdayWishes),
      sender_id: ctx.user.id,
      receiver_id: Number(receiver_id),
      wish_date: today,
      message: message || '生日快乐，祝校友前程似锦！',
      created_at: new Date().toISOString()
    };
    store.birthdayWishes.push(wish);
    store.save();
    ctx.json(201, { code: 0, message: '生日祝福已送达', data: wish });
  });

  // ==========================================================================
  // 6. 校友捐赠独立分包模块 (看板、项目、下单、支付回调模拟、鸣谢名录)
  // ==========================================================================
  router.get('/api/donations/overview', (ctx) => {
    const totalRaised = store.donationProjects.reduce((sum, p) => sum + Number(p.raised_amount), 0);
    const totalDonors = store.donationProjects.reduce((sum, p) => sum + Number(p.donor_count), 0);
    const recentThanks = store.donationRecords
      .filter((r) => r.pay_status === 'PAID')
      .slice(0, 10)
      .map((r) => ({
        donor_name: r.is_anonymous ? '爱心校友' : r.donor_name,
        amount: r.amount,
        paid_at: r.paid_at
      }));
    ctx.json(200, {
      code: 0,
      data: {
        total_raised: Number(totalRaised.toFixed(2)),
        total_donors: totalDonors,
        recent_thanks: recentThanks,
        projects: store.donationProjects
      }
    });
  });

  router.post('/api/donations/orders', (ctx) => {
    if (!requireAuth(ctx)) return;
    const { project_id, amount, is_anonymous = false, donation_type = 'CASH', item_desc = '' } = ctx.body;
    const project = store.donationProjects.find((p) => p.id === Number(project_id));
    if (!project) return ctx.json(404, { code: 404, message: '捐赠项目不存在' });
    const parsedAmount = Number(amount);
    if (donation_type === 'CASH' && (!Number.isFinite(parsedAmount) || parsedAmount <= 0)) {
      return ctx.json(400, { code: 400, message: '请输入有效的捐赠金额' });
    }
    const orderNo = `DN${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const record = {
      id: store.nextId(store.donationRecords),
      order_no: orderNo,
      merchant_channel: 'FOUNDATION_NONPROFIT',
      project_id: project.id,
      user_id: ctx.user.id,
      donor_name: is_anonymous ? '爱心校友' : ctx.user.real_name,
      is_anonymous: Boolean(is_anonymous),
      donation_type,
      amount: donation_type === 'CASH' ? Number(amount) : 0,
      item_desc,
      pay_status: donation_type === 'IN_KIND' ? 'PAID' : 'UNPAID',
      paid_at: donation_type === 'IN_KIND' ? new Date().toISOString().slice(0, 10) : null,
      created_at: new Date().toISOString()
    };
    store.donationRecords.unshift(record);
    store.save();
    ctx.json(201, {
      code: 0,
      data: {
        order_no: orderNo,
        pay_params: {
          merchant_channel: 'FOUNDATION_NONPROFIT',
          timeStamp: String(Math.floor(Date.now() / 1000)),
          nonceStr: crypto.randomBytes(8).toString('hex'),
          package: `prepay_id=mock_${orderNo}`,
          signType: 'RSA'
        }
      }
    });
  });

  router.post('/api/donations/wxpay-callback', (ctx) => {
    const { order_no } = ctx.body;
    const record = store.donationRecords.find((r) => r.order_no === order_no);
    if (!record) return ctx.json(404, { code: 404, message: '订单不存在' });
    if (record.pay_status !== 'PAID') {
      record.pay_status = 'PAID';
      record.paid_at = new Date().toISOString().slice(0, 10);
      const project = store.donationProjects.find((p) => p.id === record.project_id);
      if (project) {
        project.raised_amount = Number((project.raised_amount + Number(record.amount)).toFixed(2));
        project.donor_count += 1;
      }
      store.save();
    }
    ctx.json(200, { code: 0, message: '支付回调处理成功', data: record });
  });

  // ==========================================================================
  // 7. 个人中心 (电子校友卡、资料编辑、字段级隐私设置、名片夹、反馈)
  // ==========================================================================
  router.get('/api/mine/overview', (ctx) => {
    if (!requireAuth(ctx)) return;
    const uid = ctx.user.id;
    ctx.json(200, {
      code: 0,
      data: {
        user: sanitizeAlumniProfile(ctx.user, store.privacySettings[uid], ctx.user),
        stats: {
          card_holder_count: store.businessCards.filter((c) => c.owner_id === uid).length,
          wallet_count: ctx.user.auth_status === 2 ? 1 : 0,
          my_org_count: store.organizationMembers.filter((m) => m.user_id === uid).length,
          my_class_count: store.classMembers.filter((m) => m.user_id === uid).length,
          my_event_count: store.eventRegistrations.filter((r) => r.user_id === uid).length,
          my_application_count: store.authApplications.filter((a) => a.user_id === uid).length + store.campusReturnBookings.filter((b) => b.user_id === uid).length + store.certificateTickets.filter((t) => t.user_id === uid).length,
          my_order_count: store.mallOrders.filter((o) => o.user_id === uid).length
        }
      }
    });
  });

  router.get('/api/mine/card-qrcode', (ctx) => {
    if (!requireCertified(ctx)) return;
    const ts = Math.floor(Date.now() / 1000);
    const sig = crypto
      .createHmac('sha256', config.jwtSecret)
      .update(`${ctx.user.alumni_card_no}:${ts}`)
      .digest('hex')
      .slice(0, 16);
    ctx.json(200, {
      code: 0,
      data: {
        card_no: ctx.user.alumni_card_no,
        qr_payload: `ALUMNI_PASS|${ctx.user.alumni_card_no}|${ts}|${sig}`,
        expires_in: 60
      }
    });
  });

  router.put('/api/mine/profile', (ctx) => {
    if (!requireAuth(ctx)) return;
    const editable = [
      'real_name', 'avatar_url', 'gender', 'birthday', 'nationality',
      'hometown', 'ethnicity', 'political_status', 'phone', 'email',
      'company', 'job_title', 'industry', 'interests', 'address', 'city',
      'latitude', 'longitude'
    ];
    for (const key of editable) {
      if (ctx.body[key] !== undefined) {
        ctx.user[key] = ctx.body[key];
      }
    }
    ctx.user.profile_completeness = calculateProfileCompleteness(ctx.user);
    store.save();
    ctx.json(200, { code: 0, message: '个人资料已保存', data: sanitizeAlumniProfile(ctx.user, store.privacySettings[ctx.user.id], ctx.user) });
  });

  router.get('/api/mine/privacy', (ctx) => {
    if (!requireAuth(ctx)) return;
    ctx.json(200, { code: 0, data: store.privacySettings[ctx.user.id] });
  });

  router.put('/api/mine/privacy', (ctx) => {
    if (!requireAuth(ctx)) return;
    const current = store.privacySettings[ctx.user.id] || { user_id: ctx.user.id };
    const allowed = ['show_phone', 'show_email', 'show_company', 'show_hometown', 'show_birthday', 'allow_nearby', 'allow_directory_search'];
    for (const k of allowed) {
      if (typeof ctx.body[k] === 'boolean') current[k] = ctx.body[k];
    }
    store.privacySettings[ctx.user.id] = current;
    store.save();
    ctx.json(200, { code: 0, message: '隐私设置已更新', data: current });
  });

  router.post('/api/mine/cards/exchange', (ctx) => {
    if (!requireCertified(ctx)) return;
    const { target_user_id, note } = ctx.body;
    const targetId = Number(target_user_id);
    if (targetId === ctx.user.id) return ctx.json(400, { code: 400, message: '不能与本人交换名片' });
    if (!store.users.some((u) => u.id === targetId && u.auth_status === 2)) {
      return ctx.json(404, { code: 404, message: '目标认证校友不存在' });
    }
    if (!store.businessCards.some((c) => c.owner_id === ctx.user.id && c.target_user_id === Number(target_user_id))) {
      store.businessCards.push({
        id: store.nextId(store.businessCards),
        owner_id: ctx.user.id,
        target_user_id: Number(target_user_id),
        note: note || '',
        created_at: new Date().toISOString()
      });
      store.save();
    }
    ctx.json(200, { code: 0, message: '已加入我的名片夹' });
  });

  router.post('/api/mine/feedback', (ctx) => {
    if (!requireAuth(ctx)) return;
    const { category, content, contact } = ctx.body;
    if (!content) return ctx.json(400, { code: 400, message: '请填写反馈内容' });
    const fb = {
      id: store.nextId(store.feedbacks),
      user_id: ctx.user.id,
      user_name: ctx.user.real_name,
      category: category || '功能建议',
      content,
      contact: contact || ctx.user.phone,
      status: 'OPEN',
      created_at: new Date().toISOString()
    };
    store.feedbacks.unshift(fb);
    store.save();
    ctx.json(201, { code: 0, message: '感谢反馈，我们将尽快处理', data: fb });
  });

  // ==========================================================================
  // 8. Web 管理后台 API (仪表盘、学籍导入、审批流、CMS、工单管理)
  // ==========================================================================
  router.get('/api/admin/dashboard', (ctx) => {
    if (!requireAdmin(ctx)) return;
    const totalDonations = store.donationProjects.reduce((s, p) => s + Number(p.raised_amount), 0);
    ctx.json(200, {
      code: 0,
      data: {
        certified_alumni_count: store.users.filter((u) => u.auth_status === 2).length,
        registry_total: store.alumniRegistry.length,
        pending_auth_count: store.authApplications.filter((a) => a.status === 'PENDING').length,
        active_org_count: store.organizations.filter((o) => o.status === 'ACTIVE').length,
        event_count: store.events.length,
        total_donations: Number(totalDonations.toFixed(2)),
        pending_return_bookings: store.campusReturnBookings.filter((b) => b.status === 'PENDING').length,
        pending_tickets: store.certificateTickets.filter((t) => t.status === 'PENDING').length,
        mall_order_count: store.mallOrders.length,
        mall_gmv: Number(store.mallOrders.filter((o) => ['PAID', 'SHIPPED', 'COMPLETED'].includes(o.status)).reduce((s, o) => s + Number(o.pay_amount), 0).toFixed(2)),
        pending_refund_count: store.mallOrders.filter((o) => o.status === 'REFUND_REQUESTED').length
      }
    });
  });

  router.get('/api/admin/auth-applications', (ctx) => {
    if (!requireAdmin(ctx)) return;
    ctx.json(200, { code: 0, data: store.authApplications });
  });

  router.post('/api/admin/auth-applications/:id/review', (ctx) => {
    if (!requireAdmin(ctx)) return;
    const { decision, remark } = ctx.body;
    const app = store.authApplications.find((a) => a.id === Number(ctx.params.id));
    if (!app) return ctx.json(404, { code: 404, message: '审批单不存在' });
    if (app.status !== 'PENDING') return ctx.json(409, { code: 409, message: '该审批单已处理，请勿重复操作' });
    app.status = decision === 'APPROVED' ? 'APPROVED' : 'REJECTED';
    app.review_remark = remark || '';
    app.reviewed_at = new Date().toISOString();

    const user = store.users.find((u) => u.id === app.user_id);
    if (user) {
      if (app.status === 'APPROVED') {
        user.auth_status = 2;
        user.real_name = app.real_name;
        user.graduation_year = app.graduation_year;
        user.college = app.college;
        user.major = app.major;
        user.class_name = app.class_name;
        user.alumni_card_no = generateAlumniCardNo(app.graduation_year, user.id);
        user.profile_completeness = calculateProfileCompleteness(user);
        if (!store.organizationMembers.some((m) => m.org_id === 1 && m.user_id === user.id)) {
          store.organizationMembers.push({ org_id: 1, user_id: user.id, member_role: 'MEMBER', joined_at: new Date().toISOString() });
          const generalOrg = store.organizations.find((o) => o.id === 1);
          if (generalOrg) generalOrg.member_count += 1;
        }
        pushUserMessage(user.id, '学籍人工认证已通过', `您的电子校友卡已签发（卡号：${user.alumni_card_no}），现可畅享全部校友服务与商城校友专享价。`, 'AUTH');
      } else {
        user.auth_status = 3;
        pushUserMessage(user.id, '学籍认证审核未通过', `原因：${app.review_remark || '请补充清晰的毕业证或学位证材料后重新提交'}`, 'AUTH');
      }
    }
    store.save();
    ctx.json(200, { code: 0, message: '审批完成', data: app });
  });

  router.post('/api/admin/registry/import', (ctx) => {
    if (!requireAdmin(ctx)) return;
    const { records } = ctx.body;
    if (!Array.isArray(records) || !records.length) {
      return ctx.json(400, { code: 400, message: '请提供学籍记录数组' });
    }
    let imported = 0;
    for (const r of records) {
      if (!r.student_no || !r.real_name) continue;
      if (store.alumniRegistry.some((x) => x.student_no === r.student_no)) continue;
      store.alumniRegistry.push({
        id: store.nextId(store.alumniRegistry),
        student_no: String(r.student_no),
        real_name: String(r.real_name),
        enrollment_year: Number(r.enrollment_year || Number(r.graduation_year) - 4),
        graduation_year: Number(r.graduation_year),
        college: r.college || '',
        major: r.major || '',
        class_name: r.class_name || '',
        degree_level: r.degree_level || '本科',
        is_claimed: false,
        claimed_user_id: null
      });
      imported += 1;
    }
    store.save();
    ctx.json(200, { code: 0, message: `成功导入 ${imported} 条学籍数据`, data: { imported } });
  });

  router.post('/api/admin/news', (ctx) => {
    if (!requireAdmin(ctx)) return;
    const { title, summary, content, category = 'SCHOOL_NEWS', org_id = null } = ctx.body;
    if (!title || !content) return ctx.json(400, { code: 400, message: '请填写标题与正文' });
    const article = {
      id: store.nextId(store.newsArticles),
      title,
      summary: summary || content.slice(0, 60),
      content,
      category,
      org_id,
      read_count: 0,
      is_published: true,
      published_at: new Date().toISOString().slice(0, 10)
    };
    store.newsArticles.unshift(article);
    store.save();
    ctx.json(201, { code: 0, data: article });
  });

  router.get('/api/admin/tickets', (ctx) => {
    if (!requireAdmin(ctx)) return;
    ctx.json(200, {
      code: 0,
      data: {
        campus_return_bookings: store.campusReturnBookings,
        certificate_tickets: store.certificateTickets,
        feedbacks: store.feedbacks
      }
    });
  });

  router.post('/api/admin/campus-return/:id/review', (ctx) => {
    if (!requireAdmin(ctx)) return;
    const item = store.campusReturnBookings.find((b) => b.id === Number(ctx.params.id));
    if (!item) return ctx.json(404, { code: 404, message: '预约单不存在' });
    item.status = ctx.body.decision === 'APPROVED' ? 'APPROVED' : 'REJECTED';
    item.review_remark = ctx.body.remark || '';
    pushUserMessage(item.user_id, '返校预约审批通知', `您预约于 ${item.visit_date} 的返校申请已${item.status === 'APPROVED' ? '审批通过' : '被驳回'}。`, 'SERVICE');
    store.save();
    ctx.json(200, { code: 0, data: item });
  });

  // ==========================================================================
  // 9. 补齐原视频全量细节接口（校友风采、组织相册、捐赠名录/我的、个人中心14项子功能、账号安全）
  // ==========================================================================
  router.get('/api/spotlights', (ctx) => {
    const list = store.newsArticles.filter((a) => a.is_published && a.category === 'SPOTLIGHT');
    ctx.json(200, { code: 0, data: list });
  });

  router.post('/api/organizations/:id/albums', (ctx) => {
    if (!requireCertified(ctx)) return;
    const orgId = Number(ctx.params.id);
    const org = store.organizations.find((o) => o.id === orgId);
    if (!org) return ctx.json(404, { code: 404, message: '组织不存在' });
    const { title, cover_url, photo_urls } = ctx.body;
    if (!title) return ctx.json(400, { code: 400, message: '请填写相册标题' });
    const album = {
      id: store.nextId(store.organizationAlbums),
      org_id: orgId,
      title,
      cover_url: cover_url || '/assets/album-default.png',
      photo_urls: Array.isArray(photo_urls) ? photo_urls : [],
      uploader_id: ctx.user.id,
      created_at: new Date().toISOString()
    };
    store.organizationAlbums.unshift(album);
    org.activity_score = recalculateOrgActivityScore(
      org,
      store.organizationAlbums.filter((a) => a.org_id === orgId).length,
      store.organizationMessages.filter((m) => m.org_id === orgId).length
    );
    store.save();
    ctx.json(201, { code: 0, data: album });
  });

  router.get('/api/donations/directory', (ctx) => {
    const list = store.donationRecords
      .filter((r) => r.pay_status === 'PAID')
      .map((r) => ({
        id: r.id,
        order_no: r.order_no,
        project_id: r.project_id,
        donor_name: r.is_anonymous ? '爱心校友' : r.donor_name,
        donation_type: r.donation_type,
        amount: r.amount,
        item_desc: r.item_desc,
        paid_at: r.paid_at
      }));
    ctx.json(200, { code: 0, data: list });
  });

  router.get('/api/donations/mine', (ctx) => {
    if (!requireAuth(ctx)) return;
    const list = store.donationRecords.filter((r) => r.user_id === ctx.user.id);
    ctx.json(200, { code: 0, data: list });
  });

  router.get('/api/mine/applications', (ctx) => {
    if (!requireAuth(ctx)) return;
    const uid = ctx.user.id;
    ctx.json(200, {
      code: 0,
      data: {
        auth_applications: store.authApplications.filter((a) => a.user_id === uid),
        campus_return_bookings: store.campusReturnBookings.filter((b) => b.user_id === uid),
        certificate_tickets: store.certificateTickets.filter((t) => t.user_id === uid)
      }
    });
  });

  router.get('/api/mine/messages', (ctx) => {
    if (!requireAuth(ctx)) return;
    const { keyword } = ctx.query;
    let list = store.userMessages.filter((m) => m.user_id === ctx.user.id);
    if (keyword) {
      list = list.filter((m) => m.title.includes(keyword) || m.content.includes(keyword));
    }
    ctx.json(200, { code: 0, data: list });
  });

  router.get('/api/mine/cards', (ctx) => {
    if (!requireAuth(ctx)) return;
    const cards = store.businessCards
      .filter((c) => c.owner_id === ctx.user.id)
      .map((c) => {
        const target = store.users.find((u) => u.id === c.target_user_id);
        return target
          ? { id: c.id, note: c.note, created_at: c.created_at, alumni: sanitizeAlumniProfile(target, store.privacySettings[target.id], ctx.user) }
          : null;
      })
      .filter(Boolean);
    ctx.json(200, { code: 0, data: cards });
  });

  router.get('/api/mine/invites', (ctx) => {
    if (!requireAuth(ctx)) return;
    ctx.json(200, { code: 0, data: store.userInvites.filter((i) => i.inviter_id === ctx.user.id) });
  });

  router.post('/api/mine/invites/generate', (ctx) => {
    if (!requireCertified(ctx)) return;
    const code = `INV${ctx.user.id}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const inv = {
      id: store.nextId(store.userInvites),
      inviter_id: ctx.user.id,
      invite_code: code,
      invitee_user_id: null,
      status: 'CREATED',
      created_at: new Date().toISOString()
    };
    store.userInvites.unshift(inv);
    store.save();
    ctx.json(201, { code: 0, data: inv });
  });

  router.get('/api/mine/events', (ctx) => {
    if (!requireAuth(ctx)) return;
    const regIds = new Set(store.eventRegistrations.filter((r) => r.user_id === ctx.user.id).map((r) => r.event_id));
    const list = store.events
      .filter((e) => regIds.has(e.id) || e.creator_id === ctx.user.id)
      .map((e) => ({ ...e, status: computeEventStatus(e) }));
    ctx.json(200, { code: 0, data: list });
  });

  router.get('/api/votes', (ctx) => {
    const uid = ctx.user ? ctx.user.id : null;
    const list = store.votes.map((v) => ({
      ...v,
      voted_option: uid
        ? (store.voteRecords.find((r) => r.vote_id === v.id && r.user_id === uid)?.option_index ?? null)
        : null
    }));
    ctx.json(200, { code: 0, data: list });
  });

  router.post('/api/votes/:id/cast', (ctx) => {
    if (!requireCertified(ctx)) return;
    const voteId = Number(ctx.params.id);
    const vote = store.votes.find((v) => v.id === voteId);
    if (!vote) return ctx.json(404, { code: 404, message: '投票主题不存在' });
    if (vote.status !== 'OPEN') return ctx.json(400, { code: 400, message: '该投票已结束' });
    const optIdx = Number(ctx.body.option_index);
    if (!Number.isInteger(optIdx) || optIdx < 0 || optIdx >= vote.options.length) {
      return ctx.json(400, { code: 400, message: '无效的投票选项' });
    }
    if (store.voteRecords.some((r) => r.vote_id === voteId && r.user_id === ctx.user.id)) {
      return ctx.json(409, { code: 409, message: '您已参与过本次投票，请勿重复投票' });
    }
    vote.options[optIdx].count += 1;
    store.voteRecords.push({
      id: store.nextId(store.voteRecords),
      vote_id: voteId,
      user_id: ctx.user.id,
      option_index: optIdx,
      created_at: new Date().toISOString()
    });
    store.save();
    ctx.json(200, { code: 0, message: '投票成功', data: vote });
  });

  router.get('/api/mine/votes', (ctx) => {
    if (!requireAuth(ctx)) return;
    const myVoteIds = new Set(store.voteRecords.filter((r) => r.user_id === ctx.user.id).map((r) => r.vote_id));
    ctx.json(200, { code: 0, data: store.votes.filter((v) => myVoteIds.has(v.id)) });
  });

  router.get('/api/mine/albums', (ctx) => {
    if (!requireAuth(ctx)) return;
    ctx.json(200, { code: 0, data: store.organizationAlbums.filter((a) => a.uploader_id === ctx.user.id) });
  });

  router.get('/api/mine/my-messages', (ctx) => {
    if (!requireAuth(ctx)) return;
    ctx.json(200, { code: 0, data: store.organizationMessages.filter((m) => m.user_id === ctx.user.id) });
  });

  router.get('/api/mine/learning', (ctx) => {
    if (!requireAuth(ctx)) return;
    const ids = new Set(store.courseEnrollments.filter((e) => e.user_id === ctx.user.id).map((e) => e.course_id));
    ctx.json(200, { code: 0, data: store.learningCourses.filter((c) => ids.has(c.id)) });
  });

  router.put('/api/mine/password', (ctx) => {
    if (!requireAuth(ctx)) return;
    const { new_password } = ctx.body;
    if (!new_password || String(new_password).length < 8) {
      return ctx.json(400, { code: 400, message: '新密码长度不能少于 8 位' });
    }
    ctx.user.password_hash = crypto.createHash('sha256').update(String(new_password)).digest('hex');
    store.save();
    ctx.json(200, { code: 0, message: '登录密码修改成功' });
  });

  router.put('/api/mine/phone', (ctx) => {
    if (!requireAuth(ctx)) return;
    const { phone } = ctx.body;
    if (!/^1\d{10}$/.test(String(phone || ''))) {
      return ctx.json(400, { code: 400, message: '请输入有效的 11 位手机号码' });
    }
    ctx.user.phone = String(phone);
    ctx.user.profile_completeness = calculateProfileCompleteness(ctx.user);
    store.save();
    ctx.json(200, { code: 0, message: '手机号绑定更新成功', data: { phone: ctx.user.phone } });
  });


  // ==========================================================================
  // 10. 小程序商城板块 (校友文创与福利严选 · 独立商业主体结算与库存防超卖)
  // ==========================================================================
  function sweepExpiredMallOrders() {
    const now = Date.now();
    let closedCount = 0;
    for (const order of store.mallOrders) {
      if (order.status === 'UNPAID' && new Date(order.expires_at).getTime() <= now) {
        order.status = 'CLOSED';
        for (const item of order.items) {
          const sku = store.mallSkus.find((s) => s.id === item.sku_id);
          if (sku) sku.stock += item.quantity;
        }
        closedCount += 1;
      }
    }
    if (closedCount > 0) store.save();
    return closedCount;
  }

  router.get('/api/mall/categories', (ctx) => {
    ctx.json(200, { code: 0, data: store.mallCategories });
  });

  router.get('/api/mall/products', (ctx) => {
    sweepExpiredMallOrders();
    const { category_id, keyword } = ctx.query;
    const isCertified = ctx.user && ctx.user.auth_status === 2;
    let list = store.mallProducts.filter((p) => p.status === 'ON_SALE');
    if (category_id && category_id !== 'ALL') {
      list = list.filter((p) => p.category_id === Number(category_id));
    }
    if (keyword) {
      list = list.filter((p) => p.title.includes(keyword) || p.subtitle.includes(keyword));
    }
    const enriched = list.map((p) => {
      const skus = store.mallSkus.filter((s) => s.product_id === p.id);
      const minPublic = skus.length ? Math.min(...skus.map((s) => s.public_price)) : 0;
      const minAlumni = skus.length ? Math.min(...skus.map((s) => s.alumni_price)) : 0;
      const totalStock = skus.reduce((sum, s) => sum + s.stock, 0);
      const totalSales = skus.reduce((sum, s) => sum + s.sales_count, 0);
      return {
        ...p,
        min_public_price: minPublic,
        min_alumni_price: minAlumni,
        effective_price: isCertified ? minAlumni : minPublic,
        total_stock: totalStock,
        total_sales: totalSales
      };
    });
    ctx.json(200, { code: 0, data: enriched });
  });

  router.get('/api/mall/products/:id', (ctx) => {
    sweepExpiredMallOrders();
    const product = store.mallProducts.find((p) => p.id === Number(ctx.params.id));
    if (!product) return ctx.json(404, { code: 404, message: '商品不存在' });
    const skus = store.mallSkus.filter((s) => s.product_id === product.id);
    const isCertified = ctx.user && ctx.user.auth_status === 2;
    ctx.json(200, { code: 0, data: { ...product, is_certified_buyer: Boolean(isCertified), skus } });
  });

  router.get('/api/mall/cart', (ctx) => {
    if (!requireAuth(ctx)) return;
    const isCertified = ctx.user.auth_status === 2;
    const items = store.mallCartItems
      .filter((c) => c.user_id === ctx.user.id)
      .map((c) => {
        const sku = store.mallSkus.find((s) => s.id === c.sku_id);
        const product = sku ? store.mallProducts.find((p) => p.id === sku.product_id) : null;
        if (!sku || !product) return null;
        return {
          ...c,
          product_id: product.id,
          product_title: product.title,
          spec_name: sku.spec_name,
          public_price: sku.public_price,
          alumni_price: sku.alumni_price,
          unit_price: isCertified ? sku.alumni_price : sku.public_price,
          stock: sku.stock
        };
      })
      .filter(Boolean);
    ctx.json(200, { code: 0, data: items });
  });

  router.post('/api/mall/cart', (ctx) => {
    if (!requireAuth(ctx)) return;
    const skuId = Number(ctx.body.sku_id);
    const qty = Number(ctx.body.quantity || 1);
    if (!Number.isInteger(qty) || qty <= 0) return ctx.json(400, { code: 400, message: '购买数量必须为正整数' });
    const sku = store.mallSkus.find((s) => s.id === skuId);
    if (!sku) return ctx.json(404, { code: 404, message: '商品规格不存在' });
    const existing = store.mallCartItems.find((c) => c.user_id === ctx.user.id && c.sku_id === skuId);
    const nextQty = (existing ? existing.quantity : 0) + qty;
    if (nextQty > sku.stock) return ctx.json(400, { code: 400, message: '超出当前可售库存' });
    if (existing) {
      existing.quantity = nextQty;
      existing.selected = true;
    } else {
      store.mallCartItems.push({
        id: store.nextId(store.mallCartItems),
        user_id: ctx.user.id,
        sku_id: skuId,
        quantity: qty,
        selected: true
      });
    }
    store.save();
    ctx.json(200, { code: 0, message: '已加入购物车' });
  });

  router.delete('/api/mall/cart/:skuId', (ctx) => {
    if (!requireAuth(ctx)) return;
    const skuId = Number(ctx.params.skuId);
    const idx = store.mallCartItems.findIndex((c) => c.user_id === ctx.user.id && c.sku_id === skuId);
    if (idx !== -1) {
      store.mallCartItems.splice(idx, 1);
      store.save();
    }
    ctx.json(200, { code: 0, message: '已移出购物车' });
  });

  router.get('/api/mall/addresses', (ctx) => {
    if (!requireAuth(ctx)) return;
    ctx.json(200, { code: 0, data: store.mallAddresses.filter((a) => a.user_id === ctx.user.id) });
  });

  router.post('/api/mall/addresses', (ctx) => {
    if (!requireAuth(ctx)) return;
    const { receiver_name, receiver_phone, region, detail_address, is_default = false } = ctx.body;
    if (!receiver_name || !receiver_phone || !detail_address) {
      return ctx.json(400, { code: 400, message: '请填写完整的收件人、手机号及详细地址' });
    }
    if (is_default) {
      store.mallAddresses.filter((a) => a.user_id === ctx.user.id).forEach((a) => { a.is_default = false; });
    }
    const addr = {
      id: store.nextId(store.mallAddresses),
      user_id: ctx.user.id,
      receiver_name,
      receiver_phone,
      region: region || '',
      detail_address,
      is_default: Boolean(is_default)
    };
    store.mallAddresses.push(addr);
    store.save();
    ctx.json(201, { code: 0, data: addr });
  });

  router.post('/api/mall/orders', (ctx) => {
    if (!requireAuth(ctx)) return;
    sweepExpiredMallOrders();
    const { items, address_id, receiver_name, receiver_phone, shipping_address, from_cart = false, expire_seconds = 900 } = ctx.body;
    if (!Array.isArray(items) || !items.length) {
      return ctx.json(400, { code: 400, message: '订单商品明细不能为空' });
    }

    let addrObj = address_id ? store.mallAddresses.find((a) => a.id === Number(address_id) && a.user_id === ctx.user.id) : null;
    const finalName = addrObj ? addrObj.receiver_name : receiver_name;
    const finalPhone = addrObj ? addrObj.receiver_phone : receiver_phone;
    const finalAddr = addrObj ? `${addrObj.region}${addrObj.detail_address}` : shipping_address;
    if (!finalName || !finalPhone || !finalAddr) {
      return ctx.json(400, { code: 400, message: '请提供有效的收货地址信息' });
    }

    const isCertified = ctx.user.auth_status === 2;
    // 第一阶段：严格校验所有 SKU 存在且库存充足（保证原子性，避免部分扣减）
    const resolvedItems = [];
    for (const it of items) {
      const qty = Number(it.quantity);
      if (!Number.isInteger(qty) || qty <= 0) {
        return ctx.json(400, { code: 400, message: '商品数量必须为正整数' });
      }
      const sku = store.mallSkus.find((s) => s.id === Number(it.sku_id));
      if (!sku) return ctx.json(404, { code: 404, message: `商品规格 ${it.sku_id} 不存在` });
      const product = store.mallProducts.find((p) => p.id === sku.product_id && p.status === 'ON_SALE');
      if (!product) return ctx.json(400, { code: 400, message: '存在已下架商品' });
      if (sku.stock < qty) {
        return ctx.json(400, { code: 400, message: `「${product.title} - ${sku.spec_name}」库存不足` });
      }
      resolvedItems.push({ sku, product, quantity: qty });
    }

    // 第二阶段：扣减预占库存并计算认证校友专属折扣
    let originalAmount = 0;
    let payAmount = 0;
    const snapshotItems = [];
    for (const r of resolvedItems) {
      r.sku.stock -= r.quantity;
      const unitPrice = isCertified ? r.sku.alumni_price : r.sku.public_price;
      originalAmount += r.sku.public_price * r.quantity;
      payAmount += unitPrice * r.quantity;
      snapshotItems.push({
        product_id: r.product.id,
        sku_id: r.sku.id,
        product_title: r.product.title,
        spec_name: r.sku.spec_name,
        public_price: r.sku.public_price,
        unit_price: unitPrice,
        quantity: r.quantity
      });
    }

    const discountAmount = Number((originalAmount - payAmount).toFixed(2));
    const shippingFee = payAmount >= 150 ? 0 : 10;
    const finalPay = Number((payAmount + shippingFee).toFixed(2));
    const orderNo = `ML${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const expiresAt = new Date(Date.now() + Number(expire_seconds) * 1000).toISOString();

    const order = {
      id: store.nextId(store.mallOrders),
      order_no: orderNo,
      user_id: ctx.user.id,
      merchant_channel: 'MALL_COMMERCIAL',
      receiver_name: finalName,
      receiver_phone: finalPhone,
      shipping_address: finalAddr,
      original_amount: Number(originalAmount.toFixed(2)),
      discount_amount: discountAmount,
      shipping_fee: shippingFee,
      pay_amount: finalPay,
      status: 'UNPAID',
      carrier: '',
      tracking_no: '',
      refund_reason: '',
      expires_at: expiresAt,
      paid_at: null,
      shipped_at: null,
      created_at: new Date().toISOString(),
      items: snapshotItems
    };
    store.mallOrders.unshift(order);

    if (from_cart) {
      const orderedSkuIds = new Set(resolvedItems.map((r) => r.sku.id));
      store.mallCartItems = store.mallCartItems.filter(
        (c) => !(c.user_id === ctx.user.id && orderedSkuIds.has(c.sku_id))
      );
    }
    store.save();
    ctx.json(201, {
      code: 0,
      message: '下单成功，请在 15 分钟内完成支付',
      data: {
        order,
        pay_params: {
          merchant_channel: 'MALL_COMMERCIAL',
          package: `prepay_id=mall_mock_${orderNo}`
        }
      }
    });
  });

  router.post('/api/mall/orders/expire-sweep', (ctx) => {
    const closed = sweepExpiredMallOrders();
    ctx.json(200, { code: 0, data: { closed_count: closed } });
  });

  router.post('/api/mall/wxpay-callback', (ctx) => {
    sweepExpiredMallOrders();
    const { order_no } = ctx.body;
    const order = store.mallOrders.find((o) => o.order_no === order_no);
    if (!order) return ctx.json(404, { code: 404, message: '商城订单不存在' });
    if (order.status === 'CLOSED') {
      return ctx.json(409, { code: 409, message: '订单已超时关闭，无法支付' });
    }
    if (order.status === 'UNPAID') {
      order.status = 'PAID';
      order.paid_at = new Date().toISOString();
      for (const item of order.items) {
        const sku = store.mallSkus.find((s) => s.id === item.sku_id);
        if (sku) sku.sales_count += item.quantity;
      }
      store.save();
    }
    ctx.json(200, { code: 0, message: '商城支付回调处理成功', data: order });
  });

  router.get('/api/mall/orders', (ctx) => {
    if (!requireAuth(ctx)) return;
    sweepExpiredMallOrders();
    const { status = 'ALL' } = ctx.query;
    let list = store.mallOrders.filter((o) => o.user_id === ctx.user.id);
    if (status === 'REFUND') {
      list = list.filter((o) => o.status === 'REFUND_REQUESTED' || o.status === 'REFUNDED');
    } else if (status !== 'ALL') {
      list = list.filter((o) => o.status === status);
    }
    ctx.json(200, { code: 0, data: list });
  });

  router.get('/api/mall/orders/:orderNo', (ctx) => {
    if (!requireAuth(ctx)) return;
    sweepExpiredMallOrders();
    const order = store.mallOrders.find((o) => o.order_no === ctx.params.orderNo);
    if (!order) return ctx.json(404, { code: 404, message: '订单不存在' });
    if (order.user_id !== ctx.user.id && ctx.user.role !== 'SUPER_ADMIN') {
      return ctx.json(403, { code: 403, message: '无权查看他人订单' });
    }
    ctx.json(200, { code: 0, data: order });
  });

  router.post('/api/mall/orders/:orderNo/confirm', (ctx) => {
    if (!requireAuth(ctx)) return;
    const order = store.mallOrders.find((o) => o.order_no === ctx.params.orderNo && o.user_id === ctx.user.id);
    if (!order) return ctx.json(404, { code: 404, message: '订单不存在' });
    if (order.status !== 'SHIPPED') return ctx.json(400, { code: 400, message: '仅待收货订单可确认收货' });
    order.status = 'COMPLETED';
    store.save();
    ctx.json(200, { code: 0, message: '已确认收货', data: order });
  });

  router.post('/api/mall/orders/:orderNo/refund', (ctx) => {
    if (!requireAuth(ctx)) return;
    const order = store.mallOrders.find((o) => o.order_no === ctx.params.orderNo && o.user_id === ctx.user.id);
    if (!order) return ctx.json(404, { code: 404, message: '订单不存在' });
    if (!['PAID', 'SHIPPED'].includes(order.status)) {
      return ctx.json(400, { code: 400, message: '当前订单状态不支持申请退款' });
    }
    order.status = 'REFUND_REQUESTED';
    order.refund_reason = ctx.body.reason || '校友申请退换货';
    store.save();
    ctx.json(200, { code: 0, message: '退款申请已提交，等待管理员审核', data: order });
  });

  // 管理后台商城接口
  router.get('/api/admin/mall/products', (ctx) => {
    if (!requireAdmin(ctx)) return;
    const list = store.mallProducts.map((p) => ({
      ...p,
      skus: store.mallSkus.filter((s) => s.product_id === p.id)
    }));
    ctx.json(200, { code: 0, data: list });
  });

  router.post('/api/admin/mall/products', (ctx) => {
    if (!requireAdmin(ctx)) return;
    const { category_id = 1, title, subtitle = '', detail = '', skus = [] } = ctx.body;
    if (!title || !Array.isArray(skus) || !skus.length) {
      return ctx.json(400, { code: 400, message: '请填写商品标题与至少一个 SKU 规格' });
    }
    const product = {
      id: store.nextId(store.mallProducts),
      category_id: Number(category_id),
      title,
      subtitle,
      detail,
      is_alumni_exclusive: true,
      status: 'ON_SALE'
    };
    store.mallProducts.unshift(product);
    const createdSkus = [];
    for (const s of skus) {
      const sku = {
        id: store.nextId(store.mallSkus),
        product_id: product.id,
        spec_name: s.spec_name || '默认规格',
        public_price: Number(s.public_price),
        alumni_price: Number(s.alumni_price || s.public_price),
        stock: Number(s.stock || 0),
        sales_count: 0
      };
      store.mallSkus.push(sku);
      createdSkus.push(sku);
    }
    store.save();
    ctx.json(201, { code: 0, data: { ...product, skus: createdSkus } });
  });

  router.patch('/api/admin/mall/skus/:id/stock', (ctx) => {
    if (!requireAdmin(ctx)) return;
    const sku = store.mallSkus.find((s) => s.id === Number(ctx.params.id));
    if (!sku) return ctx.json(404, { code: 404, message: 'SKU 不存在' });
    const stock = Number(ctx.body.stock);
    if (!Number.isInteger(stock) || stock < 0) return ctx.json(400, { code: 400, message: '库存必须为非负整数' });
    sku.stock = stock;
    store.save();
    ctx.json(200, { code: 0, data: sku });
  });

  router.get('/api/admin/mall/orders', (ctx) => {
    if (!requireAdmin(ctx)) return;
    sweepExpiredMallOrders();
    ctx.json(200, { code: 0, data: store.mallOrders });
  });

  router.post('/api/admin/mall/orders/:orderNo/ship', (ctx) => {
    if (!requireAdmin(ctx)) return;
    const order = store.mallOrders.find((o) => o.order_no === ctx.params.orderNo);
    if (!order) return ctx.json(404, { code: 404, message: '订单不存在' });
    if (order.status !== 'PAID') return ctx.json(400, { code: 400, message: '仅已支付订单可执行发货' });
    order.status = 'SHIPPED';
    order.carrier = ctx.body.carrier || '顺丰速运';
    order.tracking_no = ctx.body.tracking_no || `SF${Date.now()}`;
    order.shipped_at = new Date().toISOString();
    pushUserMessage(order.user_id, '商城订单已发货', `您的订单 ${order.order_no} 已由 ${order.carrier} 发出，运单号：${order.tracking_no}。`, 'MALL');
    store.save();
    ctx.json(200, { code: 0, message: '发货信息已录入并同步微信发货管理', data: order });
  });

  router.post('/api/admin/mall/orders/:orderNo/refund-review', (ctx) => {
    if (!requireAdmin(ctx)) return;
    const order = store.mallOrders.find((o) => o.order_no === ctx.params.orderNo);
    if (!order) return ctx.json(404, { code: 404, message: '订单不存在' });
    if (order.status !== 'REFUND_REQUESTED') return ctx.json(409, { code: 409, message: '该订单不在待审核退款状态' });
    if (ctx.body.decision === 'APPROVE') {
      order.status = 'REFUNDED';
      for (const item of order.items) {
        const sku = store.mallSkus.find((s) => s.id === item.sku_id);
        if (sku) sku.stock += item.quantity;
      }
    } else {
      order.status = order.shipped_at ? 'SHIPPED' : 'PAID';
    }
    pushUserMessage(order.user_id, '商城售后审核通知', `您的订单 ${order.order_no} 退款申请已${order.status === 'REFUNDED' ? '审核通过并原路退回' : '被驳回'}。`, 'MALL');
    store.save();
    ctx.json(200, { code: 0, message: '售后审核完成', data: order });
  });

}
