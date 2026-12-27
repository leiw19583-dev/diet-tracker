import { z } from 'zod';
import type { AiProviderConfig, FoodItem, NutrientSum } from '../types';
import { BUILTIN_FOODS } from '../data/builtinFoods';
import { round1 } from '../nutrition/calculator';
import { createFoodSearchIndex } from '../vision/grounding';
import { AI_PROVIDER_PRESETS, extractJsonObject } from '../vision/providers';
import { extractApiErrorMessage, platformHttpJson } from '../../platform/http';

export type RecipeTool = '不粘锅' | '微波炉' | '空气炸锅' | '电饭煲' | '免开火';
export type RecipeFilter = 'all' | 'quick' | 'no-fire' | 'high-protein' | 'low-kcal';

export interface RecipeIngredientSpec {
  /** 对应 BUILTIN_FOODS 中的标准 ID（用于 100% 确定性精准算热量） */
  foodId?: string;
  /** 展示食材名 */
  name: string;
  /** 1 人标准减脂份克数 */
  grams: number;
  /** 份量白话提示，如 "约1拳 / 2个" */
  unitHint: string;
  /** 是否属于调料/辅助油（不作为冰箱主料扣分项） */
  isCondiment?: boolean;
  /** 找不到内置 ID 时的兜底每 100g 热量 */
  fallbackKcalPer100g?: number;
  fallbackPPer100g?: number;
  fallbackCPer100g?: number;
  fallbackFPer100g?: number;
}

export interface FatLossRecipe {
  id: string;
  name: string;
  subtitle: string;
  cookTimeMin: number;
  tool: RecipeTool;
  difficulty: '零失败' | '超快手';
  mealTags: readonly ('早餐' | '午晚餐' | '夜宵')[];
  ingredients: readonly RecipeIngredientSpec[];
  seasonings: readonly string[];
  steps: readonly string[];
  fatLossTip: string;
  isAiGenerated?: boolean;
  sourceLabel?: string;
}

export interface ComputedRecipeIngredient extends RecipeIngredientSpec {
  scaledGrams: number;
  kcal: number;
  p: number;
  c: number;
  f: number;
  grounded: boolean;
}

export interface ComputedRecipe {
  recipe: FatLossRecipe;
  scale: number;
  ingredients: ComputedRecipeIngredient[];
  totals: NutrientSum;
  totalGrams: number;
  matchedCore: string[];
  missingCore: string[];
  matchRatio: number;
  score: number;
}

/** 冰箱常见快选食材芯片（按蛋白质 / 蔬菜 / 主食清晰分组） */
export const QUICK_FRIDGE_INGREDIENTS: ReadonlyArray<{
  group: string;
  items: readonly string[];
}> = [
  {
    group: '优质蛋白',
    items: ['鸡胸肉', '鸡蛋', '虾仁', '嫩豆腐', '牛肉', '鸡腿肉', '巴沙鱼', '猪瘦肉', '金枪鱼'],
  },
  {
    group: '低卡蔬菜',
    items: ['番茄', '西兰花', '黄瓜', '生菜', '包菜', '金针菇', '菠菜', '青椒', '大白菜', '香菇', '冬瓜'],
  },
  {
    group: '优质主食/乳品',
    items: ['米饭', '燕麦片', '红薯', '土豆', '玉米', '全麦面包', '牛奶', '无糖酸奶', '香蕉'],
  },
] as const;

const INGREDIENT_SYNONYMS: Record<string, string> = {
  西红柿: '番茄',
  圣女果: '番茄',
  鸡胸: '鸡胸肉',
  鸡肉: '鸡胸肉',
  鸡腿: '鸡腿肉',
  琵琶腿: '鸡腿肉',
  蛋: '鸡蛋',
  水煮蛋: '鸡蛋',
  荷包蛋: '鸡蛋',
  豆腐: '嫩豆腐',
  北豆腐: '嫩豆腐',
  南豆腐: '嫩豆腐',
  内酯豆腐: '嫩豆腐',
  冻豆腐: '嫩豆腐',
  大虾: '虾仁',
  基围虾: '虾仁',
  鲜虾: '虾仁',
  龙利鱼: '巴沙鱼',
  鳕鱼: '巴沙鱼',
  鱼柳: '巴沙鱼',
  瘦肉: '猪瘦肉',
  里脊: '猪瘦肉',
  猪里脊: '猪瘦肉',
  牛排: '牛肉',
  牛腱: '牛肉',
  肥牛: '牛肉',
  肥牛卷: '牛肉',
  卷心菜: '包菜',
  圆白菜: '包菜',
  甘蓝: '包菜',
  娃娃菜: '大白菜',
  白菜: '大白菜',
  青菜: '生菜',
  油麦菜: '生菜',
  花菜: '西兰花',
  菜花: '西兰花',
  绿花菜: '西兰花',
  燕麦: '燕麦片',
  即食燕麦: '燕麦片',
  吐司: '全麦面包',
  全麦吐司: '全麦面包',
  面包: '全麦面包',
  地瓜: '红薯',
  番薯: '红薯',
  紫薯: '红薯',
  马铃薯: '土豆',
  白米饭: '米饭',
  糙米: '米饭',
  糙米饭: '米饭',
  酸奶: '无糖酸奶',
  纯牛奶: '牛奶',
  脱脂奶: '牛奶',
  吞拿鱼: '金枪鱼',
  蘑菇: '香菇',
  口蘑: '香菇',
};

export function normalizeIngredientName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return '';
  return INGREDIENT_SYNONYMS[cleaned] ?? cleaned;
}

export function parseFridgeInputText(text: string): string[] {
  const tokens = text
    .split(/[\s,，、;；/+|]+/)
    .map((t) => normalizeIngredientName(t))
    .filter(Boolean);
  return Array.from(new Set(tokens));
}

/**
 * 20 道高频中国懒人减脂餐做法库（每道食材均绑定本地营养库精确核算热量与三大营养素）
 */
export const FAT_LOSS_RECIPES: readonly FatLossRecipe[] = [
  {
    id: 'r_tomato_egg_tofu',
    name: '番茄滑蛋嫩豆腐煲',
    subtitle: '一锅出汁超下饭 · 高蛋白低脂王炸',
    cookTimeMin: 10,
    tool: '不粘锅',
    difficulty: '零失败',
    mealTags: ['午晚餐'],
    ingredients: [
      { foodId: 'tomato', name: '番茄', grams: 180, unitHint: '1 个中等' },
      { foodId: 'egg', name: '鸡蛋', grams: 100, unitHint: '2 个' },
      { foodId: 'silken_tofu', name: '嫩豆腐', grams: 200, unitHint: '半盒' },
      { foodId: 'cooking_oil', name: '食用油', grams: 5, unitHint: '1 小茶匙', isCondiment: true },
    ],
    seasonings: ['生抽 1 勺', '蚝油半勺', '盐少许', '葱花蒜末'],
    steps: [
      '番茄切小块，嫩豆腐切方块，鸡蛋打散加一丢丢盐。',
      '不粘锅刷 5g 油，小火把番茄炒出浓汁（可加半碗温水加速出沙）。',
      '轻轻放入嫩豆腐，加生抽、蚝油小火咕嘟 3 分钟。',
      '转小火沿锅边淋入蛋液，焖 40 秒待蛋液嫩嫩凝固，撒葱花出锅。',
    ],
    fatLossTip: '嫩豆腐+鸡蛋双蛋白组合饱腹感极强，整锅仅约 320 大卡，配半碗杂粮饭就是完美一餐。',
  },
  {
    id: 'r_pepper_chicken_broccoli',
    name: '无油黑椒嫩煎鸡胸配西兰花',
    subtitle: '10 分钟经典减脂餐 · 不柴不腥秘诀',
    cookTimeMin: 10,
    tool: '不粘锅',
    difficulty: '超快手',
    mealTags: ['午晚餐'],
    ingredients: [
      { foodId: 'chicken_breast', name: '鸡胸肉', grams: 160, unitHint: '1 整块' },
      { foodId: 'broccoli', name: '西兰花', grams: 150, unitHint: '约 6 朵' },
      { foodId: 'sweet_potato', name: '红薯', grams: 120, unitHint: '半个中等' },
      { foodId: 'olive_oil', name: '橄榄油', grams: 5, unitHint: '1 小茶匙', isCondiment: true },
    ],
    seasonings: ['黑胡椒碎', '生抽 1 勺', '蒜粉/料酒半勺'],
    steps: [
      '鸡胸肉横片成两薄片（更易熟且不柴），抹生抽、黑胡椒腌 5 分钟。',
      '西兰花和红薯块冷水下锅焯熟/蒸熟（或微波炉高火 4 分钟）。',
      '不粘锅薄刷 5g 油，中火每面煎鸡胸 2 分钟，再加 2 勺水盖盖焖 1 分钟即刻鲜嫩多汁。',
      '切片装盘，与西兰花、红薯一起撒现磨黑胡椒开吃。',
    ],
    fatLossTip: '“煎后焖 1 分钟”是鸡胸肉嫩滑不柴的核心懒人技巧，蛋白质超 40g，控脂期强烈推荐。',
  },
  {
    id: 'r_shrimp_broccoli_egg',
    name: '蒜蓉虾仁西兰花滑蛋',
    subtitle: '低脂高蛋白天花板 · 8 分钟快手出锅',
    cookTimeMin: 8,
    tool: '不粘锅',
    difficulty: '超快手',
    mealTags: ['午晚餐'],
    ingredients: [
      { foodId: 'shrimp_meat', name: '虾仁', grams: 120, unitHint: '约 10–12 只' },
      { foodId: 'broccoli', name: '西兰花', grams: 150, unitHint: '约 6 朵' },
      { foodId: 'egg', name: '鸡蛋', grams: 100, unitHint: '2 个' },
      { foodId: 'cooking_oil', name: '食用油', grams: 6, unitHint: '1 小勺', isCondiment: true },
    ],
    seasonings: ['蒜末', '盐少许', '黑胡椒', '料酒半勺'],
    steps: [
      '虾仁加料酒黑胡椒抓匀；西兰花切小朵沸水焯 90 秒捞出。',
      '不粘锅放 6g 油爆香蒜末，下虾仁炒至卷曲变红。',
      '倒入西兰花翻炒几下，淋入打散的蛋液，小火轻推至嫩滑凝固。',
      '撒少许盐和黑胡椒出锅，清爽不腻。',
    ],
    fatLossTip: '虾仁几乎零脂肪且鲜味足，不用重油重酱就很好吃，碳水极低适合晚餐刷脂。',
  },
  {
    id: 'r_cabbage_egg_riceless',
    name: '包菜鸡蛋无米炒饭',
    subtitle: '懒人晚餐神器 · 吃撑也不超标',
    cookTimeMin: 8,
    tool: '不粘锅',
    difficulty: '零失败',
    mealTags: ['午晚餐', '夜宵'],
    ingredients: [
      { foodId: 'cabbage', name: '包菜', grams: 220, unitHint: '约 1/4 颗' },
      { foodId: 'egg', name: '鸡蛋', grams: 100, unitHint: '2 个' },
      { foodId: 'carrot', name: '胡萝卜', grams: 50, unitHint: '半根', isCondiment: false },
      { foodId: 'cooking_oil', name: '食用油', grams: 6, unitHint: '1 小勺', isCondiment: true },
    ],
    seasonings: ['生抽 1 勺', '蚝油半勺', '黑胡椒'],
    steps: [
      '包菜和胡萝卜尽量切成细碎小丁（口感像炒饭粒的关键）。',
      '不粘锅放 6g 油，先下蛋液快速划散成碎蛋花。',
      '倒入包菜丁与胡萝卜丁大火翻炒 2 分钟至微微软嫩。',
      '沿锅边淋生抽、蚝油翻匀，撒黑胡椒即可开炫。',
    ],
    fatLossTip: '用高纤维包菜丁替代主食，整一大盘不到 270 大卡，夜宵嘴馋时吃毫无负担。',
  },
  {
    id: 'r_microwave_steamed_egg',
    name: '微波炉 5 分钟嫩滑葱花蛋羹',
    subtitle: '宿舍党零厨具 · 免开火零油烟',
    cookTimeMin: 5,
    tool: '微波炉',
    difficulty: '零失败',
    mealTags: ['早餐', '夜宵'],
    ingredients: [
      { foodId: 'egg', name: '鸡蛋', grams: 100, unitHint: '2 个' },
      { foodId: 'shrimp_meat', name: '虾仁', grams: 50, unitHint: '5 只（可省）' },
      { foodId: 'light_soy', name: '生抽', grams: 8, unitHint: '1 勺', isCondiment: true },
    ],
    seasonings: ['温水 160ml', '生抽 1 勺', '香葱少许'],
    steps: [
      '两个鸡蛋打散，加入 1.5 倍温水（约 160ml）搅匀，撇去表面浮沫。',
      '盖上保鲜膜用牙签扎 5–6 个透气小孔。',
      '微波炉中高火（约 600W）叮 3 分钟，放上虾仁再叮 1.5 分钟。',
      '淋 1 勺生抽撒葱花，嫩得像布丁一样！',
    ],
    fatLossTip: '全程一滴油不放，仅约 190 大卡却有 22g 优质蛋白，懒得开火时的完美选择。',
  },
  {
    id: 'r_airfryer_chicken_leg',
    name: '空气炸锅去皮蒜香鸡腿餐',
    subtitle: '丢进炸锅不用看火 · 外焦里嫩超满足',
    cookTimeMin: 18,
    tool: '空气炸锅',
    difficulty: '零失败',
    mealTags: ['午晚餐'],
    ingredients: [
      { foodId: 'chicken_leg', name: '鸡腿肉', grams: 160, unitHint: '去骨去皮 1 只' },
      { foodId: 'broccoli', name: '西兰花', grams: 120, unitHint: '约 5 朵' },
      { foodId: 'corn', name: '玉米', grams: 120, unitHint: '半根' },
    ],
    seasonings: ['蒜末 1 勺', '生抽 1.5 勺', '蚝油半勺', '黑胡椒'],
    steps: [
      '鸡腿去骨去皮（热量直降一半），划几刀用蒜末、生抽、蚝油、黑胡椒抓匀腌 10 分钟。',
      '空气炸锅垫油纸，鸡腿铺平 180°C 烤 10 分钟。',
      '翻面顺手放进玉米段和喷了薄水雾的西兰花，180°C 再烤 6 分钟即可出锅。',
    ],
    fatLossTip: '鸡腿肉去皮后口感比鸡胸更嫩滑，空气炸锅零额外用油，吃出烤肉店满足感。',
  },
  {
    id: 'r_shredded_chicken_cucumber',
    name: '免开火手撕鸡胸拌黄瓜',
    subtitle: '5 分钟清爽解腻 · 夏日减脂凉拌神菜',
    cookTimeMin: 6,
    tool: '免开火',
    difficulty: '零失败',
    mealTags: ['午晚餐', '夜宵'],
    ingredients: [
      { foodId: 'chicken_breast', name: '鸡胸肉', grams: 150, unitHint: '即食/水煮 1 块' },
      { foodId: 'cucumber', name: '黄瓜', grams: 180, unitHint: '1 根' },
      { foodId: 'lettuce', name: '生菜', grams: 80, unitHint: '3–4 片' },
      { foodId: 'light_soy', name: '生抽', grams: 10, unitHint: '1 勺', isCondiment: true },
      { foodId: 'vinegar', name: '陈醋', grams: 10, unitHint: '1 勺', isCondiment: true },
    ],
    seasonings: ['蒜末', '小米辣（可选）', '生抽 1 勺', '陈醋 1 勺', '代糖少许'],
    steps: [
      '熟鸡胸肉（或开袋即食鸡胸）顺纹理撕成细丝，黄瓜拍碎切块，生菜手撕铺底。',
      '调万能低卡凉拌汁：蒜末 + 生抽 1 勺 + 陈醋 1 勺 + 2 勺凉白开 + 少许辣椒面。',
      '淋汁抓匀静置 2 分钟入味即可开吃。',
    ],
    fatLossTip: '整份不到 250 大卡、零烹调油，脆爽开胃又高蛋白，极适合不想洗锅的懒人。',
  },
  {
    id: 'r_ricecooker_mushroom_chicken',
    name: '电饭煲香菇鸡肉懒人焖饭',
    subtitle: '全部丢进电饭煲按煮饭键 · 香到舔碗',
    cookTimeMin: 25,
    tool: '电饭煲',
    difficulty: '零失败',
    mealTags: ['午晚餐'],
    ingredients: [
      { foodId: 'rice', name: '米饭', grams: 160, unitHint: '生米约 75g（熟 1 碗）' },
      { foodId: 'chicken_breast', name: '鸡胸肉', grams: 130, unitHint: '切丁' },
      { foodId: 'shiitake', name: '香菇', grams: 80, unitHint: '4 朵切片' },
      { foodId: 'carrot', name: '胡萝卜', grams: 60, unitHint: '半根切丁' },
      { foodId: 'olive_oil', name: '橄榄油', grams: 5, unitHint: '1 小勺', isCondiment: true },
    ],
    seasonings: ['生抽 1.5 勺', '蚝油 1 勺', '黑胡椒', '盐少许'],
    steps: [
      '鸡肉切丁加生抽、蚝油、黑胡椒和 5g 油抓匀，香菇切片、胡萝卜切丁。',
      '大米洗净放平时煮饭少一丢丢的水，把所有食材平铺在米面上。',
      '按下电饭煲普通煮饭键，跳闸后再焖 5 分钟，开盖拌匀撒葱花即可！',
    ],
    fatLossTip: '真正一锅搞定碳水+蛋白+菌菇蔬菜，只需洗一个内胆，总热量可控在 430 大卡左右。',
  },
  {
    id: 'r_tomato_basa_soup',
    name: '番茄巴沙鱼金针菇酸汤煲',
    subtitle: '酸爽开胃无鱼刺 · 喝汤都不怕胖',
    cookTimeMin: 12,
    tool: '不粘锅',
    difficulty: '零失败',
    mealTags: ['午晚餐'],
    ingredients: [
      { foodId: 'cod', name: '巴沙鱼', grams: 160, unitHint: '1 块鱼柳' },
      { foodId: 'tomato', name: '番茄', grams: 200, unitHint: '1 个大番茄' },
      { foodId: 'enoki', name: '金针菇', grams: 120, unitHint: '1 小把' },
      { foodId: 'cooking_oil', name: '食用油', grams: 5, unitHint: '1 小茶匙', isCondiment: true },
    ],
    seasonings: ['姜片', '生抽 1 勺', '盐少许', '白胡椒'],
    steps: [
      '巴沙鱼解冻切块，用料酒、白胡椒和姜片抓腌 5 分钟去腥。',
      '锅刷 5g 油炒软番茄出红汁，倒入 400ml 清水煮沸。',
      '下金针菇煮 2 分钟，再分散放入鱼块小火煮 3 分钟至变白熟透。',
      '加生抽和盐调味，酸甜鲜香一大锅！',
    ],
    fatLossTip: '巴沙鱼刺少低脂高蛋白，整锅连汤带菜才约 280 大卡，超级暖胃顶饱。',
  },
  {
    id: 'r_pepper_beef_broccoli',
    name: '黑椒西兰花滑炒牛肉',
    subtitle: '增肌减脂双修 · 补铁抗疲劳',
    cookTimeMin: 10,
    tool: '不粘锅',
    difficulty: '超快手',
    mealTags: ['午晚餐'],
    ingredients: [
      { foodId: 'lean_beef', name: '牛肉', grams: 130, unitHint: '1 掌心切片' },
      { foodId: 'broccoli', name: '西兰花', grams: 160, unitHint: '约 6 朵' },
      { foodId: 'rice', name: '米饭', grams: 130, unitHint: '小半碗' },
      { foodId: 'cooking_oil', name: '食用油', grams: 6, unitHint: '1 小勺', isCondiment: true },
    ],
    seasonings: ['生抽 1 勺', '黑胡椒碎', '蒜片', '少许淀粉抓嫩'],
    steps: [
      '牛肉逆纹切薄片，加 1 勺生抽、黑胡椒、1 勺清水抓匀锁水。',
      '西兰花提前沸水焯 90 秒沥干。',
      '锅放 6g 油大火滑炒牛肉 45 秒变色即盛出（避免炒老）。',
      '余油爆香蒜片，下西兰花和牛肉回锅大火颠炒 20 秒出锅，配米饭享用。',
    ],
    fatLossTip: '牛肉富含血红素铁和肌酸，减脂期吃牛肉不易头晕没力气，配定量米饭营养均衡。',
  },
  {
    id: 'r_enoki_beef_napa_pot',
    name: '金针菇大白菜肥牛寿喜轻锅',
    subtitle: '一人食暖呼呼小火锅 · 10 分钟搞定',
    cookTimeMin: 10,
    tool: '不粘锅',
    difficulty: '零失败',
    mealTags: ['午晚餐'],
    ingredients: [
      { foodId: 'lean_beef', name: '牛肉', grams: 120, unitHint: '低脂瘦牛片' },
      { foodId: 'napa', name: '大白菜', grams: 200, unitHint: '4–5 片叶' },
      { foodId: 'enoki', name: '金针菇', grams: 100, unitHint: '1 小把' },
      { foodId: 'silken_tofu', name: '嫩豆腐', grams: 120, unitHint: '1/3 盒' },
    ],
    seasonings: ['生抽 1.5 勺', '味啉/零卡糖少许', '清水 300ml'],
    steps: [
      '大白菜铺锅底，码上金针菇和豆腐块。',
      '倒入 300ml 清水 + 生抽 1.5 勺 + 一点点代糖，中火煮开 5 分钟把菜煮甜。',
      '最上面铺牛肉片，烫 1 分钟变色立刻关火开吃！',
    ],
    fatLossTip: '全程零油水煮微甜咸鲜，把“想吃火锅”的欲望用 300 大卡轻松满足。',
  },
  {
    id: 'r_pepper_pork_rice',
    name: '青椒嫩炒猪瘦肉配米饭',
    subtitle: '地道家常下饭味 · 控油版照样香',
    cookTimeMin: 10,
    tool: '不粘锅',
    difficulty: '超快手',
    mealTags: ['午晚餐'],
    ingredients: [
      { foodId: 'lean_pork', name: '猪瘦肉', grams: 120, unitHint: '里脊切丝' },
      { foodId: 'green_pepper', name: '青椒', grams: 150, unitHint: '2 个切丝' },
      { foodId: 'rice', name: '米饭', grams: 150, unitHint: '1 小碗' },
      { foodId: 'cooking_oil', name: '食用油', grams: 7, unitHint: '1 瓷勺', isCondiment: true },
    ],
    seasonings: ['生抽 1 勺', '蚝油半勺', '蒜片', '少许醋提香'],
    steps: [
      '猪里脊切丝加生抽半勺抓匀；青椒去籽切丝。',
      '先干锅小火把青椒丝煸出虎皮盛出（不用多放油就很香）。',
      '放 7g 油爆香蒜片，大火滑炒肉丝 1 分钟至变白。',
      '倒回青椒丝，加剩余生抽蚝油快炒 30 秒出锅，配米饭刚好一餐。',
    ],
    fatLossTip: '先“干煸青椒”再滑肉丝，比餐馆省下 25g 烹调油（直省 225 大卡）！',
  },
  {
    id: 'r_winter_melon_pork_soup',
    name: '冬瓜滑肉清脂汤',
    subtitle: '消水肿低卡汤品 · 大餐次日轻断食救星',
    cookTimeMin: 12,
    tool: '不粘锅',
    difficulty: '零失败',
    mealTags: ['午晚餐', '夜宵'],
    ingredients: [
      { foodId: 'winter_melon', name: '冬瓜', grams: 250, unitHint: '1 大块切片' },
      { foodId: 'lean_pork', name: '猪瘦肉', grams: 100, unitHint: '薄片' },
      { foodId: 'laver', name: '紫菜', grams: 5, unitHint: '1 小撮', isCondiment: true },
    ],
    seasonings: ['姜丝', '白胡椒粉', '盐少许', '葱花'],
    steps: [
      '瘦肉切薄片加少许盐和白胡椒抓匀；冬瓜去皮切薄片。',
      '锅中放 500ml 清水和姜丝烧开，下冬瓜片中火煮 5 分钟至半透明。',
      '转微沸逐片下入瘦肉煮 2 分钟，撒紫菜和盐调味即可。',
    ],
    fatLossTip: '冬瓜高钾低钠有助于排掉前一天外食积攒的多余水分，整碗仅约 190 大卡。',
  },
  {
    id: 'r_overnight_oats_yogurt',
    name: '免开火隔夜燕麦酸奶杯',
    subtitle: '睡前 3 分钟拌好 · 早上拿了就走',
    cookTimeMin: 3,
    tool: '免开火',
    difficulty: '零失败',
    mealTags: ['早餐'],
    ingredients: [
      { foodId: 'oats', name: '燕麦片', grams: 45, unitHint: '约 2 勺半' },
      { foodId: 'plain_yogurt', name: '无糖酸奶', grams: 150, unitHint: '1 小杯' },
      { foodId: 'milk', name: '牛奶', grams: 100, unitHint: '半盒' },
      { foodId: 'banana', name: '香蕉', grams: 70, unitHint: '半根切片' },
    ],
    seasonings: ['可撒肉桂粉或可可粉增香'],
    steps: [
      '杯子中倒入燕麦片和牛奶拌匀。',
      '铺上无糖酸奶和香蕉片，盖盖放冰箱冷藏过夜（或静置 30 分钟即可吃）。',
      '早上直接带走开吃，丝滑像甜品一样！',
    ],
    fatLossTip: '燕麦 β-葡聚糖搭配酸奶优质蛋白，升糖平稳不犯困，一整个上午都不会饿。',
  },
  {
    id: 'r_banana_oat_pancake',
    name: '3 原料香蕉燕麦鸡蛋松饼',
    subtitle: '解馋甜口减脂早餐 · 不用面粉不用糖',
    cookTimeMin: 8,
    tool: '不粘锅',
    difficulty: '零失败',
    mealTags: ['早餐', '夜宵'],
    ingredients: [
      { foodId: 'banana', name: '香蕉', grams: 90, unitHint: '1 根熟香蕉' },
      { foodId: 'egg', name: '鸡蛋', grams: 100, unitHint: '2 个' },
      { foodId: 'oats', name: '燕麦片', grams: 40, unitHint: '2 勺' },
    ],
    seasonings: ['零糖零油（熟香蕉自带甜味）'],
    steps: [
      '香蕉用勺子压成泥，打入 2 个鸡蛋、加入燕麦片搅拌均匀成糊。',
      '不粘锅全程最小火（无需放油），舀一勺蛋糊摊成小圆饼。',
      '表面冒泡凝固后翻面再煎 1 分钟即可，香甜松软！',
    ],
    fatLossTip: '想吃甜食蛋糕时的完美替代品，天然果糖+全谷物+鸡蛋，解馋还不发胖。',
  },
  {
    id: 'r_tuna_egg_sandwich',
    name: '免开火全麦金枪鱼鸡蛋三明治',
    subtitle: '上班族 5 分钟快手餐 · 口感秒杀便利店',
    cookTimeMin: 5,
    tool: '免开火',
    difficulty: '零失败',
    mealTags: ['早餐', '午晚餐'],
    ingredients: [
      { foodId: 'whole_bread', name: '全麦面包', grams: 80, unitHint: '2 片' },
      { foodId: 'tuna', name: '金枪鱼', grams: 70, unitHint: '水浸半罐' },
      { foodId: 'egg', name: '鸡蛋', grams: 50, unitHint: '水煮 1 个' },
      { foodId: 'lettuce', name: '生菜', grams: 50, unitHint: '2 片' },
      { foodId: 'tomato', name: '番茄', grams: 60, unitHint: '2 厚片' },
    ],
    seasonings: ['黑胡椒', '1 勺无糖酸奶替代沙拉酱'],
    steps: [
      '水浸金枪鱼沥干水分，与压碎的水煮蛋、黑胡椒、1 勺无糖酸奶拌匀成馅。',
      '一片全麦吐司依次铺生菜、番茄片、厚厚金枪鱼蛋馅，再盖上另一片吐司。',
      '保鲜膜包紧对半切开，切面超诱人！',
    ],
    fatLossTip: '用无糖酸奶替代传统沙拉酱立省 120 大卡脂肪，高蛋白饱腹又方便携带。',
  },
  {
    id: 'r_lettuce_egg_chicken_wrap',
    name: '生菜鸡胸鸡蛋轻食卷',
    subtitle: '脆嫩爆汁碳水极低 · 控糖期宝藏晚餐',
    cookTimeMin: 8,
    tool: '不粘锅',
    difficulty: '超快手',
    mealTags: ['午晚餐'],
    ingredients: [
      { foodId: 'lettuce', name: '生菜', grams: 120, unitHint: '4 大片整叶' },
      { foodId: 'chicken_breast', name: '鸡胸肉', grams: 130, unitHint: '熟鸡胸条' },
      { foodId: 'egg', name: '鸡蛋', grams: 50, unitHint: '1 个煎蛋' },
      { foodId: 'cucumber', name: '黄瓜', grams: 80, unitHint: '切长条' },
      { foodId: 'cooking_oil', name: '食用油', grams: 4, unitHint: '刷锅少许', isCondiment: true },
    ],
    seasonings: ['黑胡椒', '少许低脂油醋汁/番茄酱'],
    steps: [
      '生菜洗净擦干水分叠成大片，黄瓜切条。',
      '不粘锅薄刷油煎熟鸡蛋与鸡胸条，撒黑胡椒。',
      '全部码在生菜叶上，像卷春卷一样紧紧卷起对半切开即可！',
    ],
    fatLossTip: '生菜直接当“卷饼皮”，爽脆多汁、碳水不到 10g，晚上吃轻松制造热量缺口。',
  },
  {
    id: 'r_potato_beef_ricecooker',
    name: '电饭煲番茄土豆焖牛肉',
    subtitle: '零厨艺炖出浓郁汤汁 · 饱腹感拉满',
    cookTimeMin: 30,
    tool: '电饭煲',
    difficulty: '零失败',
    mealTags: ['午晚餐'],
    ingredients: [
      { foodId: 'lean_beef', name: '牛肉', grams: 130, unitHint: '切小块' },
      { foodId: 'potato', name: '土豆', grams: 140, unitHint: '1 个小土豆' },
      { foodId: 'tomato', name: '番茄', grams: 180, unitHint: '1 个切块' },
    ],
    seasonings: ['生抽 1.5 勺', '蚝油半勺', '姜片 2 片', '少许盐'],
    steps: [
      '牛肉切小块冷水焯去血沫；土豆和番茄切滚刀块。',
      '全部丢进电饭煲，加生抽、蚝油、姜片和没过一半食材的温水。',
      '按煮饭/焖炖键 25–30 分钟，土豆吸满番茄牛肉汁直接当主食吃！',
    ],
    fatLossTip: '土豆本身就是高钾强饱腹的优质主食，这锅无需再额外配米饭，一碗直接吃饱。',
  },
  {
    id: 'r_spinach_egg_tofu_soup',
    name: '菠菜鸡蛋嫩豆腐快手碗',
    subtitle: '7 分钟清肠补叶酸 · 清淡零负担',
    cookTimeMin: 7,
    tool: '不粘锅',
    difficulty: '零失败',
    mealTags: ['午晚餐', '夜宵'],
    ingredients: [
      { foodId: 'spinach', name: '菠菜', grams: 160, unitHint: '1 小把' },
      { foodId: 'silken_tofu', name: '嫩豆腐', grams: 180, unitHint: '半盒' },
      { foodId: 'egg', name: '鸡蛋', grams: 100, unitHint: '2 个' },
      { foodId: 'cooking_oil', name: '食用油', grams: 4, unitHint: '几滴香油', isCondiment: true },
    ],
    seasonings: ['盐少许', '白胡椒粉', '葱花'],
    steps: [
      '菠菜先沸水烫 30 秒去草酸捞出备用。',
      '锅中加 450ml 清水煮开，放入嫩豆腐块煮 2 分钟。',
      '淋入蛋液打成蛋花，下烫好的菠菜，加盐、白胡椒和几滴香油即成。',
    ],
    fatLossTip: '超级温和养胃的低卡高纤汤碗，整碗不到 290 大卡，适合晚上控卡轻食。',
  },
  {
    id: 'r_microwave_sweetpotato_yogurt',
    name: '微波炉蜜薯酸奶能量碗',
    subtitle: '6 分钟懒人甜品早餐 · 零油高纤',
    cookTimeMin: 6,
    tool: '微波炉',
    difficulty: '零失败',
    mealTags: ['早餐', '夜宵'],
    ingredients: [
      { foodId: 'sweet_potato', name: '红薯', grams: 180, unitHint: '1 个中等' },
      { foodId: 'plain_yogurt', name: '无糖酸奶', grams: 150, unitHint: '1 小杯' },
      { foodId: 'egg', name: '鸡蛋', grams: 50, unitHint: '配 1 个水煮蛋' },
    ],
    seasonings: ['可撒少许燕麦或肉桂粉'],
    steps: [
      '红薯洗净用厨房纸包湿，微波炉高火正反面各叮 3 分钟至筷子能轻松扎透。',
      '中间划开淋上冰冰凉的无糖酸奶，冷热交织像冰激凌烤红薯！',
      '配 1 个水煮蛋补齐蛋白质，懒人幸福感爆棚。',
    ],
    fatLossTip: '红薯富含膳食纤维促进肠道蠕动，加酸奶和鸡蛋补齐蛋白，既解馋又稳稳控卡。',
  },
] as const;

const BUILTIN_BY_ID = new Map<string, FoodItem>(BUILTIN_FOODS.map((f) => [f.id, f]));

/**
 * 确定性热量核算：严格以本地营养库为准，并支持 0.7x / 1.0x / 1.3x 份量实时换算
 */
export function computeRecipeNutrition(
  recipe: FatLossRecipe,
  allFoods: ReadonlyArray<FoodItem>,
  scale = 1,
): {
  ingredients: ComputedRecipeIngredient[];
  totals: NutrientSum;
  totalGrams: number;
} {
  const foodById = new Map<string, FoodItem>(BUILTIN_BY_ID);
  for (const f of allFoods) foodById.set(f.id, f);
  const searchIndex = createFoodSearchIndex(allFoods.length ? allFoods : BUILTIN_FOODS);

  let totalKcal = 0;
  let totalP = 0;
  let totalC = 0;
  let totalF = 0;
  let totalGrams = 0;

  const ingredients: ComputedRecipeIngredient[] = recipe.ingredients.map((ing) => {
    const scaledGrams = Math.max(1, Math.round(ing.grams * scale));
    let matched: FoodItem | undefined = ing.foodId ? foodById.get(ing.foodId) : undefined;
    if (!matched) {
      const hits = searchIndex.search(normalizeIngredientName(ing.name), 3);
      if (hits.length > 0) matched = hits[0];
    }

    const kcal100 = matched ? matched.kcal : (ing.fallbackKcalPer100g ?? 90);
    const p100 = matched ? matched.p : (ing.fallbackPPer100g ?? 4);
    const c100 = matched ? matched.c : (ing.fallbackCPer100g ?? 10);
    const f100 = matched ? matched.f : (ing.fallbackFPer100g ?? 2);

    const factor = scaledGrams / 100;
    const kcal = round1(kcal100 * factor);
    const p = round1(p100 * factor);
    const c = round1(c100 * factor);
    const f = round1(f100 * factor);

    totalKcal += kcal;
    totalP += p;
    totalC += c;
    totalF += f;
    totalGrams += scaledGrams;

    return {
      ...ing,
      scaledGrams,
      kcal,
      p,
      c,
      f,
      grounded: Boolean(matched),
    };
  });

  return {
    ingredients,
    totals: {
      kcal: round1(totalKcal),
      p: round1(totalP),
      c: round1(totalC),
      f: round1(totalF),
    },
    totalGrams,
  };
}

/**
 * 按用户手头现有食材智能匹配并排序推荐减脂餐（100% 离线毫秒出结果）
 */
export function matchFatLossRecipes(params: {
  selectedIngredients: readonly string[];
  allFoods: ReadonlyArray<FoodItem>;
  filter?: RecipeFilter;
  scale?: number;
  extraRecipes?: readonly FatLossRecipe[];
}): ComputedRecipe[] {
  const {
    selectedIngredients,
    allFoods,
    filter = 'all',
    scale = 1,
    extraRecipes = [],
  } = params;

  const normalizedUser = new Set(
    selectedIngredients.map((s) => normalizeIngredientName(s)).filter(Boolean),
  );
  const pool: FatLossRecipe[] = [...extraRecipes, ...FAT_LOSS_RECIPES];

  const computed = pool
    .map((recipe): ComputedRecipe => {
      const { ingredients, totals, totalGrams } = computeRecipeNutrition(recipe, allFoods, scale);
      const coreIngredients = recipe.ingredients.filter((i) => !i.isCondiment);
      const matchedCore: string[] = [];
      const missingCore: string[] = [];

      for (const ing of coreIngredients) {
        const norm = normalizeIngredientName(ing.name);
        const hit =
          normalizedUser.has(norm) ||
          Array.from(normalizedUser).some(
            (u) => norm.includes(u) || u.includes(norm),
          );
        if (hit) matchedCore.push(ing.name);
        else missingCore.push(ing.name);
      }

      const matchRatio =
        coreIngredients.length > 0 ? matchedCore.length / coreIngredients.length : 0;

      // 排序权重：AI 现生成置顶 > 食材全齐优先 > 命中数与覆盖率 > 做起来越快越靠前
      let score = 0;
      if (recipe.isAiGenerated) score += 1000;
      if (normalizedUser.size > 0) {
        score += matchedCore.length * 40 + Math.round(matchRatio * 55);
        if (missingCore.length === 0 && matchedCore.length > 0) score += 35;
      } else {
        // 未选食材时优先推荐最快手的高蛋白经典款
        score += (totals.p >= 25 ? 20 : 0) + Math.max(0, 20 - recipe.cookTimeMin);
      }

      return {
        recipe,
        scale,
        ingredients,
        totals,
        totalGrams,
        matchedCore,
        missingCore,
        matchRatio,
        score,
      };
    })
    .filter((item) => {
      if (item.recipe.isAiGenerated) return true;
      if (filter === 'quick' && item.recipe.cookTimeMin > 10) return false;
      if (filter === 'no-fire' && item.recipe.tool !== '免开火' && item.recipe.tool !== '微波炉') {
        return false;
      }
      if (filter === 'high-protein' && item.totals.p < 24) return false;
      if (filter === 'low-kcal' && item.totals.kcal > 380) return false;
      if (normalizedUser.size > 0 && item.matchedCore.length === 0) return false;
      return true;
    });

  computed.sort((a, b) => b.score - a.score || a.totals.kcal - b.totals.kcal);
  return computed;
}

const AiRecipeSchema = z.object({
  name: z.string().min(2).max(24),
  subtitle: z.string().max(40).catch('冰箱食材定制 · 懒人低卡一锅出'),
  cookTimeMin: z.coerce.number().min(3).max(45).catch(10),
  tool: z.enum(['不粘锅', '微波炉', '空气炸锅', '电饭煲', '免开火']).catch('不粘锅'),
  ingredients: z
    .array(
      z.object({
        name: z.string().min(1).max(20),
        grams: z.coerce.number().min(2).max(600).catch(100),
        unitHint: z.string().max(20).catch('适量'),
        isCondiment: z.boolean().optional().catch(false),
        fallbackKcalPer100g: z.coerce.number().min(0).max(900).catch(100),
        fallbackPPer100g: z.coerce.number().min(0).max(100).catch(6),
        fallbackCPer100g: z.coerce.number().min(0).max(100).catch(10),
        fallbackFPer100g: z.coerce.number().min(0).max(100).catch(2),
      }),
    )
    .min(1)
    .max(10),
  seasonings: z.array(z.string()).max(8).catch(['生抽 1 勺', '黑胡椒', '少许盐']),
  steps: z.array(z.string()).min(2).max(6),
  fatLossTip: z.string().max(90).catch('少油高蛋白，按步骤做轻松控卡。'),
});

export interface AiChefModelInfo {
  providerName: string;
  modelName: string;
  isFree: boolean;
  priceBadge: string;
  explanation: string;
}

/**
 * 透明展示当前「AI 厨神定制」所使用的文本模型与收费说明（让用户明确放心免费使用）
 */
export function describeAiChefModel(config: AiProviderConfig): AiChefModelInfo {
  if (config.provider === 'zhipu') {
    return {
      providerName: '智谱开放平台',
      modelName: 'GLM-4-Flash（备用 GLM-4.5-Flash）',
      isFree: true,
      priceBadge: '免费 · 0 元',
      explanation: '自动调用智谱官方免费文本模型，不消耗账户充值余额，最终热量由本地营养库二次精准核算。',
    };
  }
  if (config.provider === 'siliconflow') {
    return {
      providerName: '硅基流动',
      modelName: 'Qwen2.5-7B-Instruct',
      isFree: true,
      priceBadge: '免费 · 0 元',
      explanation: '自动调用开源免费轻量文本模型，不消耗付费额度，热量由本地营养库二次核算。',
    };
  }
  if (config.provider === 'ollama') {
    return {
      providerName: '本机 Ollama',
      modelName: config.model || 'qwen2.5vl:7b',
      isFree: true,
      priceBadge: '离线永久免费',
      explanation: '完全在你自己的电脑/局域网内运行，零出网、永久 0 费用。',
    };
  }
  if (config.provider === 'gemini') {
    return {
      providerName: 'Google Gemini',
      modelName: config.model || 'gemini-2.5-flash',
      isFree: true,
      priceBadge: '免费层级',
      explanation: '使用 Google AI Studio 免费开发者配额生成做法，热量由本地营养库二次核算。',
    };
  }
  if (config.provider === 'openrouter') {
    const isFree = /:free$/i.test(config.model);
    return {
      providerName: 'OpenRouter',
      modelName: config.model || 'qwen/qwen2.5-vl-72b-instruct:free',
      isFree,
      priceBadge: isFree ? '免费通道' : '按模型计费',
      explanation: isFree
        ? '当前为带 :free 后缀的免费开源路由模型，不扣费。'
        : '当前所选模型可能按量计费，建议在「我的」切回智谱免费模型或带 :free 后缀模型。',
    };
  }
  return {
    providerName: '自定义接口',
    modelName: config.model || '未指定模型',
    isFree: false,
    priceBadge: '自定义计费',
    explanation: '按你自填的接口计费规则执行；推荐在「我的」选用智谱 GLM-4-Flash 免费通道。',
  };
}

/**
 * 可选：使用用户自带的免费 AI API Key，把冰箱任意冷门食材定制成一道懒人减脂餐
 * （生成后依然由 computeRecipeNutrition 对照本地营养库做确定性热量核算！）
 */
export async function generateCustomRecipeWithAi(params: {
  ingredients: readonly string[];
  config: AiProviderConfig;
  remainingKcal?: number;
  fetchImpl?: typeof fetch;
}): Promise<FatLossRecipe> {
  const { ingredients, config, remainingKcal, fetchImpl } = params;
  const preset = AI_PROVIDER_PRESETS.find((p) => p.id === config.provider);
  const baseUrl = (config.baseUrl || preset?.baseUrl || '').trim().replace(/\/+$/, '');
  const cleanKey = config.apiKey.replace(/\s+/g, '');

  // 菜谱生成属于纯文本任务：智谱与硅基流动优先自动走永久免费高速文本模型，绝不占用拥挤的视觉模型或触发付费搜索
  const textModelCandidates: string[] =
    config.provider === 'zhipu'
      ? ['glm-4-flash', 'glm-4.5-flash', config.model || 'glm-4.6v-flash']
      : config.provider === 'siliconflow'
        ? ['Qwen/Qwen2.5-7B-Instruct', config.model || 'Qwen/Qwen2.5-VL-7B-Instruct']
        : [(config.model || preset?.defaultModel || '').trim()];

  const primaryModel = textModelCandidates[0];
  if (!baseUrl || !primaryModel || (preset?.requiresKey !== false && !cleanKey)) {
    throw new Error('请先在「我的」页配置免费的 AI API Key，即可解锁冰箱冷门食材 AI 定制。');
  }

  const budgetHint =
    remainingKcal && remainingKcal > 150
      ? `用户今日剩余热量预算约 ${Math.round(remainingKcal)} 大卡，请将整道菜控制在 ${Math.min(550, Math.round(remainingKcal))} 大卡以内。`
      : '请将整道菜控制在 300–480 大卡以内，高蛋白低脂。';

  const prompt = `你是中国注册营养师兼懒人减脂餐厨师。
用户手头现有食材：${ingredients.join('、')}。
${budgetHint}
请严格只用这些食材（可加常见基础调味料或少量 5g 烹调油），设计 1 道 5–15 分钟内零失败的懒人减脂餐。
仅输出合法纯 JSON 对象，不要任何多余说明：
{
  "name": "菜名（<=16字）",
  "subtitle": "一句话亮点（<=22字）",
  "cookTimeMin": 10,
  "tool": "不粘锅|微波炉|空气炸锅|电饭煲|免开火之一",
  "ingredients": [
    {"name": "标准基础食材名", "grams": 150, "unitHint": "约1块", "isCondiment": false, "fallbackKcalPer100g": 120, "fallbackPPer100g": 20, "fallbackCPer100g": 2, "fallbackFPer100g": 3}
  ],
  "seasonings": ["生抽 1 勺", "黑胡椒"],
  "steps": ["步骤1", "步骤2", "步骤3"],
  "fatLossTip": "一句减脂营养建议（<=55字）"
}`;

  let rawText = '';
  let usedModel = primaryModel;
  if (preset?.isGeminiNative) {
    const res = await platformHttpJson({
      url: `${baseUrl}/models/${encodeURIComponent(primaryModel)}:generateContent?key=${encodeURIComponent(cleanKey)}`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      timeoutMs: 45_000,
      fetchImpl,
      body: {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.4, responseMimeType: 'application/json' },
      },
    });
    if (!res.ok) throw new Error(`定制失败（${extractApiErrorMessage(res)}）`);
    const data = res.data as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    rawText = data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  } else {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (cleanKey) headers.Authorization = `Bearer ${cleanKey}`;

    let lastErrMsg = '定制失败，请稍后重试';
    for (const candidateModel of textModelCandidates) {
      const body: Record<string, unknown> = {
        model: candidateModel,
        temperature: 0.4,
        max_tokens: 1400,
        messages: [{ role: 'user', content: prompt }],
      };
      if (config.provider === 'zhipu' && /(4\.5|4\.6|5\.)/i.test(candidateModel)) {
        body.thinking = { type: 'disabled' };
      }
      const res = await platformHttpJson({
        url: `${baseUrl}/chat/completions`,
        method: 'POST',
        headers,
        timeoutMs: 45_000,
        fetchImpl,
        body,
      });
      if (res.ok) {
        const data = res.data as {
          choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
        };
        const content = data?.choices?.[0]?.message?.content;
        rawText = Array.isArray(content)
          ? content.map((c) => c.text ?? '').join('')
          : (content ?? '');
        usedModel = candidateModel;
        break;
      }
      lastErrMsg = `定制失败（${extractApiErrorMessage(res)}）`;
      if (res.status === 401 || res.status === 403) {
        throw new Error(lastErrMsg);
      }
    }
    if (!rawText.trim()) throw new Error(lastErrMsg);
  }

  const parsed = AiRecipeSchema.parse(extractJsonObject(rawText));
  return {
    id: `ai_recipe_${Date.now()}`,
    name: parsed.name,
    subtitle: parsed.subtitle,
    cookTimeMin: parsed.cookTimeMin,
    tool: parsed.tool,
    difficulty: '超快手',
    mealTags: ['午晚餐'],
    ingredients: parsed.ingredients,
    seasonings: parsed.seasonings,
    steps: parsed.steps,
    fatLossTip: parsed.fatLossTip,
    isAiGenerated: true,
    sourceLabel: `AI 定制 · ${usedModel}`,
  };
}
