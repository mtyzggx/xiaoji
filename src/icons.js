// 141 clean, consistent minimalist stroke SVG icons (24x24 viewBox).
// Strictly zero Emoji across the entire app.

const RAW_ICONS = {
  // === 餐饮 & 饮品 ===
  utensils: { g: '餐饮', k: '餐具 吃饭 餐饮 餐厅 食堂', p: '<path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M19 3c-2.5 0-4 3-4 7v3h4v8"/>' },
  croissant: { g: '餐饮', k: '早餐 面包 烘焙 牛角包', p: '<path d="M4 15c0-4 3.5-7 8-7s8 3 8 7c0 2-1.5 3-3 3h-2l-1-3h-4l-1 3H7c-1.5 0-3-1-3-3z"/><path d="M9 9.5l1 5.5M15 9.5l-1 5.5"/>' },
  bowl: { g: '餐饮', k: '午餐 米饭 面条 盖饭 碗', p: '<path d="M3 12h18a9 9 0 0 1-18 0z"/><path d="M7 19h10M9 6c0 1.5-1 2-1 3M13 5c0 1.5-1 2-1 3M17 6c0 1.5-1 2-1 3"/>' },
  soup: { g: '餐饮', k: '晚餐 热汤 火锅 汤锅', p: '<path d="M4 13h16a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6z"/><path d="M2 13h20M8 8c.6 1 .6 2 0 3M12 7c.6 1 .6 2 0 3M16 8c.6 1 .6 2 0 3"/>' },
  takeout: { g: '餐饮', k: '外卖 打包 聚餐 食盒', p: '<path d="M5 10h14l-1.5 10h-11L5 10z"/><path d="M7 10l2-5h6l2 5M9 14h6"/>' },
  apple: { g: '餐饮', k: '水果 苹果 零食 健康', p: '<path d="M12 7c2.5-1 6 .5 6 5 0 4.5-2.5 8-6 8s-6-3.5-6-8c0-4.5 3.5-6 6-5z"/><path d="M12 7c0-2 1.5-4 3.5-4"/>' },
  cake: { g: '餐饮', k: '甜品 蛋糕 下午茶 生日', p: '<path d="M4 14h16v6H4z"/><path d="M4 14c1.5 2 3 2 4 0 1.5 2 3 2 4 0 1.5 2 3 2 4 0 1.5 2 3 2 4 0v-2a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v2z"/><path d="M12 10V6M12 4a1 1 0 1 1 0 .01"/>' },
  pizza: { g: '餐饮', k: '披萨 快餐 宵夜 西餐', p: '<path d="M12 3l8 16a18 18 0 0 1-16 0L12 3z"/><circle cx="11" cy="13" r="1"/><circle cx="14" cy="16" r="1"/>' },
  carrot: { g: '餐饮', k: '买菜 蔬菜 生鲜 食材', p: '<path d="M19 5c-2.5-1.5-5.5 0-6.5 2.5L6 18l10.5-6.5C19 10.5 20.5 7.5 19 5z"/><path d="M17 3l-1 4M21 7l-4 1M10 12l2 2"/>' },
  egg: { g: '餐饮', k: '鸡蛋 早餐 食材', p: '<path d="M12 3c-4 0-7 6-7 11a7 7 0 0 0 14 0c0-5-3-11-7-11z"/>' },
  icecream: { g: '餐饮', k: '冰淇淋 冷饮 雪糕 零食', p: '<path d="M8 10a4 4 0 1 1 8 0c1 0 2 1 2 2s-1 2-2 2H8c-1 0-2-1-2-2s1-2 2-2z"/><path d="M8 14l4 7 4-7"/>' },
  coffee: { g: '饮品', k: '咖啡 拿铁 饮品 星巴克', p: '<path d="M4 9h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9z"/><path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2M7 4v2M11 4v2"/>' },
  cup: { g: '饮品', k: '奶茶 饮料 果汁 水杯', p: '<path d="M6 8h12l-1.5 12h-9L6 8z"/><path d="M4 8h16M13 8l1-4h3"/>' },
  wine: { g: '饮品', k: '聚会 喝酒 酒吧 红酒 社交', p: '<path d="M8 3h8l-1 7a3 3 0 0 1-6 0L8 3z"/><path d="M12 13v8M8 21h8"/>' },
  tea: { g: '饮品', k: '茶 茶叶 茶饮', p: '<path d="M5 10h11v4a5.5 5.5 0 0 1-11 0v-4z"/><path d="M16 11h1.5a2 2 0 0 1 0 4H16M8 6c0 1 1 1.5 1 2M12 5c0 1 1 1.5 1 2"/>' },
  droplet: { g: '饮品', k: '水 矿泉水 饮水', p: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>' },

  // === 交通 ===
  train: { g: '交通', k: '地铁 高铁 火车 交通 通勤', p: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 17l-2 4M15 17l2 4M9 14h.01M15 14h.01"/>' },
  bus: { g: '交通', k: '公交 巴士 地铁 交通', p: '<rect x="4" y="4" width="16" height="13" rx="2.5"/><path d="M4 11h16M7 17v3M17 17v3M8 14h.01M16 14h.01"/>' },
  car: { g: '交通', k: '打车 滴滴 出租 汽车 交通', p: '<path d="M5 11l2-5h10l2 5"/><rect x="3" y="11" width="18" height="6" rx="2"/><path d="M6 17v2M18 17v2M7 14h.01M17 14h.01"/>' },
  fuel: { g: '交通', k: '加油 停车 汽车 充电', p: '<rect x="4" y="4" width="10" height="16" rx="1.5"/><path d="M7 8h4M14 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0v-7l-2.5-2.5"/>' },
  plane: { g: '交通', k: '机票 飞机 航班 出行', p: '<path d="M12 3l1.5 6 6.5 3.5V15l-6.5-2v5l2 1.5V21l-3.5-1-3.5 1v-1.5l2-1.5v-5L4 15v-2.5L10.5 9 12 3z"/>' },
  bike: { g: '交通', k: '单车 骑行 自行车 共享单车', p: '<circle cx="6.5" cy="16.5" r="3.5"/><circle cx="17.5" cy="16.5" r="3.5"/><path d="M6.5 16.5L10 9h4l3.5 7.5M9 9h2M12 16.5l2-7.5"/>' },
  ship: { g: '交通', k: '轮船 渡轮 旅行', p: '<path d="M3 16l2 4h14l2-4-9-3-9 3z"/><path d="M6 13V8a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v5M12 4v3"/>' },
  mapPin: { g: '交通', k: '定位 导航 路费 过路费', p: '<path d="M12 21s7-5.5 7-11a7 7 0 0 0-14 0c0 5.5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>' },

  // === 居家 ===
  home: { g: '居家', k: '居家 房租 家 家庭', p: '<path d="M3 11l9-7 9 7"/><path d="M5 10v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9M9 20v-6h6v6"/>' },
  key: { g: '居家', k: '房租 物业 钥匙 租房', p: '<circle cx="8" cy="14" r="4"/><path d="M11 11l8-8M16 6l2 2M18 4l2 2"/>' },
  zap: { g: '居家', k: '电费 水电 燃气 充电', p: '<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>' },
  flame: { g: '居家', k: '燃气 暖气 取暖', p: '<path d="M12 3c2 3 6 5.5 6 10a6 6 0 0 1-12 0c0-2.5 1.5-4.5 2.5-5.5 0 2 1 3 2 3 0-3 1-5 1.5-7.5z"/>' },
  wifi: { g: '居家', k: '宽带 网络 话费 流量', p: '<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01M2 9a15 15 0 0 1 20 0"/>' },
  wrench: { g: '居家', k: '维修 物业 装修 工具', p: '<path d="M14.7 6.3a4 4 0 0 0 5 5l-9.4 9.4a2 2 0 1 1-2.8-2.8l9.4-9.4a4 4 0 0 0-2.2-2.2z"/>' },
  sofa: { g: '居家', k: '家具 沙发 家居 软装', p: '<path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3"/><path d="M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3v-5zM5 18v2M19 18v2"/>' },
  lamp: { g: '居家', k: '灯具 照明 电费', p: '<path d="M8 4h8l3 8H5l3-8zM12 12v8M9 20h6"/>' },
  trash: { g: '居家', k: '垃圾 清洁 家政 删除', p: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>' },
  bed: { g: '居家', k: '床 睡眠 酒店 住宿', p: '<path d="M3 7v11M3 14h18v4M21 14v-3a3 3 0 0 0-3-3h-7v6M7 11a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z"/>' },

  // === 购物 & 服饰 ===
  bag: { g: '购物', k: '购物 逛街 买东西 淘宝 京东', p: '<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>' },
  basket: { g: '购物', k: '日用 百货 超市 购物篮', p: '<path d="M4 10h16l-2 10H6L4 10z"/><path d="M8 10l3-6M16 10l-3-6M9 14v3M12 14v3M15 14v3"/>' },
  cart: { g: '购物', k: '购物车 超市 网购', p: '<path d="M3 4h2l2.5 11h11l2-8H6.5"/><circle cx="9.5" cy="19.5" r="1.5"/><circle cx="17.5" cy="19.5" r="1.5"/>' },
  shirt: { g: '购物', k: '衣服 服饰 穿搭 鞋包', p: '<path d="M8 4l-5 4 3 3 2-1.5V20h8V9.5L18 11l3-3-5-4a4 4 0 0 1-8 0z"/>' },
  sparkles: { g: '购物', k: '美妆 护肤 美容 精致', p: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z"/>' },
  watch: { g: '购物', k: '手表 饰品 配饰', p: '<circle cx="12" cy="12" r="5"/><path d="M9 7l.5-3h5l.5 3M9 17l.5 3h5l.5-3M12 10v2l1.5 1"/>' },
  glasses: { g: '购物', k: '眼镜 配镜 墨镜', p: '<circle cx="7" cy="14" r="3.5"/><circle cx="17" cy="14" r="3.5"/><path d="M10.5 14h3M3.5 14L5 8M20.5 14L19 8"/>' },
  scissors: { g: '购物', k: '理发 剪头发 美容 护理', p: '<circle cx="6" cy="7" r="2.5"/><circle cx="6" cy="17" r="2.5"/><path d="M8 8.5L20 18M8 15.5L20 6"/>' },
  package: { g: '购物', k: '快递 包裹 网购 邮寄', p: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>' },
  tag: { g: '购物', k: '折扣 标签 优惠 价格', p: '<path d="M3 12V4h8l9 9-8 8-9-9z"/><circle cx="7.5" cy="8.5" r="1.2"/>' },
  gem: { g: '购物', k: '珠宝 首饰 礼物 奢侈品', p: '<path d="M6 4h12l4 5-10 11L2 9l4-5z"/><path d="M2 9h20M12 20L8 9l4-5 4 5-4 11z"/>' },

  // === 数码 ===
  laptop: { g: '数码', k: '电脑 笔记本 数码 办公', p: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>' },
  phone: { g: '数码', k: '手机 话费 通讯 数码', p: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>' },
  headphones: { g: '数码', k: '耳机 音频 音乐 配件', p: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13" width="4" height="7" rx="1.5"/><rect x="17" y="13" width="4" height="7" rx="1.5"/>' },
  camera: { g: '数码', k: '相机 摄影 拍照 数码', p: '<path d="M4 8h3l2-3h6l2 3h3a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 8z"/><circle cx="12" cy="13.5" r="3.5"/>' },
  keyboard: { g: '数码', k: '键盘 外设 配件', p: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h1M10 10h1M14 10h1M17.5 10h.5M7 14h10"/>' },
  mouse: { g: '数码', k: '鼠标 外设 配件', p: '<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 7v4"/>' },
  battery: { g: '数码', k: '充电宝 电池 电源', p: '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10v4M7 10v4M11 10v4"/>' },
  cpu: { g: '数码', k: '硬件 芯片 电脑 升级', p: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>' },

  // === 会员订阅 ===
  repeat: { g: '订阅', k: '定期 订阅 续费 循环 会员', p: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>' },
  play: { g: '订阅', k: '视频 会员 爱奇艺 B站 YouTube', p: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l6 3-6 3V9z"/>' },
  music: { g: '订阅', k: '音乐 网易云 QQ音乐 Spotify', p: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>' },
  cloud: { g: '订阅', k: '云盘 iCloud 网盘 软件 订阅', p: '<path d="M7 18h10a4 4 0 0 0 .5-7.97A5.5 5.5 0 0 0 6.7 8.5 4 4 0 0 0 7 18z"/>' },
  tv: { g: '订阅', k: '电视 流媒体 Netflix 影视', p: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M8 21h8M12 18v3"/>' },
  shield: { g: '订阅', k: '保险 安全 会员 保障', p: '<path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6l8-3z"/><path d="M9 12l2 2 4-4"/>' },
  layers: { g: '订阅', k: '软件 应用 工具 套餐', p: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5M3 17l9 5 9-5"/>' },

  // === 健康 & 医疗 ===
  heart: { g: '健康', k: '医疗 健康 体检 关爱', p: '<path d="M12 20s-8-4.8-8-10.5A4.5 4.5 0 0 1 12 6.8a4.5 4.5 0 0 1 8 2.7C20 15.2 12 20 12 20z"/>' },
  stethoscope: { g: '健康', k: '看病 就医 医院 挂号', p: '<path d="M6 4v5a4 4 0 0 0 8 0V4M10 13v2a5 5 0 0 0 10 0v-2"/><circle cx="20" cy="11" r="2"/>' },
  pill: { g: '健康', k: '药品 药店 保健 维生素', p: '<path d="M8.5 19.5a4 4 0 0 1-5.6-5.6l8-8a4 4 0 1 1 5.6 5.6l-8 8z"/><path d="M9 9l6 6"/>' },
  plusCircle: { g: '健康', k: '急救 医院 诊所', p: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>' },
  thermometer: { g: '健康', k: '发烧 体温 护理', p: '<path d="M14 14.7V5a2 2 0 1 0-4 0v9.7a4 4 0 1 0 4 0z"/>' },
  smile: { g: '健康', k: '心理 心情 牙科 护理', p: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 10h.01M15 10h.01"/>' },

  // === 运动 ===
  dumbbell: { g: '运动', k: '健身 运动 力量 举铁', p: '<path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10"/>' },
  activity: { g: '运动', k: '跑步 心率 运动 健身房', p: '<path d="M3 12h4l3-7 4 14 3-7h4"/>' },
  trophy: { g: '运动', k: '比赛 奖杯 成就', p: '<path d="M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v5M8 20h8"/>' },
  target: { g: '运动', k: '目标 打卡 计划 预算', p: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>' },
  sun: { g: '运动', k: '户外 阳光 浅色 晨跑', p: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>' },

  // === 娱乐 ===
  gamepad: { g: '娱乐', k: '游戏 娱乐 电玩 Steam Switch', p: '<rect x="3" y="7" width="18" height="10" rx="4"/><path d="M7 12h4M9 10v4M15.5 11h.01M17.5 13h.01"/>' },
  film: { g: '娱乐', k: '电影 演出 影院 话剧', p: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M17 9h4M3 15h4M17 15h4"/>' },
  dice: { g: '娱乐', k: '桌游 潮玩 盲盒 娱乐', p: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="9" cy="15" r="1"/><circle cx="15" cy="15" r="1"/>' },
  ticket: { g: '娱乐', k: '门票 演唱会 展览 票券', p: '<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8z"/><path d="M13 8v8"/>' },
  palette: { g: '娱乐', k: '绘画 艺术 手作 展览', p: '<path d="M12 3a9 9 0 0 0 0 18c1.5 0 2-1 2-2s-.5-1.5 0-2.5 1.5-1 3-1a4 4 0 0 0 4-4c0-4.7-4-8.5-9-8.5z"/><circle cx="8" cy="11" r="1"/><circle cx="11" cy="7.5" r="1"/><circle cx="15.5" cy="8.5" r="1"/>' },
  mic: { g: '娱乐', k: 'KTV 唱歌 播客 演出', p: '<rect x="9" y="3" width="6" height="10" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/>' },

  // === 学习 ===
  book: { g: '学习', k: '书籍 阅读 学习 买书', p: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5z"/><path d="M4 19a2 2 0 0 1 2-2h13"/>' },
  graduation: { g: '学习', k: '课程 培训 考试 学费 教育', p: '<path d="M2 9l10-5 10 5-10 5-10-5z"/><path d="M6 11v5c0 2 3 3.5 6 3.5s6-1.5 6-3.5v-5M22 9v6"/>' },
  pen: { g: '学习', k: '文具 笔记 办公 资料', p: '<path d="M16 3l5 5L8 21H3v-5L16 3z"/><path d="M13 6l5 5"/>' },
  bookmark: { g: '学习', k: '资料 订阅 书签', p: '<path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4V4z"/>' },
  globe: { g: '学习', k: '外语 留学 国际 网络', p: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>' },
  lightbulb: { g: '学习', k: '灵感 知识 课程 想法', p: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c1 .9 1.5 2 1.5 3.5h5c0-1.5.5-2.6 1.5-3.5A6 6 0 0 0 12 3z"/>' },

  // === 旅行 ===
  compass: { g: '旅行', k: '旅行 旅游 探索 度假', p: '<circle cx="12" cy="12" r="9"/><path d="M16 8l-2.5 5.5L8 16l2.5-5.5L16 8z"/>' },
  suitcase: { g: '旅行', k: '行李箱 出差 旅游 度假', p: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M8 7v13M16 7v13"/>' },
  mountain: { g: '旅行', k: '登山 徒步 露营 景点', p: '<path d="M3 19l6.5-11 4 6.5 2.5-3.5L21 19H3z"/>' },
  tent: { g: '旅行', k: '露营 野餐 户外', p: '<path d="M3 19L12 5l9 14H3z"/><path d="M12 5v14M9.5 19l2.5-5 2.5 5"/>' },
  umbrella: { g: '旅行', k: '海滩 度假 天气', p: '<path d="M3 12a9 9 0 0 1 18 0H3z"/><path d="M12 12v6a2 2 0 0 1-4 0"/>' },
  map: { g: '旅行', k: '地图 路线 攻略', p: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6zM9 4v14M15 6v14"/>' },

  // === 宠物 ===
  paw: { g: '宠物', k: '宠物 猫 狗 铲屎', p: '<circle cx="7.5" cy="9" r="1.8"/><circle cx="12" cy="6.8" r="1.8"/><circle cx="16.5" cy="9" r="1.8"/><path d="M12 11.5c-2.5 0-4.5 2.2-4.5 4.2 0 1.6 1.3 2.8 2.8 2.8.8 0 1.2-.4 1.7-.4s.9.4 1.7.4c1.5 0 2.8-1.2 2.8-2.8 0-2-2-4.2-4.5-4.2z"/>' },
  bone: { g: '宠物', k: '猫粮 狗粮 宠物零食', p: '<path d="M7.5 16.5a2 2 0 1 1-1.5-3.3 2 2 0 1 1 3.3-1.5l5.4-5.4a2 2 0 1 1 3.3 1.5 2 2 0 1 1-1.5 3.3l-5.4 5.4z"/>' },
  fish: { g: '宠物', k: '鱼 宠物 水族 海鲜', p: '<path d="M18 12c-2.5-4-6.5-5-11-3.5C5.5 9 4 10.5 3 12c1 1.5 2.5 3 4 3.5 4.5 1.5 8.5.5 11-3.5z"/><path d="M18 12l3-3v6l-3-3zM8 11.5h.01"/>' },

  // === 人情社交 ===
  gift: { g: '社交', k: '礼物 人情 送礼 生日 纪念', p: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8c-2 0-4-1-4-2.5S9.5 3 11 4.5L12 8zm0 0c2 0 4-1 4-2.5S14.5 3 13 4.5L12 8z"/>' },
  envelope: { g: '社交', k: '红包 礼金 随礼 邮件', p: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>' },
  users: { g: '社交', k: '聚会 朋友 家人 社交 孝敬', p: '<circle cx="9" cy="9" r="3.2"/><path d="M3 19a6 6 0 0 1 12 0"/><circle cx="16.5" cy="9.5" r="2.5"/><path d="M16 14.2a5 5 0 0 1 5 4.8"/>' },
  baby: { g: '社交', k: '宝宝 育儿 孩子 母婴', p: '<circle cx="12" cy="12" r="8"/><path d="M9 11h.01M15 11h.01M9.5 15a3.5 3.5 0 0 0 5 0M12 4c0 1.5-1 2.5-2 2.5"/>' },
  flower: { g: '社交', k: '鲜花 花束 浪漫 纪念', p: '<circle cx="12" cy="9" r="2"/><path d="M12 7a2.5 2.5 0 1 1 2 4 2.5 2.5 0 1 1-4 0 2.5 2.5 0 1 1 2-4zM12 13v8M9 18c1.5-1 3-1 3 0M15 17c-1.5-1-3-1-3 0"/>' },

  // === 财务 & 收入 ===
  briefcase: { g: '财务', k: '工资 薪资 工作 收入', p: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18"/>' },
  award: { g: '财务', k: '奖金 绩效 奖励 年终奖', p: '<circle cx="12" cy="9" r="5.5"/><path d="M8.5 13.5L7 21l5-3 5 3-1.5-7.5"/>' },
  trendingUp: { g: '财务', k: '理财 基金 股票 收益 投资', p: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>' },
  trendingDown: { g: '财务', k: '亏损 支出 下降', p: '<path d="M3 7l6 6 4-4 8 8"/><path d="M15 17h6v-6"/>' },
  wallet: { g: '财务', k: '钱包 预算 资产 现金', p: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M15 12h6M16 12h.01"/>' },
  creditCard: { g: '财务', k: '信用卡 银行卡 还款 消费', p: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6 15h4"/>' },
  coin: { g: '财务', k: '硬币 零钱 金钱 金额', p: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 10h6M9 14h6"/>' },
  piggyBank: { g: '财务', k: '存钱 储蓄 攒钱', p: '<path d="M6 11a6 5 0 0 1 11-1h2v3l-1.5 1a5.5 5.5 0 0 1-2.5 3.5V19h-2v-1H9v1H7v-2a5 5 0 0 1-2-4c0-1 .3-1.8 1-2z"/><path d="M4 11c-.8 0-1.5-.6-1.5-1.4M10 9h3M14.5 11h.01"/>' },
  rotateCcw: { g: '财务', k: '退款 退货 撤回 撤销 恢复', p: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>' },
  percent: { g: '财务', k: '税费 利息 折扣 占比', p: '<path d="M18 6L6 18"/><circle cx="7.5" cy="7.5" r="2"/><circle cx="16.5" cy="16.5" r="2"/>' },
  receipt: { g: '财务', k: '账单 发票 小票 明细', p: '<path d="M5 3h14v18l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21V3z"/><path d="M8.5 8h7M8.5 12h7M8.5 16h4"/>' },

  // === 通用 & UI ===
  grid: { g: '通用', k: '其他 分类 杂项 更多', p: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>' },
  star: { g: '通用', k: '收藏 重要 特别', p: '<path d="M12 3l2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.8-5.4 2.8 1-6-4.4-4.3 6.1-.9L12 3z"/>' },
  calendar: { g: '通用', k: '日历 日期 计划', p: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>' },
  clock: { g: '通用', k: '时间 定时 历史', p: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>' },
  search: { g: '通用', k: '搜索 查找', p: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>' },
  filter: { g: '通用', k: '筛选 过滤', p: '<path d="M3 5h18l-7 8v6l-4-2v-4L3 5z"/>' },
  plus: { g: '通用', k: '添加 新增 记账', p: '<path d="M12 5v14M5 12h14"/>' },
  minus: { g: '通用', k: '减少 减去', p: '<path d="M5 12h14"/>' },
  check: { g: '通用', k: '完成 确定 对勾', p: '<path d="M5 12.5l4.5 4.5L19 7.5"/>' },
  x: { g: '通用', k: '关闭 取消', p: '<path d="M6 6l12 12M18 6L6 18"/>' },
  chevronLeft: { g: '通用', k: '左 返回', p: '<path d="M15 5l-7 7 7 7"/>' },
  chevronRight: { g: '通用', k: '右 前进', p: '<path d="M9 5l7 7-7 7"/>' },
  chevronDown: { g: '通用', k: '展开 下', p: '<path d="M6 9l6 6 6-6"/>' },
  chevronUp: { g: '通用', k: '收起 上', p: '<path d="M6 15l6-6 6 6"/>' },
  settings: { g: '通用', k: '设置 配置', p: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>' },
  barChart: { g: '通用', k: '统计 图表 排行', p: '<path d="M5 20v-7M12 20V5M19 20v-10"/>' },
  pieChart: { g: '通用', k: '占比 饼图 统计', p: '<path d="M21 12a9 9 0 1 1-9-9v9h9z"/><path d="M14.5 3.5a9 9 0 0 1 6 6h-6v-6z"/>' },
  moon: { g: '通用', k: '深色 夜间', p: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>' },
  download: { g: '通用', k: '导出 下载 备份', p: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>' },
  upload: { g: '通用', k: '导入 上传 恢复', p: '<path d="M12 15V3M7 8l5-5 5 5M4 20h16"/>' },
  refresh: { g: '通用', k: '同步 刷新 更新', p: '<path d="M20 12a8 8 0 1 1-2.3-5.6L20 8.5"/><path d="M20 3.5v5h-5"/>' },
  edit: { g: '通用', k: '编辑 修改', p: '<path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/>' },
  backspace: { g: '通用', k: '退格 删除', p: '<path d="M21 6H9l-6 6 6 6h12a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1z"/><path d="M12 9.5l5 5M17 9.5l-5 5"/>' },
  alertCircle: { g: '通用', k: '提醒 警示 提示', p: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>' },
  info: { g: '通用', k: '说明 信息', p: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>' },
  pause: { g: '通用', k: '暂停', p: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>' },
  playSimple: { g: '通用', k: '恢复 播放', p: '<path d="M7 5l12 7-12 7V5z"/>' },
  archive: { g: '通用', k: '归档 回收站', p: '<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 13h4"/>' },
  flag: { g: '通用', k: '标记 目标', p: '<path d="M5 3v18M5 4h11l-2 4 2 4H5"/>' },
  bell: { g: '通用', k: '提醒 通知', p: '<path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6z"/><path d="M10 18a2 2 0 0 0 4 0"/>' },
  lock: { g: '通用', k: '隐私 安全 令牌', p: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>' },
  list: { g: '通用', k: '明细 列表', p: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>' },
  sliders: { g: '通用', k: '筛选 调整', p: '<path d="M4 7h10M18 7h2M14 5v4M4 17h4M12 17h8M8 15v4M4 12h16"/>' },
};

export const ICON_NAMES = Object.keys(RAW_ICONS);
export const ICON_GROUPS = ['全部', '餐饮', '饮品', '交通', '居家', '购物', '数码', '订阅', '健康', '运动', '娱乐', '学习', '旅行', '宠物', '社交', '财务', '通用'];

export function iconSvg(name, size = 20, cls = '') {
  const entry = RAW_ICONS[name] || RAW_ICONS.grid;
  const c = cls ? ` class="${cls}"` : '';
  return `<svg${c} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${entry.p}</svg>`;
}

export function searchIcons(group = '全部', query = '') {
  const q = (query || '').trim().toLowerCase();
  return ICON_NAMES.filter((name) => {
    const it = RAW_ICONS[name];
    if (group && group !== '全部' && it.g !== group) return false;
    if (!q) return true;
    return name.toLowerCase().includes(q) || it.g.includes(q) || it.k.toLowerCase().includes(q);
  });
}

export function getIconGroup(name) {
  return (RAW_ICONS[name] && RAW_ICONS[name].g) || '通用';
}
