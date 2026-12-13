# 高校校友会微信小程序全栈研发工程 (Alumni Association Platform)

本项目依据《高校校友会微信小程序技术研发评估方案》构建，实现**「身份认证（电子校友卡）— 校友社交与组织 — 活动与资讯 — 校园服务与捐赠」**完整业务闭环。所有院校名称、联系方式与第三方服务均已通用化脱敏。

## 1. 工程目录结构

```text
alumni-miniapp-fullstack/
├── database/                  # MySQL 8.0 建表脚本 (22 张核心表) 与演示种子数据
│   ├── schema.sql
│   └── seed.sql
├── backend/                   # Node.js 后端 API 服务 (零外部依赖即时启动 + Express/MySQL 生产配置)
│   ├── src/
│   │   ├── server.mjs         # HTTP 入口与统一路由分发
│   │   ├── store.mjs          # 内存+JSON持久化存储层 (支持无缝切换 MySQL/Redis)
│   │   ├── middleware/        # JWT 鉴权、角色校验与字段级隐私脱敏中间件
│   │   ├── services/          # 学籍自动匹配、LBS 距离计算、组织活跃度星级计算
│   │   └── routes/            # 全量业务路由 (auth/home/org/event/service/mine/donation/admin)
│   ├── tests/api.test.mjs     # 端到端 API 自动化集成测试
│   ├── Dockerfile
│   └── package.json
├── miniapp/                   # 微信小程序原生分包工程 (主包 + 3 个独立分包)
│   ├── app.json               # 5-Tab 底部导航 + subpackages 分包配置
│   ├── app.js / app.wxss      # 全局登录态、主题色与通用样式
│   ├── utils/                 # 统一请求封装、鉴权工具、隐私脱敏辅助
│   ├── pages/                 # 主包：首页、组织、活动、服务大厅、个人中心及二级页
│   └── subpackages/
│       ├── donation/          # 分包 1：校友捐赠独立子系统 (3-Tab + 微信支付模拟)
│       ├── class-space/       # 分包 2：班级空间 (独立视觉主题 + 凝聚力榜)
│       └── learning/          # 分包 3：终身学习 (课程分类 + 报名学习)
├── admin-web/                 # Vue 3 + TypeScript + Vite + Element Plus 管理后台
│   ├── src/views/             # 仪表盘、学籍导入与审批、组织/活动/资讯/捐赠/工单管理
│   ├── Dockerfile
│   └── package.json
└── docker-compose.yml         # MySQL + Redis + Backend + Admin Web 一键编排
```

## 2. 快速启动指南

### 2.1 启动后端 API 与运行自动化测试（开箱即用，无需先装 MySQL）
```bash
cd backend
npm test          # 运行全量 API 端到端集成测试
npm start         # 启动本地 API 服务，默认监听 http://127.0.0.1:3000
```

### 2.2 导入微信小程序
1. 打开 **微信开发者工具**，选择导入项目，目录指向 `miniapp/`。
2. 在 `miniapp/utils/request.js` 中确认 `BASE_URL` 指向 `http://127.0.0.1:3000/api`（本地调试请勾选「不校验合法域名」）。
3. 工程已按微信 2MB 主包规范拆分 `subpackages/donation`、`subpackages/class-space`、`subpackages/learning` 三个独立分包。

### 2.3 启动 Web 管理后台
```bash
cd admin-web
npm install
npm run dev       # 默认监听 http://localhost:5173，代理 /api 至后端 3000 端口
```
默认管理员演示账号：`admin` / `Admin@2026`（后端内置校验，生产环境请修改）。

### 2.4 生产环境 Docker 一键部署
```bash
docker compose up -d --build
```

## 3. 核心业务与合规特性
- **双轨学籍认证**：提交学籍信息后优先与 `alumni_registry` 基础库自动比对，命中即秒发唯一电子校友卡号；未命中自动进入人工审批队列。
- **字段级隐私脱敏**：后端 `privacy.mjs` 中间件严格依据目标校友的 `privacy_settings`（手机号、邮箱、单位、籍贯、附近可见、名录可见）动态裁剪或掩码返回字段。
- **动态活跃度计算**：组织活跃度星级（0.0 - 5.0）根据成员数、举办活动数与相册/留言互动量实时加权计算。
- **微信上线合规清单**：
  - 公众平台需配置《小程序用户隐私保护指引》（覆盖位置、手机号、相册、用户信息）。
  - 线上捐赠需配置基金会/非营利组织对公微信支付商户号与对应类目。
  - 电子校友卡对接校门禁通行时，可替换 `/api/mine/card-qrcode` 中的签名令牌为校园一卡通动态码协议。
