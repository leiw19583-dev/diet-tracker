/* 连锁店菜品库：按品牌收录外卖、套餐和茶饮。
   每条记录二选一：
   - 官方：品牌自己公布的数值（每份），照录，带来源链接和日期
   - 估算：按配料拆成现有食物库里的条目和克数，热量由程序加总，不手写数字
   品牌大多不公开每道菜的营养，所以「估算」占多数，界面上会分别标出来。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./foods.js'));
  else root.Chains = factory(root.Foods);
})(typeof self !== 'undefined' ? self : this, function (Foods) {
  'use strict';

  var CATEGORY = '连锁餐饮';
  var MAX_KCAL = 1000; // 每 100 克
  var MAX_MACRO = 100; // 每 100 克

  var DATE = '2026-12-22';

  // 品牌：id、显示名、分组
  // 肯德基、必胜客、沙县小吃、霸王茶姬找不到官方菜单，没有收录
  var BRANDS = [
    { id: 'mcd', name: '麦当劳', group: '西式快餐' },
    { id: 'bk', name: '汉堡王', group: '西式快餐' },
    { id: 'luckin', name: '瑞幸咖啡', group: '茶饮咖啡' },
    { id: 'mxbc', name: '蜜雪冰城', group: '茶饮咖啡' },
    { id: 'micun', name: '米村拌饭', group: '拌饭小吃' },
    { id: 'zlmlt', name: '张亮麻辣烫', group: '粉面麻辣烫' },
    { id: 'ygf', name: '杨国福麻辣烫', group: '粉面麻辣烫' },
    { id: 'cxg', name: '陈香贵兰州牛肉面', group: '粉面麻辣烫' },
    { id: 'mjy', name: '马记永兰州牛肉面', group: '粉面麻辣烫' },
  ];

  // ---- 官方数据：麦当劳中国官网单品页（2026-12-22 抓取） ----
  // [id, 菜名, 每份克数（估算，官网未公布重量）, 能量(千焦), 蛋白质, 脂肪, 碳水, 页面路径]
  var MCD_ROWS = [
    ['big-mac', '巨无霸', 219, 2146, 27, 26, 42, 'Big-Mac'],
    ['hamburger', '汉堡包', 104, 1039, 13, 8, 29, 'Hamburger'],
    ['spicy-chicken-filet', '麦辣鸡腿汉堡', 200, 2029, 24, 24, 42, 'Spicy-Chicken-Filet'],
    ['grilled-chicken-sandwich', '板烧鸡腿堡', 190, 1638, 23, 17, 35, 'Grilled-Chicken-Sandwich'],
    ['mcchicken', '麦香鸡', 160, 1546, 15, 17, 39, 'McChicken'],
    ['filet-o-fish', '麦香鱼', 140, 1359, 16, 13, 35, 'Filet-O-Fish'],
    ['cheeseburger', '吉士汉堡包', 120, 1231, 16, 12, 30, 'Cheeseburger'],
    ['double-cheeseburger', '双层吉士汉堡', 170, 1796, 27, 22, 31, 'Double-Cheeseburger'],
    ['beef-sausage', '不素之霸双层牛堡', 220, 2062, 28, 27, 34, 'beef-sausage'],
    ['double-fof', '双层深海鳕鱼堡', 230, 2029, 28, 21, 46, 'double-fof'],
    ['bacon-angus', '培根安格斯厚牛堡', 300, 2959, 34, 44, 43, 'Thick-Angus-Beef-Burger-with-Bacon'],
    ['cheese-angus', '芝士安格斯厚牛堡', 295, 2914, 32, 44, 43, 'Cheese-Angus'],
    ['bacon-double-beef', '培根蔬萃双层牛堡', 250, 1850, 24, 23, 34, 'Bacon-Lettuce-Tomato-Double-Beef-Burger'],
    ['fries-mini', '薯条（迷你）', 45, 444, 2, 4, 14, 'French-Fries'],
    ['fries-s', '薯条（小）', 75, 877, 3, 9, 28, 'French-Fries'],
    ['fries-m', '薯条（中）', 110, 1210, 4, 12, 38, 'French-Fries'],
    ['fries-l', '薯条（大）', 140, 1587, 6, 16, 50, 'French-Fries'],
    ['spicy-mcwings', '麦辣鸡翅（2块）', 78, 937, 13, 15, 9, 'Spicy-McWings'],
    ['v-wings', '薄皮焦香V翅（2块）', 80, 804, 17, 11, 6, '20250326-V-wings'],
    ['mcnugets', '麦乐鸡（5块）', 90, 890, 12, 12, 13, 'Chicken-McNuggets'],
    ['big-chicken-cutlet', '那么大鸡排（椒盐风味）', 170, 1612, 24, 21, 24, 'Big-Chicken-Cutlet'],
    ['corn-cup-s', '玉米杯（小）', 70, 223, 2, 1, 7, 'Corn-Cup'],
    ['corn-cup-l', '玉米杯（大）', 115, 365, 4, 1, 12, 'Corn-Cup'],
    ['apple-slice', '苹果片', 55, 133, 0, 0, 7, 'Apple-Slice'],
    ['sausage-mcmuffin', '猪柳麦满分', 115, 1288, 16, 16, 24, 'Sausage-McMuffin'],
    ['sausage-egg-mcmuffin', '猪柳蛋麦满分', 145, 1618, 23, 21, 25, 'Sausage-McMuffin-With-Egg'],
    ['ham-mcmuffin', '火腿扒麦满分', 110, 1092, 14, 12, 24, 'Ham-Muffin'],
    ['crispy-chicken-mcmuffin', '大脆鸡扒麦满分', 150, 1510, 16, 17, 35, 'Crispy-Chicken-Muffin'],
    ['grilled-chicken-mcmuffin', '原味板烧鸡腿麦满分', 125, 1029, 15, 9, 25, 'Grilled-Chicken-Muffin'],
    ['double-grilled-chicken-mcmuffin', '双层原味板烧鸡腿麦满分', 175, 1486, 23, 17, 27, 'Double-Grilled-Chicken-Muffin'],
    ['sausage-scrambled-egg-burger', '猪柳炒双蛋堡', 185, 1827, 25, 24, 29, 'Sausage-Scrambled-Double-Egg-Burger'],
    ['congee-preserved-egg', '皮蛋鸡肉粥', 300, 558, 6, 3, 20, 'Congee-with-Chicken-and-preserved-egg'],
    ['congee-pickled-cabbage', '雪菜脆笋鸡肉粥', 300, 504, 4, 2, 22, 'Congee-with-Pickled-cabbage-and-bamboo-shoot'],
    ['hash-brown', '脆薯饼', 56, 612, 1, 9, 14, 'Hash-Brown'],
    ['dough-stick', '脆香油条', 55, 844, 5, 12, 19, 'Asian-Dough-Stick'],
    ['soy-milk-s', '优品豆浆（小）', 250, 633, 6, 3, 25, 'Soybean-Milk-3'],
    ['soy-milk-l', '优品豆浆（大）', 330, 844, 8, 4, 33, 'Soybean-Milk-3'],
    ['cone', '圆筒冰淇淋', 85, 391, 2, 3, 14, 'Cone'],
    ['oreo-mcflurry', '奥利奥麦旋风', 155, 1115, 5, 9, 40, 'Oreo-Mcflurry'],
    ['strawberry-mcflurry', '草莓麦旋风', 170, 1234, 6, 9, 47, 'Strawberry-Oreo-Mcflurry'],
    ['chocolate-sundae', '朱古力新地', 150, 1178, 5, 9, 44, 'Chocolate-Sundae'],
    ['strawberry-sundae', '草莓新地', 140, 1027, 4, 6, 43, 'Strawberry-Sundae'],
    ['taro-pie', '香芋派', 78, 971, 2, 12, 28, 'Taro-Pie'],
    ['pineapple-pie', '菠萝派', 78, 925, 2, 11, 27, 'Pineapple-Pie'],
    ['coke-s', '可口可乐（小）', 250, 446, 0, 0, 26, 'Coca-Cola'],
    ['coke-m', '可口可乐（中）', 350, 616, 0, 0, 36, 'Coca-Cola'],
    ['coke-l', '可口可乐（大）', 500, 936, 0, 0, 55, 'Coca-Cola'],
    ['coke-zero-s', '无糖可口可乐（小）', 250, 0, 0, 0, 0, 'Coca-Cola-Zero'],
    ['sprite-s', '雪碧（小）', 250, 319, 0, 0, 19, 'Sprite'],
    ['sprite-m', '雪碧（中）', 350, 440, 0, 0, 26, 'Sprite'],
    ['sprite-l', '雪碧（大）', 500, 669, 0, 0, 39, 'Sprite'],
    ['fuze-s', '阳光柠檬红茶（小）', 250, 354, 0, 0, 21, 'Fuze-Tea'],
    ['fuze-m', '阳光柠檬红茶（中）', 350, 488, 0, 0, 29, 'Fuze-Tea'],
    ['fuze-l', '阳光柠檬红茶（大）', 500, 743, 0, 0, 43, 'Fuze-Tea'],
    ['orange-cool', '阳光橙麦炫酷', 350, 955, 1, 2, 50, 'Drink-16'],
    ['minute-maid-orange', '美汁源黄金橙橙（中）', 350, 691, 0, 0, 41, 'Minute-Maid-Sunshine-Orange-Juice-2'],
    ['apple-juice', '100%苹果汁（1盒）', 250, 368, 0, 0, 21, 'Minute-Maid-100-Apple-Juice'],
    ['milk-box', '纯牛奶（盒装）', 250, 541, 7, 7, 10, 'Drink-11'],
    ['ceylon-tea', '锡兰红茶', 300, 8, 0, 0, 0, 'Hot-Tea'],
    ['water', '纯悦', 500, 0, 0, 0, 0, 'Drinking-Water-2'],
  ];

  // ---- 官方数据：瑞幸官网产品页标注的热量（kcal） ----
  // 官网只标热量，没有蛋白质/脂肪/碳水；热量绑定官网写的杯型/糖度配置。大杯约 450 克，超大杯约 550 克。
  // [id, 菜名, 每份克数, 热量, 页面路径]
  var LUCKIN_ROWS = [
    ['coconut-latte', '生椰拿铁', 450, 179, 'lattes/coconut-latte'],
    ['jasmine-latte', '茉莉花香拿铁', 450, 76, 'lattes/jasmine-latte'],
    ['light-coconut-jasmine-latte', '轻椰茉莉拿铁', 450, 120, 'lattes/light-coconut-jasmine-latte'],
    ['kale-fruit-vegetable-tea', '羽衣轻体果蔬茶', 450, 94, 'non-coffee/kale-fruit-vegetable-tea'],
    ['apple-c-iced-tea', '苹果C冰茶', 450, 130, 'non-coffee/apple-c-iced-tea'],
    ['grape-iced-tea', '葡萄冰茶', 450, 115, 'non-coffee/grape-iced-tea'],
    ['coconut-mango-pomelo-sago', '生椰杨枝甘露', 450, 176, 'non-coffee/coconut-mango-pomelo-sago'],
    ['purple-grape-jasmine-iced-milk', '紫葡萄茉莉冰奶', 550, 248, 'non-coffee/purple-grape-jasmine-iced-milk'],
    ['americano', '标准美式', 450, 11, 'americanos/americano'],
    ['double-americano', '加浓美式', 450, 14, 'americanos/double-americano'],
    ['orange-c-americano', '橙C美式', 450, 122, 'americanos/orange-c-americano'],
    ['butter-americano', '小黄油美式', 450, 173, 'americanos/butter-americano'],
    ['apple-c-americano', '苹果C美式', 450, 131, 'americano/apple-c-americano'],
    ['pomelo-c-americano', '柚C美式', 450, 137, 'americanos/pomelo-c-americano'],
    ['lemon-c-sparkling-americano', '柠C气泡美式', 450, 83, 'americanos/lemon-c-sparkling-americano'],
    ['fresh-cut-lemon-c-americano', '鲜切柠C美式', 550, 112, 'americanos/fresh-cut-lemon-c-americano'],
    ['lactic-acid-bacteria-americano', '乳酸菌美式', 450, 106, 'americanos/lactic-acid-bacteria-americano'],
    ['fresh-brewed-jasmine', '鲜萃轻轻茉莉', 450, 95, 'fresh-brew-milk-tea/fresh-brewed-jasmine'],
    ['hello-apple-jasmine', 'Hello 苹果茉莉', 450, 173, 'fresh-brew-milk-tea/hello-apple-jasmine'],
  ];

  // ---- 以下全是估算：按现有食物库的配料和克数加总 ----
  // [品牌id, 条目id, 菜名, [[食物id, 克数], ...]]
  var EST_ROWS = [
    // 瑞幸：官网确认在售、但没标热量的 21 款
    ['luckin', 'latte', '拿铁', [['milk', 300], ['americano', 50]]],
    ['luckin', 'butter-latte', '小黄油拿铁', [['milk', 280], ['americano', 50], ['butter', 10]]],
    ['luckin', 'velvet-latte', '丝绒拿铁', [['milk', 250], ['americano', 50], ['condensed_milk', 30]]],
    ['luckin', 'thai-yuen-yeung-latte', '泰奶鸳鸯拿铁', [['milk', 220], ['americano', 40], ['black_tea', 150], ['sugar', 10]]],
    ['luckin', 'yunnan-dark-roast-latte', '云南深烘拿铁', [['milk', 300], ['americano', 50]]],
    ['luckin', 'sea-salt-nut-latte', '海盐坚果拿铁', [['milk', 300], ['americano', 50], ['almond', 8]]],
    ['luckin', 'mini-cheese-latte', '小奶酪拿铁', [['milk', 280], ['americano', 50], ['cheese', 15]]],
    ['luckin', 'banana-latte', '巴拿拿拿铁', [['milk', 280], ['americano', 50], ['banana', 60]]],
    ['luckin', 'rum-cafe-au-lait', '茶会·朗姆欧蕾', [['milk', 300], ['black_tea', 150], ['sugar', 8]]],
    ['luckin', 'classic-cafe-au-lait', '茶会·浓欧蕾', [['milk', 250], ['black_tea', 200], ['condensed_milk', 20]]],
    ['luckin', 'five-black-treasures-latte', '冬至五养拿铁', [['milk', 280], ['americano', 50], ['red_bean', 20], ['walnut', 5], ['sesame', 3]]],
    ['luckin', 'matcha-cheese-latte', '抹茶奶酪拿铁', [['milk', 280], ['cheese', 15], ['sugar', 15]]],
    ['luckin', 'brown-sugar-boba-thai-tea', '黑糖珍珠泰奶', [['milk', 250], ['black_tea', 150], ['brown_sugar', 20], ['starch', 25]]],
    ['luckin', 'banana-cocoa-yogurt', '香蕉可可酸奶饮', [['yogurt', 200], ['banana', 100], ['milk', 120]]],
    ['luckin', 'high-protein-banana-cocoa-yogurt', '高蛋白香蕉可可酸奶饮', [['greek_yogurt', 150], ['banana', 100], ['milk', 150]]],
    ['luckin', 'five-black-treasures-tapioca-milk', '冬至五养木薯炖奶', [['milk', 250], ['red_bean', 20], ['walnut', 5], ['sesame', 3], ['starch', 15]]],
    ['luckin', 'full-ice-cocoa-americano', '全冰黑巧美式', [['americano', 300], ['dark_chocolate', 15]]],
    ['luckin', 'yunnan-dark-roast-americano', '云南深烘美式', [['americano', 450]]],
    ['luckin', 'sea-salt-nut-americano', '海盐坚果美式', [['americano', 400], ['almond', 8], ['cashew', 5]]],
    ['luckin', 'classic-thai-milk-tea', '经典泰奶', [['milk', 250], ['black_tea', 200], ['sugar', 15]]],
    ['luckin', 'salted-cheese-thai-milk-tea', '咸法酪泰奶', [['milk', 250], ['black_tea', 150], ['cheese', 15], ['sugar', 10]]],

    // 汉堡王（官网确认 42 项，没有营养数据）
    ['bk', 'big-mouth-angus', '大嘴安格斯', [['white_bread', 90], ['lean_beef', 120], ['cheese', 20], ['lettuce', 15], ['tomato', 20], ['onion', 15], ['cooking_oil', 10], ['salad_dressing', 15]]],
    ['bk', 'classic-angus', '经典安格斯', [['white_bread', 90], ['lean_beef', 110], ['cheese', 15], ['lettuce', 15], ['tomato', 20], ['onion', 15], ['cooking_oil', 8], ['salad_dressing', 10]]],
    ['bk', 'whopper', '大皇堡（原味）', [['white_bread', 110], ['lean_beef', 100], ['lettuce', 20], ['tomato', 20], ['onion', 15], ['salad_dressing', 15], ['cooking_oil', 8]]],
    ['bk', 'whopper-spicy', '大皇堡（天椒）', [['white_bread', 110], ['lean_beef', 100], ['lettuce', 20], ['tomato', 20], ['hot_pepper', 10], ['salad_dressing', 15], ['cooking_oil', 8]]],
    ['bk', 'crispy-cod-burger', '香脆鳕鱼堡', [['white_bread', 90], ['cod', 90], ['lettuce', 15], ['salad_dressing', 15], ['cooking_oil', 10]]],
    ['bk', 'chicken-fillet-burger', '狠霸王牛堡', [['white_bread', 100], ['lean_beef', 130], ['cheese', 15], ['lettuce', 15], ['onion', 10], ['salad_dressing', 15], ['cooking_oil', 8]]],
    ['bk', 'crispy-spicy-chicken-burger', '脆辣皇金鸡腿堡', [['white_bread', 90], ['fried_chicken_leg', 120], ['lettuce', 15], ['salad_dressing', 15], ['hot_pepper', 5]]],
    ['bk', 'extra-spicy-chicken-burger', '特辣皇金鸡腿堡', [['white_bread', 90], ['fried_chicken_leg', 120], ['lettuce', 15], ['salad_dressing', 15], ['hot_pepper', 15]]],
    ['bk', 'smoky-chicken-burger', '果木风味鸡腿堡', [['white_bread', 90], ['chicken_leg', 110], ['lettuce', 15], ['salad_dressing', 15], ['cooking_oil', 8]]],
    ['bk', 'double-chicken-spicy', '双层厚鸡堡（麻辣）', [['white_bread', 100], ['fried_chicken_leg', 160], ['lettuce', 15], ['hot_pepper', 8], ['salad_dressing', 15]]],
    ['bk', 'double-chicken-fruity', '双层厚鸡堡（果香）', [['white_bread', 100], ['fried_chicken_leg', 160], ['lettuce', 15], ['salad_dressing', 15]]],
    ['bk', 'chicken-patty-burger-fruity', '果香鸡排堡', [['white_bread', 90], ['fried_chicken_leg', 100], ['lettuce', 15], ['salad_dressing', 15]]],
    ['bk', 'chicken-patty-burger-spicy', '麻辣鸡排堡', [['white_bread', 90], ['fried_chicken_leg', 100], ['lettuce', 15], ['hot_pepper', 8], ['salad_dressing', 15]]],
    ['bk', 'whopper-jr', '小皇堡（原味）', [['white_bread', 70], ['lean_beef', 60], ['lettuce', 15], ['tomato', 15], ['salad_dressing', 10]]],
    ['bk', 'whopper-jr-spicy', '小皇堡（天椒）', [['white_bread', 70], ['lean_beef', 60], ['lettuce', 15], ['hot_pepper', 8], ['salad_dressing', 10]]],
    ['bk', 'cheeseburger', '牛肉芝士堡', [['white_bread', 70], ['lean_beef', 70], ['cheese', 15], ['lettuce', 10], ['salad_dressing', 10]]],
    ['bk', 'triple-cheeseburger', '三层牛肉芝士堡', [['white_bread', 100], ['lean_beef', 150], ['cheese', 25], ['lettuce', 15], ['salad_dressing', 15]]],
    ['bk', 'double-cheeseburger', '双层牛肉芝士堡', [['white_bread', 90], ['lean_beef', 100], ['cheese', 20], ['lettuce', 15], ['salad_dressing', 12]]],
    ['bk', 'crispy-chicken-6', '王道香香鸡（6个）', [['chicken_nuggets', 150], ['cooking_oil', 10]]],
    ['bk', 'chicken-strips', '霸王鸡条', [['chicken_nuggets', 120], ['cooking_oil', 8]]],
    ['bk', 'fries', '薯霸王', [['potato', 150], ['cooking_oil', 20]]],
    ['bk', 'pepper-chicken-leg', '王道椒香鸡腿', [['chicken_leg', 120], ['cooking_oil', 10]]],
    ['bk', 'tender-nuggets', '王道嫩香鸡块', [['chicken_nuggets', 100], ['cooking_oil', 8]]],
    ['bk', 'sichuan-wings', '王道川蜀鸡翅', [['chicken_wing', 100], ['cooking_oil', 10], ['hot_pepper', 5]]],
    ['bk', 'onion-rings', '洋葱圈', [['onion', 80], ['flour', 30], ['cooking_oil', 20]]],
    ['bk', 'veggie-salad', '蔬菜色拉', [['lettuce', 60], ['tomato', 40], ['cucumber', 40], ['carrot', 20], ['salad_dressing', 15]]],
    ['bk', 'chicken-box', '霸王鸡盒', [['chicken_nuggets', 120], ['chicken_wing', 100], ['potato', 80], ['cooking_oil', 25]]],
    ['bk', 'king-storm-ovalting', 'King暴风阿华田', [['milk', 200], ['ice_cream', 100], ['chocolate', 20], ['sugar', 10]]],
    ['bk', 'waffle-cone', '北海道风味华夫筒', [['ice_cream', 100], ['flour', 30], ['sugar', 15], ['milk', 50]]],
    ['bk', 'nut-sundae', '脆皮坚果新地', [['ice_cream', 120], ['peanut', 10], ['walnut', 5]]],
    ['bk', 'berry-sundae', '颗颗莓莓新地', [['ice_cream', 120], ['strawberry', 40], ['sugar', 10]]],
    ['bk', 'dark-chocolate-pie', '酷黑巧心派', [['flour', 30], ['dark_chocolate', 25], ['butter', 15], ['sugar', 10]]],
    ['bk', 'king-latte', '国王浓浓拿铁', [['milk', 250], ['americano', 60]]],
    ['bk', 'king-americano', '国王浓浓美式', [['americano', 350]]],
    ['bk', 'king-cappuccino', '国王浓浓卡布奇诺', [['milk', 200], ['americano', 60]]],
    ['bk', 'king-flat-white', '国王浓浓澳白', [['milk', 200], ['americano', 80]]],
    ['bk', 'family-whopper-meal', '新皇堡亲子双人餐', [['white_bread', 200], ['lean_beef', 180], ['lettuce', 30], ['tomato', 30], ['salad_dressing', 25], ['potato', 150], ['cooking_oil', 20], ['cola', 500]]],
    ['bk', 'kids-cod-meal', '儿童鳕鱼堡套餐', [['white_bread', 70], ['cod', 70], ['lettuce', 10], ['salad_dressing', 10], ['cooking_oil', 6], ['apple_juice', 200]]],
    ['bk', 'kids-cheeseburger-meal', '芝士牛肉堡套餐', [['white_bread', 70], ['lean_beef', 70], ['cheese', 15], ['lettuce', 10], ['salad_dressing', 10], ['potato', 100], ['cooking_oil', 12], ['cola', 300]]],
    ['bk', 'kids-crispy-chicken-meal', '脆鸡堡儿童套餐', [['white_bread', 70], ['fried_chicken_leg', 80], ['lettuce', 10], ['salad_dressing', 10], ['potato', 80], ['cooking_oil', 10], ['milk', 250]]],
    ['bk', 'beef-burger-meal', '牛肉堡套餐', [['white_bread', 80], ['lean_beef', 80], ['lettuce', 15], ['salad_dressing', 12], ['potato', 120], ['cooking_oil', 15], ['cola', 350]]],
    ['bk', 'tender-nuggets-meal', '王道嫩香鸡块套餐', [['chicken_nuggets', 120], ['potato', 100], ['cooking_oil', 20], ['cola', 350]]],

    // 米村拌饭（官网确认 15 项）
    ['micun', 'grilled-beef-bibimbap', '烤牛肉石锅拌饭', [['rice', 250], ['lean_beef', 90], ['egg', 50], ['bean_sprout', 50], ['spinach', 30], ['carrot', 20], ['cooking_oil', 12], ['doubanjiang', 15]]],
    ['micun', 'signature-beef-pot', '招牌肥牛锅', [['fatty_beef', 120], ['napa', 100], ['enoki', 80], ['firm_tofu', 60], ['noodles', 40], ['cooking_oil', 10], ['soy_sauce', 10]]],
    ['micun', 'spicy-squid', '香辣鱿鱼', [['squid', 150], ['onion', 50], ['hot_pepper', 15], ['cooking_oil', 15], ['doubanjiang', 10]]],
    ['micun', 'three-cup-chicken', '经典三杯鸡', [['chicken_leg', 180], ['onion', 20], ['cooking_oil', 15], ['soy_sauce', 15], ['sugar', 10]]],
    ['micun', 'teriyaki-chicken-bibimbap', '照烧鸡腿肉石锅拌饭', [['rice', 250], ['chicken_leg', 110], ['egg', 50], ['broccoli', 40], ['carrot', 20], ['cooking_oil', 10], ['soy_sauce', 15], ['sugar', 8]]],
    ['micun', 'minced-pork-bibimbap', '嘎嘎香肉末石锅拌饭', [['rice', 250], ['lean_pork', 80], ['egg', 50], ['bean_sprout', 40], ['cooking_oil', 10], ['soy_sauce', 10]]],
    ['micun', 'beef-bibimbap', '烤牛肉拌饭', [['rice', 250], ['lean_beef', 80], ['egg', 50], ['bean_sprout', 50], ['spinach', 30], ['cooking_oil', 10], ['doubanjiang', 12]]],
    ['micun', 'tuna-bibimbap', '金枪鱼拌饭', [['rice', 250], ['tuna', 80], ['laver', 5], ['cucumber', 30], ['egg', 50], ['salad_dressing', 10]]],
    ['micun', 'cheese-rice-cake-chicken', '芝士年糕鸡', [['rice_cake', 200], ['chicken_leg', 100], ['cheese', 30], ['hot_pepper', 10], ['cooking_oil', 10]]],
    ['micun', 'stone-soft-egg', '石板溏心蛋', [['egg', 100], ['cooking_oil', 10], ['soy_sauce', 5]]],
    ['micun', 'stone-tofu-minced-pork', '石板肉酱豆腐', [['firm_tofu', 200], ['lean_pork', 60], ['doubanjiang', 15], ['cooking_oil', 10]]],
    ['micun', 'minced-pork-eggplant', '肉末茄子煲', [['eggplant', 200], ['lean_pork', 60], ['doubanjiang', 15], ['cooking_oil', 15], ['soy_sauce', 8]]],
    ['micun', 'kids-beef-bibimbap', '儿童烤牛肉拌饭', [['rice', 150], ['lean_beef', 50], ['egg', 25], ['bean_sprout', 25], ['cooking_oil', 5], ['soy_sauce', 5]]],
    ['micun', 'kids-teriyaki-chicken-bibimbap', '儿童照烧鸡腿肉拌饭', [['rice', 150], ['chicken_leg', 60], ['egg', 25], ['broccoli', 20], ['cooking_oil', 5], ['soy_sauce', 8], ['sugar', 4]]],
    ['micun', 'kids-tuna-bibimbap', '儿童金枪鱼拌饭', [['rice', 150], ['tuna', 50], ['cucumber', 20], ['egg', 25], ['salad_dressing', 5]]],

    // 蜜雪冰城（官网只公开 6 款）
    ['mxbc', 'lemonade', '冰鲜柠檬水', [['lemon', 40], ['sugar', 30], ['water', 450]]],
    ['mxbc', 'ice-cream', '新鲜冰淇淋', [['ice_cream', 130]]],
    ['mxbc', 'strawberry-milkshake', '草莓摇摇奶昔', [['milk', 250], ['ice_cream', 60], ['strawberry', 60], ['sugar', 10]]],
    ['mxbc', 'jasmine-milk-tea', '茉莉奶绿', [['milk_tea', 400], ['sugar', 20]]],
    ['mxbc', 'snow-king-coffee', '雪王雪顶咖啡', [['latte', 350], ['ice_cream', 60]]],
    ['mxbc', 'light-milk-tea', '轻轻轻乳茶', [['milk_tea', 400], ['milk', 50], ['sugar', 10]]],

    // 张亮麻辣烫（官网只有 9 个汤底，按 1 碗常见的菜量估）
    ['zlmlt', 'classic-bone-soup', '经典麻辣骨汤', [['napa', 100], ['enoki', 80], ['rice_noodles', 100], ['fatty_beef', 60], ['cooking_oil', 15], ['hot_pepper', 5]]],
    ['zlmlt', 'tomato-soup', '阳光番茄浓汤', [['tomato', 150], ['napa', 80], ['rice_noodles', 100], ['lean_beef', 60], ['cooking_oil', 10]]],
    ['zlmlt', 'matsutake-mushroom-soup', '姬松茸菌汤', [['shiitake', 100], ['enoki', 80], ['napa', 80], ['rice_noodles', 100], ['chicken_breast', 60], ['cooking_oil', 8]]],
    ['zlmlt', 'tianshui-spicy', '天水风味麻辣烫', [['napa', 100], ['potato', 80], ['rice_noodles', 100], ['lamb', 60], ['cooking_oil', 15], ['hot_pepper', 8]]],
    ['zlmlt', 'tom-yum-soup', '冬阴功汤', [['shrimp_meat', 80], ['enoki', 80], ['tomato', 80], ['rice_noodles', 100], ['coconut_milk', 50], ['cooking_oil', 8]]],
    ['zlmlt', 'sour-spicy-golden-soup', '酸辣金汤', [['napa', 100], ['enoki', 80], ['rice_noodles', 100], ['chicken_breast', 60], ['cooking_oil', 15], ['vinegar', 10]]],
    ['zlmlt', 'dry-mix', '醇香干汁麻辣拌', [['napa', 100], ['rice_noodles', 100], ['tofu_skin', 50], ['peanut', 10], ['cooking_oil', 15], ['doubanjiang', 10]]],
    ['zlmlt', 'butter-maocai', '蜀香牛油冒菜', [['fatty_beef', 80], ['lotus_root', 60], ['potato', 60], ['wood_ear', 20], ['cooking_oil', 25], ['hot_pepper', 8]]],
    ['zlmlt', 'spicy-dry-pot', '麻辣香锅', [['shrimp_meat', 60], ['lotus_root', 60], ['potato', 60], ['chicken_wing', 60], ['cooking_oil', 25], ['hot_pepper', 8]]],

    // 杨国福麻辣烫（9 个汤底）
    ['ygf', 'classic-herbal-bone-soup', '经典草本骨汤', [['napa', 100], ['enoki', 80], ['rice_noodles', 100], ['lean_beef', 60], ['cooking_oil', 12]]],
    ['ygf', 'sour-spicy-tom-yum', '酸辣冬阴功', [['shrimp_meat', 80], ['enoki', 80], ['tomato', 80], ['rice_noodles', 100], ['coconut_milk', 50], ['cooking_oil', 8]]],
    ['ygf', 'herbal-sour-golden-soup', '草本酸辣金汤', [['napa', 100], ['enoki', 80], ['rice_noodles', 100], ['chicken_breast', 60], ['cooking_oil', 15], ['vinegar', 10]]],
    ['ygf', 'sweet-sour-tomato-soup', '酸甜番茄汤', [['tomato', 150], ['napa', 80], ['rice_noodles', 100], ['lean_beef', 60], ['cooking_oil', 10], ['sugar', 5]]],
    ['ygf', 'herbal-mushroom-soup', '草本穹顶菌汤', [['shiitake', 100], ['enoki', 80], ['napa', 80], ['rice_noodles', 100], ['chicken_breast', 60], ['cooking_oil', 8]]],
    ['ygf', 'fish-maw-chicken-soup', '鲜醇花胶鸡汤', [['chicken_leg', 80], ['napa', 80], ['enoki', 60], ['rice_noodles', 100], ['cooking_oil', 8]]],
    ['ygf', 'red-oil-spicy', '爆香红油麻辣烫', [['napa', 100], ['enoki', 80], ['rice_noodles', 100], ['fatty_beef', 60], ['cooking_oil', 25], ['hot_pepper', 8]]],
    ['ygf', 'sesame-mix', '石磨醇香麻辣拌', [['napa', 100], ['rice_noodles', 100], ['tofu_skin', 50], ['peanut', 10], ['sesame_paste', 15], ['cooking_oil', 10]]],
    ['ygf', 'herbal-spicy-dry-pot', '草本麻辣香锅', [['shrimp_meat', 60], ['lotus_root', 60], ['potato', 60], ['chicken_wing', 60], ['cooking_oil', 25], ['hot_pepper', 8]]],

    // 陈香贵兰州牛肉面（22 项）
    ['cxg', 'clear-beef-noodles', '牛骨清汤牛肉面', [['noodles', 250], ['lean_beef', 70], ['radish', 50], ['cooking_oil', 5]]],
    ['cxg', 'mixed-beef-noodles', '兰州牛肉拌面', [['noodles', 250], ['lean_beef', 70], ['cooking_oil', 10], ['soy_sauce', 10], ['cucumber', 30]]],
    ['cxg', 'tomato-beef-noodles', '阳光番茄牛肉面', [['noodles', 250], ['lean_beef', 70], ['tomato', 100], ['cooking_oil', 8]]],
    ['cxg', 'pickled-cabbage-beef-noodles', '酸菜牛肉面', [['noodles', 250], ['lean_beef', 70], ['napa', 80], ['cooking_oil', 8], ['vinegar', 5]]],
    ['cxg', 'sesame-chicken-noodles', '真香麻酱鸡丝拌面', [['noodles', 250], ['chicken_breast', 80], ['sesame_paste', 20], ['cucumber', 30]]],
    ['cxg', 'meat-sauce-noodles', '西北经典肉酱拌面', [['noodles', 250], ['lean_pork', 80], ['doubanjiang', 15], ['cooking_oil', 10]]],
    ['cxg', 'mashed-potato-noodles', '黏糊糊土豆泥拌面', [['noodles', 250], ['potato', 120], ['cooking_oil', 10], ['soy_sauce', 8]]],
    ['cxg', 'lychee-beef-noodles', '荔枝风味牛肉拌面', [['noodles', 250], ['lean_beef', 70], ['lychee', 40], ['cooking_oil', 8]]],
    ['cxg', 'roasted-gluten', '烤面筋', [['flour', 60], ['cooking_oil', 8]]],
    ['cxg', 'scallion-angus', '葱香安格斯', [['steak', 100], ['onion', 30], ['cooking_oil', 10]]],
    ['cxg', 'lamb-skewer', '钢钎羊肉大串', [['lamb', 90], ['cooking_oil', 8]]],
    ['cxg', 'willow-lamb-skewer', '红柳羊肉大串', [['lamb', 110], ['cooking_oil', 8]]],
    ['cxg', 'pepper-chicken-skewer', '藤椒鸡肉串', [['chicken_leg', 90], ['cooking_oil', 6], ['hot_pepper', 3]]],
    ['cxg', 'roujiamo', '腊汁肉夹馍', [['shaobing', 100], ['pork_belly', 70]]],
    ['cxg', 'oat-sweet-soup', '燕麦甜胚子汤', [['oats', 40], ['water', 300], ['sugar', 15]]],
    ['cxg', 'lanzhou-pickles', '兰州泡菜', [['napa', 100], ['hot_pepper', 3], ['vinegar', 10], ['sugar', 3]]],
    ['cxg', 'pepper-chicken', '椒麻鸡', [['chicken_leg', 150], ['hot_pepper', 5], ['cooking_oil', 10], ['onion', 20]]],
    ['cxg', 'spicy-tofu-skin', '香辣豆皮', [['tofu_skin', 80], ['hot_pepper', 5], ['cooking_oil', 10]]],
    ['cxg', 'wood-ear-salad', '爽口木耳', [['wood_ear', 100], ['cucumber', 30], ['vinegar', 8], ['cooking_oil', 5]]],
    ['cxg', 'milk-egg-fermented-rice', '牛奶鸡蛋醪糟', [['milk', 250], ['egg', 50], ['glutinous_rice', 20], ['sugar', 15]]],
    ['cxg', 'braised-beef', '卤牛肉', [['lean_beef', 100], ['soy_sauce', 15], ['sugar', 3]]],
    ['cxg', 'cucumber-sesame-oil', '胡麻油黄瓜', [['cucumber', 150], ['cooking_oil', 8], ['vinegar', 5]]],

    // 马记永兰州牛肉面（5 项）
    ['mjy', 'beef-shank-noodles', '大片牛腱子兰州牛肉面', [['noodles', 250], ['beef_shank', 80], ['radish', 50], ['cooking_oil', 5]]],
    ['mjy', 'braised-pickled-cabbage-noodles', '红烧酸菜兰州牛肉面', [['noodles', 250], ['lean_beef', 70], ['napa', 80], ['cooking_oil', 8], ['soy_sauce', 8]]],
    ['mjy', 'lamb-skewer', '钢钎羊肉小串', [['lamb', 60], ['cooking_oil', 6]]],
    ['mjy', 'four-grid-sides', '四宫格小菜', [['cucumber', 60], ['wood_ear', 40], ['potato', 40], ['peanut', 20], ['vinegar', 8], ['cooking_oil', 6]]],
    ['mjy', 'lanzhou-baked-bun', '兰州烤饼', [['shaobing', 100], ['cooking_oil', 8]]],
  ];

  // 菜品：
  //   官方：{ id, brand, name, grams, official: { kcal, p, c, f, url, date } } —— kcal 等是「这一份」的数值，grams 是这一份的重量
  //   估算：{ id, brand, name, parts: [['食物id', 克数], ...] }
  var ITEMS = [];
  (function () {
    MCD_ROWS.forEach(function (r) {
      ITEMS.push({
        id: 'mcd-' + r[0], brand: 'mcd', name: r[1], grams: r[2],
        official: { kcal: round1(r[3] / 4.184), p: r[4], c: r[6], f: r[5], url: 'https://www.mcdonalds.com.cn/product/' + r[7], date: DATE },
      });
    });
    LUCKIN_ROWS.forEach(function (r) {
      ITEMS.push({
        id: 'luckin-' + r[0], brand: 'luckin', name: r[1], grams: r[2],
        official: { kcal: r[3], p: 0, c: 0, f: 0, url: 'https://www.lkcoffee.com/products/' + r[4], date: DATE },
      });
    });
    EST_ROWS.forEach(function (r) {
      ITEMS.push({ id: r[0] + '-' + r[1], brand: r[0], name: r[2], parts: r[3] });
    });
  })();

  function round1(v) {
    return Math.round(v * 10) / 10;
  }

  function isNum(v) {
    return typeof v === 'number' && isFinite(v);
  }

  function brandName(id, brands) {
    for (var i = 0; i < brands.length; i++) if (brands[i].id === id) return brands[i].name;
    return '';
  }

  function findFood(id) {
    for (var i = 0; i < Foods.BUILTIN.length; i++) if (Foods.BUILTIN[i].id === id) return Foods.BUILTIN[i];
    return null;
  }

  // 检查数据有没有问题，返回问题描述列表（空数组表示没问题）
  function validate(items, brands) {
    var problems = [];
    var seen = {};
    items.forEach(function (it, idx) {
      var tag = (it && it.id) || ('第 ' + (idx + 1) + ' 条');
      if (!it || typeof it !== 'object') { problems.push(tag + '：不是对象'); return; }
      if (typeof it.id !== 'string' || !it.id) problems.push(tag + '：缺少 id');
      else if (seen[it.id]) problems.push(tag + '：id 重复');
      else seen[it.id] = true;
      if (typeof it.name !== 'string' || !it.name.trim()) problems.push(tag + '：缺少菜名');
      if (!brandName(it.brand, brands)) problems.push(tag + '：品牌 "' + it.brand + '" 不在品牌表里');

      var total = null;
      if (it.official) {
        var o = it.official;
        if (!(isNum(it.grams) && it.grams > 0)) problems.push(tag + '：官方条目缺少每份克数');
        if (!(isNum(o.kcal) && o.kcal >= 0) || !(isNum(o.p) && o.p >= 0) || !(isNum(o.c) && o.c >= 0) || !(isNum(o.f) && o.f >= 0)) {
          problems.push(tag + '：官方数值不完整');
        }
        if (typeof o.url !== 'string' || !/^https?:\/\//.test(o.url)) problems.push(tag + '：官方数据缺少来源链接');
        if (typeof o.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.date)) problems.push(tag + '：官方数据缺少日期');
        if (it.grams > 0 && isNum(o.kcal)) total = { kcal: o.kcal, p: o.p || 0, c: o.c || 0, f: o.f || 0, grams: it.grams };
      }
      if (it.parts) {
        if (it.official) problems.push(tag + '：official 和 parts 只能有一个');
        var sum = { kcal: 0, p: 0, c: 0, f: 0, grams: 0 };
        var ok = Array.isArray(it.parts) && it.parts.length > 0;
        if (!ok) problems.push(tag + '：parts 为空');
        (it.parts || []).forEach(function (p) {
          if (!Array.isArray(p) || typeof p[0] !== 'string' || !(isNum(p[1]) && p[1] > 0 && p[1] <= 5000)) {
            problems.push(tag + '：配料格式不对 ' + JSON.stringify(p));
            ok = false;
            return;
          }
          var f = findFood(p[0]);
          if (!f) { problems.push(tag + '：配料 ' + p[0] + ' 不在食物库里'); ok = false; return; }
          sum.kcal += f.kcal * p[1] / 100;
          sum.p += f.p * p[1] / 100;
          sum.c += f.c * p[1] / 100;
          sum.f += f.f * p[1] / 100;
          sum.grams += p[1];
        });
        if (ok && sum.grams > 0) total = sum;
      }
      if (!it.official && !it.parts) problems.push(tag + '：既没有 official 也没有 parts');
      if (total) {
        var k100 = total.kcal / total.grams * 100;
        if (!(k100 <= MAX_KCAL)) problems.push(tag + '：每 100 克 ' + round1(k100) + ' 大卡，超过上限');
        if (total.p / total.grams * 100 > MAX_MACRO || total.c / total.grams * 100 > MAX_MACRO || total.f / total.grams * 100 > MAX_MACRO) {
          problems.push(tag + '：每 100 克的蛋白质、碳水或脂肪超过 100 克');
        }
      }
    });
    return problems;
  }

  // 把数据整理成和 Foods.BUILTIN 一样的食物对象（每 100 克的数值 + 常用份量「份」）
  function build(items, brands) {
    var out = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var bn = brandName(it.brand, brands);
      var kcal = 0, p = 0, c = 0, f = 0, grams = 0;
      var chain = { origin: it.official ? 'official' : 'estimate' };
      if (it.official) {
        var o = it.official;
        grams = it.grams;
        kcal = o.kcal; p = o.p; c = o.c; f = o.f;
        chain.url = o.url;
        chain.date = o.date;
      } else {
        chain.parts = [];
        for (var j = 0; j < it.parts.length; j++) {
          var food = findFood(it.parts[j][0]);
          var g = it.parts[j][1];
          if (!food) continue;
          kcal += food.kcal * g / 100;
          p += food.p * g / 100;
          c += food.c * g / 100;
          f += food.f * g / 100;
          grams += g;
          chain.parts.push({ name: food.name, grams: g });
        }
      }
      if (!(grams > 0)) continue;
      out.push({
        id: 'chain_' + it.id,
        name: bn + ' ' + it.name,
        brand: bn,
        category: CATEGORY,
        kcal: round1(kcal / grams * 100),
        p: round1(p / grams * 100),
        c: round1(c / grams * 100),
        f: round1(f / grams * 100),
        unit: { name: '份', grams: Math.round(grams * 10) / 10 },
        custom: false,
        chain: chain,
      });
    }
    return out;
  }

  var cache = null;
  function foods() {
    if (!cache) cache = build(ITEMS, BRANDS);
    return cache;
  }

  return {
    CATEGORY: CATEGORY,
    BRANDS: BRANDS,
    ITEMS: ITEMS,
    validate: validate,
    build: build,
    foods: foods,
  };
});
