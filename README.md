# 高校校友会微信小程序全栈研发工程 (Alumni Association Platform)

本项目依据最新版《高校校友会微信小程序技术研发评估方案》构建，实现**「身份认证（电子校友卡）— 校友社交与组织 — 活动与资讯 — 校园服务与捐赠 — 校友文创商城」**全链路业务闭环。所有院校名称、联系方式与第三方服务均已通用化脱敏。

## 1. 工程目录结构

```text
alumni-miniapp-fullstack/
├── database/                  # MySQL 8.0 建表脚本 (33 张核心表，含 7 张商城表) 与种子数据
│   ├── schema.sql
│   └── seed.sql
├── backend/                   # Node.js 后端 API 服务 (零外部依赖即时启动 + MySQL/Redis 生产配置)
│   ├── src/
│   │   ├── server.mjs         # HTTP 入口与统一路由分发
│   │   ├── store.mjs          # 内存+JSON持久化存储层 (支持无缝切换 MySQL/Redis)
│   │   ├── middleware/        # JWT 鉴权、角色校验与字段级隐私脱敏中间件
│   │   ├── services/          # 学籍自动匹配、LBS 距离计算、组织活跃度星级计算
│   │   └── routes/            # 全量业务路由 (auth/home/org/event/service/mine/donation/mall/admin)
│   ├── tests/
│   │   ├── api.test.mjs       # 端到端核心链路集成测试 (5 项)
│   │   ├── blackbox.test.mjs  # 黑盒功能、鉴权、隐私与商城闭环测试 (14 项)
│   │   └── stress.test.mjs    # 高并发吞吐、防超卖、防重回调与锁竞争压测 (7 项)
│   ├── Dockerfile
│   └── package.json
├── miniapp/                   # 微信小程序原生分包工程 (主包 25 页 + 4 个独立分包共 34 页)
│   ├── app.json               # 5-Tab 底部导航 + 4 个 subpackages 独立分包配置
│   ├── app.js / app.wxss      # 全局登录态、主题色与通用样式
│   ├── utils/                 # 统一请求封装与鉴权工具
│   ├── pages/                 # 主包：首页、组织、活动、服务大厅、个人中心及二级页
│   └── subpackages/
│       ├── donation/          # 分包 1：校友捐赠独立子系统 (非营利商户通道)
│       ├── class-space/       # 分包 2：班级空间 (独立视觉主题 + 凝聚力榜)
│       ├── learning/          # 分包 3：终身学习 (课程分类 + 报名学习)
│       └── mall/              # 分包 4：校友文创商城 (独立 3-Tab + SKU 选型 + 商业结算 + 售后)
├── admin-web/                 # Vue 3 + TypeScript + Vite + Element Plus 管理后台
│   ├── src/views/             # 仪表盘(含商城GMV)、学籍导入审批、CMS、工单、文创商城管理
│   ├── Dockerfile
│   └── package.json
└── docker-compose.yml         # MySQL + Redis + Backend + Admin Web 一键编排
```

## 2. 快速启动与自动化测试指南

### 2.1 启动后端 API 与运行全量测试（开箱即用，无需先装 MySQL）
```bash
cd backend
npm test                # 运行 19 项集成与黑盒测试 (api.test.mjs + blackbox.test.mjs)
npm run test:blackbox   # 单独运行 14 项黑盒测试
npm run test:stress     # 运行 7 项并发与防超卖压力测试 (含 500 并发压测与商城限量抢购)
npm start               # 启动本地 API 服务，默认监听 http://127.0.0.1:3000
```

### 2.2 导入微信小程序
1. 打开 **微信开发者工具**，选择导入项目，目录指向 `miniapp/`。
2. 在 `miniapp/utils/request.js` 中确认 `BASE_URL` 指向 `http://127.0.0.1:3000/api`（本地调试请勾选「不校验合法域名」）。
3. 工程已按微信 2MB 主包规范拆分 `subpackages/donation`、`subpackages/class-space`、`subpackages/learning`、`subpackages/mall` 四个独立分包。

### 2.3 启动 Web 管理后台
```bash
cd admin-web
npm install
npm run dev             # 默认监听 http://localhost:5173，代理 /api 至后端 3000 端口
```
默认管理员演示账号：`admin` / `Admin@2026`（生产环境请修改）。

### 2.4 生产环境 Docker 一键部署
```bash
docker compose up -d --build
```

## 3. 核心业务与合规特性
- **双轨学籍认证**：提交学籍信息后优先与 `alumni_registry` 基础库自动比对，命中即秒发唯一电子校友卡号；未命中自动进入人工审批队列。
- **字段级隐私脱敏**：后端 `privacy.mjs` 中间件严格依据目标校友的 `privacy_settings`（手机号、邮箱、单位、籍贯、附近可见、名录可见）动态裁剪或掩码返回字段。
- **校友文创商城与双商户隔离**：
  - **商业/公益收单隔离**：商城订单强制路由至 `MALL_COMMERCIAL`（资产经营/商业主体微信支付商户号），与非营利校友捐赠（`FOUNDATION_NONPROFIT`）资金流、账单与税务发票完全隔离。
  - **校友专享价**：未认证访客按公开价结算，已认证校友（`auth_status === 2`）自动享受校友专享价与满额包邮规则。
  - **防超卖与超时关单**：下单两阶段原子校验与库存预占，15 分钟未支付自动超时关单并释放库存；支付回调严格幂等，退款审批通过自动回滚库存。
- **微信上线合规清单**：
  - 公众平台需配置《小程序用户隐私保护指引》（覆盖位置、手机号、相册、用户信息）。
  - 小程序需补充商业零售类目资质并接入微信「小程序发货信息管理服务」接口。
  - 电子校友卡对接校门禁通行时，可替换 `/api/mine/card-qrcode` 中的签名令牌为校园一卡通动态码协议。
