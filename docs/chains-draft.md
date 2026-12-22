# 连锁店菜品清单（草稿，待确认）

抓取日期：2026-12-22。所有菜名和数值都来自品牌自己的页面（官网、官网的点餐接口），没有用搜索引擎摘要或记忆。

**除麦当劳、瑞幸外，其余品牌官网都没有公布热量**，App 里只能标「估算」（按配料和常见份量拆成食物库里的条目加总）。

## 总体情况

| 品牌 | 分组 | 核实到的菜名 | 官方数值 | 打算怎么录 |
|---|---|---|---|---|
| 麦当劳 | 西式快餐 | 约 60 个条目（含规格） | **有**：能量（千焦）、蛋白质、脂肪、碳水 | 官方，照录；千焦 ÷ 4.184 换成大卡 |
| 汉堡王 | 西式快餐 | 40 | 无 | 估算 |
| 瑞幸咖啡 | 茶饮咖啡 | 40（其中 19 个标了热量） | **部分有**：只有热量，且绑定官网写的杯型/糖度 | 有热量的标官方，其余估算 |
| 蜜雪冰城 | 茶饮咖啡 | 6（官网只公开这 6 款） | 无 | 估算 |
| 米村拌饭 | 拌饭小吃 | 15 | 无 | 估算 |
| 张亮麻辣烫 | 粉面麻辣烫 | 9 个汤底（官网没有具体菜品） | 无 | 估算（按 1 碗） |
| 杨国福麻辣烫 | 粉面麻辣烫 | 9 个汤底 | 无 | 估算（按 1 碗） |
| 陈香贵兰州牛肉面 | 粉面麻辣烫 | 22 | 无 | 估算 |
| 马记永兰州牛肉面 | 粉面麻辣烫 | 5 | 无 | 估算 |
| 肯德基 | 西式快餐 | 核实不到（官网没有菜单页，点餐站要填地址、纯脚本渲染） | — | **不录** |
| 必胜客 | 西式快餐 | 核实不到（菜单页全是图片，没有文字菜名） | — | **不录** |
| 沙县小吃 | 拌饭小吃 | 核实不到（没有官方菜单，原官网已停，其余是加盟招商站） | — | **不录** |
| 霸王茶姬 | 茶饮咖啡 | 大陆官网打不开，只有海外英文菜单 | — | **不录** |

说明：「兰州拉面」没有单一连锁官网，改用能核实到官网菜单的两家兰州牛肉面连锁（陈香贵、马记永）。

---

## 麦当劳（官方数值，千焦）

格式：菜名 | 规格 | 能量(千焦) | 蛋白质(克) | 脂肪(克) | 碳水(克) | 页面

汉堡类：巨无霸 | 1个 | 2146 | 27 | 26 | 42 | /product/Big-Mac
汉堡包 | 1个 | 1039 | 13 | 8 | 29 | /product/Hamburger
麦辣鸡腿汉堡 | 1个 | 2029 | 24 | 24 | 42 | /product/Spicy-Chicken-Filet
板烧鸡腿堡 | 1个 | 1638 | 23 | 17 | 35 | /product/Grilled-Chicken-Sandwich
麦香鸡 | 1个 | 1546 | 15 | 17 | 39 | /product/McChicken
麦香鱼 | 1个 | 1359 | 16 | 13 | 35 | /product/Filet-O-Fish
吉士汉堡包 | 1个 | 1231 | 16 | 12 | 30 | /product/Cheeseburger
双层吉士汉堡 | 1个 | 1796 | 27 | 22 | 31 | /product/Double-Cheeseburger
不素之霸双层牛堡 | 1个 | 2062 | 28 | 27 | 34 | /product/beef-sausage
双层深海鳕鱼堡 | 1个 | 2029 | 28 | 21 | 46 | /product/double-fof
培根安格斯厚牛堡 | 1个 | 2959 | 34 | 44 | 43 | /product/Thick-Angus-Beef-Burger-with-Bacon
芝士安格斯厚牛堡 | 1个 | 2914 | 32 | 44 | 43 | /product/Cheese-Angus
培根蔬萃双层牛堡 | 1个 | 1850 | 24 | 23 | 34 | /product/Bacon-Lettuce-Tomato-Double-Beef-Burger

小食类：薯条 | 迷你 | 444 | 2 | 4 | 14 | /product/French-Fries
薯条 | 小 | 877 | 3 | 9 | 28 | 同上
薯条 | 中 | 1210 | 4 | 12 | 38 | 同上
薯条 | 大 | 1587 | 6 | 16 | 50 | 同上
麦辣鸡翅 | 2块 | 937 | 13 | 15 | 9 | /product/Spicy-McWings
薄皮焦香V翅 | 2块 | 804 | 17 | 11 | 6 | /product/20250326-V-wings
麦乐鸡 | 5块 | 890 | 12 | 12 | 13 | /product/Chicken-McNuggets
那么大鸡排（椒盐风味） | 1个 | 1612 | 24 | 21 | 24 | /product/Big-Chicken-Cutlet
玉米杯 | 小 | 223 | 2 | 1 | 7 | /product/Corn-Cup
玉米杯 | 大 | 365 | 4 | 1 | 12 | 同上
苹果片 | 默认 | 133 | 0 | 0 | 7 | /product/Apple-Slice

早餐类：猪柳麦满分 | 1个 | 1288 | 16 | 16 | 24 | /product/Sausage-McMuffin
猪柳蛋麦满分 | 1个 | 1618 | 23 | 21 | 25 | /product/Sausage-McMuffin-With-Egg
火腿扒麦满分 | 1个 | 1092 | 14 | 12 | 24 | /product/Ham-Muffin
大脆鸡扒麦满分 | 1个 | 1510 | 16 | 17 | 35 | /product/Crispy-Chicken-Muffin
原味板烧鸡腿麦满分 | 1个 | 1029 | 15 | 9 | 25 | /product/Grilled-Chicken-Muffin
双层原味板烧鸡腿麦满分 | 1个 | 1486 | 23 | 17 | 27 | /product/Double-Grilled-Chicken-Muffin
猪柳炒双蛋堡 | 1个 | 1827 | 25 | 24 | 29 | /product/Sausage-Scrambled-Double-Egg-Burger
皮蛋鸡肉粥 | 1份 | 558 | 6 | 3 | 20 | /product/Congee-with-Chicken-and-preserved-egg
雪菜脆笋鸡肉粥 | 1份 | 504 | 4 | 2 | 22 | /product/Congee-with-Pickled-cabbage-and-bamboo-shoot
脆薯饼 | 1个 | 612 | 1 | 9 | 14 | /product/Hash-Brown
脆香油条 | 1个 | 844 | 5 | 12 | 19 | /product/Asian-Dough-Stick
优品豆浆 | 小 | 633 | 6 | 3 | 25 | /product/Soybean-Milk-3
优品豆浆 | 大 | 844 | 8 | 4 | 33 | 同上

甜品类：圆筒冰淇淋 | 1个 | 391 | 2 | 3 | 14 | /product/Cone
奥利奥麦旋风 | 1个 | 1115 | 5 | 9 | 40 | /product/Oreo-Mcflurry
草莓麦旋风 | 1个 | 1234 | 6 | 9 | 47 | /product/Strawberry-Oreo-Mcflurry
朱古力新地 | 1个 | 1178 | 5 | 9 | 44 | /product/Chocolate-Sundae
草莓新地 | 1个 | 1027 | 4 | 6 | 43 | /product/Strawberry-Sundae
香芋派 | 1个 | 971 | 2 | 12 | 28 | /product/Taro-Pie
菠萝派 | 1个 | 925 | 2 | 11 | 27 | /product/Pineapple-Pie

饮品类：可口可乐 | 小 | 446 | 0 | 0 | 26 | /product/Coca-Cola
可口可乐 | 中 | 616 | 0 | 0 | 36 | 同上
可口可乐 | 大 | 936 | 0 | 0 | 55 | 同上
无糖可口可乐 | 小 | 0 | 0 | 0 | 0 | /product/Coca-Cola-Zero
雪碧 | 小 | 319 | 0 | 0 | 19 | /product/Sprite
雪碧 | 中 | 440 | 0 | 0 | 26 | 同上
雪碧 | 大 | 669 | 0 | 0 | 39 | 同上
阳光柠檬红茶 | 小 | 354 | 0 | 0 | 21 | /product/Fuze-Tea
阳光柠檬红茶 | 中 | 488 | 0 | 0 | 29 | 同上
阳光柠檬红茶 | 大 | 743 | 0 | 0 | 43 | 同上
阳光橙麦炫酷 | 默认 | 955 | 1 | 2 | 50 | /product/Drink-16
【美汁源】黄金橙橙 | 中 | 691 | 0 | 0 | 41 | /product/Minute-Maid-Sunshine-Orange-Juice-2
100%苹果汁 | 1盒 | 368 | 0 | 0 | 21 | /product/Minute-Maid-100-Apple-Juice
纯牛奶（盒装） | 默认 | 541 | 7 | 7 | 10 | /product/Drink-11
锡兰红茶 | 默认 | 8 | 0 | 0 | 0 | /product/Hot-Tea
纯悦 | 默认 | 0 | 0 | 0 | 0 | /product/Drinking-Water-2

页面都是 `https://www.mcdonalds.com.cn` + 上表路径。
未抓取营养的条目（只确认了菜名）：McCafé 25 项、开心乐园餐 9 项，以及酥酥多笋卷等新品。

## 瑞幸咖啡（官方热量，kcal；绑定官网写的配置）

生椰拿铁 | 179 | 大杯/冰/不另外加糖 | /products/lattes/coconut-latte
茉莉花香拿铁 | 76 | 大杯/冰/不另外加糖 | /products/lattes/jasmine-latte
轻椰茉莉拿铁 | 120 | 大杯/冰/不另外加糖 | /products/lattes/light-coconut-jasmine-latte
羽衣轻体果蔬茶 | 94 | 大杯/冰/不另外加糖 | /products/non-coffee/kale-fruit-vegetable-tea
苹果C冰茶 | 130 | 大杯/冰/不另外加糖 | /products/non-coffee/apple-c-iced-tea
葡萄冰茶 | 115 | 大杯/冰/不另外加糖 | /products/non-coffee/grape-iced-tea
生椰杨枝甘露 | 176 | 大杯/冰/不另外加糖 | /products/non-coffee/coconut-mango-pomelo-sago
紫葡萄茉莉冰奶 | 248 | 超大杯/冰/微甜 | /products/non-coffee/purple-grape-jasmine-iced-milk
标准美式 | 11 | 大杯/冰/不另外加糖 | /products/americanos/americano
加浓美式 | 14 | 大杯/冰/不另外加糖 | /products/americanos/double-americano
橙C美式 | 122 | 大杯/冰/不另外加糖 | /products/americanos/orange-c-americano
小黄油美式 | 173 | 大杯/冰/不另外加糖 | /products/americanos/butter-americano
苹果C美式 | 131 | 大杯/冰/不另外加糖 | /product/apple-c-americano
柚C美式 | 137 | 大杯/冰/不另外加糖 | /products/americanos/pomelo-c-americano
柠C气泡美式 | 83 | 大杯/冰/不另外加糖 | /products/americanos/lemon-c-sparkling-americano
鲜切柠C美式 | 112 | 超大杯/冰/微甜 | /products/americanos/fresh-cut-lemon-c-americano
乳酸菌美式 | 106 | 大杯/冰/不另外加糖 | /products/americanos/lactic-acid-bacteria-americano
鲜萃轻轻茉莉 | 95 | 大杯/冰/不另外加糖 | /products/fresh-brew-milk-tea/fresh-brewed-jasmine
Hello 苹果茉莉 | 173 | 官网未标注配置 | /products/fresh-brew-milk-tea/hello-apple-jasmine

页面都是 `https://www.lkcoffee.com` + 上表路径。官网注明大杯约 450 mL、特大杯约 553 mL。
未标热量的 21 项（拿铁、丝绒拿铁、小黄油拿铁、泰奶鸳鸯拿铁、云南深烘拿铁、抹茶奶酪拿铁等）只确认了菜名，按估算录。

## 米村拌饭（估算）

烤牛肉石锅拌饭 / 招牌肥牛锅 / 香辣鱿鱼 / 经典三杯鸡 / 照烧鸡腿肉石锅拌饭 / 嘎嘎香肉末石锅拌饭 / 烤牛肉拌饭 / 金枪鱼拌饭 / 芝士年糕鸡 / 石板溏心蛋 / 石板肉酱豆腐 / 肉末茄子煲 / 儿童烤牛肉拌饭 / 儿童照烧鸡腿肉拌饭 / 儿童金枪鱼拌饭
（官网 https://www.micun.com/food/ ，没有份量和营养数据）

## 汉堡王（估算，40 项）

大嘴安格斯 / 经典安格斯 / 大皇堡(原味) / 大皇堡(天椒) / 香脆鳕鱼堡 / 狠霸王牛堡 / 脆辣皇金鸡腿堡 / 特辣皇金鸡腿堡 / 果木风味鸡腿堡 / 双层厚鸡堡(麻辣) / 双层厚鸡堡(果香) / 果香鸡排堡 / 麻辣鸡排堡 / 小皇堡(原味) / 小皇堡(天椒) / 牛肉芝士堡 / 三层牛肉芝士堡 / 双层牛肉芝士堡 / 王道香香鸡(6个) / 霸王鸡条 / 薯霸王 / 王道椒香鸡腿 / 王道嫩香鸡块 / 王道川蜀鸡翅 / 洋葱圈 / 蔬菜色拉 / 霸王鸡盒 / King暴风阿华田 / 北海道风味华夫筒 / 脆皮坚果新地 / 颗颗莓莓新地 / 酷黑巧心派 / 国王浓浓拿铁 / 国王浓浓美式 / 国王浓浓卡布奇诺 / 国王浓浓澳白 / 新皇堡亲子双人餐 / 儿童鳕鱼堡套餐 / 芝士牛肉堡套餐 / 脆鸡堡儿童套餐 / 牛肉堡套餐 / 王道嫩香鸡块套餐
（官网 https://www.bkchina.cn ，没有营养数据）

## 蜜雪冰城（估算，官网只公开 6 款）

冰鲜柠檬水 / 新鲜冰淇淋 / 草莓摇摇奶昔 / 茉莉奶绿 / 雪王雪顶咖啡 / 轻轻轻乳茶
（官网 https://www.mxbc.com/ ）

## 麻辣烫汤底（估算，按 1 碗）

张亮麻辣烫（https://www.zlmlt.com/Product.html ）：经典麻辣骨汤 / 阳光番茄浓汤 / 姬松茸菌汤 / 天水风味麻辣烫 / 冬阴功汤 / 酸辣金汤 / 醇香干汁麻辣拌 / 蜀香牛油冒菜 / 麻辣香锅
杨国福麻辣烫（https://www.ygfglobal.com/cn/flavour ）：经典草本骨汤 / 酸辣冬阴功 / 草本酸辣金汤 / 酸甜番茄汤 / 草本穹顶菌汤 / 鲜醇花胶鸡汤 / 爆香红油麻辣烫 / 石磨醇香麻辣拌 / 草本麻辣香锅

## 陈香贵兰州牛肉面（估算，22 项）

牛骨清汤牛肉面 / 兰州牛肉拌面 / 阳光番茄牛肉面 / 酸菜牛肉面 / 真香麻酱鸡丝拌面 / 西北经典肉酱拌面 / 黏糊糊土豆泥拌面 / 荔枝风味牛肉拌面 / 烤面筋 / 葱香安格斯 / 钢钎羊肉大串 / 红柳羊肉大串 / 藤椒鸡肉串 / 腊汁肉夹馍 / 燕麦甜胚子汤 / 兰州泡菜 / 椒麻鸡 / 香辣豆皮 / 爽口木耳 / 牛奶鸡蛋醪糟 / 卤牛肉 / 胡麻油黄瓜
（官网 https://www.chenxianggui.com/xiangxibeiwei.html ）

## 马记永兰州牛肉面（估算，5 项）

大片牛腱子兰州牛肉面 / 红烧酸菜兰州牛肉面 / 钢钎羊肉小串 / 四宫格小菜 / 兰州烤饼
（官网 https://www.majiyong.net/h-col-104.html ）
