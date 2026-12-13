import fs from 'node:fs';
import { config } from './config.mjs';

export function calculateProfileCompleteness(user) {
  const fields = [
    'real_name', 'avatar_url', 'gender', 'birthday', 'nationality',
    'hometown', 'ethnicity', 'political_status', 'phone', 'email',
    'company', 'job_title', 'industry', 'address', 'college', 'major'
  ];
  let filled = 0;
  for (const key of fields) {
    const val = user[key];
    if (val !== undefined && val !== null && val !== '' && val !== 0) {
      filled += 1;
    }
  }
  return Math.round((filled / fields.length) * 100);
}

export function generateAlumniCardNo(graduationYear, userId) {
  const yr = String(graduationYear || 2020).padStart(4, '0');
  const seq = String(userId).padStart(6, '0');
  return `01${yr}88${seq}`;
}

export function recalculateOrgActivityScore(org, albumsCount, messagesCount) {
  const memberScore = Math.min(2.0, Math.log10(Math.max(1, org.member_count)) * 0.55);
  const eventScore = Math.min(2.0, org.event_count * 0.6);
  const engageScore = Math.min(1.0, (albumsCount + messagesCount) * 0.15);
  return Number(Math.min(5.0, Math.max(1.0, memberScore + eventScore + engageScore)).toFixed(1));
}

export function createInitialData() {
  const today = new Date().toISOString().slice(0, 10);
  const todayMonthDay = today.slice(5); // MM-DD

  const users = [
    {
      id: 1,
      openid: 'wx_openid_demo_001',
      phone: '13800138001',
      real_name: '林明远',
      avatar_url: '',
      id_photo_url: '',
      gender: 1,
      birthday: `1998-${todayMonthDay}`,
      nationality: '中国',
      hometown: '广东省深圳市',
      ethnicity: '汉族',
      political_status: '中共党员',
      email: 'lin.mingyuan@example.com',
      company: '星云智能科技有限公司',
      job_title: '技术总监',
      industry: '互联网/软件',
      interests: '羽毛球,跑步,人工智能',
      address: '深圳市南山区科技园南区',
      city: '深圳',
      latitude: 22.5431,
      longitude: 114.0579,
      graduation_year: 2020,
      college: '计算机与人工智能学院',
      major: '软件工程',
      class_name: '软工2016级1班',
      alumni_card_no: '01202088000001',
      auth_status: 2,
      role: 'ALUMNI',
      profile_completeness: 88,
      created_at: '2026-01-10T08:00:00Z'
    },
    {
      id: 2,
      openid: 'wx_openid_demo_002',
      phone: '13800138002',
      real_name: '陈思琪',
      avatar_url: '',
      id_photo_url: '',
      gender: 2,
      birthday: `1999-${todayMonthDay}`,
      nationality: '中国',
      hometown: '上海市浦东新区',
      ethnicity: '汉族',
      political_status: '群众',
      email: 'chen.siqi@example.com',
      company: '远景资产管理有限公司',
      job_title: '投资经理',
      industry: '金融/投资',
      interests: '网球,阅读,羽毛球',
      address: '上海市陆家嘴环路',
      city: '上海',
      latitude: 31.2304,
      longitude: 121.4737,
      graduation_year: 2021,
      college: '经济与管理学院',
      major: '金融学',
      class_name: '金融2017级2班',
      alumni_card_no: '01202188000002',
      auth_status: 2,
      role: 'ALUMNI',
      profile_completeness: 88,
      created_at: '2026-02-15T09:30:00Z'
    },
    {
      id: 3,
      openid: 'wx_openid_demo_003',
      phone: '13800138003',
      real_name: '周子昂',
      avatar_url: '',
      id_photo_url: '',
      gender: 1,
      birthday: '2000-05-18',
      nationality: '中国',
      hometown: '浙江省杭州市',
      ethnicity: '汉族',
      political_status: '共青团员',
      email: 'zhou.ziang@example.com',
      company: '康健运动康复中心',
      job_title: '首席康复师',
      industry: '大健康/体育',
      interests: '羽毛球,足球,游泳',
      address: '深圳市福田区中心区',
      city: '深圳',
      latitude: 22.5485,
      longitude: 114.0645,
      graduation_year: 2022,
      college: '体育与健康学院',
      major: '运动康复',
      class_name: '康复2018级1班',
      alumni_card_no: '01202288000003',
      auth_status: 2,
      role: 'ALUMNI',
      profile_completeness: 88,
      created_at: '2026-03-01T10:00:00Z'
    }
  ];

  const privacySettings = {
    1: { user_id: 1, show_phone: false, show_email: false, show_company: true, show_hometown: true, show_birthday: true, allow_nearby: true, allow_directory_search: true },
    2: { user_id: 2, show_phone: false, show_email: true, show_company: true, show_hometown: false, show_birthday: true, allow_nearby: true, allow_directory_search: true },
    3: { user_id: 3, show_phone: true, show_email: false, show_company: true, show_hometown: true, show_birthday: true, allow_nearby: true, allow_directory_search: true }
  };

  const alumniRegistry = [
    { id: 1, student_no: '201601001', real_name: '林明远', enrollment_year: 2016, graduation_year: 2020, college: '计算机与人工智能学院', major: '软件工程', class_name: '软工2016级1班', degree_level: '本科', is_claimed: true, claimed_user_id: 1 },
    { id: 2, student_no: '201702018', real_name: '陈思琪', enrollment_year: 2017, graduation_year: 2021, college: '经济与管理学院', major: '金融学', class_name: '金融2017级2班', degree_level: '本科', is_claimed: true, claimed_user_id: 2 },
    { id: 3, student_no: '201803042', real_name: '周子昂', enrollment_year: 2018, graduation_year: 2022, college: '体育与健康学院', major: '运动康复', class_name: '康复2018级1班', degree_level: '本科', is_claimed: true, claimed_user_id: 3 },
    { id: 4, student_no: '201504009', real_name: '苏婉清', enrollment_year: 2015, graduation_year: 2019, college: '艺术与设计学院', major: '视觉传达设计', class_name: '视传2015级1班', degree_level: '本科', is_claimed: false, claimed_user_id: null }
  ];

  const organizations = [
    { id: 1, name: '校友总会', category: 'GENERAL', description: '连接海内外校友、凝聚母校发展合力的官方总联络平台。', contact_name: '校友办秘书处', contact_phone: '010-80001000', member_count: 12637, event_count: 2, activity_score: 5.0, status: 'ACTIVE' },
    { id: 2, name: '华南校友联络处', category: 'REGIONAL', description: '服务华南片区校友联络、职业交流与文体联谊。', contact_name: '林明远', contact_phone: '020-80002001', member_count: 3180, event_count: 1, activity_score: 4.5, status: 'ACTIVE' },
    { id: 3, name: '华东校友联络处', category: 'REGIONAL', description: '凝聚长三角片区校友力量，定期举办行业沙龙与迎新会。', contact_name: '陈思琪', contact_phone: '021-80002002', member_count: 1840, event_count: 1, activity_score: 4.2, status: 'ACTIVE' },
    { id: 4, name: '计算机与人工智能学院校友会', category: 'COLLEGE', description: '推动学院产学研协同与青年校友职业导师计划。', contact_name: '张老师', contact_phone: '010-80003001', member_count: 620, event_count: 1, activity_score: 4.1, status: 'ACTIVE' },
    { id: 5, name: '羽毛球专项校友会', category: 'SPECIALTY', description: '以球会友，定期举办城市巡回“校友杯”羽毛球联谊赛。', contact_name: '周子昂', contact_phone: '010-80004001', member_count: 215, event_count: 1, activity_score: 3.8, status: 'ACTIVE' }
  ];

  const organizationMembers = [
    { org_id: 1, user_id: 1, member_role: 'MEMBER', joined_at: '2026-01-10T08:10:00Z' },
    { org_id: 2, user_id: 1, member_role: 'ADMIN', joined_at: '2026-01-12T09:00:00Z' },
    { org_id: 1, user_id: 2, member_role: 'MEMBER', joined_at: '2026-02-15T10:00:00Z' },
    { org_id: 3, user_id: 2, member_role: 'ADMIN', joined_at: '2026-02-16T10:00:00Z' }
  ];

  const organizationAlbums = [
    { id: 1, org_id: 1, title: '2026 校友返校日大合影', cover_url: '/assets/album-1.png', photo_urls: ['/assets/album-1.png', '/assets/album-2.png'], uploader_id: 1, created_at: '2026-10-15T12:00:00Z' }
  ];

  const organizationMessages = [
    { id: 1, org_id: 1, user_id: 1, user_name: '林明远', content: '祝母校越办越好，期待今年校庆与各位同窗相聚！', created_at: '2026-11-20T14:20:00Z' }
  ];

  const classes = [
    { id: 1, name: '软工2016级1班', graduation_year: 2020, college: '计算机与人工智能学院', major: '软件工程', member_count: 32, cohesion_score: 960, creator_id: 1 },
    { id: 2, name: '金融2017级2班', graduation_year: 2021, college: '经济与管理学院', major: '金融学', member_count: 28, cohesion_score: 880, creator_id: 2 }
  ];

  const classMembers = [
    { class_id: 1, user_id: 1, joined_at: '2026-01-11T08:00:00Z' },
    { class_id: 2, user_id: 2, joined_at: '2026-02-15T11:00:00Z' }
  ];

  const events = [
    {
      id: 1,
      title: '2026 年“校友杯”冬季足球联谊赛',
      org_id: 1,
      org_name: '校友总会',
      location: '校本部中心体育场',
      start_time: '2026-12-20 09:00',
      end_time: '2026-12-20 17:00',
      capacity: 120,
      registered_count: 46,
      description: '面向全体认证校友开放报名，按院系及地方分会组队切磋交流。',
      creator_id: 1,
      audit_status: 'APPROVED'
    },
    {
      id: 2,
      title: '人工智能与产业数字化校友闭门沙龙',
      org_id: 4,
      org_name: '计算机与人工智能学院校友会',
      location: '华南校友之家路演厅',
      start_time: '2026-12-10 14:00',
      end_time: '2026-12-28 18:00',
      capacity: 60,
      registered_count: 38,
      description: '邀请行业技术专家校友分享大模型落地实践与产学研合作机会。',
      creator_id: 1,
      audit_status: 'APPROVED'
    },
    {
      id: 3,
      title: '第二届校友网球城市邀请赛',
      org_id: 1,
      org_name: '校友总会',
      location: '校网球中心',
      start_time: '2026-09-20 08:30',
      end_time: '2026-09-21 17:30',
      capacity: 80,
      registered_count: 80,
      description: '已圆满收官，感谢各地校友联络处的大力支持。',
      creator_id: 2,
      audit_status: 'APPROVED'
    }
  ];

  const eventRegistrations = [
    { id: 1, event_id: 2, user_id: 1, remark: '准时参加', status: 'REGISTERED', created_at: '2026-12-01T10:00:00Z' }
  ];

  const newsArticles = [
    { id: 1, title: '2026 年高雅艺术进校园暨校友文化节圆满开幕', summary: '千余名师生与返校校友共赏交响乐与原创话剧专场。', content: '近日，2026年高雅艺术进校园暨校友文化节在大学生活动中心隆重开幕，各地校友代表受邀返校共同见证。', category: 'SCHOOL_NEWS', org_id: null, read_count: 342, is_published: true, published_at: '2026-12-07' },
    { id: 2, title: '关于征集 2027 年校友会年度工作计划与地方活动提案的通知', summary: '诚邀各地方校友联络处、院系及专项校友会提交年度活动规划。', content: '为更好服务广大校友，校友总会现面向各分支机构公开征集2027年度重点联谊与行业交流提案。', category: 'NOTICE', org_id: 1, read_count: 198, is_published: true, published_at: '2026-12-06' },
    { id: 3, title: '校领导率团赴海外高校开展学术交流并看望当地校友代表', summary: '进一步拓展中外合作办学与国际校友联络网络。', content: '代表团先后访问多所合作院校，并与当地校友召开座谈会，介绍母校最新学科建设进展。', category: 'ALUMNI_NEWS', org_id: 1, read_count: 256, is_published: true, published_at: '2026-12-04' },
    { id: 4, title: '林明远（2016级）：深耕工业视觉算法的青年创业者', summary: '从实验室走向产业一线，带领团队突破高精度检测核心技术。', content: '毕业六年，林明远始终秉持母校校训，长期参与学院本科生毕业设计企业导师计划。', category: 'SPOTLIGHT', org_id: 4, read_count: 412, is_published: true, published_at: '2026-11-28' },
    { id: 5, title: '陈思琪（2017级）：赋能绿色科技企业的青年投资人', summary: '专注新能源与碳中和赛道，助力多家校友企业完成早期融资。', content: '作为华东校友联络处骨干，陈思琪发起多场校友创投路演对接会。', category: 'SPOTLIGHT', org_id: 3, read_count: 389, is_published: true, published_at: '2026-11-22' }
  ];

  const journals = [
    { id: 1, title: '《星辰校友》2026 年冬季特刊', issue_no: '总第 48 期', published_date: '2026-12-01', pdf_url: 'https://example.com/journals/issue-48.pdf', read_count: 512 },
    { id: 2, title: '《星辰校友》2026 年秋季刊·校庆专辑', issue_no: '总第 47 期', published_date: '2026-09-15', pdf_url: 'https://example.com/journals/issue-47.pdf', read_count: 846 }
  ];

  const learningCourses = [
    { id: 1, title: '零基础学 Python 与数据分析', category: 'IT', instructor: '王教授', is_featured: true, learner_count: 208 },
    { id: 2, title: '产品视觉与品牌设计实战', category: 'DESIGN', instructor: '苏婉清（2015级校友）', is_featured: true, learner_count: 142 },
    { id: 3, title: '新媒体增长与私域运营策略', category: 'MARKETING', instructor: '陈思琪（2017级校友）', is_featured: false, learner_count: 96 },
    { id: 4, title: 'PMP 项目管理认证冲刺精讲', category: 'CERTIFICATION', instructor: '李导师', is_featured: false, learner_count: 165 }
  ];

  const donationProjects = [
    { id: 1, title: '2026 礼堂座椅冠名捐赠计划（限 500 席）', description: '用于大礼堂视听与座椅设施升级，支持个人或班级联合冠名留念。', target_amount: 500000, raised_amount: 173300.91, donor_count: 82, status: 'ACTIVE', is_recommended: true },
    { id: 2, title: '星辰助学金专项基金', description: '持续资助家庭经济困难的优秀在校本科生与研究生顺利完成学业。', target_amount: 300000, raised_amount: 96500.00, donor_count: 124, status: 'ACTIVE', is_recommended: true }
  ];

  const donationRecords = [
    { id: 1, order_no: 'DN202611230001', project_id: 1, user_id: 2, donor_name: '陈思琪', is_anonymous: false, donation_type: 'CASH', amount: 500, item_desc: '', pay_status: 'PAID', paid_at: '2026-11-23' },
    { id: 2, order_no: 'DN202611250002', project_id: 1, user_id: 1, donor_name: '林明远', is_anonymous: false, donation_type: 'CASH', amount: 1000, item_desc: '', pay_status: 'PAID', paid_at: '2026-11-25' }
  ];

  return {
    users,
    privacySettings,
    alumniRegistry,
    authApplications: [],
    organizations,
    organizationMembers,
    organizationAlbums,
    organizationMessages,
    classes,
    classMembers,
    events,
    eventRegistrations,
    newsArticles,
    journals,
    businessCards: [],
    campusReturnBookings: [],
    certificateTickets: [],
    learningCourses,
    courseEnrollments: [],
    birthdayWishes: [],
    donationProjects,
    donationRecords,
    feedbacks: [],
    userMessages: [
      { id: 1, user_id: 1, title: '电子校友卡已签发', content: '恭喜您通过学籍实名认证，电子校友卡已生效，入校可直接亮证核验。', msg_type: 'APPROVAL', is_read: false, created_at: '2026-12-01T09:00:00Z' },
      { id: 2, user_id: 1, title: '活动报名提醒', content: '您报名的“人工智能与产业数字化校友闭门沙龙”即将开始，请合理安排行程。', msg_type: 'ACTIVITY', is_read: false, created_at: '2026-12-08T10:30:00Z' }
    ],
    userInvites: [],
    votes: [
      {
        id: 1,
        title: '2027 年校友返校嘉年华主题征集投票',
        description: '选出您最期待的年度返校日活动主题',
        options: [
          { label: '青春重逢·校园音乐夜', count: 42 },
          { label: '产学研校友创新峰会', count: 35 },
          { label: '亲子校园定向越野赛', count: 28 }
        ],
        deadline: '2026-12-31 23:59',
        status: 'OPEN'
      }
    ],
    voteRecords: [],
    mallCategories: [
      { id: 1, name: '校园文创', sort_order: 1 },
      { id: 2, name: '校庆纪念', sort_order: 2 },
      { id: 3, name: '校友企业严选', sort_order: 3 },
      { id: 4, name: '运动周边', sort_order: 4 }
    ],
    mallProducts: [
      { id: 1, category_id: 1, title: '星辰大学典藏校徽纪念礼盒', subtitle: '精工珐琅校徽 + 金属书签 + 礼袋', detail: '采用高精烤漆工艺复刻母校建筑元素，支持认证校友专享折扣。', is_alumni_exclusive: true, status: 'ON_SALE' },
      { id: 2, category_id: 2, title: '校庆限定版重磅纯棉文化卫衣', subtitle: '420g 纯棉毛圈，胸口刺绣校训徽章', detail: '适合返校聚会与日常通勤，提供多尺码选择。', is_alumni_exclusive: true, status: 'ON_SALE' },
      { id: 3, category_id: 3, title: '校友企业严选·高山有机明前绿茶礼盒', subtitle: '校友直供产地直发，附定制贺卡', detail: '由农业科技领域校友企业直供，全程溯源品质保障。', is_alumni_exclusive: true, status: 'ON_SALE' },
      { id: 4, category_id: 4, title: '星辰校友杯定制速干运动 Polo 衫', subtitle: '透气排汗科技面料，校友赛事指定款', detail: '适用于羽毛球、网球及高尔夫等各类校友专项联谊赛。', is_alumni_exclusive: true, status: 'ON_SALE' }
    ],
    mallSkus: [
      { id: 1, product_id: 1, spec_name: '典藏蓝金礼盒装', public_price: 128, alumni_price: 98, stock: 120, sales_count: 64 },
      { id: 2, product_id: 2, spec_name: '藏青色 / L码', public_price: 199, alumni_price: 159, stock: 50, sales_count: 38 },
      { id: 3, product_id: 2, spec_name: '藏青色 / XL码', public_price: 199, alumni_price: 159, stock: 40, sales_count: 29 },
      { id: 4, product_id: 3, spec_name: '250g 礼盒装', public_price: 268, alumni_price: 218, stock: 80, sales_count: 45 },
      { id: 5, product_id: 4, spec_name: '经典白 / L码', public_price: 139, alumni_price: 109, stock: 60, sales_count: 51 }
    ],
    mallCartItems: [],
    mallAddresses: [
      { id: 1, user_id: 1, receiver_name: '林明远', receiver_phone: '13800138001', region: '广东省深圳市南山区', detail_address: '科技园南区A座1201', is_default: true }
    ],
    mallOrders: []
  };
}

export class DataStore {
  constructor(dataFile = config.dataFile) {
    this.dataFile = dataFile;
    if (this.dataFile && fs.existsSync(this.dataFile)) {
      const raw = JSON.parse(fs.readFileSync(this.dataFile, 'utf8'));
      Object.assign(this, raw);
    } else {
      Object.assign(this, createInitialData());
    }
  }

  save() {
    if (!this.dataFile) return;
    const snapshot = {
      users: this.users,
      privacySettings: this.privacySettings,
      alumniRegistry: this.alumniRegistry,
      authApplications: this.authApplications,
      organizations: this.organizations,
      organizationMembers: this.organizationMembers,
      organizationAlbums: this.organizationAlbums,
      organizationMessages: this.organizationMessages,
      classes: this.classes,
      classMembers: this.classMembers,
      events: this.events,
      eventRegistrations: this.eventRegistrations,
      newsArticles: this.newsArticles,
      journals: this.journals,
      businessCards: this.businessCards,
      campusReturnBookings: this.campusReturnBookings,
      certificateTickets: this.certificateTickets,
      learningCourses: this.learningCourses,
      courseEnrollments: this.courseEnrollments,
      birthdayWishes: this.birthdayWishes,
      donationProjects: this.donationProjects,
      donationRecords: this.donationRecords,
      feedbacks: this.feedbacks,
      userMessages: this.userMessages,
      userInvites: this.userInvites,
      votes: this.votes,
      voteRecords: this.voteRecords,
      mallCategories: this.mallCategories,
      mallProducts: this.mallProducts,
      mallSkus: this.mallSkus,
      mallCartItems: this.mallCartItems,
      mallAddresses: this.mallAddresses,
      mallOrders: this.mallOrders
    };
    fs.writeFileSync(this.dataFile, JSON.stringify(snapshot, null, 2), 'utf8');
  }

  nextId(list) {
    return list.reduce((max, item) => Math.max(max, Number(item.id || 0)), 0) + 1;
  }
}
