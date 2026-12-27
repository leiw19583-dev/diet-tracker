import { round1, safeNum } from './calculator';

/**
 * 依据《中国居民膳食指南（2022）》配套标准 T/CNSS 020-2023《食物交换份》：
 * 每 1 个交换份约 90 大卡。用于未知菜品或食材的离线兜底估算。
 */
export const EXCHANGE_KCAL = 90;

interface ExchangeCategory {
  key: string;
  name: string;
  grams: number;
  kw: string[];
  // 每份近似宏量占比（用于兜底时仍能给出合理三大营养素参考）
  macroShare: { p: number; c: number; f: number };
}

export const EXCHANGE_CATEGORIES: ExchangeCategory[] = [
  {
    key: 'oil',
    name: '油脂类',
    grams: 10,
    kw: ['油', '黄油', '猪油', '奶油', '植物油', '橄榄油', '香油', '麻油'],
    macroShare: { p: 0, c: 0, f: 1 },
  },
  {
    key: 'nut',
    name: '坚果类',
    grams: 20,
    kw: ['坚果', '花生', '核桃', '杏仁', '腰果', '瓜子', '葵花籽', '芝麻', '松子', '开心果', '榛子', '巴旦木', '栗子'],
    macroShare: { p: 0.15, c: 0.15, f: 0.7 },
  },
  {
    key: 'dairy',
    name: '奶及制品类',
    grams: 150,
    kw: ['奶', '奶酪', '芝士', '炼乳'],
    macroShare: { p: 0.25, c: 0.35, f: 0.4 },
  },
  {
    key: 'soy',
    name: '大豆类',
    grams: 20,
    kw: ['豆腐', '豆浆', '豆干', '豆皮', '腐竹', '黄豆', '黑豆', '毛豆', '千张', '素鸡', '腐乳', '纳豆', '豆豉'],
    macroShare: { p: 0.4, c: 0.25, f: 0.35 },
  },
  {
    key: 'fish',
    name: '水产品类',
    grams: 90,
    kw: ['鱼', '虾', '蟹', '贝', '蛤', '牡蛎', '生蚝', '鱿鱼', '墨鱼', '海参', '海蜇', '螺', '鳗', '鳝'],
    macroShare: { p: 0.72, c: 0.03, f: 0.25 },
  },
  {
    key: 'meat',
    name: '畜禽肉蛋类',
    grams: 50,
    kw: ['肉', '牛肉', '羊肉', '猪肉', '鸡肉', '鸭肉', '鹅肉', '牛排', '鸡腿', '鸡翅', '鸡胸', '鸭腿', '排骨', '里脊', '牛腩', '培根', '火腿', '香肠', '腊肠', '蛋'],
    macroShare: { p: 0.48, c: 0.02, f: 0.5 },
  },
  {
    key: 'fruit',
    name: '水果类',
    grams: 150,
    kw: ['水果', '苹果', '梨', '桃', '葡萄', '提子', '香蕉', '橙', '橘', '桔', '柚', '柠檬', '芒果', '菠萝', '凤梨', '荔枝', '龙眼', '樱桃', '车厘子', '草莓', '蓝莓', '树莓', '猕猴桃', '奇异果', '火龙果', '哈密瓜', '西瓜', '香瓜', '甜瓜', '木瓜', '石榴', '柿子', '枣', '杏', '李', '梅', '山楂', '榴莲', '椰子', '无花果'],
    macroShare: { p: 0.05, c: 0.92, f: 0.03 },
  },
  {
    key: 'veg',
    name: '蔬菜类',
    grams: 250,
    kw: ['蔬菜', '青菜', '白菜', '菠菜', '生菜', '油麦菜', '芹菜', '韭菜', '西兰花', '花菜', '菜花', '黄瓜', '冬瓜', '南瓜', '苦瓜', '丝瓜', '西葫芦', '茄子', '番茄', '西红柿', '萝卜', '豆角', '四季豆', '豇豆', '豌豆', '青椒', '辣椒', '彩椒', '椒', '洋葱', '葱', '姜', '蒜', '菇', '木耳', '银耳', '海带', '紫菜', '笋', '藕', '豆芽', '空心菜', '上海青', '娃娃菜', '包菜', '卷心菜', '甘蓝', '秋葵', '香菜', '茼蒿', '菜'],
    macroShare: { p: 0.25, c: 0.65, f: 0.1 },
  },
  {
    key: 'staple',
    name: '谷薯杂豆类',
    grams: 25,
    kw: ['饭', '粥', '面', '粉', '米', '麦', '燕麦', '荞麦', '馒头', '饼', '面包', '年糕', '玉米', '薯', '土豆', '山药', '芋', '豆沙', '红豆', '绿豆', '芸豆'],
    macroShare: { p: 0.12, c: 0.82, f: 0.06 },
  },
];

const EXCHANGE_COOKED: ExchangeCategory[] = [
  {
    key: 'staple',
    name: '谷薯杂豆类（薯类、玉米）',
    grams: 125,
    kw: ['土豆', '马铃薯', '红薯', '紫薯', '山药', '芋头', '芋', '玉米'],
    macroShare: { p: 0.1, c: 0.87, f: 0.03 },
  },
  {
    key: 'staple',
    name: '谷薯杂豆类（馒头、面包、饼）',
    grams: 35,
    kw: ['馒头', '花卷', '面包', '烧饼', '烙饼', '煎饼', '油条', '蛋糕', '饼', '包子', '饺子', '馄饨', '汤圆'],
    macroShare: { p: 0.13, c: 0.72, f: 0.15 },
  },
  {
    key: 'staple',
    name: '谷薯杂豆类（熟米饭、面条）',
    grams: 75,
    kw: ['饭', '粥', '面', '粉', '米线', '米粉', '河粉', '粉丝', '凉皮', '肠粉', '年糕'],
    macroShare: { p: 0.1, c: 0.87, f: 0.03 },
  },
];

function hasKw(text: string, kws: string[]): boolean {
  return kws.some((k) => text.includes(k));
}

export interface ExchangeEstimateResult {
  kcal: number;
  p: number;
  c: number;
  f: number;
  parts: Array<{ key: string; name: string; grams: number; kcal: number }>;
}

export function exchangeEstimate(name: string, grams: number): ExchangeEstimateResult | null {
  const text = typeof name === 'string' ? name.trim() : '';
  const g = safeNum(grams, NaN);
  if (!text || !(g > 0 && g <= 5000)) return null;

  let hits: ExchangeCategory[] = [];
  for (const cooked of EXCHANGE_COOKED) {
    if (hasKw(text, cooked.kw)) {
      hits.push(cooked);
      break;
    }
  }
  for (const cat of EXCHANGE_CATEGORIES) {
    if (cat.key === 'staple') {
      if (!hits.length && hasKw(text, cat.kw)) hits.push(cat);
      continue;
    }
    if (hasKw(text, cat.kw)) hits.push(cat);
  }
  if (hits.length > 1) {
    const noOil = hits.filter((h) => h.key !== 'oil');
    if (noOil.length) hits = noOil;
  }
  if (!hits.length) return null;

  const share = g / hits.length;
  let kcal = 0;
  let p = 0;
  let c = 0;
  let f = 0;
  const parts: ExchangeEstimateResult['parts'] = [];

  for (const hit of hits) {
    const k = (share / hit.grams) * EXCHANGE_KCAL;
    kcal += k;
    p += (k * hit.macroShare.p) / 4;
    c += (k * hit.macroShare.c) / 4;
    f += (k * hit.macroShare.f) / 9;
    parts.push({ key: hit.key, name: hit.name, grams: round1(share), kcal: round1(k) });
  }

  return {
    kcal: round1(kcal),
    p: round1(p),
    c: round1(c),
    f: round1(f),
    parts,
  };
}
