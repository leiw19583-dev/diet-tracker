import type { FoodItem } from '../types';

export const CHAIN_CATEGORY = "连锁餐饮";

export interface ChainBrand {
  id: string;
  name: string;
  group: string;
}

export const CHAIN_BRANDS: readonly ChainBrand[] = [
  {
    "id": "mcd",
    "name": "麦当劳",
    "group": "西式快餐"
  },
  {
    "id": "bk",
    "name": "汉堡王",
    "group": "西式快餐"
  },
  {
    "id": "luckin",
    "name": "瑞幸咖啡",
    "group": "茶饮咖啡"
  },
  {
    "id": "mxbc",
    "name": "蜜雪冰城",
    "group": "茶饮咖啡"
  },
  {
    "id": "micun",
    "name": "米村拌饭",
    "group": "拌饭小吃"
  },
  {
    "id": "zlmlt",
    "name": "张亮麻辣烫",
    "group": "粉面麻辣烫"
  },
  {
    "id": "ygf",
    "name": "杨国福麻辣烫",
    "group": "粉面麻辣烫"
  },
  {
    "id": "cxg",
    "name": "陈香贵兰州牛肉面",
    "group": "粉面麻辣烫"
  },
  {
    "id": "mjy",
    "name": "马记永兰州牛肉面",
    "group": "粉面麻辣烫"
  }
];

/**
 * 连锁餐饮菜品库：9 个品牌共 208 条记录
 * - official：采集自品牌官网单品页并保留来源链接与抓取日期
 * - estimate：按食材配料由基础食物库加总推算，不手写虚构数值
 */
export const CHAIN_FOODS: readonly FoodItem[] = [
  {
    "id": "chain_mcd-big-mac",
    "name": "麦当劳 巨无霸",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 234.2,
    "p": 12.3,
    "c": 19.2,
    "f": 11.9,
    "unit": {
      "name": "份",
      "grams": 219
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Big-Mac",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-hamburger",
    "name": "麦当劳 汉堡包",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 238.8,
    "p": 12.5,
    "c": 27.9,
    "f": 7.7,
    "unit": {
      "name": "份",
      "grams": 104
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Hamburger",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-spicy-chicken-filet",
    "name": "麦当劳 麦辣鸡腿汉堡",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 242.5,
    "p": 12,
    "c": 21,
    "f": 12,
    "unit": {
      "name": "份",
      "grams": 200
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Spicy-Chicken-Filet",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-grilled-chicken-sandwich",
    "name": "麦当劳 板烧鸡腿堡",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 206.1,
    "p": 12.1,
    "c": 18.4,
    "f": 8.9,
    "unit": {
      "name": "份",
      "grams": 190
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Grilled-Chicken-Sandwich",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-mcchicken",
    "name": "麦当劳 麦香鸡",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 230.9,
    "p": 9.4,
    "c": 24.4,
    "f": 10.6,
    "unit": {
      "name": "份",
      "grams": 160
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/McChicken",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-filet-o-fish",
    "name": "麦当劳 麦香鱼",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 232,
    "p": 11.4,
    "c": 25,
    "f": 9.3,
    "unit": {
      "name": "份",
      "grams": 140
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Filet-O-Fish",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-cheeseburger",
    "name": "麦当劳 吉士汉堡包",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 245.2,
    "p": 13.3,
    "c": 25,
    "f": 10,
    "unit": {
      "name": "份",
      "grams": 120
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Cheeseburger",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-double-cheeseburger",
    "name": "麦当劳 双层吉士汉堡",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 252.5,
    "p": 15.9,
    "c": 18.2,
    "f": 12.9,
    "unit": {
      "name": "份",
      "grams": 170
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Double-Cheeseburger",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-beef-sausage",
    "name": "麦当劳 不素之霸双层牛堡",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 224,
    "p": 12.7,
    "c": 15.5,
    "f": 12.3,
    "unit": {
      "name": "份",
      "grams": 220
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/beef-sausage",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-double-fof",
    "name": "麦当劳 双层深海鳕鱼堡",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 210.8,
    "p": 12.2,
    "c": 20,
    "f": 9.1,
    "unit": {
      "name": "份",
      "grams": 230
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/double-fof",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-bacon-angus",
    "name": "麦当劳 培根安格斯厚牛堡",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 235.7,
    "p": 11.3,
    "c": 14.3,
    "f": 14.7,
    "unit": {
      "name": "份",
      "grams": 300
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Thick-Angus-Beef-Burger-with-Bacon",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-cheese-angus",
    "name": "麦当劳 芝士安格斯厚牛堡",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 236.1,
    "p": 10.8,
    "c": 14.6,
    "f": 14.9,
    "unit": {
      "name": "份",
      "grams": 295
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Cheese-Angus",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-bacon-double-beef",
    "name": "麦当劳 培根蔬萃双层牛堡",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 176.9,
    "p": 9.6,
    "c": 13.6,
    "f": 9.2,
    "unit": {
      "name": "份",
      "grams": 250
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Bacon-Lettuce-Tomato-Double-Beef-Burger",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-fries-mini",
    "name": "麦当劳 薯条（迷你）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 235.8,
    "p": 4.4,
    "c": 31.1,
    "f": 8.9,
    "unit": {
      "name": "份",
      "grams": 45
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/French-Fries",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-fries-s",
    "name": "麦当劳 薯条（小）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 279.5,
    "p": 4,
    "c": 37.3,
    "f": 12,
    "unit": {
      "name": "份",
      "grams": 75
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/French-Fries",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-fries-m",
    "name": "麦当劳 薯条（中）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 262.9,
    "p": 3.6,
    "c": 34.5,
    "f": 10.9,
    "unit": {
      "name": "份",
      "grams": 110
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/French-Fries",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-fries-l",
    "name": "麦当劳 薯条（大）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 270.9,
    "p": 4.3,
    "c": 35.7,
    "f": 11.4,
    "unit": {
      "name": "份",
      "grams": 140
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/French-Fries",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-spicy-mcwings",
    "name": "麦当劳 麦辣鸡翅（2块）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 287.1,
    "p": 16.7,
    "c": 11.5,
    "f": 19.2,
    "unit": {
      "name": "份",
      "grams": 78
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Spicy-McWings",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-v-wings",
    "name": "麦当劳 薄皮焦香V翅（2块）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 240.3,
    "p": 21.3,
    "c": 7.5,
    "f": 13.8,
    "unit": {
      "name": "份",
      "grams": 80
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/20250326-V-wings",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-mcnugets",
    "name": "麦当劳 麦乐鸡（5块）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 236.3,
    "p": 13.3,
    "c": 14.4,
    "f": 13.3,
    "unit": {
      "name": "份",
      "grams": 90
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Chicken-McNuggets",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-big-chicken-cutlet",
    "name": "麦当劳 那么大鸡排（椒盐风味）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 226.6,
    "p": 14.1,
    "c": 14.1,
    "f": 12.4,
    "unit": {
      "name": "份",
      "grams": 170
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Big-Chicken-Cutlet",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-corn-cup-s",
    "name": "麦当劳 玉米杯（小）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 76.1,
    "p": 2.9,
    "c": 10,
    "f": 1.4,
    "unit": {
      "name": "份",
      "grams": 70
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Corn-Cup",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-corn-cup-l",
    "name": "麦当劳 玉米杯（大）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 75.8,
    "p": 3.5,
    "c": 10.4,
    "f": 0.9,
    "unit": {
      "name": "份",
      "grams": 115
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Corn-Cup",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-apple-slice",
    "name": "麦当劳 苹果片",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 57.8,
    "p": 0,
    "c": 12.7,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 55
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Apple-Slice",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-sausage-mcmuffin",
    "name": "麦当劳 猪柳麦满分",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 267.7,
    "p": 13.9,
    "c": 20.9,
    "f": 13.9,
    "unit": {
      "name": "份",
      "grams": 115
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Sausage-McMuffin",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-sausage-egg-mcmuffin",
    "name": "麦当劳 猪柳蛋麦满分",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 266.7,
    "p": 15.9,
    "c": 17.2,
    "f": 14.5,
    "unit": {
      "name": "份",
      "grams": 145
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Sausage-McMuffin-With-Egg",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-ham-mcmuffin",
    "name": "麦当劳 火腿扒麦满分",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 237.3,
    "p": 12.7,
    "c": 21.8,
    "f": 10.9,
    "unit": {
      "name": "份",
      "grams": 110
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Ham-Muffin",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-crispy-chicken-mcmuffin",
    "name": "麦当劳 大脆鸡扒麦满分",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 240.6,
    "p": 10.7,
    "c": 23.3,
    "f": 11.3,
    "unit": {
      "name": "份",
      "grams": 150
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Crispy-Chicken-Muffin",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-grilled-chicken-mcmuffin",
    "name": "麦当劳 原味板烧鸡腿麦满分",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 196.7,
    "p": 12,
    "c": 20,
    "f": 7.2,
    "unit": {
      "name": "份",
      "grams": 125
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Grilled-Chicken-Muffin",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-double-grilled-chicken-mcmuffin",
    "name": "麦当劳 双层原味板烧鸡腿麦满分",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 203,
    "p": 13.1,
    "c": 15.4,
    "f": 9.7,
    "unit": {
      "name": "份",
      "grams": 175
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Double-Grilled-Chicken-Muffin",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-sausage-scrambled-egg-burger",
    "name": "麦当劳 猪柳炒双蛋堡",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 236.1,
    "p": 13.5,
    "c": 15.7,
    "f": 13,
    "unit": {
      "name": "份",
      "grams": 185
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Sausage-Scrambled-Double-Egg-Burger",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-congee-preserved-egg",
    "name": "麦当劳 皮蛋鸡肉粥",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 44.5,
    "p": 2,
    "c": 6.7,
    "f": 1,
    "unit": {
      "name": "份",
      "grams": 300
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Congee-with-Chicken-and-preserved-egg",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-congee-pickled-cabbage",
    "name": "麦当劳 雪菜脆笋鸡肉粥",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 40.2,
    "p": 1.3,
    "c": 7.3,
    "f": 0.7,
    "unit": {
      "name": "份",
      "grams": 300
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Congee-with-Pickled-cabbage-and-bamboo-shoot",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-hash-brown",
    "name": "麦当劳 脆薯饼",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 261.3,
    "p": 1.8,
    "c": 25,
    "f": 16.1,
    "unit": {
      "name": "份",
      "grams": 56
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Hash-Brown",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-dough-stick",
    "name": "麦当劳 脆香油条",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 366.7,
    "p": 9.1,
    "c": 34.5,
    "f": 21.8,
    "unit": {
      "name": "份",
      "grams": 55
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Asian-Dough-Stick",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-soy-milk-s",
    "name": "麦当劳 优品豆浆（小）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 60.5,
    "p": 2.4,
    "c": 10,
    "f": 1.2,
    "unit": {
      "name": "份",
      "grams": 250
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Soybean-Milk-3",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-soy-milk-l",
    "name": "麦当劳 优品豆浆（大）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 61.1,
    "p": 2.4,
    "c": 10,
    "f": 1.2,
    "unit": {
      "name": "份",
      "grams": 330
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Soybean-Milk-3",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-cone",
    "name": "麦当劳 圆筒冰淇淋",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 110,
    "p": 2.4,
    "c": 16.5,
    "f": 3.5,
    "unit": {
      "name": "份",
      "grams": 85
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Cone",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-oreo-mcflurry",
    "name": "麦当劳 奥利奥麦旋风",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 171.9,
    "p": 3.2,
    "c": 25.8,
    "f": 5.8,
    "unit": {
      "name": "份",
      "grams": 155
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Oreo-Mcflurry",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-strawberry-mcflurry",
    "name": "麦当劳 草莓麦旋风",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 173.5,
    "p": 3.5,
    "c": 27.6,
    "f": 5.3,
    "unit": {
      "name": "份",
      "grams": 170
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Strawberry-Oreo-Mcflurry",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-chocolate-sundae",
    "name": "麦当劳 朱古力新地",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 187.7,
    "p": 3.3,
    "c": 29.3,
    "f": 6,
    "unit": {
      "name": "份",
      "grams": 150
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Chocolate-Sundae",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-strawberry-sundae",
    "name": "麦当劳 草莓新地",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 175.4,
    "p": 2.9,
    "c": 30.7,
    "f": 4.3,
    "unit": {
      "name": "份",
      "grams": 140
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Strawberry-Sundae",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-taro-pie",
    "name": "麦当劳 香芋派",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 297.6,
    "p": 2.6,
    "c": 35.9,
    "f": 15.4,
    "unit": {
      "name": "份",
      "grams": 78
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Taro-Pie",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-pineapple-pie",
    "name": "麦当劳 菠萝派",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 283.5,
    "p": 2.6,
    "c": 34.6,
    "f": 14.1,
    "unit": {
      "name": "份",
      "grams": 78
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Pineapple-Pie",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-coke-s",
    "name": "麦当劳 可口可乐（小）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 42.6,
    "p": 0,
    "c": 10.4,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 250
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Coca-Cola",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-coke-m",
    "name": "麦当劳 可口可乐（中）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 42.1,
    "p": 0,
    "c": 10.3,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 350
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Coca-Cola",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-coke-l",
    "name": "麦当劳 可口可乐（大）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 44.7,
    "p": 0,
    "c": 11,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 500
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Coca-Cola",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-coke-zero-s",
    "name": "麦当劳 无糖可口可乐（小）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 0,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 250
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Coca-Cola-Zero",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-sprite-s",
    "name": "麦当劳 雪碧（小）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 30.5,
    "p": 0,
    "c": 7.6,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 250
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Sprite",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-sprite-m",
    "name": "麦当劳 雪碧（中）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 30.1,
    "p": 0,
    "c": 7.4,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 350
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Sprite",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-sprite-l",
    "name": "麦当劳 雪碧（大）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 32,
    "p": 0,
    "c": 7.8,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 500
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Sprite",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-fuze-s",
    "name": "麦当劳 阳光柠檬红茶（小）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 33.8,
    "p": 0,
    "c": 8.4,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 250
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Fuze-Tea",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-fuze-m",
    "name": "麦当劳 阳光柠檬红茶（中）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 33.3,
    "p": 0,
    "c": 8.3,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 350
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Fuze-Tea",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-fuze-l",
    "name": "麦当劳 阳光柠檬红茶（大）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 35.5,
    "p": 0,
    "c": 8.6,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 500
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Fuze-Tea",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-orange-cool",
    "name": "麦当劳 阳光橙麦炫酷",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 65.2,
    "p": 0.3,
    "c": 14.3,
    "f": 0.6,
    "unit": {
      "name": "份",
      "grams": 350
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Drink-16",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-minute-maid-orange",
    "name": "麦当劳 美汁源黄金橙橙（中）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 47.2,
    "p": 0,
    "c": 11.7,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 350
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Minute-Maid-Sunshine-Orange-Juice-2",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-apple-juice",
    "name": "麦当劳 100%苹果汁（1盒）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 35.2,
    "p": 0,
    "c": 8.4,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 250
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Minute-Maid-100-Apple-Juice",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-milk-box",
    "name": "麦当劳 纯牛奶（盒装）",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 51.7,
    "p": 2.8,
    "c": 4,
    "f": 2.8,
    "unit": {
      "name": "份",
      "grams": 250
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Drink-11",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-ceylon-tea",
    "name": "麦当劳 锡兰红茶",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 0.6,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 300
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Hot-Tea",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_mcd-water",
    "name": "麦当劳 纯悦",
    "brand": "麦当劳",
    "category": "连锁餐饮",
    "kcal": 0,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 500
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.mcdonalds.com.cn/product/Drinking-Water-2",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-coconut-latte",
    "name": "瑞幸咖啡 生椰拿铁",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 39.8,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 450
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.lkcoffee.com/products/lattes/coconut-latte",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-jasmine-latte",
    "name": "瑞幸咖啡 茉莉花香拿铁",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 16.9,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 450
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.lkcoffee.com/products/lattes/jasmine-latte",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-light-coconut-jasmine-latte",
    "name": "瑞幸咖啡 轻椰茉莉拿铁",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 26.7,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 450
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.lkcoffee.com/products/lattes/light-coconut-jasmine-latte",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-kale-fruit-vegetable-tea",
    "name": "瑞幸咖啡 羽衣轻体果蔬茶",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 20.9,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 450
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.lkcoffee.com/products/non-coffee/kale-fruit-vegetable-tea",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-apple-c-iced-tea",
    "name": "瑞幸咖啡 苹果C冰茶",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 28.9,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 450
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.lkcoffee.com/products/non-coffee/apple-c-iced-tea",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-grape-iced-tea",
    "name": "瑞幸咖啡 葡萄冰茶",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 25.6,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 450
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.lkcoffee.com/products/non-coffee/grape-iced-tea",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-coconut-mango-pomelo-sago",
    "name": "瑞幸咖啡 生椰杨枝甘露",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 39.1,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 450
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.lkcoffee.com/products/non-coffee/coconut-mango-pomelo-sago",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-purple-grape-jasmine-iced-milk",
    "name": "瑞幸咖啡 紫葡萄茉莉冰奶",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 45.1,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 550
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.lkcoffee.com/products/non-coffee/purple-grape-jasmine-iced-milk",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-americano",
    "name": "瑞幸咖啡 标准美式",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 2.4,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 450
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.lkcoffee.com/products/americanos/americano",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-double-americano",
    "name": "瑞幸咖啡 加浓美式",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 3.1,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 450
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.lkcoffee.com/products/americanos/double-americano",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-orange-c-americano",
    "name": "瑞幸咖啡 橙C美式",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 27.1,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 450
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.lkcoffee.com/products/americanos/orange-c-americano",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-butter-americano",
    "name": "瑞幸咖啡 小黄油美式",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 38.4,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 450
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.lkcoffee.com/products/americanos/butter-americano",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-apple-c-americano",
    "name": "瑞幸咖啡 苹果C美式",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 29.1,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 450
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.lkcoffee.com/products/americano/apple-c-americano",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-pomelo-c-americano",
    "name": "瑞幸咖啡 柚C美式",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 30.4,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 450
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.lkcoffee.com/products/americanos/pomelo-c-americano",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-lemon-c-sparkling-americano",
    "name": "瑞幸咖啡 柠C气泡美式",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 18.4,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 450
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.lkcoffee.com/products/americanos/lemon-c-sparkling-americano",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-fresh-cut-lemon-c-americano",
    "name": "瑞幸咖啡 鲜切柠C美式",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 20.4,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 550
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.lkcoffee.com/products/americanos/fresh-cut-lemon-c-americano",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-lactic-acid-bacteria-americano",
    "name": "瑞幸咖啡 乳酸菌美式",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 23.6,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 450
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.lkcoffee.com/products/americanos/lactic-acid-bacteria-americano",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-fresh-brewed-jasmine",
    "name": "瑞幸咖啡 鲜萃轻轻茉莉",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 21.1,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 450
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.lkcoffee.com/products/fresh-brew-milk-tea/fresh-brewed-jasmine",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-hello-apple-jasmine",
    "name": "瑞幸咖啡 Hello 苹果茉莉",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 38.4,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 450
    },
    "custom": false,
    "chain": {
      "origin": "official",
      "url": "https://www.lkcoffee.com/products/fresh-brew-milk-tea/hello-apple-jasmine",
      "date": "2026-12-22"
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-latte",
    "name": "瑞幸咖啡 拿铁",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 46.3,
    "p": 2.6,
    "c": 2.9,
    "f": 2.7,
    "unit": {
      "name": "份",
      "grams": 350
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛奶",
          "grams": 300
        },
        {
          "name": "美式咖啡",
          "grams": 50
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-butter-latte",
    "name": "瑞幸咖啡 小黄油拿铁",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 70.6,
    "p": 2.5,
    "c": 2.8,
    "f": 5.5,
    "unit": {
      "name": "份",
      "grams": 340
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛奶",
          "grams": 280
        },
        {
          "name": "美式咖啡",
          "grams": 50
        },
        {
          "name": "黄油",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-velvet-latte",
    "name": "瑞幸咖啡 丝绒拿铁",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 70,
    "p": 3,
    "c": 7.6,
    "f": 3.2,
    "unit": {
      "name": "份",
      "grams": 330
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛奶",
          "grams": 250
        },
        {
          "name": "美式咖啡",
          "grams": 50
        },
        {
          "name": "炼乳",
          "grams": 30
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-thai-yuen-yeung-latte",
    "name": "瑞幸咖啡 泰奶鸳鸯拿铁",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 37.8,
    "p": 1.6,
    "c": 4.2,
    "f": 1.7,
    "unit": {
      "name": "份",
      "grams": 420
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛奶",
          "grams": 220
        },
        {
          "name": "美式咖啡",
          "grams": 40
        },
        {
          "name": "红茶",
          "grams": 150
        },
        {
          "name": "白糖",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-yunnan-dark-roast-latte",
    "name": "瑞幸咖啡 云南深烘拿铁",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 46.3,
    "p": 2.6,
    "c": 2.9,
    "f": 2.7,
    "unit": {
      "name": "份",
      "grams": 350
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛奶",
          "grams": 300
        },
        {
          "name": "美式咖啡",
          "grams": 50
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-sea-salt-nut-latte",
    "name": "瑞幸咖啡 海盐坚果拿铁",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 58.2,
    "p": 3,
    "c": 3.4,
    "f": 3.7,
    "unit": {
      "name": "份",
      "grams": 358
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛奶",
          "grams": 300
        },
        {
          "name": "美式咖啡",
          "grams": 50
        },
        {
          "name": "杏仁",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-mini-cheese-latte",
    "name": "瑞幸咖啡 小奶酪拿铁",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 58.1,
    "p": 3.6,
    "c": 2.9,
    "f": 3.6,
    "unit": {
      "name": "份",
      "grams": 345
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛奶",
          "grams": 280
        },
        {
          "name": "美式咖啡",
          "grams": 50
        },
        {
          "name": "奶酪",
          "grams": 15
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-banana-latte",
    "name": "瑞幸咖啡 巴拿拿拿铁",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 53.1,
    "p": 2.4,
    "c": 5.8,
    "f": 2.3,
    "unit": {
      "name": "份",
      "grams": 390
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛奶",
          "grams": 280
        },
        {
          "name": "美式咖啡",
          "grams": 50
        },
        {
          "name": "香蕉",
          "grams": 60
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-rum-cafe-au-lait",
    "name": "瑞幸咖啡 茶会·朗姆欧蕾",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 42.4,
    "p": 2,
    "c": 4,
    "f": 2.1,
    "unit": {
      "name": "份",
      "grams": 458
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛奶",
          "grams": 300
        },
        {
          "name": "红茶",
          "grams": 150
        },
        {
          "name": "白糖",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-classic-cafe-au-lait",
    "name": "瑞幸咖啡 茶会·浓欧蕾",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 42.3,
    "p": 1.9,
    "c": 4.1,
    "f": 2,
    "unit": {
      "name": "份",
      "grams": 470
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛奶",
          "grams": 250
        },
        {
          "name": "红茶",
          "grams": 200
        },
        {
          "name": "炼乳",
          "grams": 20
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-five-black-treasures-latte",
    "name": "瑞幸咖啡 冬至五养拿铁",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 73.7,
    "p": 3.8,
    "c": 6.2,
    "f": 3.7,
    "unit": {
      "name": "份",
      "grams": 358
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛奶",
          "grams": 280
        },
        {
          "name": "美式咖啡",
          "grams": 50
        },
        {
          "name": "红豆",
          "grams": 20
        },
        {
          "name": "核桃",
          "grams": 5
        },
        {
          "name": "芝麻",
          "grams": 3
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-matcha-cheese-latte",
    "name": "瑞幸咖啡 抹茶奶酪拿铁",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 84,
    "p": 4,
    "c": 8.1,
    "f": 4,
    "unit": {
      "name": "份",
      "grams": 310
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛奶",
          "grams": 280
        },
        {
          "name": "奶酪",
          "grams": 15
        },
        {
          "name": "白糖",
          "grams": 15
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-brown-sugar-boba-thai-tea",
    "name": "瑞幸咖啡 黑糖珍珠泰奶",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 67.3,
    "p": 1.8,
    "c": 11,
    "f": 1.8,
    "unit": {
      "name": "份",
      "grams": 445
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛奶",
          "grams": 250
        },
        {
          "name": "红茶",
          "grams": 150
        },
        {
          "name": "红糖",
          "grams": 20
        },
        {
          "name": "淀粉",
          "grams": 25
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-banana-cocoa-yogurt",
    "name": "瑞幸咖啡 香蕉可可酸奶饮",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 71.9,
    "p": 2.4,
    "c": 10.6,
    "f": 2.2,
    "unit": {
      "name": "份",
      "grams": 420
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "酸奶",
          "grams": 200
        },
        {
          "name": "香蕉",
          "grams": 100
        },
        {
          "name": "牛奶",
          "grams": 120
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-high-protein-banana-cocoa-yogurt",
    "name": "瑞幸咖啡 高蛋白香蕉可可酸奶饮",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 79.9,
    "p": 4.9,
    "c": 8.1,
    "f": 3.1,
    "unit": {
      "name": "份",
      "grams": 400
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "希腊酸奶",
          "grams": 150
        },
        {
          "name": "香蕉",
          "grams": 100
        },
        {
          "name": "牛奶",
          "grams": 150
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-five-black-treasures-tapioca-milk",
    "name": "瑞幸咖啡 冬至五养木薯炖奶",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 102.2,
    "p": 4.4,
    "c": 11.6,
    "f": 4.3,
    "unit": {
      "name": "份",
      "grams": 293
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛奶",
          "grams": 250
        },
        {
          "name": "红豆",
          "grams": 20
        },
        {
          "name": "核桃",
          "grams": 5
        },
        {
          "name": "芝麻",
          "grams": 3
        },
        {
          "name": "淀粉",
          "grams": 15
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-full-ice-cocoa-americano",
    "name": "瑞幸咖啡 全冰黑巧美式",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 28.5,
    "p": 0.4,
    "c": 2.2,
    "f": 2,
    "unit": {
      "name": "份",
      "grams": 315
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "美式咖啡",
          "grams": 300
        },
        {
          "name": "黑巧克力",
          "grams": 15
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-yunnan-dark-roast-americano",
    "name": "瑞幸咖啡 云南深烘美式",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 0,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 450
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "美式咖啡",
          "grams": 450
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-sea-salt-nut-americano",
    "name": "瑞幸咖啡 海盐坚果美式",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 17.9,
    "p": 0.7,
    "c": 0.8,
    "f": 1.4,
    "unit": {
      "name": "份",
      "grams": 413
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "美式咖啡",
          "grams": 400
        },
        {
          "name": "杏仁",
          "grams": 8
        },
        {
          "name": "腰果",
          "grams": 5
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-classic-thai-milk-tea",
    "name": "瑞幸咖啡 经典泰奶",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 41.9,
    "p": 1.6,
    "c": 5.1,
    "f": 1.7,
    "unit": {
      "name": "份",
      "grams": 465
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛奶",
          "grams": 250
        },
        {
          "name": "红茶",
          "grams": 200
        },
        {
          "name": "白糖",
          "grams": 15
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_luckin-salted-cheese-thai-milk-tea",
    "name": "瑞幸咖啡 咸法酪泰奶",
    "brand": "瑞幸咖啡",
    "category": "连锁餐饮",
    "kcal": 52.8,
    "p": 2.7,
    "c": 4.5,
    "f": 2.7,
    "unit": {
      "name": "份",
      "grams": 425
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛奶",
          "grams": 250
        },
        {
          "name": "红茶",
          "grams": 150
        },
        {
          "name": "奶酪",
          "grams": 15
        },
        {
          "name": "白糖",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-big-mouth-angus",
    "name": "汉堡王 大嘴安格斯",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 231.8,
    "p": 12.8,
    "c": 18.8,
    "f": 11.8,
    "unit": {
      "name": "份",
      "grams": 305
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 90
        },
        {
          "name": "牛肉",
          "grams": 120
        },
        {
          "name": "奶酪",
          "grams": 20
        },
        {
          "name": "生菜",
          "grams": 15
        },
        {
          "name": "番茄",
          "grams": 20
        },
        {
          "name": "洋葱",
          "grams": 15
        },
        {
          "name": "食用油",
          "grams": 10
        },
        {
          "name": "沙拉酱",
          "grams": 15
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-classic-angus",
    "name": "汉堡王 经典安格斯",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 220.5,
    "p": 12.5,
    "c": 20.1,
    "f": 10.1,
    "unit": {
      "name": "份",
      "grams": 283
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 90
        },
        {
          "name": "牛肉",
          "grams": 110
        },
        {
          "name": "奶酪",
          "grams": 15
        },
        {
          "name": "生菜",
          "grams": 15
        },
        {
          "name": "番茄",
          "grams": 20
        },
        {
          "name": "洋葱",
          "grams": 15
        },
        {
          "name": "食用油",
          "grams": 8
        },
        {
          "name": "沙拉酱",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-whopper",
    "name": "汉堡王 大皇堡（原味）",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 229.8,
    "p": 10.8,
    "c": 23.7,
    "f": 10.3,
    "unit": {
      "name": "份",
      "grams": 288
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 110
        },
        {
          "name": "牛肉",
          "grams": 100
        },
        {
          "name": "生菜",
          "grams": 20
        },
        {
          "name": "番茄",
          "grams": 20
        },
        {
          "name": "洋葱",
          "grams": 15
        },
        {
          "name": "沙拉酱",
          "grams": 15
        },
        {
          "name": "食用油",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-whopper-spicy",
    "name": "汉堡王 大皇堡（天椒）",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 232.6,
    "p": 11,
    "c": 23.8,
    "f": 10.5,
    "unit": {
      "name": "份",
      "grams": 283
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 110
        },
        {
          "name": "牛肉",
          "grams": 100
        },
        {
          "name": "生菜",
          "grams": 20
        },
        {
          "name": "番茄",
          "grams": 20
        },
        {
          "name": "尖椒",
          "grams": 10
        },
        {
          "name": "沙拉酱",
          "grams": 15
        },
        {
          "name": "食用油",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-crispy-cod-burger",
    "name": "汉堡王 香脆鳕鱼堡",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 255,
    "p": 11.9,
    "c": 24.3,
    "f": 12.2,
    "unit": {
      "name": "份",
      "grams": 220
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 90
        },
        {
          "name": "鳕鱼",
          "grams": 90
        },
        {
          "name": "生菜",
          "grams": 15
        },
        {
          "name": "沙拉酱",
          "grams": 15
        },
        {
          "name": "食用油",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-chicken-fillet-burger",
    "name": "汉堡王 狠霸王牛堡",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 242.5,
    "p": 13.8,
    "c": 21.1,
    "f": 11.6,
    "unit": {
      "name": "份",
      "grams": 293
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 100
        },
        {
          "name": "牛肉",
          "grams": 130
        },
        {
          "name": "奶酪",
          "grams": 15
        },
        {
          "name": "生菜",
          "grams": 15
        },
        {
          "name": "洋葱",
          "grams": 10
        },
        {
          "name": "沙拉酱",
          "grams": 15
        },
        {
          "name": "食用油",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-crispy-spicy-chicken-burger",
    "name": "汉堡王 脆辣皇金鸡腿堡",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 297.1,
    "p": 13,
    "c": 27.6,
    "f": 14.8,
    "unit": {
      "name": "份",
      "grams": 245
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 90
        },
        {
          "name": "炸鸡腿",
          "grams": 120
        },
        {
          "name": "生菜",
          "grams": 15
        },
        {
          "name": "沙拉酱",
          "grams": 15
        },
        {
          "name": "尖椒",
          "grams": 5
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-extra-spicy-chicken-burger",
    "name": "汉堡王 特辣皇金鸡腿堡",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 286.5,
    "p": 12.6,
    "c": 26.8,
    "f": 14.2,
    "unit": {
      "name": "份",
      "grams": 255
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 90
        },
        {
          "name": "炸鸡腿",
          "grams": 120
        },
        {
          "name": "生菜",
          "grams": 15
        },
        {
          "name": "沙拉酱",
          "grams": 15
        },
        {
          "name": "尖椒",
          "grams": 15
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-smoky-chicken-burger",
    "name": "汉堡王 果木风味鸡腿堡",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 278.5,
    "p": 10.7,
    "c": 22.3,
    "f": 16.2,
    "unit": {
      "name": "份",
      "grams": 238
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 90
        },
        {
          "name": "鸡腿肉",
          "grams": 110
        },
        {
          "name": "生菜",
          "grams": 15
        },
        {
          "name": "沙拉酱",
          "grams": 15
        },
        {
          "name": "食用油",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-double-chicken-spicy",
    "name": "汉堡王 双层厚鸡堡（麻辣）",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 292.4,
    "p": 13.7,
    "c": 26.3,
    "f": 14.5,
    "unit": {
      "name": "份",
      "grams": 298
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 100
        },
        {
          "name": "炸鸡腿",
          "grams": 160
        },
        {
          "name": "生菜",
          "grams": 15
        },
        {
          "name": "尖椒",
          "grams": 8
        },
        {
          "name": "沙拉酱",
          "grams": 15
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-double-chicken-fruity",
    "name": "汉堡王 双层厚鸡堡（果香）",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 299.8,
    "p": 14,
    "c": 26.9,
    "f": 14.9,
    "unit": {
      "name": "份",
      "grams": 290
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 100
        },
        {
          "name": "炸鸡腿",
          "grams": 160
        },
        {
          "name": "生菜",
          "grams": 15
        },
        {
          "name": "沙拉酱",
          "grams": 15
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-chicken-patty-burger-fruity",
    "name": "汉堡王 果香鸡排堡",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 304.9,
    "p": 12.7,
    "c": 29.6,
    "f": 14.9,
    "unit": {
      "name": "份",
      "grams": 220
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 90
        },
        {
          "name": "炸鸡腿",
          "grams": 100
        },
        {
          "name": "生菜",
          "grams": 15
        },
        {
          "name": "沙拉酱",
          "grams": 15
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-chicken-patty-burger-spicy",
    "name": "汉堡王 麻辣鸡排堡",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 295.1,
    "p": 12.3,
    "c": 28.7,
    "f": 14.4,
    "unit": {
      "name": "份",
      "grams": 228
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 90
        },
        {
          "name": "炸鸡腿",
          "grams": 100
        },
        {
          "name": "生菜",
          "grams": 15
        },
        {
          "name": "尖椒",
          "grams": 8
        },
        {
          "name": "沙拉酱",
          "grams": 15
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-whopper-jr",
    "name": "汉堡王 小皇堡（原味）",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 218.3,
    "p": 11.2,
    "c": 25.1,
    "f": 8.2,
    "unit": {
      "name": "份",
      "grams": 170
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 70
        },
        {
          "name": "牛肉",
          "grams": 60
        },
        {
          "name": "生菜",
          "grams": 15
        },
        {
          "name": "番茄",
          "grams": 15
        },
        {
          "name": "沙拉酱",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-whopper-jr-spicy",
    "name": "汉堡王 小皇堡（天椒）",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 227.2,
    "p": 11.7,
    "c": 26,
    "f": 8.6,
    "unit": {
      "name": "份",
      "grams": 163
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 70
        },
        {
          "name": "牛肉",
          "grams": 60
        },
        {
          "name": "生菜",
          "grams": 15
        },
        {
          "name": "尖椒",
          "grams": 8
        },
        {
          "name": "沙拉酱",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-cheeseburger",
    "name": "汉堡王 牛肉芝士堡",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 245.2,
    "p": 14.2,
    "c": 24.3,
    "f": 10.2,
    "unit": {
      "name": "份",
      "grams": 175
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 70
        },
        {
          "name": "牛肉",
          "grams": 70
        },
        {
          "name": "奶酪",
          "grams": 15
        },
        {
          "name": "生菜",
          "grams": 10
        },
        {
          "name": "沙拉酱",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-triple-cheeseburger",
    "name": "汉堡王 三层牛肉芝士堡",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 227,
    "p": 15.4,
    "c": 20.2,
    "f": 9.5,
    "unit": {
      "name": "份",
      "grams": 305
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 100
        },
        {
          "name": "牛肉",
          "grams": 150
        },
        {
          "name": "奶酪",
          "grams": 25
        },
        {
          "name": "生菜",
          "grams": 15
        },
        {
          "name": "沙拉酱",
          "grams": 15
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-double-cheeseburger",
    "name": "汉堡王 双层牛肉芝士堡",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 236.6,
    "p": 14.5,
    "c": 23.2,
    "f": 9.7,
    "unit": {
      "name": "份",
      "grams": 237
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 90
        },
        {
          "name": "牛肉",
          "grams": 100
        },
        {
          "name": "奶酪",
          "grams": 20
        },
        {
          "name": "生菜",
          "grams": 15
        },
        {
          "name": "沙拉酱",
          "grams": 12
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-crispy-chicken-6",
    "name": "汉堡王 王道香香鸡（6个）",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 328.1,
    "p": 15.9,
    "c": 16.9,
    "f": 21.2,
    "unit": {
      "name": "份",
      "grams": 160
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "鸡米花",
          "grams": 150
        },
        {
          "name": "食用油",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-chicken-strips",
    "name": "汉堡王 霸王鸡条",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 328.1,
    "p": 15.9,
    "c": 16.9,
    "f": 21.2,
    "unit": {
      "name": "份",
      "grams": 128
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "鸡米花",
          "grams": 120
        },
        {
          "name": "食用油",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-fries",
    "name": "汉堡王 薯霸王",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 177.2,
    "p": 2.3,
    "c": 15.7,
    "f": 11.9,
    "unit": {
      "name": "份",
      "grams": 170
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "土豆",
          "grams": 150
        },
        {
          "name": "食用油",
          "grams": 20
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-pepper-chicken-leg",
    "name": "汉堡王 王道椒香鸡腿",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 236.2,
    "p": 14.8,
    "c": 0,
    "f": 19.7,
    "unit": {
      "name": "份",
      "grams": 130
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "鸡腿肉",
          "grams": 120
        },
        {
          "name": "食用油",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-tender-nuggets",
    "name": "汉堡王 王道嫩香鸡块",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 335.1,
    "p": 15.7,
    "c": 16.7,
    "f": 22.2,
    "unit": {
      "name": "份",
      "grams": 108
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "鸡米花",
          "grams": 100
        },
        {
          "name": "食用油",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-sichuan-wings",
    "name": "汉堡王 王道川蜀鸡翅",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 248,
    "p": 15.2,
    "c": 0.2,
    "f": 20.9,
    "unit": {
      "name": "份",
      "grams": 115
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "鸡翅",
          "grams": 100
        },
        {
          "name": "食用油",
          "grams": 10
        },
        {
          "name": "尖椒",
          "grams": 5
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-onion-rings",
    "name": "汉堡王 洋葱圈",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 243.7,
    "p": 3.3,
    "c": 22.5,
    "f": 15.8,
    "unit": {
      "name": "份",
      "grams": 130
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "洋葱",
          "grams": 80
        },
        {
          "name": "面粉",
          "grams": 30
        },
        {
          "name": "食用油",
          "grams": 20
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-veggie-salad",
    "name": "汉堡王 蔬菜色拉",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 80,
    "p": 1.1,
    "c": 3.6,
    "f": 6.9,
    "unit": {
      "name": "份",
      "grams": 175
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "生菜",
          "grams": 60
        },
        {
          "name": "番茄",
          "grams": 40
        },
        {
          "name": "黄瓜",
          "grams": 40
        },
        {
          "name": "胡萝卜",
          "grams": 20
        },
        {
          "name": "沙拉酱",
          "grams": 15
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-chicken-box",
    "name": "汉堡王 霸王鸡盒",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 255.9,
    "p": 12.3,
    "c": 11,
    "f": 17.9,
    "unit": {
      "name": "份",
      "grams": 325
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "鸡米花",
          "grams": 120
        },
        {
          "name": "鸡翅",
          "grams": 100
        },
        {
          "name": "土豆",
          "grams": 80
        },
        {
          "name": "食用油",
          "grams": 25
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-king-storm-ovalting",
    "name": "汉堡王 King暴风阿华田",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 143.3,
    "p": 3.3,
    "c": 15.3,
    "f": 7.7,
    "unit": {
      "name": "份",
      "grams": 330
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛奶",
          "grams": 200
        },
        {
          "name": "冰淇淋",
          "grams": 100
        },
        {
          "name": "巧克力",
          "grams": 20
        },
        {
          "name": "白糖",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-waffle-cone",
    "name": "汉堡王 北海道风味华夫筒",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 204.6,
    "p": 4.3,
    "c": 32,
    "f": 6.7,
    "unit": {
      "name": "份",
      "grams": 195
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "冰淇淋",
          "grams": 100
        },
        {
          "name": "面粉",
          "grams": 30
        },
        {
          "name": "白糖",
          "grams": 15
        },
        {
          "name": "牛奶",
          "grams": 50
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-nut-sundae",
    "name": "汉堡王 脆皮坚果新地",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 250.4,
    "p": 5.5,
    "c": 23.3,
    "f": 15.2,
    "unit": {
      "name": "份",
      "grams": 135
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "冰淇淋",
          "grams": 120
        },
        {
          "name": "花生",
          "grams": 10
        },
        {
          "name": "核桃",
          "grams": 5
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-berry-sundae",
    "name": "汉堡王 颗颗莓莓新地",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 177.2,
    "p": 2.7,
    "c": 24.2,
    "f": 7.8,
    "unit": {
      "name": "份",
      "grams": 170
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "冰淇淋",
          "grams": 120
        },
        {
          "name": "草莓",
          "grams": 40
        },
        {
          "name": "白糖",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-dark-chocolate-pie",
    "name": "汉堡王 酷黑巧心派",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 534.6,
    "p": 6.9,
    "c": 54.4,
    "f": 32.2,
    "unit": {
      "name": "份",
      "grams": 80
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "面粉",
          "grams": 30
        },
        {
          "name": "黑巧克力",
          "grams": 25
        },
        {
          "name": "黄油",
          "grams": 15
        },
        {
          "name": "白糖",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-king-latte",
    "name": "汉堡王 国王浓浓拿铁",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 43.5,
    "p": 2.4,
    "c": 2.7,
    "f": 2.6,
    "unit": {
      "name": "份",
      "grams": 310
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛奶",
          "grams": 250
        },
        {
          "name": "美式咖啡",
          "grams": 60
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-king-americano",
    "name": "汉堡王 国王浓浓美式",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 0,
    "p": 0,
    "c": 0,
    "f": 0,
    "unit": {
      "name": "份",
      "grams": 350
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "美式咖啡",
          "grams": 350
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-king-cappuccino",
    "name": "汉堡王 国王浓浓卡布奇诺",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 41.5,
    "p": 2.3,
    "c": 2.6,
    "f": 2.5,
    "unit": {
      "name": "份",
      "grams": 260
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛奶",
          "grams": 200
        },
        {
          "name": "美式咖啡",
          "grams": 60
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-king-flat-white",
    "name": "汉堡王 国王浓浓澳白",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 38.6,
    "p": 2.1,
    "c": 2.4,
    "f": 2.3,
    "unit": {
      "name": "份",
      "grams": 280
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛奶",
          "grams": 200
        },
        {
          "name": "美式咖啡",
          "grams": 80
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-family-whopper-meal",
    "name": "汉堡王 新皇堡亲子双人餐",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 137.2,
    "p": 5.3,
    "c": 17.8,
    "f": 5.1,
    "unit": {
      "name": "份",
      "grams": 1135
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 200
        },
        {
          "name": "牛肉",
          "grams": 180
        },
        {
          "name": "生菜",
          "grams": 30
        },
        {
          "name": "番茄",
          "grams": 30
        },
        {
          "name": "沙拉酱",
          "grams": 25
        },
        {
          "name": "土豆",
          "grams": 150
        },
        {
          "name": "食用油",
          "grams": 20
        },
        {
          "name": "可乐",
          "grams": 500
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-kids-cod-meal",
    "name": "汉堡王 儿童鳕鱼堡套餐",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 136.6,
    "p": 5.6,
    "c": 17.5,
    "f": 4.9,
    "unit": {
      "name": "份",
      "grams": 366
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 70
        },
        {
          "name": "鳕鱼",
          "grams": 70
        },
        {
          "name": "生菜",
          "grams": 10
        },
        {
          "name": "沙拉酱",
          "grams": 10
        },
        {
          "name": "食用油",
          "grams": 6
        },
        {
          "name": "苹果汁",
          "grams": 200
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-kids-cheeseburger-meal",
    "name": "汉堡王 芝士牛肉堡套餐",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 127.3,
    "p": 4.7,
    "c": 15.8,
    "f": 5.1,
    "unit": {
      "name": "份",
      "grams": 587
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 70
        },
        {
          "name": "牛肉",
          "grams": 70
        },
        {
          "name": "奶酪",
          "grams": 15
        },
        {
          "name": "生菜",
          "grams": 10
        },
        {
          "name": "沙拉酱",
          "grams": 10
        },
        {
          "name": "土豆",
          "grams": 100
        },
        {
          "name": "食用油",
          "grams": 12
        },
        {
          "name": "可乐",
          "grams": 300
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-kids-crispy-chicken-meal",
    "name": "汉堡王 脆鸡堡儿童套餐",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 157.9,
    "p": 6.2,
    "c": 14.4,
    "f": 8.4,
    "unit": {
      "name": "份",
      "grams": 510
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 70
        },
        {
          "name": "炸鸡腿",
          "grams": 80
        },
        {
          "name": "生菜",
          "grams": 10
        },
        {
          "name": "沙拉酱",
          "grams": 10
        },
        {
          "name": "土豆",
          "grams": 80
        },
        {
          "name": "食用油",
          "grams": 10
        },
        {
          "name": "牛奶",
          "grams": 250
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-beef-burger-meal",
    "name": "汉堡王 牛肉堡套餐",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 122.2,
    "p": 4,
    "c": 16,
    "f": 4.8,
    "unit": {
      "name": "份",
      "grams": 672
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "白面包",
          "grams": 80
        },
        {
          "name": "牛肉",
          "grams": 80
        },
        {
          "name": "生菜",
          "grams": 15
        },
        {
          "name": "沙拉酱",
          "grams": 12
        },
        {
          "name": "土豆",
          "grams": 120
        },
        {
          "name": "食用油",
          "grams": 15
        },
        {
          "name": "可乐",
          "grams": 350
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_bk-tender-nuggets-meal",
    "name": "汉堡王 王道嫩香鸡块套餐",
    "brand": "汉堡王",
    "category": "连锁餐饮",
    "kcal": 128.7,
    "p": 3.9,
    "c": 13.1,
    "f": 6.7,
    "unit": {
      "name": "份",
      "grams": 590
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "鸡米花",
          "grams": 120
        },
        {
          "name": "土豆",
          "grams": 100
        },
        {
          "name": "食用油",
          "grams": 20
        },
        {
          "name": "可乐",
          "grams": 350
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_micun-grilled-beef-bibimbap",
    "name": "米村拌饭 烤牛肉石锅拌饭",
    "brand": "米村拌饭",
    "category": "连锁餐饮",
    "kcal": 122.8,
    "p": 7,
    "c": 14.4,
    "f": 4.3,
    "unit": {
      "name": "份",
      "grams": 517
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "米饭",
          "grams": 250
        },
        {
          "name": "牛肉",
          "grams": 90
        },
        {
          "name": "鸡蛋",
          "grams": 50
        },
        {
          "name": "豆芽",
          "grams": 50
        },
        {
          "name": "菠菜",
          "grams": 30
        },
        {
          "name": "胡萝卜",
          "grams": 20
        },
        {
          "name": "食用油",
          "grams": 12
        },
        {
          "name": "豆瓣酱",
          "grams": 15
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_micun-signature-beef-pot",
    "name": "米村拌饭 招牌肥牛锅",
    "brand": "米村拌饭",
    "category": "连锁餐饮",
    "kcal": 129.2,
    "p": 7.9,
    "c": 4.6,
    "f": 8.9,
    "unit": {
      "name": "份",
      "grams": 420
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "肥牛卷",
          "grams": 120
        },
        {
          "name": "大白菜",
          "grams": 100
        },
        {
          "name": "金针菇",
          "grams": 80
        },
        {
          "name": "北豆腐",
          "grams": 60
        },
        {
          "name": "面条",
          "grams": 40
        },
        {
          "name": "食用油",
          "grams": 10
        },
        {
          "name": "酱油",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_micun-spicy-squid",
    "name": "米村拌饭 香辣鱿鱼",
    "brand": "米村拌饭",
    "category": "连锁餐饮",
    "kcal": 126.2,
    "p": 11.8,
    "c": 4.8,
    "f": 7.1,
    "unit": {
      "name": "份",
      "grams": 240
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "鱿鱼",
          "grams": 150
        },
        {
          "name": "洋葱",
          "grams": 50
        },
        {
          "name": "尖椒",
          "grams": 15
        },
        {
          "name": "食用油",
          "grams": 15
        },
        {
          "name": "豆瓣酱",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_micun-three-cup-chicken",
    "name": "米村拌饭 经典三杯鸡",
    "brand": "米村拌饭",
    "category": "连锁餐饮",
    "kcal": 215.9,
    "p": 12.4,
    "c": 5.5,
    "f": 16,
    "unit": {
      "name": "份",
      "grams": 240
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "鸡腿肉",
          "grams": 180
        },
        {
          "name": "洋葱",
          "grams": 20
        },
        {
          "name": "食用油",
          "grams": 15
        },
        {
          "name": "酱油",
          "grams": 15
        },
        {
          "name": "白糖",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_micun-teriyaki-chicken-bibimbap",
    "name": "米村拌饭 照烧鸡腿肉石锅拌饭",
    "brand": "米村拌饭",
    "category": "连锁餐饮",
    "kcal": 142.1,
    "p": 6.6,
    "c": 15.7,
    "f": 5.9,
    "unit": {
      "name": "份",
      "grams": 503
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "米饭",
          "grams": 250
        },
        {
          "name": "鸡腿肉",
          "grams": 110
        },
        {
          "name": "鸡蛋",
          "grams": 50
        },
        {
          "name": "西兰花",
          "grams": 40
        },
        {
          "name": "胡萝卜",
          "grams": 20
        },
        {
          "name": "食用油",
          "grams": 10
        },
        {
          "name": "酱油",
          "grams": 15
        },
        {
          "name": "白糖",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_micun-minced-pork-bibimbap",
    "name": "米村拌饭 嘎嘎香肉末石锅拌饭",
    "brand": "米村拌饭",
    "category": "连锁餐饮",
    "kcal": 131.8,
    "p": 7,
    "c": 15.8,
    "f": 4.6,
    "unit": {
      "name": "份",
      "grams": 440
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "米饭",
          "grams": 250
        },
        {
          "name": "猪瘦肉",
          "grams": 80
        },
        {
          "name": "鸡蛋",
          "grams": 50
        },
        {
          "name": "豆芽",
          "grams": 40
        },
        {
          "name": "食用油",
          "grams": 10
        },
        {
          "name": "酱油",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_micun-beef-bibimbap",
    "name": "米村拌饭 烤牛肉拌饭",
    "brand": "米村拌饭",
    "category": "连锁餐饮",
    "kcal": 122.6,
    "p": 7,
    "c": 14.9,
    "f": 4,
    "unit": {
      "name": "份",
      "grams": 482
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "米饭",
          "grams": 250
        },
        {
          "name": "牛肉",
          "grams": 80
        },
        {
          "name": "鸡蛋",
          "grams": 50
        },
        {
          "name": "豆芽",
          "grams": 50
        },
        {
          "name": "菠菜",
          "grams": 30
        },
        {
          "name": "食用油",
          "grams": 10
        },
        {
          "name": "豆瓣酱",
          "grams": 12
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_micun-tuna-bibimbap",
    "name": "米村拌饭 金枪鱼拌饭",
    "brand": "米村拌饭",
    "category": "连锁餐饮",
    "kcal": 131.1,
    "p": 8.8,
    "c": 16.2,
    "f": 3.4,
    "unit": {
      "name": "份",
      "grams": 425
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "米饭",
          "grams": 250
        },
        {
          "name": "金枪鱼",
          "grams": 80
        },
        {
          "name": "紫菜",
          "grams": 5
        },
        {
          "name": "黄瓜",
          "grams": 30
        },
        {
          "name": "鸡蛋",
          "grams": 50
        },
        {
          "name": "沙拉酱",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_micun-cheese-rice-cake-chicken",
    "name": "米村拌饭 芝士年糕鸡",
    "brand": "米村拌饭",
    "category": "连锁餐饮",
    "kcal": 194.3,
    "p": 8.7,
    "c": 19.8,
    "f": 8.9,
    "unit": {
      "name": "份",
      "grams": 350
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "年糕",
          "grams": 200
        },
        {
          "name": "鸡腿肉",
          "grams": 100
        },
        {
          "name": "奶酪",
          "grams": 30
        },
        {
          "name": "尖椒",
          "grams": 10
        },
        {
          "name": "食用油",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_micun-stone-soft-egg",
    "name": "米村拌饭 石板溏心蛋",
    "brand": "米村拌饭",
    "category": "连锁餐饮",
    "kcal": 206.1,
    "p": 11.8,
    "c": 2.9,
    "f": 16.3,
    "unit": {
      "name": "份",
      "grams": 115
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "鸡蛋",
          "grams": 100
        },
        {
          "name": "食用油",
          "grams": 10
        },
        {
          "name": "酱油",
          "grams": 5
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_micun-stone-tofu-minced-pork",
    "name": "米村拌饭 石板肉酱豆腐",
    "brand": "米村拌饭",
    "category": "连锁餐饮",
    "kcal": 139.9,
    "p": 13.6,
    "c": 2.3,
    "f": 8.5,
    "unit": {
      "name": "份",
      "grams": 285
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "北豆腐",
          "grams": 200
        },
        {
          "name": "猪瘦肉",
          "grams": 60
        },
        {
          "name": "豆瓣酱",
          "grams": 15
        },
        {
          "name": "食用油",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_micun-minced-pork-eggplant",
    "name": "米村拌饭 肉末茄子煲",
    "brand": "米村拌饭",
    "category": "连锁餐饮",
    "kcal": 100.3,
    "p": 5.7,
    "c": 4.7,
    "f": 6.8,
    "unit": {
      "name": "份",
      "grams": 298
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "茄子",
          "grams": 200
        },
        {
          "name": "猪瘦肉",
          "grams": 60
        },
        {
          "name": "豆瓣酱",
          "grams": 15
        },
        {
          "name": "食用油",
          "grams": 15
        },
        {
          "name": "酱油",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_micun-kids-beef-bibimbap",
    "name": "米村拌饭 儿童烤牛肉拌饭",
    "brand": "米村拌饭",
    "category": "连锁餐饮",
    "kcal": 125,
    "p": 7.2,
    "c": 15.9,
    "f": 3.8,
    "unit": {
      "name": "份",
      "grams": 260
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "米饭",
          "grams": 150
        },
        {
          "name": "牛肉",
          "grams": 50
        },
        {
          "name": "鸡蛋",
          "grams": 25
        },
        {
          "name": "豆芽",
          "grams": 25
        },
        {
          "name": "食用油",
          "grams": 5
        },
        {
          "name": "酱油",
          "grams": 5
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_micun-kids-teriyaki-chicken-bibimbap",
    "name": "米村拌饭 儿童照烧鸡腿肉拌饭",
    "brand": "米村拌饭",
    "category": "连锁餐饮",
    "kcal": 144,
    "p": 6.7,
    "c": 16.6,
    "f": 5.7,
    "unit": {
      "name": "份",
      "grams": 272
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "米饭",
          "grams": 150
        },
        {
          "name": "鸡腿肉",
          "grams": 60
        },
        {
          "name": "鸡蛋",
          "grams": 25
        },
        {
          "name": "西兰花",
          "grams": 20
        },
        {
          "name": "食用油",
          "grams": 5
        },
        {
          "name": "酱油",
          "grams": 8
        },
        {
          "name": "白糖",
          "grams": 4
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_micun-kids-tuna-bibimbap",
    "name": "米村拌饭 儿童金枪鱼拌饭",
    "brand": "米村拌饭",
    "category": "连锁餐饮",
    "kcal": 126.2,
    "p": 8.6,
    "c": 16.1,
    "f": 2.9,
    "unit": {
      "name": "份",
      "grams": 250
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "米饭",
          "grams": 150
        },
        {
          "name": "金枪鱼",
          "grams": 50
        },
        {
          "name": "黄瓜",
          "grams": 20
        },
        {
          "name": "鸡蛋",
          "grams": 25
        },
        {
          "name": "沙拉酱",
          "grams": 5
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_mxbc-lemonade",
    "name": "蜜雪冰城 冰鲜柠檬水",
    "brand": "蜜雪冰城",
    "category": "连锁餐饮",
    "kcal": 25.9,
    "p": 0.1,
    "c": 6.2,
    "f": 0.1,
    "unit": {
      "name": "份",
      "grams": 520
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "柠檬",
          "grams": 40
        },
        {
          "name": "白糖",
          "grams": 30
        },
        {
          "name": "矿泉水",
          "grams": 450
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_mxbc-ice-cream",
    "name": "蜜雪冰城 新鲜冰淇淋",
    "brand": "蜜雪冰城",
    "category": "连锁餐饮",
    "kcal": 207,
    "p": 3.5,
    "c": 23.6,
    "f": 11,
    "unit": {
      "name": "份",
      "grams": 130
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "冰淇淋",
          "grams": 130
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_mxbc-strawberry-milkshake",
    "name": "蜜雪冰城 草莓摇摇奶昔",
    "brand": "蜜雪冰城",
    "category": "连锁餐饮",
    "kcal": 83.8,
    "p": 2.7,
    "c": 9.7,
    "f": 3.9,
    "unit": {
      "name": "份",
      "grams": 380
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛奶",
          "grams": 250
        },
        {
          "name": "冰淇淋",
          "grams": 60
        },
        {
          "name": "草莓",
          "grams": 60
        },
        {
          "name": "白糖",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_mxbc-jasmine-milk-tea",
    "name": "蜜雪冰城 茉莉奶绿",
    "brand": "蜜雪冰城",
    "category": "连锁餐饮",
    "kcal": 90.5,
    "p": 1.1,
    "c": 17.1,
    "f": 1.9,
    "unit": {
      "name": "份",
      "grams": 420
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "奶茶",
          "grams": 400
        },
        {
          "name": "白糖",
          "grams": 20
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_mxbc-snow-king-coffee",
    "name": "蜜雪冰城 雪王雪顶咖啡",
    "brand": "蜜雪冰城",
    "category": "连锁餐饮",
    "kcal": 68.7,
    "p": 2.6,
    "c": 6.5,
    "f": 3.6,
    "unit": {
      "name": "份",
      "grams": 410
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "拿铁",
          "grams": 350
        },
        {
          "name": "冰淇淋",
          "grams": 60
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_mxbc-light-milk-tea",
    "name": "蜜雪冰城 轻轻轻乳茶",
    "brand": "蜜雪冰城",
    "category": "连锁餐饮",
    "kcal": 79.8,
    "p": 1.4,
    "c": 13.8,
    "f": 2.1,
    "unit": {
      "name": "份",
      "grams": 460
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "奶茶",
          "grams": 400
        },
        {
          "name": "牛奶",
          "grams": 50
        },
        {
          "name": "白糖",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_zlmlt-classic-bone-soup",
    "name": "张亮麻辣烫 经典麻辣骨汤",
    "brand": "张亮麻辣烫",
    "category": "连锁餐饮",
    "kcal": 122.2,
    "p": 4.4,
    "c": 9.3,
    "f": 7.7,
    "unit": {
      "name": "份",
      "grams": 360
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "大白菜",
          "grams": 100
        },
        {
          "name": "金针菇",
          "grams": 80
        },
        {
          "name": "米粉",
          "grams": 100
        },
        {
          "name": "肥牛卷",
          "grams": 60
        },
        {
          "name": "食用油",
          "grams": 15
        },
        {
          "name": "尖椒",
          "grams": 5
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_zlmlt-tomato-soup",
    "name": "张亮麻辣烫 阳光番茄浓汤",
    "brand": "张亮麻辣烫",
    "category": "连锁餐饮",
    "kcal": 79.5,
    "p": 4.3,
    "c": 8.5,
    "f": 3.3,
    "unit": {
      "name": "份",
      "grams": 400
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "番茄",
          "grams": 150
        },
        {
          "name": "大白菜",
          "grams": 80
        },
        {
          "name": "米粉",
          "grams": 100
        },
        {
          "name": "牛肉",
          "grams": 60
        },
        {
          "name": "食用油",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_zlmlt-matsutake-mushroom-soup",
    "name": "张亮麻辣烫 姬松茸菌汤",
    "brand": "张亮麻辣烫",
    "category": "连锁餐饮",
    "kcal": 76.6,
    "p": 5.1,
    "c": 9.1,
    "f": 2.8,
    "unit": {
      "name": "份",
      "grams": 428
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "香菇",
          "grams": 100
        },
        {
          "name": "金针菇",
          "grams": 80
        },
        {
          "name": "大白菜",
          "grams": 80
        },
        {
          "name": "米粉",
          "grams": 100
        },
        {
          "name": "鸡胸肉",
          "grams": 60
        },
        {
          "name": "食用油",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_zlmlt-tianshui-spicy",
    "name": "张亮麻辣烫 天水风味麻辣烫",
    "brand": "张亮麻辣烫",
    "category": "连锁餐饮",
    "kcal": 110.3,
    "p": 5,
    "c": 11.8,
    "f": 4.9,
    "unit": {
      "name": "份",
      "grams": 363
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "大白菜",
          "grams": 100
        },
        {
          "name": "土豆",
          "grams": 80
        },
        {
          "name": "米粉",
          "grams": 100
        },
        {
          "name": "羊肉",
          "grams": 60
        },
        {
          "name": "食用油",
          "grams": 15
        },
        {
          "name": "尖椒",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_zlmlt-tom-yum-soup",
    "name": "张亮麻辣烫 冬阴功汤",
    "brand": "张亮麻辣烫",
    "category": "连锁餐饮",
    "kcal": 82.3,
    "p": 5,
    "c": 10.7,
    "f": 2.4,
    "unit": {
      "name": "份",
      "grams": 398
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "虾仁",
          "grams": 80
        },
        {
          "name": "金针菇",
          "grams": 80
        },
        {
          "name": "番茄",
          "grams": 80
        },
        {
          "name": "米粉",
          "grams": 100
        },
        {
          "name": "椰汁",
          "grams": 50
        },
        {
          "name": "食用油",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_zlmlt-sour-spicy-golden-soup",
    "name": "张亮麻辣烫 酸辣金汤",
    "brand": "张亮麻辣烫",
    "category": "连锁餐饮",
    "kcal": 101.7,
    "p": 5.5,
    "c": 9.6,
    "f": 5.1,
    "unit": {
      "name": "份",
      "grams": 365
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "大白菜",
          "grams": 100
        },
        {
          "name": "金针菇",
          "grams": 80
        },
        {
          "name": "米粉",
          "grams": 100
        },
        {
          "name": "鸡胸肉",
          "grams": 60
        },
        {
          "name": "食用油",
          "grams": 15
        },
        {
          "name": "醋",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_zlmlt-dry-mix",
    "name": "张亮麻辣烫 醇香干汁麻辣拌",
    "brand": "张亮麻辣烫",
    "category": "连锁餐饮",
    "kcal": 190.5,
    "p": 10.4,
    "c": 14.5,
    "f": 10.2,
    "unit": {
      "name": "份",
      "grams": 285
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "大白菜",
          "grams": 100
        },
        {
          "name": "米粉",
          "grams": 100
        },
        {
          "name": "豆腐皮",
          "grams": 50
        },
        {
          "name": "花生",
          "grams": 10
        },
        {
          "name": "食用油",
          "grams": 15
        },
        {
          "name": "豆瓣酱",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_zlmlt-butter-maocai",
    "name": "张亮麻辣烫 蜀香牛油冒菜",
    "brand": "张亮麻辣烫",
    "category": "连锁餐饮",
    "kcal": 207.4,
    "p": 6.6,
    "c": 8.9,
    "f": 16.3,
    "unit": {
      "name": "份",
      "grams": 253
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "肥牛卷",
          "grams": 80
        },
        {
          "name": "莲藕",
          "grams": 60
        },
        {
          "name": "土豆",
          "grams": 60
        },
        {
          "name": "木耳",
          "grams": 20
        },
        {
          "name": "食用油",
          "grams": 25
        },
        {
          "name": "尖椒",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_zlmlt-spicy-dry-pot",
    "name": "张亮麻辣烫 麻辣香锅",
    "brand": "张亮麻辣烫",
    "category": "连锁餐饮",
    "kcal": 180,
    "p": 8.9,
    "c": 8.3,
    "f": 12.5,
    "unit": {
      "name": "份",
      "grams": 273
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "虾仁",
          "grams": 60
        },
        {
          "name": "莲藕",
          "grams": 60
        },
        {
          "name": "土豆",
          "grams": 60
        },
        {
          "name": "鸡翅",
          "grams": 60
        },
        {
          "name": "食用油",
          "grams": 25
        },
        {
          "name": "尖椒",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_ygf-classic-herbal-bone-soup",
    "name": "杨国福麻辣烫 经典草本骨汤",
    "brand": "杨国福麻辣烫",
    "category": "连锁餐饮",
    "kcal": 95.6,
    "p": 5.2,
    "c": 9.6,
    "f": 4.3,
    "unit": {
      "name": "份",
      "grams": 352
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "大白菜",
          "grams": 100
        },
        {
          "name": "金针菇",
          "grams": 80
        },
        {
          "name": "米粉",
          "grams": 100
        },
        {
          "name": "牛肉",
          "grams": 60
        },
        {
          "name": "食用油",
          "grams": 12
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_ygf-sour-spicy-tom-yum",
    "name": "杨国福麻辣烫 酸辣冬阴功",
    "brand": "杨国福麻辣烫",
    "category": "连锁餐饮",
    "kcal": 82.3,
    "p": 5,
    "c": 10.7,
    "f": 2.4,
    "unit": {
      "name": "份",
      "grams": 398
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "虾仁",
          "grams": 80
        },
        {
          "name": "金针菇",
          "grams": 80
        },
        {
          "name": "番茄",
          "grams": 80
        },
        {
          "name": "米粉",
          "grams": 100
        },
        {
          "name": "椰汁",
          "grams": 50
        },
        {
          "name": "食用油",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_ygf-herbal-sour-golden-soup",
    "name": "杨国福麻辣烫 草本酸辣金汤",
    "brand": "杨国福麻辣烫",
    "category": "连锁餐饮",
    "kcal": 101.7,
    "p": 5.5,
    "c": 9.6,
    "f": 5.1,
    "unit": {
      "name": "份",
      "grams": 365
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "大白菜",
          "grams": 100
        },
        {
          "name": "金针菇",
          "grams": 80
        },
        {
          "name": "米粉",
          "grams": 100
        },
        {
          "name": "鸡胸肉",
          "grams": 60
        },
        {
          "name": "食用油",
          "grams": 15
        },
        {
          "name": "醋",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_ygf-sweet-sour-tomato-soup",
    "name": "杨国福麻辣烫 酸甜番茄汤",
    "brand": "杨国福麻辣烫",
    "category": "连锁餐饮",
    "kcal": 83.4,
    "p": 4.3,
    "c": 9.7,
    "f": 3.3,
    "unit": {
      "name": "份",
      "grams": 405
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "番茄",
          "grams": 150
        },
        {
          "name": "大白菜",
          "grams": 80
        },
        {
          "name": "米粉",
          "grams": 100
        },
        {
          "name": "牛肉",
          "grams": 60
        },
        {
          "name": "食用油",
          "grams": 10
        },
        {
          "name": "白糖",
          "grams": 5
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_ygf-herbal-mushroom-soup",
    "name": "杨国福麻辣烫 草本穹顶菌汤",
    "brand": "杨国福麻辣烫",
    "category": "连锁餐饮",
    "kcal": 76.6,
    "p": 5.1,
    "c": 9.1,
    "f": 2.8,
    "unit": {
      "name": "份",
      "grams": 428
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "香菇",
          "grams": 100
        },
        {
          "name": "金针菇",
          "grams": 80
        },
        {
          "name": "大白菜",
          "grams": 80
        },
        {
          "name": "米粉",
          "grams": 100
        },
        {
          "name": "鸡胸肉",
          "grams": 60
        },
        {
          "name": "食用油",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_ygf-fish-maw-chicken-soup",
    "name": "杨国福麻辣烫 鲜醇花胶鸡汤",
    "brand": "杨国福麻辣烫",
    "category": "连锁餐饮",
    "kcal": 109.9,
    "p": 5.3,
    "c": 9.5,
    "f": 5.8,
    "unit": {
      "name": "份",
      "grams": 328
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "鸡腿肉",
          "grams": 80
        },
        {
          "name": "大白菜",
          "grams": 80
        },
        {
          "name": "金针菇",
          "grams": 60
        },
        {
          "name": "米粉",
          "grams": 100
        },
        {
          "name": "食用油",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_ygf-red-oil-spicy",
    "name": "杨国福麻辣烫 爆香红油麻辣烫",
    "brand": "杨国福麻辣烫",
    "category": "连锁餐饮",
    "kcal": 142.2,
    "p": 4.2,
    "c": 9,
    "f": 10.1,
    "unit": {
      "name": "份",
      "grams": 373
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "大白菜",
          "grams": 100
        },
        {
          "name": "金针菇",
          "grams": 80
        },
        {
          "name": "米粉",
          "grams": 100
        },
        {
          "name": "肥牛卷",
          "grams": 60
        },
        {
          "name": "食用油",
          "grams": 25
        },
        {
          "name": "尖椒",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_ygf-sesame-mix",
    "name": "杨国福麻辣烫 石磨醇香麻辣拌",
    "brand": "杨国福麻辣烫",
    "category": "连锁餐饮",
    "kcal": 201.5,
    "p": 10.9,
    "c": 14.8,
    "f": 11,
    "unit": {
      "name": "份",
      "grams": 285
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "大白菜",
          "grams": 100
        },
        {
          "name": "米粉",
          "grams": 100
        },
        {
          "name": "豆腐皮",
          "grams": 50
        },
        {
          "name": "花生",
          "grams": 10
        },
        {
          "name": "芝麻酱",
          "grams": 15
        },
        {
          "name": "食用油",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_ygf-herbal-spicy-dry-pot",
    "name": "杨国福麻辣烫 草本麻辣香锅",
    "brand": "杨国福麻辣烫",
    "category": "连锁餐饮",
    "kcal": 180,
    "p": 8.9,
    "c": 8.3,
    "f": 12.5,
    "unit": {
      "name": "份",
      "grams": 273
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "虾仁",
          "grams": 60
        },
        {
          "name": "莲藕",
          "grams": 60
        },
        {
          "name": "土豆",
          "grams": 60
        },
        {
          "name": "鸡翅",
          "grams": 60
        },
        {
          "name": "食用油",
          "grams": 25
        },
        {
          "name": "尖椒",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_cxg-clear-beef-noodles",
    "name": "陈香贵兰州牛肉面 牛骨清汤牛肉面",
    "brand": "陈香贵兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 111.5,
    "p": 6.7,
    "c": 15.9,
    "f": 2.5,
    "unit": {
      "name": "份",
      "grams": 375
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "面条",
          "grams": 250
        },
        {
          "name": "牛肉",
          "grams": 70
        },
        {
          "name": "白萝卜",
          "grams": 50
        },
        {
          "name": "食用油",
          "grams": 5
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_cxg-mixed-beef-noodles",
    "name": "陈香贵兰州牛肉面 兰州牛肉拌面",
    "brand": "陈香贵兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 125.3,
    "p": 6.9,
    "c": 15.9,
    "f": 3.9,
    "unit": {
      "name": "份",
      "grams": 370
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "面条",
          "grams": 250
        },
        {
          "name": "牛肉",
          "grams": 70
        },
        {
          "name": "食用油",
          "grams": 10
        },
        {
          "name": "酱油",
          "grams": 10
        },
        {
          "name": "黄瓜",
          "grams": 30
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_cxg-tomato-beef-noodles",
    "name": "陈香贵兰州牛肉面 阳光番茄牛肉面",
    "brand": "陈香贵兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 105.9,
    "p": 6,
    "c": 14.3,
    "f": 3,
    "unit": {
      "name": "份",
      "grams": 428
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "面条",
          "grams": 250
        },
        {
          "name": "牛肉",
          "grams": 70
        },
        {
          "name": "番茄",
          "grams": 100
        },
        {
          "name": "食用油",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_cxg-pickled-cabbage-beef-noodles",
    "name": "陈香贵兰州牛肉面 酸菜牛肉面",
    "brand": "陈香贵兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 109,
    "p": 6.3,
    "c": 14.5,
    "f": 3,
    "unit": {
      "name": "份",
      "grams": 413
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "面条",
          "grams": 250
        },
        {
          "name": "牛肉",
          "grams": 70
        },
        {
          "name": "大白菜",
          "grams": 80
        },
        {
          "name": "食用油",
          "grams": 8
        },
        {
          "name": "醋",
          "grams": 5
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_cxg-sesame-chicken-noodles",
    "name": "陈香贵兰州牛肉面 真香麻酱鸡丝拌面",
    "brand": "陈香贵兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 134.8,
    "p": 8.7,
    "c": 16.4,
    "f": 4.2,
    "unit": {
      "name": "份",
      "grams": 380
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "面条",
          "grams": 250
        },
        {
          "name": "鸡胸肉",
          "grams": 80
        },
        {
          "name": "芝麻酱",
          "grams": 20
        },
        {
          "name": "黄瓜",
          "grams": 30
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_cxg-meat-sauce-noodles",
    "name": "陈香贵兰州牛肉面 西北经典肉酱拌面",
    "brand": "陈香贵兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 142.7,
    "p": 7.9,
    "c": 16.9,
    "f": 4.9,
    "unit": {
      "name": "份",
      "grams": 355
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "面条",
          "grams": 250
        },
        {
          "name": "猪瘦肉",
          "grams": 80
        },
        {
          "name": "豆瓣酱",
          "grams": 15
        },
        {
          "name": "食用油",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_cxg-mashed-potato-noodles",
    "name": "陈香贵兰州牛肉面 黏糊糊土豆泥拌面",
    "brand": "陈香贵兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 120.4,
    "p": 3.4,
    "c": 20.2,
    "f": 3,
    "unit": {
      "name": "份",
      "grams": 388
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "面条",
          "grams": 250
        },
        {
          "name": "土豆",
          "grams": 120
        },
        {
          "name": "食用油",
          "grams": 10
        },
        {
          "name": "酱油",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_cxg-lychee-beef-noodles",
    "name": "陈香贵兰州牛肉面 荔枝风味牛肉拌面",
    "brand": "陈香贵兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 125.8,
    "p": 6.8,
    "c": 17.3,
    "f": 3.4,
    "unit": {
      "name": "份",
      "grams": 368
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "面条",
          "grams": 250
        },
        {
          "name": "牛肉",
          "grams": 70
        },
        {
          "name": "荔枝",
          "grams": 40
        },
        {
          "name": "食用油",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_cxg-roasted-gluten",
    "name": "陈香贵兰州牛肉面 烤面筋",
    "brand": "陈香贵兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 414.6,
    "p": 9.9,
    "c": 64.9,
    "f": 13.1,
    "unit": {
      "name": "份",
      "grams": 68
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "面粉",
          "grams": 60
        },
        {
          "name": "食用油",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_cxg-scallion-angus",
    "name": "陈香贵兰州牛肉面 葱香安格斯",
    "brand": "陈香贵兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 251.4,
    "p": 14.5,
    "c": 1.9,
    "f": 20.8,
    "unit": {
      "name": "份",
      "grams": 140
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛排",
          "grams": 100
        },
        {
          "name": "洋葱",
          "grams": 30
        },
        {
          "name": "食用油",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_cxg-lamb-skewer",
    "name": "陈香贵兰州牛肉面 钢钎羊肉大串",
    "brand": "陈香贵兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 181.8,
    "p": 18.8,
    "c": 0,
    "f": 11.7,
    "unit": {
      "name": "份",
      "grams": 98
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "羊肉",
          "grams": 90
        },
        {
          "name": "食用油",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_cxg-willow-lamb-skewer",
    "name": "陈香贵兰州牛肉面 红柳羊肉大串",
    "brand": "陈香贵兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 170.9,
    "p": 19.1,
    "c": 0,
    "f": 10.4,
    "unit": {
      "name": "份",
      "grams": 118
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "羊肉",
          "grams": 110
        },
        {
          "name": "食用油",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_cxg-pepper-chicken-skewer",
    "name": "陈香贵兰州牛肉面 藤椒鸡肉串",
    "brand": "陈香贵兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 219.8,
    "p": 14.6,
    "c": 0.2,
    "f": 17.9,
    "unit": {
      "name": "份",
      "grams": 99
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "鸡腿肉",
          "grams": 90
        },
        {
          "name": "食用油",
          "grams": 6
        },
        {
          "name": "尖椒",
          "grams": 3
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_cxg-roujiamo",
    "name": "陈香贵兰州牛肉面 腊汁肉夹馍",
    "brand": "陈香贵兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 354.4,
    "p": 10.3,
    "c": 31.6,
    "f": 20.8,
    "unit": {
      "name": "份",
      "grams": 170
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "烧饼",
          "grams": 100
        },
        {
          "name": "猪五花",
          "grams": 70
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_cxg-oat-sweet-soup",
    "name": "陈香贵兰州牛肉面 燕麦甜胚子汤",
    "brand": "陈香贵兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 55,
    "p": 1.7,
    "c": 11.2,
    "f": 0.8,
    "unit": {
      "name": "份",
      "grams": 355
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "燕麦片",
          "grams": 40
        },
        {
          "name": "矿泉水",
          "grams": 300
        },
        {
          "name": "白糖",
          "grams": 15
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_cxg-lanzhou-pickles",
    "name": "陈香贵兰州牛肉面 兰州泡菜",
    "brand": "陈香贵兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 29.2,
    "p": 1.5,
    "c": 5.9,
    "f": 0.1,
    "unit": {
      "name": "份",
      "grams": 116
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "大白菜",
          "grams": 100
        },
        {
          "name": "尖椒",
          "grams": 3
        },
        {
          "name": "醋",
          "grams": 10
        },
        {
          "name": "白糖",
          "grams": 3
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_cxg-pepper-chicken",
    "name": "陈香贵兰州牛肉面 椒麻鸡",
    "brand": "陈香贵兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 200.4,
    "p": 13.1,
    "c": 1.1,
    "f": 16,
    "unit": {
      "name": "份",
      "grams": 185
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "鸡腿肉",
          "grams": 150
        },
        {
          "name": "尖椒",
          "grams": 5
        },
        {
          "name": "食用油",
          "grams": 10
        },
        {
          "name": "洋葱",
          "grams": 20
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_cxg-spicy-tofu-skin",
    "name": "陈香贵兰州牛肉面 香辣豆皮",
    "brand": "陈香贵兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 440.4,
    "p": 37.6,
    "c": 16.1,
    "f": 25.2,
    "unit": {
      "name": "份",
      "grams": 95
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "豆腐皮",
          "grams": 80
        },
        {
          "name": "尖椒",
          "grams": 5
        },
        {
          "name": "食用油",
          "grams": 10
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_cxg-wood-ear-salad",
    "name": "陈香贵兰州牛肉面 爽口木耳",
    "brand": "陈香贵兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 55.4,
    "p": 1.3,
    "c": 5.1,
    "f": 3.7,
    "unit": {
      "name": "份",
      "grams": 143
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "木耳",
          "grams": 100
        },
        {
          "name": "黄瓜",
          "grams": 30
        },
        {
          "name": "醋",
          "grams": 8
        },
        {
          "name": "食用油",
          "grams": 5
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_cxg-milk-egg-fermented-rice",
    "name": "陈香贵兰州牛肉面 牛奶鸡蛋醪糟",
    "brand": "陈香贵兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 100.5,
    "p": 4.7,
    "c": 12.1,
    "f": 3.8,
    "unit": {
      "name": "份",
      "grams": 335
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛奶",
          "grams": 250
        },
        {
          "name": "鸡蛋",
          "grams": 50
        },
        {
          "name": "糯米",
          "grams": 20
        },
        {
          "name": "白糖",
          "grams": 15
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_cxg-braised-beef",
    "name": "陈香贵兰州牛肉面 卤牛肉",
    "brand": "陈香贵兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 124.1,
    "p": 18.8,
    "c": 4.8,
    "f": 3.6,
    "unit": {
      "name": "份",
      "grams": 118
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "牛肉",
          "grams": 100
        },
        {
          "name": "酱油",
          "grams": 15
        },
        {
          "name": "白糖",
          "grams": 3
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_cxg-cucumber-sesame-oil",
    "name": "陈香贵兰州牛肉面 胡麻油黄瓜",
    "brand": "陈香贵兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 59.8,
    "p": 0.8,
    "c": 2.8,
    "f": 5.1,
    "unit": {
      "name": "份",
      "grams": 163
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "黄瓜",
          "grams": 150
        },
        {
          "name": "食用油",
          "grams": 8
        },
        {
          "name": "醋",
          "grams": 5
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_mjy-beef-shank-noodles",
    "name": "马记永兰州牛肉面 大片牛腱子兰州牛肉面",
    "brand": "马记永兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 107.9,
    "p": 6.8,
    "c": 15.5,
    "f": 2.2,
    "unit": {
      "name": "份",
      "grams": 385
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "面条",
          "grams": 250
        },
        {
          "name": "牛腱",
          "grams": 80
        },
        {
          "name": "白萝卜",
          "grams": 50
        },
        {
          "name": "食用油",
          "grams": 5
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_mjy-braised-pickled-cabbage-noodles",
    "name": "马记永兰州牛肉面 红烧酸菜兰州牛肉面",
    "brand": "马记永兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 109.1,
    "p": 6.3,
    "c": 14.5,
    "f": 3,
    "unit": {
      "name": "份",
      "grams": 416
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "面条",
          "grams": 250
        },
        {
          "name": "牛肉",
          "grams": 70
        },
        {
          "name": "大白菜",
          "grams": 80
        },
        {
          "name": "食用油",
          "grams": 8
        },
        {
          "name": "酱油",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_mjy-lamb-skewer",
    "name": "马记永兰州牛肉面 钢钎羊肉小串",
    "brand": "马记永兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 189,
    "p": 18.6,
    "c": 0,
    "f": 12.6,
    "unit": {
      "name": "份",
      "grams": 66
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "羊肉",
          "grams": 60
        },
        {
          "name": "食用油",
          "grams": 6
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_mjy-four-grid-sides",
    "name": "马记永兰州牛肉面 四宫格小菜",
    "brand": "马记永兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 128.7,
    "p": 4.2,
    "c": 9.2,
    "f": 8.7,
    "unit": {
      "name": "份",
      "grams": 174
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "黄瓜",
          "grams": 60
        },
        {
          "name": "木耳",
          "grams": 40
        },
        {
          "name": "土豆",
          "grams": 40
        },
        {
          "name": "花生",
          "grams": 20
        },
        {
          "name": "醋",
          "grams": 8
        },
        {
          "name": "食用油",
          "grams": 6
        }
      ]
    },
    "source": "chain"
  },
  {
    "id": "chain_mjy-lanzhou-baked-bun",
    "name": "马记永兰州牛肉面 兰州烤饼",
    "brand": "马记永兰州牛肉面",
    "category": "连锁餐饮",
    "kcal": 368.4,
    "p": 7.4,
    "c": 48.1,
    "f": 16.2,
    "unit": {
      "name": "份",
      "grams": 108
    },
    "custom": false,
    "chain": {
      "origin": "estimate",
      "parts": [
        {
          "name": "烧饼",
          "grams": 100
        },
        {
          "name": "食用油",
          "grams": 8
        }
      ]
    },
    "source": "chain"
  }
];

export const CHAIN_FOOD_MAP: ReadonlyMap<string, FoodItem> = new Map(
  CHAIN_FOODS.map((item) => [item.id, item]),
);
