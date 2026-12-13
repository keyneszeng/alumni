-- ============================================================================
-- 高校校友会微信小程序 - MySQL 8.0 核心数据库建表脚本 (22 张核心业务表)
-- 说明：完全去敏通用化设计，支持多级组织、学籍实名认证、字段级隐私控制与捐赠闭环
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `alumni_platform`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `alumni_platform`;

-- 1. 校友用户主表
CREATE TABLE IF NOT EXISTS `users` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '用户ID',
  `openid` VARCHAR(64) NOT NULL COMMENT '微信OpenID',
  `unionid` VARCHAR(64) DEFAULT NULL COMMENT '微信UnionID',
  `phone` VARCHAR(20) DEFAULT NULL COMMENT '绑定手机号',
  `password_hash` VARCHAR(128) DEFAULT NULL COMMENT '管理端/备用登录密码哈希',
  `real_name` VARCHAR(50) NOT NULL DEFAULT '' COMMENT '真实姓名',
  `avatar_url` VARCHAR(255) DEFAULT '' COMMENT '头像URL',
  `id_photo_url` VARCHAR(255) DEFAULT '' COMMENT '电子校友卡证件照URL',
  `gender` TINYINT NOT NULL DEFAULT 0 COMMENT '0未知 1男 2女',
  `birthday` DATE DEFAULT NULL COMMENT '出生日期',
  `nationality` VARCHAR(50) DEFAULT '中国' COMMENT '国籍',
  `hometown` VARCHAR(100) DEFAULT '' COMMENT '籍贯',
  `ethnicity` VARCHAR(30) DEFAULT '' COMMENT '民族',
  `political_status` VARCHAR(30) DEFAULT '' COMMENT '政治面貌',
  `email` VARCHAR(100) DEFAULT '' COMMENT '电子邮箱',
  `company` VARCHAR(120) DEFAULT '' COMMENT '工作单位',
  `job_title` VARCHAR(80) DEFAULT '' COMMENT '职务',
  `industry` VARCHAR(60) DEFAULT '' COMMENT '所属行业',
  `interests` VARCHAR(255) DEFAULT '' COMMENT '兴趣标签(逗号分隔)',
  `address` VARCHAR(255) DEFAULT '' COMMENT '通讯地址',
  `city` VARCHAR(60) DEFAULT '' COMMENT '所在城市',
  `latitude` DECIMAL(10, 7) DEFAULT NULL COMMENT '最近上报纬度(用于附近校友)',
  `longitude` DECIMAL(10, 7) DEFAULT NULL COMMENT '最近上报经度(用于附近校友)',
  `graduation_year` SMALLINT UNSIGNED DEFAULT NULL COMMENT '届数/入学年份',
  `college` VARCHAR(100) DEFAULT '' COMMENT '学院名称',
  `major` VARCHAR(100) DEFAULT '' COMMENT '专业名称',
  `class_name` VARCHAR(100) DEFAULT '' COMMENT '行政班级',
  `alumni_card_no` VARCHAR(32) DEFAULT NULL COMMENT '唯一电子校友卡号',
  `auth_status` TINYINT NOT NULL DEFAULT 0 COMMENT '0未认证 1审核中 2已认证 3已驳回',
  `role` ENUM('ALUMNI', 'ORG_ADMIN', 'SUPER_ADMIN') NOT NULL DEFAULT 'ALUMNI' COMMENT '系统角色',
  `profile_completeness` TINYINT UNSIGNED NOT NULL DEFAULT 15 COMMENT '资料完整度百分比(0-100)',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_openid` (`openid`),
  UNIQUE KEY `uk_alumni_card_no` (`alumni_card_no`),
  KEY `idx_name_grad` (`real_name`, `graduation_year`),
  KEY `idx_college_major` (`college`, `major`),
  KEY `idx_birthday` (`birthday`),
  KEY `idx_industry_city` (`industry`, `city`)
) ENGINE=InnoDB COMMENT='校友用户主表';

-- 2. 历届学籍基础库 (由教务/档案馆批量导入，用于自动认证比对)
CREATE TABLE IF NOT EXISTS `alumni_registry` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `student_no` VARCHAR(40) NOT NULL COMMENT '学号',
  `real_name` VARCHAR(50) NOT NULL COMMENT '姓名',
  `id_card_last6` VARCHAR(12) DEFAULT '' COMMENT '身份证后6位(脱敏比对)',
  `enrollment_year` SMALLINT UNSIGNED NOT NULL COMMENT '入学年份',
  `graduation_year` SMALLINT UNSIGNED NOT NULL COMMENT '毕业年份',
  `college` VARCHAR(100) NOT NULL COMMENT '学院',
  `major` VARCHAR(100) NOT NULL COMMENT '专业',
  `class_name` VARCHAR(100) DEFAULT '' COMMENT '班级',
  `degree_level` VARCHAR(30) DEFAULT '本科' COMMENT '学历层次',
  `is_claimed` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否已被认领绑定',
  `claimed_user_id` BIGINT UNSIGNED DEFAULT NULL COMMENT '绑定的用户ID',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_student_no` (`student_no`),
  KEY `idx_match` (`real_name`, `graduation_year`, `college`)
) ENGINE=InnoDB COMMENT='历届校友学籍基础库';

-- 3. 校友身份认证人工审核工单表
CREATE TABLE IF NOT EXISTS `auth_applications` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `real_name` VARCHAR(50) NOT NULL,
  `student_no` VARCHAR(40) DEFAULT '',
  `graduation_year` SMALLINT UNSIGNED NOT NULL,
  `college` VARCHAR(100) NOT NULL,
  `major` VARCHAR(100) NOT NULL,
  `class_name` VARCHAR(100) DEFAULT '',
  `proof_image_url` VARCHAR(255) DEFAULT '' COMMENT '毕业证/学位证证明材料',
  `match_mode` ENUM('AUTO', 'MANUAL') NOT NULL DEFAULT 'MANUAL',
  `status` ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  `reviewer_id` BIGINT UNSIGNED DEFAULT NULL,
  `review_remark` VARCHAR(255) DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `reviewed_at` DATETIME DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_user_status` (`user_id`, `status`)
) ENGINE=InnoDB COMMENT='校友认证申请记录';

-- 4. 用户字段级隐私设置表
CREATE TABLE IF NOT EXISTS `privacy_settings` (
  `user_id` BIGINT UNSIGNED NOT NULL,
  `show_phone` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '手机号是否对认证校友可见',
  `show_email` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '邮箱是否可见',
  `show_company` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '工作单位是否可见',
  `show_hometown` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '籍贯是否可见',
  `show_birthday` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否参与生日祝福墙展示',
  `allow_nearby` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否允许在附近校友中被检索',
  `allow_directory_search` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否允许在校友名录中被检索',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`)
) ENGINE=InnoDB COMMENT='字段级隐私开关配置';

-- 5. 校友组织表 (总会 / 地方 / 院系 / 专项)
CREATE TABLE IF NOT EXISTS `organizations` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL COMMENT '组织名称',
  `category` ENUM('GENERAL', 'REGIONAL', 'COLLEGE', 'SPECIALTY') NOT NULL COMMENT '组织分类',
  `logo_url` VARCHAR(255) DEFAULT '',
  `banner_url` VARCHAR(255) DEFAULT '',
  `description` TEXT COMMENT '组织简介',
  `contact_name` VARCHAR(50) DEFAULT '' COMMENT '联系人',
  `contact_phone` VARCHAR(30) DEFAULT '' COMMENT '联系电话',
  `contact_wechat` VARCHAR(60) DEFAULT '' COMMENT '联系微信',
  `member_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '成员数',
  `event_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '活动数',
  `activity_score` DECIMAL(2, 1) NOT NULL DEFAULT 3.0 COMMENT '活跃度星级(0.0-5.0)',
  `creator_id` BIGINT UNSIGNED DEFAULT NULL,
  `status` ENUM('PENDING', 'ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_category_score` (`category`, `activity_score`),
  KEY `idx_member_count` (`member_count`)
) ENGINE=InnoDB COMMENT='多级校友组织表';

-- 6. 组织成员关联表
CREATE TABLE IF NOT EXISTS `organization_members` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `org_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `member_role` ENUM('MEMBER', 'ADMIN', 'PRESIDENT') NOT NULL DEFAULT 'MEMBER',
  `joined_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_org_user` (`org_id`, `user_id`),
  KEY `idx_user` (`user_id`)
) ENGINE=InnoDB COMMENT='校友组织成员表';

-- 7. 组织相册表
CREATE TABLE IF NOT EXISTS `organization_albums` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `org_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(120) NOT NULL,
  `cover_url` VARCHAR(255) NOT NULL,
  `photo_urls` JSON COMMENT '照片URL数组',
  `uploader_id` BIGINT UNSIGNED NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_org_id` (`org_id`)
) ENGINE=InnoDB COMMENT='组织相册表';

-- 8. 组织留言板表
CREATE TABLE IF NOT EXISTS `organization_messages` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `org_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `content` VARCHAR(500) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_org_created` (`org_id`, `created_at`)
) ENGINE=InnoDB COMMENT='组织留言表';

-- 9. 班级空间表
CREATE TABLE IF NOT EXISTS `classes` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL COMMENT '班级名称',
  `graduation_year` SMALLINT UNSIGNED NOT NULL,
  `college` VARCHAR(100) NOT NULL,
  `major` VARCHAR(100) NOT NULL,
  `member_count` INT UNSIGNED NOT NULL DEFAULT 1,
  `cohesion_score` INT UNSIGNED NOT NULL DEFAULT 100 COMMENT '凝聚力积分',
  `creator_id` BIGINT UNSIGNED NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cohesion` (`cohesion_score` DESC)
) ENGINE=InnoDB COMMENT='班级空间表';

-- 10. 班级成员表
CREATE TABLE IF NOT EXISTS `class_members` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `class_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `joined_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_class_user` (`class_id`, `user_id`)
) ENGINE=InnoDB COMMENT='班级成员表';

-- 11. 校友活动表
CREATE TABLE IF NOT EXISTS `events` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(160) NOT NULL,
  `cover_url` VARCHAR(255) DEFAULT '',
  `org_id` BIGINT UNSIGNED DEFAULT NULL COMMENT '主办组织ID',
  `org_name` VARCHAR(120) DEFAULT '校友总会' COMMENT '主办方名称',
  `location` VARCHAR(160) NOT NULL,
  `start_time` DATETIME NOT NULL,
  `end_time` DATETIME NOT NULL,
  `capacity` INT UNSIGNED NOT NULL DEFAULT 100,
  `registered_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `description` TEXT,
  `creator_id` BIGINT UNSIGNED NOT NULL,
  `audit_status` ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'APPROVED',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_time_audit` (`audit_status`, `start_time`, `end_time`),
  KEY `idx_org_id` (`org_id`)
) ENGINE=InnoDB COMMENT='校友活动表';

-- 12. 活动报名记录表
CREATE TABLE IF NOT EXISTS `event_registrations` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `event_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `remark` VARCHAR(255) DEFAULT '',
  `status` ENUM('REGISTERED', 'CANCELLED', 'CHECKED_IN') NOT NULL DEFAULT 'REGISTERED',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_event_user` (`event_id`, `user_id`)
) ENGINE=InnoDB COMMENT='活动报名表';

-- 13. 资讯与校友风采表
CREATE TABLE IF NOT EXISTS `news_articles` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(200) NOT NULL,
  `summary` VARCHAR(300) DEFAULT '',
  `content` MEDIUMTEXT NOT NULL,
  `cover_url` VARCHAR(255) DEFAULT '',
  `category` ENUM('NOTICE', 'ALUMNI_NEWS', 'SCHOOL_NEWS', 'SPOTLIGHT') NOT NULL COMMENT '通知公告/校友会动态/母校新闻/校友风采',
  `org_id` BIGINT UNSIGNED DEFAULT NULL COMMENT '关联组织ID(为空则属全局)',
  `read_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `is_published` TINYINT(1) NOT NULL DEFAULT 1,
  `published_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cat_pub` (`category`, `is_published`, `published_at` DESC),
  KEY `idx_org_id` (`org_id`)
) ENGINE=InnoDB COMMENT='资讯动态与校友风采表';

-- 14. 校友期刊表
CREATE TABLE IF NOT EXISTS `journals` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(160) NOT NULL,
  `issue_no` VARCHAR(40) NOT NULL COMMENT '期号',
  `cover_url` VARCHAR(255) DEFAULT '',
  `pdf_url` VARCHAR(255) NOT NULL,
  `published_date` DATE NOT NULL,
  `read_count` INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB COMMENT='校友期刊表';

-- 15. 电子名片交换记录表 (名片夹)
CREATE TABLE IF NOT EXISTS `business_cards` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `owner_id` BIGINT UNSIGNED NOT NULL COMMENT '名片夹所属用户',
  `target_user_id` BIGINT UNSIGNED NOT NULL COMMENT '被收藏的校友用户ID',
  `note` VARCHAR(200) DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_owner_target` (`owner_id`, `target_user_id`)
) ENGINE=InnoDB COMMENT='校友电子名片夹';

-- 16. 集体返校预约表
CREATE TABLE IF NOT EXISTS `campus_return_bookings` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `booking_type` ENUM('INDIVIDUAL', 'GROUP') NOT NULL DEFAULT 'GROUP',
  `visit_date` DATE NOT NULL,
  `visitor_count` INT UNSIGNED NOT NULL DEFAULT 1,
  `group_name` VARCHAR(120) DEFAULT '' COMMENT '集体/班级名称',
  `contact_phone` VARCHAR(20) NOT NULL,
  `visit_purpose` VARCHAR(300) DEFAULT '',
  `status` ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  `review_remark` VARCHAR(255) DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user_status` (`user_id`, `status`)
) ENGINE=InnoDB COMMENT='校友返校预约表';

-- 17. 证书补办与档案工单表
CREATE TABLE IF NOT EXISTS `certificate_tickets` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `ticket_type` ENUM('DIPLOMA_REISSUE', 'DEGREE_REISSUE', 'TRANSCRIPT', 'ARCHIVE_QUERY') NOT NULL,
  `delivery_method` ENUM('SELF_PICKUP', 'EXPRESS') NOT NULL DEFAULT 'EXPRESS',
  `shipping_address` VARCHAR(255) DEFAULT '',
  `description` VARCHAR(500) DEFAULT '',
  `status` ENUM('PENDING', 'PROCESSING', 'COMPLETED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user_id` (`user_id`)
) ENGINE=InnoDB COMMENT='证书补办与档案办理工单';

-- 18. 终身学习课程表
CREATE TABLE IF NOT EXISTS `learning_courses` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(160) NOT NULL,
  `category` ENUM('IT', 'DESIGN', 'MARKETING', 'CERTIFICATION') NOT NULL,
  `cover_url` VARCHAR(255) DEFAULT '',
  `instructor` VARCHAR(60) DEFAULT '',
  `video_url` VARCHAR(255) DEFAULT '',
  `is_featured` TINYINT(1) NOT NULL DEFAULT 0,
  `learner_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cat_featured` (`category`, `is_featured`)
) ENGINE=InnoDB COMMENT='终身学习课程表';

-- 19. 生日祝福记录表
CREATE TABLE IF NOT EXISTS `birthday_wishes` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `sender_id` BIGINT UNSIGNED NOT NULL,
  `receiver_id` BIGINT UNSIGNED NOT NULL,
  `wish_date` DATE NOT NULL,
  `message` VARCHAR(200) NOT NULL DEFAULT '生日快乐，祝校友万事胜意！',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_receiver_date` (`receiver_id`, `wish_date`)
) ENGINE=InnoDB COMMENT='校友生日祝福记录';

-- 20. 校友捐赠项目表
CREATE TABLE IF NOT EXISTS `donation_projects` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(160) NOT NULL,
  `cover_url` VARCHAR(255) DEFAULT '',
  `description` TEXT,
  `target_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `raised_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `donor_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `status` ENUM('ACTIVE', 'COMPLETED', 'ARCHIVED') NOT NULL DEFAULT 'ACTIVE',
  `is_recommended` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB COMMENT='校友捐赠项目表';

-- 21. 捐赠订单与鸣谢记录表
CREATE TABLE IF NOT EXISTS `donation_records` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_no` VARCHAR(40) NOT NULL COMMENT '商户订单号',
  `project_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `donor_name` VARCHAR(50) NOT NULL COMMENT '展示名称(可匿名)',
  `is_anonymous` TINYINT(1) NOT NULL DEFAULT 0,
  `donation_type` ENUM('CASH', 'IN_KIND') NOT NULL DEFAULT 'CASH',
  `amount` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `item_desc` VARCHAR(255) DEFAULT '' COMMENT '实物捐赠说明',
  `pay_status` ENUM('UNPAID', 'PAID', 'REFUNDED') NOT NULL DEFAULT 'UNPAID',
  `wx_transaction_id` VARCHAR(64) DEFAULT NULL,
  `paid_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_order_no` (`order_no`),
  KEY `idx_project_status` (`project_id`, `pay_status`)
) ENGINE=InnoDB COMMENT='捐赠订单与鸣谢记录';

-- 22. 意见反馈表
CREATE TABLE IF NOT EXISTS `feedbacks` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `category` VARCHAR(40) DEFAULT '功能建议',
  `content` VARCHAR(1000) NOT NULL,
  `contact` VARCHAR(60) DEFAULT '',
  `status` ENUM('OPEN', 'RESOLVED') NOT NULL DEFAULT 'OPEN',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB COMMENT='校友意见反馈表';

-- 23. 站内消息表 (我的消息)
CREATE TABLE IF NOT EXISTS `user_messages` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `content` VARCHAR(500) NOT NULL,
  `msg_type` ENUM('SYSTEM', 'APPROVAL', 'ACTIVITY', 'INTERACTION') NOT NULL DEFAULT 'SYSTEM',
  `is_read` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user_read` (`user_id`, `is_read`)
) ENGINE=InnoDB COMMENT='站内消息通知表';

-- 24. 校友邀请记录表 (我的邀请)
CREATE TABLE IF NOT EXISTS `user_invites` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `inviter_id` BIGINT UNSIGNED NOT NULL,
  `invite_code` VARCHAR(32) NOT NULL,
  `invitee_user_id` BIGINT UNSIGNED DEFAULT NULL,
  `status` ENUM('CREATED', 'ACCEPTED') NOT NULL DEFAULT 'CREATED',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_invite_code` (`invite_code`),
  KEY `idx_inviter` (`inviter_id`)
) ENGINE=InnoDB COMMENT='校友邀请记录表';

-- 25. 校友投票表 (我的投票)
CREATE TABLE IF NOT EXISTS `votes` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(160) NOT NULL,
  `description` VARCHAR(500) DEFAULT '',
  `options_json` JSON NOT NULL COMMENT '选项数组',
  `deadline` DATETIME NOT NULL,
  `status` ENUM('OPEN', 'CLOSED') NOT NULL DEFAULT 'OPEN',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB COMMENT='校友投票主题表';

-- 26. 投票记录表
CREATE TABLE IF NOT EXISTS `vote_records` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `vote_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `option_index` TINYINT UNSIGNED NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_vote_user` (`vote_id`, `user_id`)
) ENGINE=InnoDB COMMENT='校友投票记录表';

-- ============================================================================
-- 小程序商城板块 (校友文创与福利严选 · 7 张核心电商表，商业主体独立收款隔离)
-- ============================================================================

-- 27. 商城商品分类表
CREATE TABLE IF NOT EXISTS `mall_categories` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(60) NOT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `status` ENUM('ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB COMMENT='商城商品分类表';

-- 28. 商城商品 SPU 表
CREATE TABLE IF NOT EXISTS `mall_products` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `category_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `subtitle` VARCHAR(255) DEFAULT '',
  `cover_url` VARCHAR(255) DEFAULT '',
  `detail_html` TEXT,
  `is_alumni_exclusive` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否支持认证校友专享折扣',
  `status` ENUM('ON_SALE', 'OFF_SALE') NOT NULL DEFAULT 'ON_SALE',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cat_status` (`category_id`, `status`)
) ENGINE=InnoDB COMMENT='商城商品SPU主表';

-- 29. 商城多规格 SKU 与库存表
CREATE TABLE IF NOT EXISTS `mall_skus` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `product_id` BIGINT UNSIGNED NOT NULL,
  `spec_name` VARCHAR(120) NOT NULL COMMENT '规格描述(如 藏青/L码)',
  `public_price` DECIMAL(10, 2) NOT NULL COMMENT '公开零售价',
  `alumni_price` DECIMAL(10, 2) NOT NULL COMMENT '认证校友专享价',
  `stock` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '实时可售库存',
  `sales_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '累计销量',
  `version` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '乐观锁版本号',
  PRIMARY KEY (`id`),
  KEY `idx_product` (`product_id`)
) ENGINE=InnoDB COMMENT='商品多规格SKU与库存表';

-- 30. 购物车表
CREATE TABLE IF NOT EXISTS `mall_cart_items` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `sku_id` BIGINT UNSIGNED NOT NULL,
  `quantity` INT UNSIGNED NOT NULL DEFAULT 1,
  `selected` TINYINT(1) NOT NULL DEFAULT 1,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_user_sku` (`user_id`, `sku_id`)
) ENGINE=InnoDB COMMENT='校友商城购物车表';

-- 31. 收货地址表
CREATE TABLE IF NOT EXISTS `mall_addresses` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `receiver_name` VARCHAR(50) NOT NULL,
  `receiver_phone` VARCHAR(20) NOT NULL,
  `region` VARCHAR(100) NOT NULL,
  `detail_address` VARCHAR(255) NOT NULL,
  `is_default` TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_user` (`user_id`)
) ENGINE=InnoDB COMMENT='校友收货地址表';

-- 32. 商城订单表 (商业经营主体收款隔离)
CREATE TABLE IF NOT EXISTS `mall_orders` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_no` VARCHAR(40) NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `merchant_channel` VARCHAR(32) NOT NULL DEFAULT 'MALL_COMMERCIAL' COMMENT '与公益基金会商户号隔离',
  `receiver_name` VARCHAR(50) NOT NULL,
  `receiver_phone` VARCHAR(20) NOT NULL,
  `shipping_address` VARCHAR(320) NOT NULL,
  `original_amount` DECIMAL(10, 2) NOT NULL,
  `discount_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `shipping_fee` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `pay_amount` DECIMAL(10, 2) NOT NULL,
  `status` ENUM('UNPAID', 'PAID', 'SHIPPED', 'COMPLETED', 'REFUND_REQUESTED', 'REFUNDED', 'CLOSED') NOT NULL DEFAULT 'UNPAID',
  `carrier` VARCHAR(60) DEFAULT '' COMMENT '物流公司',
  `tracking_no` VARCHAR(64) DEFAULT '' COMMENT '物流单号',
  `refund_reason` VARCHAR(255) DEFAULT '',
  `expires_at` DATETIME NOT NULL COMMENT '未支付自动关单时间',
  `paid_at` DATETIME DEFAULT NULL,
  `shipped_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_order_no` (`order_no`),
  KEY `idx_user_status` (`user_id`, `status`),
  KEY `idx_expire` (`status`, `expires_at`)
) ENGINE=InnoDB COMMENT='校友文创商城订单表';

-- 33. 商城订单明细快照表
CREATE TABLE IF NOT EXISTS `mall_order_items` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id` BIGINT UNSIGNED NOT NULL,
  `product_id` BIGINT UNSIGNED NOT NULL,
  `sku_id` BIGINT UNSIGNED NOT NULL,
  `product_title` VARCHAR(160) NOT NULL,
  `spec_name` VARCHAR(120) NOT NULL,
  `unit_price` DECIMAL(10, 2) NOT NULL,
  `quantity` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_order_id` (`order_id`)
) ENGINE=InnoDB COMMENT='商城订单商品快照表';
