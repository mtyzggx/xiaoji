// Default two-level category taxonomy (expense & income) and helper utilities.

export const CATEGORY_COLORS = [
  '#6F9A84', // sage
  '#E09F7D', // apricot
  '#7BA3B8', // misty blue
  '#C98A92', // dusty rose
  '#B69B7D', // warm sand
  '#8C99B8', // soft slate
  '#9AB082', // olive leaf
  '#D4A96A', // honey
  '#A58EB0', // lavender muted
  '#6FA6A0', // teal mist
  '#C4937A', // terracotta soft
  '#8F9E99', // pebble
];

function makeCat(id, name, icon, color, sort, parentId = null) {
  return {
    id,
    name,
    icon,
    color,
    parentId,
    sort,
    archived: false,
    updatedAt: 1,
    deletedAt: null,
  };
}

export function getDefaultCategories() {
  const expense = [
    // 餐饮
    makeCat('exp_food', '餐饮', 'utensils', '#E09F7D', 10),
    makeCat('exp_food_bf', '早餐', 'croissant', '#E09F7D', 11, 'exp_food'),
    makeCat('exp_food_ln', '午餐', 'bowl', '#E09F7D', 12, 'exp_food'),
    makeCat('exp_food_dn', '晚餐', 'soup', '#E09F7D', 13, 'exp_food'),
    makeCat('exp_food_cf', '咖啡饮品', 'coffee', '#E09F7D', 14, 'exp_food'),
    makeCat('exp_food_sn', '零食水果', 'apple', '#E09F7D', 15, 'exp_food'),
    makeCat('exp_food_tk', '外卖聚餐', 'takeout', '#E09F7D', 16, 'exp_food'),

    // 交通
    makeCat('exp_trans', '交通', 'train', '#7BA3B8', 20),
    makeCat('exp_trans_sub', '地铁公交', 'bus', '#7BA3B8', 21, 'exp_trans'),
    makeCat('exp_trans_tx', '打车出行', 'car', '#7BA3B8', 22, 'exp_trans'),
    makeCat('exp_trans_fuel', '加油停车', 'fuel', '#7BA3B8', 23, 'exp_trans'),
    makeCat('exp_trans_rail', '高铁机票', 'plane', '#7BA3B8', 24, 'exp_trans'),

    // 购物
    makeCat('exp_shop', '购物', 'bag', '#C98A92', 30),
    makeCat('exp_shop_day', '日用百货', 'basket', '#C98A92', 31, 'exp_shop'),
    makeCat('exp_shop_cl', '服饰鞋包', 'shirt', '#C98A92', 32, 'exp_shop'),
    makeCat('exp_shop_bt', '美妆护肤', 'sparkles', '#C98A92', 33, 'exp_shop'),

    // 居家
    makeCat('exp_home', '居家', 'home', '#6F9A84', 40),
    makeCat('exp_home_rent', '房租物业', 'key', '#6F9A84', 41, 'exp_home'),
    makeCat('exp_home_util', '水电燃气', 'zap', '#6F9A84', 42, 'exp_home'),
    makeCat('exp_home_net', '话费宽带', 'wifi', '#6F9A84', 43, 'exp_home'),
    makeCat('exp_home_fix', '家居维修', 'wrench', '#6F9A84', 44, 'exp_home'),

    // 数码
    makeCat('exp_tech', '数码', 'laptop', '#8C99B8', 50),
    makeCat('exp_tech_dev', '手机电脑', 'phone', '#8C99B8', 51, 'exp_tech'),
    makeCat('exp_tech_acc', '配件外设', 'headphones', '#8C99B8', 52, 'exp_tech'),

    // 会员订阅
    makeCat('exp_sub', '会员订阅', 'repeat', '#A58EB0', 60),
    makeCat('exp_sub_vid', '影音音乐', 'play', '#A58EB0', 61, 'exp_sub'),
    makeCat('exp_sub_app', '软件云盘', 'cloud', '#A58EB0', 62, 'exp_sub'),

    // 医疗健康
    makeCat('exp_med', '医疗健康', 'heart', '#6FA6A0', 70),
    makeCat('exp_med_doc', '看病就医', 'stethoscope', '#6FA6A0', 71, 'exp_med'),
    makeCat('exp_med_pill', '药品保健', 'pill', '#6FA6A0', 72, 'exp_med'),

    // 运动
    makeCat('exp_sport', '运动', 'dumbbell', '#9AB082', 80),
    makeCat('exp_sport_gym', '健身课程', 'activity', '#9AB082', 81, 'exp_sport'),
    makeCat('exp_sport_eq', '运动装备', 'bike', '#9AB082', 82, 'exp_sport'),

    // 娱乐
    makeCat('exp_fun', '娱乐', 'gamepad', '#D4A96A', 90),
    makeCat('exp_fun_mv', '电影演出', 'film', '#D4A96A', 91, 'exp_fun'),
    makeCat('exp_fun_gm', '游戏潮玩', 'dice', '#D4A96A', 92, 'exp_fun'),

    // 学习
    makeCat('exp_edu', '学习', 'book', '#B69B7D', 100),
    makeCat('exp_edu_bk', '书籍课程', 'graduation', '#B69B7D', 101, 'exp_edu'),
    makeCat('exp_edu_st', '文具资料', 'pen', '#B69B7D', 102, 'exp_edu'),

    // 旅行
    makeCat('exp_travel', '旅行', 'compass', '#7BA3B8', 110),
    makeCat('exp_travel_ht', '酒店住宿', 'bed', '#7BA3B8', 111, 'exp_travel'),
    makeCat('exp_travel_tk', '门票游玩', 'ticket', '#7BA3B8', 112, 'exp_travel'),

    // 宠物
    makeCat('exp_pet', '宠物', 'paw', '#C4937A', 120),
    makeCat('exp_pet_fd', '粮食用具', 'bone', '#C4937A', 121, 'exp_pet'),

    // 人情
    makeCat('exp_soc', '人情社交', 'gift', '#C98A92', 130),
    makeCat('exp_soc_rg', '红包礼金', 'envelope', '#C98A92', 131, 'exp_soc'),
    makeCat('exp_soc_pt', '请客聚会', 'wine', '#C98A92', 132, 'exp_soc'),

    // 其他
    makeCat('exp_other', '其他', 'grid', '#8F9E99', 990),
  ];

  const income = [
    makeCat('inc_salary', '工资', 'briefcase', '#6F9A84', 10),
    makeCat('inc_bonus', '奖金', 'award', '#D4A96A', 20),
    makeCat('inc_invest', '理财', 'trendingUp', '#7BA3B8', 30),
    makeCat('inc_side', '兼职', 'laptop', '#A58EB0', 40),
    makeCat('inc_gift', '红包', 'envelope', '#C98A92', 50),
    makeCat('inc_refund', '退款', 'rotateCcw', '#6FA6A0', 60),
    makeCat('inc_other', '其他', 'grid', '#8F9E99', 990),
  ];

  return { expense, income };
}

/** Find category by id across both expense and income */
export function findCategory(categories, id) {
  if (!id) return null;
  for (const type of ['expense', 'income']) {
    const found = (categories[type] || []).find((c) => c.id === id);
    if (found) return { ...found, type };
  }
  return null;
}

/** Return top-level active categories sorted */
export function getTopCategories(categories, type, includeArchived = false) {
  return (categories[type] || [])
    .filter((c) => !c.deletedAt && !c.parentId && (includeArchived || !c.archived))
    .sort((a, b) => (a.sort || 0) - (b.sort || 0));
}

/** Return child categories of a parentId sorted */
export function getChildCategories(categories, type, parentId, includeArchived = false) {
  return (categories[type] || [])
    .filter((c) => !c.deletedAt && c.parentId === parentId && (includeArchived || !c.archived))
    .sort((a, b) => (a.sort || 0) - (b.sort || 0));
}

/** Resolve display names { parent, child, full, color, icon } for a categoryId */
export function resolveCategoryDisplay(categories, categoryId) {
  const cat = findCategory(categories, categoryId);
  if (!cat) {
    return {
      parentId: null,
      parentName: '未分类',
      childId: null,
      childName: '',
      fullName: '未分类',
      icon: 'grid',
      color: '#8F9E99',
    };
  }
  if (cat.parentId) {
    const parent = findCategory(categories, cat.parentId);
    const parentName = parent ? parent.name : cat.name;
    return {
      parentId: parent ? parent.id : cat.id,
      parentName,
      childId: cat.id,
      childName: cat.name,
      fullName: `${parentName} · ${cat.name}`,
      icon: cat.icon || (parent && parent.icon) || 'grid',
      color: cat.color || (parent && parent.color) || '#8F9E99',
    };
  }
  return {
    parentId: cat.id,
    parentName: cat.name,
    childId: null,
    childName: '',
    fullName: cat.name,
    icon: cat.icon || 'grid',
    color: cat.color || '#8F9E99',
  };
}

/** Return set of categoryId + all its children */
export function getCategoryFamilyIds(categories, type, topId) {
  const set = new Set([topId]);
  for (const c of categories[type] || []) {
    if (!c.deletedAt && c.parentId === topId) set.add(c.id);
  }
  return set;
}
