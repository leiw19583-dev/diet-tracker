import type { FoodItem } from '../types';
import { BUILTIN_FOODS } from '../data/builtinFoods';
import { platformHttpText } from '../../platform/http';
import { db } from '../../storage/db';
import {
  computeRecipeNutrition,
  normalizeIngredientName,
  type FatLossRecipe,
  type RecipeIngredientSpec,
  type RecipeTool,
} from './fatLossRecipes';

export interface OpenRecipeCatalogItem {
  name: string;
  path: string;
  category: string;
  healthyHint: boolean;
}

const HOWTOCOOK_BASES = [
  'https://fastly.jsdelivr.net/gh/Anduin2017/HowToCook@master/',
  'https://cdn.jsdelivr.net/gh/Anduin2017/HowToCook@master/',
] as const;

const CATALOG_CACHE_KEY = 'howtocook-catalog-v1';
const CATALOG_TTL_MS = 24 * 60 * 60 * 1000;

const CATEGORY_MAP: Record<string, string> = {
  vegetable_dish: '素菜',
  meat_dish: '荤菜',
  aquatic: '水产',
  breakfast: '早餐',
  staple: '主食',
  soup: '汤羹',
  semi_finished: '半成品',
  dessert: '甜点',
  drink: '饮品',
  condiment: '酱料',
};

const HEALTHY_NAME_RE = /蒸|煮|白灼|凉拌|清炒|清炖|番茄|西兰花|鸡胸|虾|鱼|豆腐|菠菜|生菜|黄瓜|冬瓜|蛋羹|沙拉|汤|燕麦|蔬菜/;
const HEAVY_NAME_RE = /炸|拔丝|红烧|回锅|油焖|酥肉|糖醋|东坡|可乐|干煸|辣子|梅菜扣肉/;

let memCatalog: OpenRecipeCatalogItem[] | null = null;

/**
 * 解析 HowToCook（GitHub 开源 Unlicense 公有领域中文菜谱库）README 中的 370+ 菜品目录
 */
export function parseHowToCookCatalog(readmeMarkdown: string): OpenRecipeCatalogItem[] {
  const seen = new Set<string>();
  const items: OpenRecipeCatalogItem[] = [];
  const re = /\[([^\]]+)\]\((dishes\/([^/]+)\/[^)]+\.md)\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(readmeMarkdown)) !== null) {
    const name = m[1].trim();
    const path = m[2].trim();
    const rawCat = m[3].trim();
    if (!name || !path || seen.has(path)) continue;
    if (rawCat === 'condiment' || rawCat === 'drink') continue;
    seen.add(path);
    items.push({
      name,
      path,
      category: CATEGORY_MAP[rawCat] ?? '家常菜',
      healthyHint: HEALTHY_NAME_RE.test(name) && !HEAVY_NAME_RE.test(name),
    });
  }
  return items;
}

/**
 * 联网获取 370+ 开源中文菜谱目录（免 API Key、国内直连、本地缓存 24 小时）
 */
export async function fetchHowToCookCatalog(
  fetchImpl?: typeof fetch,
): Promise<OpenRecipeCatalogItem[]> {
  if (memCatalog && memCatalog.length > 50) return memCatalog;

  try {
    const cached = await db.kv.get(CATALOG_CACHE_KEY);
    if (cached?.value && typeof cached.value === 'object') {
      const val = cached.value as { ts?: number; items?: OpenRecipeCatalogItem[] };
      if (val.ts && Date.now() - val.ts < CATALOG_TTL_MS && Array.isArray(val.items) && val.items.length > 50) {
        memCatalog = val.items;
        return val.items;
      }
    }
  } catch {
    // 忽略本地缓存读取异常
  }

  for (const base of HOWTOCOOK_BASES) {
    try {
      const res = await platformHttpText(`${base}README.md`, 12_000, fetchImpl);
      if (res.ok && res.text.includes('dishes/')) {
        const parsed = parseHowToCookCatalog(res.text);
        if (parsed.length > 50) {
          memCatalog = parsed;
          try {
            await db.kv.put({
              key: CATALOG_CACHE_KEY,
              value: { ts: Date.now(), items: parsed },
            });
          } catch {
            // ignore
          }
          return parsed;
        }
      }
    } catch {
      // 尝试下一个镜像源
    }
  }

  throw new Error('联网菜谱目录加载失败，请检查网络连接后重试。');
}

function expandSearchKeywords(raw: string): string[] {
  const norm = normalizeIngredientName(raw);
  const out = new Set<string>([raw.trim(), norm].filter(Boolean));
  const aliasMap: Record<string, string[]> = {
    番茄: ['番茄', '西红柿'],
    鸡胸肉: ['鸡胸', '鸡肉', '鸡丁', '鸡丝', '鸡'],
    鸡腿肉: ['鸡腿', '鸡肉', '鸡'],
    鸡蛋: ['鸡蛋', '蛋', '滑蛋', '蒸蛋'],
    嫩豆腐: ['豆腐'],
    虾仁: ['虾仁', '虾'],
    巴沙鱼: ['鱼', '巴沙鱼', '鳕鱼', '鲈鱼'],
    牛肉: ['牛肉', '牛腩', '肥牛', '牛'],
    猪瘦肉: ['瘦肉', '肉丝', '里脊', '猪肉', '肉'],
    西兰花: ['西兰花', '花菜'],
    大白菜: ['白菜', '娃娃菜'],
    生菜: ['生菜', '青菜', '油麦菜'],
    包菜: ['包菜', '卷心菜'],
    红薯: ['红薯', '地瓜'],
    米饭: ['米饭', '炒饭', '焖饭', '粥'],
  };
  for (const alias of aliasMap[norm] ?? []) out.add(alias);
  return Array.from(out);
}

/**
 * 根据用户手头食材/菜名检索 370+ 开源菜谱，优先把少油清淡做法排在前面
 */
export function searchHowToCookCatalog(
  catalog: readonly OpenRecipeCatalogItem[],
  tokens: readonly string[],
  limit = 16,
): OpenRecipeCatalogItem[] {
  const groups = tokens.map((t) => expandSearchKeywords(t)).filter((g) => g.length > 0);
  if (groups.length === 0) {
    return catalog.filter((c) => c.healthyHint).slice(0, limit);
  }

  const scored = catalog
    .map((item) => {
      let matchedGroups = 0;
      for (const kwGroup of groups) {
        if (kwGroup.some((kw) => item.name.includes(kw))) {
          matchedGroups += 1;
        }
      }
      if (matchedGroups === 0) return null;
      let score = matchedGroups * 40;
      if (item.healthyHint) score += 18;
      if (HEAVY_NAME_RE.test(item.name)) score -= 12;
      return { item, score };
    })
    .filter((x): x is { item: OpenRecipeCatalogItem; score: number } => x !== null)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((x) => x.item);
}

// 常见中文单位换算为近似克数，供自由文本与 HowToCook 解析使用
const UNIT_GRAMS: Array<{ re: RegExp; grams: number }> = [
  { re: /斤/, grams: 500 },
  { re: /两/, grams: 50 },
  { re: /碗/, grams: 160 },
  { re: /盒|块/, grams: 160 },
  { re: /根|条/, grams: 140 },
  { re: /个|颗|只/, grams: 65 },
  { re: /把|朵|片/, grams: 35 },
  { re: /瓣/, grams: 5 },
  { re: /大勺|汤匙/, grams: 12 },
  { re: /小勺|茶匙|勺|匙/, grams: 8 },
  { re: /杯/, grams: 200 },
];

const IGNORE_INGREDIENT_RE = /^(水|清水|温水|开水|冰水|食盐|盐|白胡椒|黑胡椒|胡椒粉|花椒|八角|桂皮|香叶|葱|姜|蒜|葱花|姜片|蒜末|干辣椒|小米辣|料酒|五香粉|十三香|鸡精|味精|孜然|锅|不粘锅|菜刀|砧板|空气炸锅|微波炉|电饭煲)$/;
const CONDIMENT_NAME_RE = /油|酱|醋|糖|生抽|老抽|蚝油|淀粉|芝麻|沙拉/;

function extractGramsFromLine(line: string, foodName: string): { grams: number; unitHint: string } {
  const gMatch = /(\d+(?:\.\d+)?)\s*(?:g|克|ml|毫升)/i.exec(line);
  if (gMatch) {
    const val = Math.round(Number(gMatch[1]));
    return { grams: Math.max(2, Math.min(800, val)), unitHint: `${val}g` };
  }
  const halfMatch = /半\s*(个|根|块|盒|碗|勺|斤|棵|颗)/.exec(line);
  if (halfMatch) {
    const unit = halfMatch[1];
    const base = UNIT_GRAMS.find((u) => u.re.test(unit))?.grams ?? 100;
    const isEgg = foodName.includes('蛋');
    const g = Math.round((isEgg ? 50 : base) * 0.5);
    return { grams: Math.max(4, g), unitHint: `半${unit}` };
  }
  const countMatch = /(\d+(?:\.\d+)?)\s*(个|颗|只|根|条|块|盒|碗|勺|匙|大勺|小勺|片|把|杯|两|斤)/.exec(line);
  if (countMatch) {
    const num = Number(countMatch[1]);
    const unit = countMatch[2];
    let per = UNIT_GRAMS.find((u) => u.re.test(unit))?.grams ?? 80;
    if (foodName.includes('鸡蛋') && unit === '个') per = 50;
    else if (foodName.includes('番茄') && unit === '个') per = 180;
    else if (foodName.includes('土豆') && unit === '个') per = 150;
    else if (foodName.includes('油') && /勺|匙/.test(unit)) per = 10;
    return {
      grams: Math.max(3, Math.min(800, Math.round(num * per))),
      unitHint: `${num}${unit}`,
    };
  }
  if (CONDIMENT_NAME_RE.test(foodName)) {
    return { grams: 8, unitHint: '约 1 勺' };
  }
  return { grams: 120, unitHint: '约 1 份' };
}

function buildFoodMatcherList(allFoods: ReadonlyArray<FoodItem>): FoodItem[] {
  const map = new Map<string, FoodItem>();
  for (const f of BUILTIN_FOODS) map.set(f.name, f);
  for (const f of allFoods) map.set(f.name, f);
  // 优先匹配更具体的长词（如「鸡胸肉」优先于「肉」，「嫩豆腐」优先于「豆腐」）
  return Array.from(map.values())
    .filter((f) => f.name.length >= 2 && f.category !== '菜肴' && f.category !== '连锁餐饮')
    .sort((a, b) => b.name.length - a.name.length);
}

function matchFoodInLine(line: string, candidates: readonly FoodItem[]): FoodItem | null {
  const cleanLine = line.replace(/西红柿/g, '番茄').replace(/大虾|基围虾/g, '虾仁').replace(/卷心菜|圆白菜/g, '包菜');
  for (const f of candidates) {
    if (cleanLine.includes(f.name)) return f;
  }
  if (cleanLine.includes('豆腐')) return candidates.find((f) => f.id === 'silken_tofu') ?? null;
  if (cleanLine.includes('鸡胸')) return candidates.find((f) => f.id === 'chicken_breast') ?? null;
  if (cleanLine.includes('鸡腿')) return candidates.find((f) => f.id === 'chicken_leg') ?? null;
  if (cleanLine.includes('食用油') || cleanLine.includes('植物油') || cleanLine.includes('热油')) {
    return candidates.find((f) => f.id === 'cooking_oil') ?? null;
  }
  return null;
}

function detectTool(text: string): RecipeTool {
  if (/微波炉/.test(text)) return '微波炉';
  if (/空气炸锅/.test(text)) return '空气炸锅';
  if (/电饭煲|电饭锅/.test(text)) return '电饭煲';
  if (/免开火|凉拌|三明治|沙拉|隔夜/.test(text)) return '免开火';
  return '不粘锅';
}

function detectMinutes(text: string): number {
  const m = /(\d{1,2})\s*(?:分钟|min)/i.exec(text);
  if (m) return Math.max(3, Math.min(45, Number(m[1])));
  return 12;
}

/**
 * 解析 HowToCook 单道菜品 Markdown，并用本地营养库精确算出热量与减脂改造建议
 */
export function parseHowToCookMarkdown(
  name: string,
  markdown: string,
  allFoods: ReadonlyArray<FoodItem>,
): FatLossRecipe {
  const candidates = buildFoodMatcherList(allFoods);

  const calcSec = /##\s*计算([\s\S]*?)(?=\n##\s|$)/.exec(markdown)?.[1] ?? '';
  const ingSec = /##\s*必备原料和工具([\s\S]*?)(?=\n##\s|$)/.exec(markdown)?.[1] ?? '';
  const stepSec = /##\s*操作([\s\S]*?)(?=\n##\s|$)/.exec(markdown)?.[1] ?? '';

  const ingredientLines = (calcSec || ingSec)
    .split('\n')
    .map((l) => l.replace(/^[\s*\-+•\d.]+/, '').trim())
    .filter((l) => l.length >= 2 && !l.startsWith('每份') && !l.startsWith('!['));

  const ingredients: RecipeIngredientSpec[] = [];
  const seasonings: string[] = [];
  const addedFoodIds = new Set<string>();

  for (const line of ingredientLines) {
    const headWord = line.split(/[\s:：(\uff08\d]/)[0]?.trim() ?? '';
    if (IGNORE_INGREDIENT_RE.test(headWord)) {
      seasonings.push(line.slice(0, 24));
      continue;
    }
    const food = matchFoodInLine(line, candidates);
    if (food && !addedFoodIds.has(food.id)) {
      addedFoodIds.add(food.id);
      const { grams, unitHint } = extractGramsFromLine(line, food.name);
      // HowToCook 里部分油炸/滑油菜谱会写 300ml 宽油，减脂场景按实际吸油上限估算并给出减油提示
      const isOil = /油/.test(food.name);
      const effectiveGrams = isOil && grams > 40 ? 20 : grams;
      ingredients.push({
        foodId: food.id,
        name: food.name,
        grams: effectiveGrams,
        unitHint: isOil && grams > 40 ? `原谱宽油(按吸油${effectiveGrams}g计)` : unitHint,
        isCondiment: CONDIMENT_NAME_RE.test(food.name),
      });
    } else if (line.length <= 28) {
      seasonings.push(line);
    }
  }

  // 若未解析出食材，按菜名兜底匹配核心主料
  if (ingredients.length === 0) {
    const fallbackFood = matchFoodInLine(name, candidates);
    if (fallbackFood) {
      ingredients.push({
        foodId: fallbackFood.id,
        name: fallbackFood.name,
        grams: 160,
        unitHint: '约 1 份',
      });
    }
  }

  const steps = stepSec
    .split('\n')
    .map((l) => l.replace(/^\s*[-*\d.、]+\s*/, '').trim())
    .filter((l) => l.length >= 4 && !l.startsWith('!['))
    .slice(0, 8);

  const cleanSteps =
    steps.length >= 2
      ? steps
      : ['准备好上述食材并清洗切块。', '热锅少油，按先难熟后易熟顺序快炒或蒸煮至熟透即可出锅。'];

  const draft: FatLossRecipe = {
    id: `open_htc_${name}`,
    name: name.replace(/的做法$/, ''),
    subtitle: '开源全库实时拉取 · 本地营养库精准算热量',
    cookTimeMin: detectMinutes(markdown),
    tool: detectTool(markdown),
    difficulty: cleanSteps.length <= 4 ? '零失败' : '超快手',
    mealTags: ['午晚餐'],
    ingredients,
    seasonings: seasonings.slice(0, 6),
    steps: cleanSteps,
    fatLossTip: '',
    sourceLabel: '开源全库 · HowToCook',
  };

  const nutrition = computeRecipeNutrition(draft, allFoods, 1);
  const hasHeavyOil = ingredients.some((i) => /油/.test(i.name) && i.grams >= 15);
  const fatLossTip =
    nutrition.totals.kcal > 520 || hasHeavyOil || HEAVY_NAME_RE.test(name)
      ? `按原谱估算约 ${Math.round(nutrition.totals.kcal)} 大卡（偏高油/热量）。减脂期建议把烹调油减至 5–8g、少放糖，或选上方「0.7x 轻食份」食用！`
      : `本道菜已对照本地营养库完成热量核算（约 ${Math.round(nutrition.totals.kcal)} 大卡，蛋白 ${nutrition.totals.p.toFixed(1)}g），适合减脂期日常安排。`;

  return { ...draft, fatLossTip };
}

export async function fetchOpenRecipeDetail(
  item: OpenRecipeCatalogItem,
  allFoods: ReadonlyArray<FoodItem>,
  fetchImpl?: typeof fetch,
): Promise<FatLossRecipe> {
  const encodedPath = item.path
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');

  for (const base of HOWTOCOOK_BASES) {
    try {
      const res = await platformHttpText(`${base}${encodedPath}`, 12_000, fetchImpl);
      if (res.ok && res.text.trim().length > 40) {
        return parseHowToCookMarkdown(item.name, res.text, allFoods);
      }
    } catch {
      // fallback next mirror
    }
  }
  throw new Error(`拉取「${item.name}」做法失败，请检查网络后重试。`);
}

/**
 * 零权限万能剪贴板/助手解析器：
 * 把从小布 / 小V / 小爱 / 豆包 / DeepSeek / 小红书 / 下厨房复制来的任意菜谱正文，
 * 自动拆解出菜名、食材克数、步骤，并对照本地 497+ 营养库确定性算好热量！
 */
export function parseFreeformRecipeText(
  rawText: string,
  allFoods: ReadonlyArray<FoodItem>,
): FatLossRecipe {
  const cleaned = rawText.replace(/\r/g, '').trim();
  if (cleaned.length < 6) {
    throw new Error('请先粘贴包含食材和做法的菜谱内容。');
  }

  const lines = cleaned
    .split('\n')
    .map((l) => l.replace(/^#+\s*/, '').replace(/\*\*/g, '').trim())
    .filter(Boolean);

  // 推断菜名
  let dishName = '自定义减脂餐';
  for (const l of lines.slice(0, 4)) {
    const cleanTitle = l.replace(/^(菜名|名称|推荐菜品|今日推荐)[：:]\s*/, '').replace(/[【】「」《》]/g, '').trim();
    if (cleanTitle.length >= 2 && cleanTitle.length <= 24 && !/^(食材|原料|步骤|做法|热量)/.test(cleanTitle)) {
      dishName = cleanTitle;
      break;
    }
  }

  const candidates = buildFoodMatcherList(allFoods);
  const ingredients: RecipeIngredientSpec[] = [];
  const addedIds = new Set<string>();
  const steps: string[] = [];
  const seasonings: string[] = [];

  for (const line of lines) {
    // 识别明确的步骤行
    if (/^(?:第?[1-9一二三四五六七八][步、.．)）]|步骤\s*\d)/.test(line)) {
      const stepText = line.replace(/^(?:第?[1-9一二三四五六七八][步、.．)）]|步骤\s*\d[：:.、]?)\s*/, '').trim();
      if (stepText.length >= 4) steps.push(stepText);
      continue;
    }

    // 在非长段落中扫描食材与份量
    if (line.length <= 60) {
      const segments = line.split(/[、,，;；]/).map((s) => s.trim()).filter(Boolean);
      for (const seg of segments) {
        const food = matchFoodInLine(seg, candidates);
        if (food && !addedIds.has(food.id)) {
          addedIds.add(food.id);
          const { grams, unitHint } = extractGramsFromLine(seg, food.name);
          ingredients.push({
            foodId: food.id,
            name: food.name,
            grams,
            unitHint,
            isCondiment: CONDIMENT_NAME_RE.test(food.name),
          });
        } else if (/(生抽|蚝油|黑胡椒|陈醋|蒜末|料酒|盐|代糖)/.test(seg) && seg.length <= 16) {
          seasonings.push(seg);
        }
      }
    }
  }

  // 若步骤未带序号，把后半段较长说明行作为步骤
  if (steps.length < 2) {
    for (const l of lines.slice(1)) {
      if (l.length >= 10 && !/^(食材|原料|准备|热量|营养)/.test(l)) {
        steps.push(l);
      }
      if (steps.length >= 5) break;
    }
  }

  if (ingredients.length === 0) {
    // 从全文扫描所有出现过的食材作为兜底
    for (const food of candidates) {
      if (cleaned.includes(food.name) && !addedIds.has(food.id)) {
        addedIds.add(food.id);
        ingredients.push({
          foodId: food.id,
          name: food.name,
          grams: CONDIMENT_NAME_RE.test(food.name) ? 8 : 120,
          unitHint: '文本估算',
          isCondiment: CONDIMENT_NAME_RE.test(food.name),
        });
        if (ingredients.length >= 6) break;
      }
    }
  }

  if (ingredients.length === 0) {
    throw new Error('这段文字里暂未识别出常见食材名，请包含如「鸡胸肉 150g、番茄 1 个、鸡蛋 2 个」等食材。');
  }

  const finalSteps =
    steps.length >= 2
      ? steps.slice(0, 7)
      : ['按上述份量准备好全部食材并清洗切块。', '少油快炒、蒸煮或拌匀熟透后即可享用。'];

  const draft: FatLossRecipe = {
    id: `imported_${Date.now()}`,
    name: dishName,
    subtitle: '外部助手 / 笔记导入 · 已由本地库重算精准热量',
    cookTimeMin: detectMinutes(cleaned),
    tool: detectTool(cleaned),
    difficulty: '超快手',
    mealTags: ['午晚餐'],
    ingredients,
    seasonings: Array.from(new Set(seasonings)).slice(0, 6),
    steps: finalSteps,
    fatLossTip: '',
    isAiGenerated: true,
    sourceLabel: '剪贴板 / 助手导入',
  };

  const nutrition = computeRecipeNutrition(draft, allFoods, 1);
  return {
    ...draft,
    fatLossTip: `已跳过外部估算误差，严格对照本地营养库核算为约 ${Math.round(nutrition.totals.kcal)} 大卡（蛋白质 ${nutrition.totals.p.toFixed(1)}g），可直接一键记入今日餐食！`,
  };
}

export function buildAssistantRecipePrompt(
  ingredients: readonly string[],
  remainingKcal?: number,
): string {
  const ingText = ingredients.length > 0 ? ingredients.join('、') : '鸡胸肉、鸡蛋、番茄';
  const budget =
    remainingKcal && remainingKcal > 150
      ? `总热量尽量控制在 ${Math.min(520, Math.round(remainingKcal))} 大卡以内`
      : '总热量控制在 350–480 大卡以内';
  return `我手头有这些食材：${ingText}。请给我推荐一道 10 分钟内能做好的懒人减脂餐（${budget}，少油高蛋白）。请按以下格式回复：第一行写菜名，下面列出每种食材的克数（例如：鸡蛋 100g、番茄 180g、食用油 5g），再分 1、2、3、4 步写出简单做法。`;
}
