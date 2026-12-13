-- ============================================================================
-- 高校校友会微信小程序 - 脱敏演示初始化数据 (Seed Data)
-- ============================================================================

USE `alumni_platform`;

INSERT INTO `alumni_registry` (`student_no`, `real_name`, `id_card_last6`, `enrollment_year`, `graduation_year`, `college`, `major`, `class_name`, `degree_level`, `is_claimed`) VALUES
('201601001', '林明远', '123456', 2016, 2020, '计算机与人工智能学院', '软件工程', '软工2016级1班', '本科', 1),
('201702018', '陈思琪', '654321', 2017, 2021, '经济与管理学院', '金融学', '金融2017级2班', '本科', 1),
('201803042', '周子昂', '889900', 2018, 2022, '体育与健康学院', '运动康复', '康复2018级1班', '本科', 0),
('201504009', '苏婉清', '334455', 2015, 2019, '艺术与设计学院', '视觉传达设计', '视传2015级1班', '本科', 0);

INSERT INTO `organizations` (`name`, `category`, `description`, `contact_name`, `contact_phone`, `member_count`, `event_count`, `activity_score`, `status`) VALUES
('校友总会', 'GENERAL', '连接全球校友、服务母校发展的官方总联络组织。', '校友办秘书处', '010-80001000', 12637, 2, 5.0, 'ACTIVE'),
('华南校友联络处', 'REGIONAL', '服务华南片区校友交流、职业发展与文体联谊。', '林明远', '020-80002001', 3180, 1, 4.5, 'ACTIVE'),
('华东校友联络处', 'REGIONAL', '凝聚长三角地区校友力量，定期举办行业沙龙。', '陈思琪', '021-80002002', 1840, 1, 4.0, 'ACTIVE'),
('计算机与人工智能学院校友会', 'COLLEGE', '推动学院产学研合作与毕业生职业导师计划。', '张教授', '010-80003001', 620, 1, 4.5, 'ACTIVE'),
('羽毛球专项校友会', 'SPECIALTY', '以球会友，定期组织城市巡回校友杯羽毛球赛。', '周子昂', '010-80004001', 215, 1, 4.0, 'ACTIVE');

INSERT INTO `donation_projects` (`title`, `description`, `target_amount`, `raised_amount`, `donor_count`, `status`, `is_recommended`) VALUES
('2026礼堂座椅冠名捐赠计划', '用于修缮大礼堂观演设施，支持个人或班级联合冠名（限500席）。', 500000.00, 173300.00, 82, 'ACTIVE', 1),
('星辰助学金专项基金', '资助品学兼优的家庭经济困难在校学子完成学业。', 300000.00, 96500.00, 124, 'ACTIVE', 1);

INSERT INTO `learning_courses` (`title`, `category`, `instructor`, `is_featured`, `learner_count`) VALUES
('零基础学 Python 与数据分析', 'IT', '王教授', 1, 208),
('产品视觉与品牌设计实战', 'DESIGN', '苏婉清（2015级校友）', 1, 142),
('新媒体增长与私域运营策略', 'MARKETING', '陈思琪（2017级校友）', 0, 96),
('PMP 项目管理认证冲刺精讲', 'CERTIFICATION', '李导师', 0, 165);

INSERT INTO `mall_categories` (`name`, `sort_order`) VALUES
('校园文创', 1), ('校庆纪念', 2), ('校友企业严选', 3), ('运动周边', 4);

INSERT INTO `mall_products` (`category_id`, `title`, `subtitle`, `is_alumni_exclusive`, `status`) VALUES
(1, '星辰大学典藏校徽纪念礼盒', '精工珐琅校徽 + 书签 + 定制礼袋', 1, 'ON_SALE'),
(2, '校庆限定版纯棉文化卫衣', '420g 重磅纯棉，胸口刺绣校训徽章', 1, 'ON_SALE'),
(3, '校友企业严选·高山有机明前绿茶礼盒', '校友直供产地直发，附赠定制校友贺卡', 1, 'ON_SALE'),
(4, '星辰校友杯定制速干运动 Polo 衫', '透气排汗面料，校友赛事推荐款', 1, 'ON_SALE');

INSERT INTO `mall_skus` (`product_id`, `spec_name`, `public_price`, `alumni_price`, `stock`, `sales_count`) VALUES
(1, '典藏蓝金礼盒装', 128.00, 98.00, 120, 64),
(2, '藏青色 / L码', 199.00, 159.00, 50, 38),
(2, '藏青色 / XL码', 199.00, 159.00, 40, 29),
(3, '250g 礼盒装', 268.00, 218.00, 80, 45),
(4, '经典白 / L码', 139.00, 109.00, 60, 51);
