import { BUILTIN_FOOD_MAP } from '../data/builtinFoods';
import { round1, safeNum } from './calculator';

interface DishRulePart {
  id: string;
  grams: number;
  kw: string[];
}

const PARTS: DishRulePart[] = [
  // 主食
  { id: 'rice', grams: 250, kw: ['米饭', '盖饭', '盖浇饭', '拌饭', '炒饭', '烩饭', '煲仔饭', '饭'] },
  { id: 'noodles', grams: 250, kw: ['面条', '拉面', '拌面', '汤面', '炒面', '炸酱面', '刀削面', '烩面', '面'] },
  { id: 'rice_noodles', grams: 250, kw: ['米粉', '米线', '河粉', '粉丝', '粉'] },
  { id: 'rice_cake', grams: 200, kw: ['年糕'] },
  { id: 'mantou', grams: 100, kw: ['馒头'] },
  { id: 'pork_bun', grams: 100, kw: ['包子', '肉包', '菜包', '豆沙包'] },
  { id: 'pork_dumpling', grams: 200, kw: ['饺子', '水饺', '蒸饺', '煎饺', '锅贴', '馄饨', '云吞', '抄手', '扁肉', '扁食'] },
  { id: 'youtiao', grams: 60, kw: ['油条'] },
  { id: 'corn', grams: 100, kw: ['玉米'] },
  { id: 'sweet_potato', grams: 150, kw: ['红薯', '地瓜'] },
  { id: 'flour', grams: 60, kw: ['面筋'] },
  { id: 'white_bread', grams: 60, kw: ['吐司', '面包'] },
  // 肉禽蛋
  { id: 'chicken_leg', grams: 150, kw: ['鸡腿', '鸡肉', '鸡'] },
  { id: 'chicken_wing', grams: 100, kw: ['鸡翅', '翅中', '翅根'] },
  { id: 'chicken_breast', grams: 120, kw: ['鸡胸'] },
  { id: 'fried_chicken_leg', grams: 120, kw: ['炸鸡腿', '炸鸡'] },
  { id: 'chicken_nuggets', grams: 100, kw: ['鸡米花', '鸡柳', '鸡块', '鸡排'] },
  { id: 'pork_ribs', grams: 150, kw: ['排骨', '肋排'] },
  { id: 'pork_belly', grams: 120, kw: ['五花肉', '五花'] },
  { id: 'pork_loin', grams: 100, kw: ['里脊', '猪里脊'] },
  { id: 'lean_pork', grams: 100, kw: ['猪肉', '瘦肉', '肉丝', '肉片', '肉末', '肉沫', '肉丁', '肉馅', '肉酱', '肉'] },
  { id: 'lean_beef', grams: 100, kw: ['牛肉', '牛腩', '牛'] },
  { id: 'fatty_beef', grams: 100, kw: ['肥牛'] },
  { id: 'beef_shank', grams: 100, kw: ['牛腱'] },
  { id: 'steak', grams: 150, kw: ['牛排'] },
  { id: 'lamb', grams: 120, kw: ['羊肉', '羊排', '羊'] },
  { id: 'duck', grams: 150, kw: ['鸭腿', '鸭肉', '鸭'] },
  { id: 'goose', grams: 150, kw: ['鹅肉', '鹅'] },
  { id: 'ham_sausage', grams: 50, kw: ['火腿肠', '火腿'] },
  { id: 'bacon', grams: 60, kw: ['培根'] },
  { id: 'luncheon_meat', grams: 80, kw: ['午餐肉'] },
  { id: 'sausage', grams: 80, kw: ['香肠', '腊肠', '烤肠', '腊肉'] },
  { id: 'egg', grams: 50, kw: ['鸡蛋', '鸭蛋', '蛋'] },
  { id: 'century_egg', grams: 50, kw: ['皮蛋'] },
  { id: 'salted_duck_egg', grams: 60, kw: ['咸鸭蛋'] },
  { id: 'quail_egg', grams: 50, kw: ['鹌鹑蛋'] },
  // 水产
  { id: 'grass_carp', grams: 150, kw: ['草鱼', '鱼片', '鱼'] },
  { id: 'salmon', grams: 120, kw: ['三文鱼'] },
  { id: 'sea_bass', grams: 150, kw: ['鲈鱼'] },
  { id: 'hairtail', grams: 150, kw: ['带鱼'] },
  { id: 'crucian_carp', grams: 150, kw: ['鲫鱼'] },
  { id: 'cod', grams: 150, kw: ['鳕鱼'] },
  { id: 'tuna', grams: 80, kw: ['金枪鱼'] },
  { id: 'shrimp_meat', grams: 100, kw: ['虾仁'] },
  { id: 'prawn', grams: 100, kw: ['基围虾', '大虾', '明虾', '虾'] },
  { id: 'crayfish', grams: 200, kw: ['小龙虾'] },
  { id: 'crab', grams: 150, kw: ['螃蟹', '蟹'] },
  { id: 'squid', grams: 100, kw: ['鱿鱼须', '鱿鱼', '墨鱼'] },
  { id: 'clam', grams: 100, kw: ['蛤蜊', '花甲', '贝'] },
  { id: 'oyster', grams: 100, kw: ['生蚝', '牡蛎'] },
  { id: 'sea_cucumber', grams: 100, kw: ['海参'] },
  { id: 'fish_ball', grams: 80, kw: ['鱼丸', '鱼豆腐'] },
  // 豆制品
  { id: 'firm_tofu', grams: 150, kw: ['豆腐'] },
  { id: 'silken_tofu', grams: 150, kw: ['嫩豆腐', '内酯豆腐'] },
  { id: 'dried_tofu', grams: 80, kw: ['豆腐干', '豆干', '香干'] },
  { id: 'tofu_skin', grams: 50, kw: ['豆腐皮', '千张', '豆皮'] },
  { id: 'fuzhu', grams: 40, kw: ['腐竹'] },
  { id: 'fried_tofu', grams: 80, kw: ['油豆腐', '豆泡'] },
  { id: 'edamame', grams: 80, kw: ['毛豆'] },
  { id: 'pea', grams: 60, kw: ['豌豆'] },
  { id: 'red_bean', grams: 30, kw: ['红豆', '豆沙'] },
  { id: 'mung_bean', grams: 30, kw: ['绿豆'] },
  // 蔬菜
  { id: 'tomato', grams: 150, kw: ['番茄', '西红柿'] },
  { id: 'potato', grams: 150, kw: ['土豆', '马铃薯'] },
  { id: 'eggplant', grams: 200, kw: ['茄子'] },
  { id: 'green_pepper', grams: 100, kw: ['青椒', '彩椒', '柿子椒'] },
  { id: 'hot_pepper', grams: 30, kw: ['尖椒', '辣椒', '小米辣'] },
  { id: 'green_bean', grams: 150, kw: ['豆角', '四季豆', '豇豆'] },
  { id: 'broccoli', grams: 150, kw: ['西兰花'] },
  { id: 'spinach', grams: 150, kw: ['菠菜'] },
  { id: 'lettuce', grams: 100, kw: ['生菜'] },
  { id: 'napa', grams: 200, kw: ['大白菜', '白菜', '娃娃菜'] },
  { id: 'napa', grams: 80, kw: ['酸菜'] },
  { id: 'bok_choy', grams: 150, kw: ['青菜', '小白菜', '上海青', '油菜', '菜心'] },
  { id: 'youmaicai', grams: 150, kw: ['油麦菜'] },
  { id: 'water_spinach', grams: 150, kw: ['空心菜'] },
  { id: 'celery', grams: 150, kw: ['芹菜', '西芹'] },
  { id: 'chive', grams: 150, kw: ['韭菜'] },
  { id: 'cucumber', grams: 150, kw: ['黄瓜', '青瓜'] },
  { id: 'carrot', grams: 80, kw: ['胡萝卜'] },
  { id: 'radish', grams: 150, kw: ['白萝卜', '萝卜'] },
  { id: 'onion', grams: 100, kw: ['洋葱'] },
  { id: 'lotus_root', grams: 150, kw: ['莲藕', '藕'] },
  { id: 'bamboo_shoot', grams: 100, kw: ['竹笋', '笋'] },
  { id: 'enoki', grams: 100, kw: ['金针菇'] },
  { id: 'shiitake', grams: 100, kw: ['香菇', '蘑菇', '平菇', '杏鲍菇', '口蘑', '菌菇', '菇'] },
  { id: 'wood_ear', grams: 50, kw: ['木耳'] },
  { id: 'kelp', grams: 100, kw: ['海带'] },
  { id: 'laver', grams: 3, kw: ['紫菜'] },
  { id: 'bean_sprout', grams: 100, kw: ['豆芽'] },
  { id: 'cauliflower', grams: 150, kw: ['花菜', '菜花'] },
  { id: 'cabbage', grams: 150, kw: ['包菜', '卷心菜', '圆白菜', '甘蓝'] },
  { id: 'pumpkin', grams: 150, kw: ['南瓜'] },
  { id: 'winter_melon', grams: 150, kw: ['冬瓜'] },
  { id: 'luffa', grams: 150, kw: ['丝瓜'] },
  { id: 'bitter_melon', grams: 150, kw: ['苦瓜'] },
  { id: 'okra', grams: 100, kw: ['秋葵'] },
  { id: 'garlic_scape', grams: 100, kw: ['蒜薹', '蒜苔'] },
  { id: 'snow_pea', grams: 100, kw: ['荷兰豆'] },
  // 饮品调料
  { id: 'milk', grams: 250, kw: ['牛奶'] },
  { id: 'soy_milk', grams: 300, kw: ['豆浆'] },
  { id: 'peanut', grams: 15, kw: ['花生米', '花生'] },
  { id: 'sesame_paste', grams: 15, kw: ['芝麻酱', '麻酱'] },
  { id: 'doubanjiang', grams: 15, kw: ['豆瓣酱'] },
  { id: 'doubanjiang', grams: 20, kw: ['炸酱'] },
  { id: 'soy_sauce', grams: 10, kw: ['酱油', '生抽', '老抽'] },
  { id: 'vinegar', grams: 10, kw: ['醋'] },
];

const SPECIALS: Array<{ kw: string[]; parts: Array<[string, number]> }> = [
  { kw: ['肉夹馍'], parts: [['shaobing', 100], ['pork_belly', 60]] },
  {
    kw: ['番茄炒蛋', '西红柿炒蛋', '番茄炒鸡蛋', '西红柿炒鸡蛋'],
    parts: [['tomato', 150], ['egg', 100], ['cooking_oil', 10]],
  },
  { kw: ['蛋炒饭'], parts: [['rice', 250], ['egg', 50], ['cooking_oil', 12]] },
  {
    kw: ['扬州炒饭'],
    parts: [['rice', 250], ['egg', 50], ['shrimp_meat', 30], ['ham_sausage', 20], ['cooking_oil', 15]],
  },
  { kw: ['红烧肉'], parts: [['pork_belly', 150], ['cooking_oil', 10], ['soy_sauce', 10]] },
  {
    kw: ['酸辣土豆丝'],
    parts: [['potato', 200], ['hot_pepper', 10], ['cooking_oil', 12], ['vinegar', 8]],
  },
  {
    kw: ['宫保鸡丁'],
    parts: [['chicken_breast', 140], ['peanut', 25], ['cucumber', 60], ['cooking_oil', 15]],
  },
  {
    kw: ['黄焖鸡米饭'],
    parts: [['chicken_leg', 160], ['rice', 250], ['shiitake', 40], ['potato', 60], ['cooking_oil', 12]],
  },
];

const KW = PARTS.flatMap((p) => p.kw.map((k) => ({ k, id: p.id, grams: p.grams }))).sort(
  (a, b) => b.k.length - a.k.length,
);

const STAPLE_IDS = new Set([
  'rice',
  'noodles',
  'rice_noodles',
  'rice_cake',
  'mantou',
  'pork_bun',
  'pork_dumpling',
  'youtiao',
  'shaobing',
]);

export function estimateCookingOilGrams(text: string, hasStaple: boolean, partCount: number): number {
  const t = text.replace(/炸酱/g, '');
  if (/炸/.test(t)) return 25;
  if (/煎/.test(t)) return 12;
  if (/(红烧|干煸|干锅|回锅|宫保|糖醋|鱼香|水煮|香辣|麻辣|麻婆|爆炒|炒)/.test(text)) return 12;
  if (/(焖|炖|卤|烤|烧)/.test(t)) return 10;
  if (/(拌|凉拌)/.test(t)) return 8;
  if (/(丝|丁|片)$/.test(text)) return 12;
  if (hasStaple) return 8;
  if (partCount >= 2) return 10;
  return 0;
}

export interface DishEstimatePart {
  id: string;
  name: string;
  grams: number;
  kcal: number;
  p: number;
  c: number;
  f: number;
}

export interface DishEstimateResult {
  parts: DishEstimatePart[];
  grams: number;
  kcal: number;
  p: number;
  c: number;
  f: number;
}

function baseParts(text: string): Array<{ id: string; grams: number }> | null {
  for (const s of SPECIALS) {
    if (s.kw.some((k) => text.includes(k))) {
      return s.parts.map(([id, grams]) => ({ id, grams }));
    }
  }
  const t = text.replace(/鱼香/g, '');
  const hits: Array<{ id: string; grams: number }> = [];
  let i = 0;
  while (i < t.length) {
    let found: { k: string; id: string; grams: number } | null = null;
    for (const w of KW) {
      if (t.slice(i, i + w.k.length) === w.k) {
        found = w;
        break;
      }
    }
    if (found) {
      hits.push({ id: found.id, grams: found.grams });
      i += found.k.length;
    } else {
      i += 1;
    }
  }

  const seen = new Set<string>();
  const parts: Array<{ id: string; grams: number }> = [];
  for (const h of hits) {
    if (seen.has(h.id)) continue;
    seen.add(h.id);
    parts.push(h);
  }
  if (!parts.length) return null;

  const hasStaple = parts.some((p) => STAPLE_IDS.has(p.id));
  const oil = estimateCookingOilGrams(text, hasStaple, parts.length);
  if (oil > 0) parts.push({ id: 'cooking_oil', grams: oil });
  return parts;
}

export function estimateDish(name: string, grams?: number): DishEstimateResult | null {
  const text = typeof name === 'string' ? name.replace(/\s+/g, '') : '';
  if (!text) return null;
  const base = baseParts(text);
  if (!base) return null;
  const total = base.reduce((sum, p) => sum + p.grams, 0);
  if (!(total > 0)) return null;

  const g = grams === undefined || grams === null ? total : safeNum(grams, NaN);
  if (!(g > 0 && g <= 5000)) return null;

  const k = g / total;
  const parts: DishEstimatePart[] = [];
  let kcal = 0;
  let p = 0;
  let c = 0;
  let f = 0;

  for (const item of base) {
    const food = BUILTIN_FOOD_MAP.get(item.id);
    if (!food) continue;
    const amount = item.grams * k;
    const energy = (food.kcal * amount) / 100;
    const protein = (food.p * amount) / 100;
    const carb = (food.c * amount) / 100;
    const fat = (food.f * amount) / 100;
    kcal += energy;
    p += protein;
    c += carb;
    f += fat;
    parts.push({
      id: food.id,
      name: food.name,
      grams: round1(amount),
      kcal: round1(energy),
      p: round1(protein),
      c: round1(carb),
      f: round1(fat),
    });
  }

  if (!parts.length) return null;
  return {
    parts,
    grams: round1(g),
    kcal: round1(kcal),
    p: round1(p),
    c: round1(c),
    f: round1(f),
  };
}

export function usedDishFoodIds(): string[] {
  const ids = new Set<string>(['cooking_oil']);
  for (const p of PARTS) ids.add(p.id);
  for (const s of SPECIALS) {
    for (const [id] of s.parts) ids.add(id);
  }
  return Array.from(ids);
}
