/* 按菜名推算热量（内嵌的规则智能体，离线、免费）：
   把菜名拆成常见食材（鸡腿 + 饭 → 鸡腿肉 150 克 + 米饭 250 克 + 食用油 8 克），
   按常见一份的克数，用食物库的数值加总。认不出的名字返回 null，由食物交换份估算兜底。
   数值是「常见做法的估算」，不是精确值。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./foods.js'));
  else root.Dishes = factory(root.Foods);
})(typeof self !== 'undefined' ? self : this, function (Foods) {
  'use strict';

  function find(id) {
    for (var i = 0; i < Foods.BUILTIN.length; i++) if (Foods.BUILTIN[i].id === id) return Foods.BUILTIN[i];
    return null;
  }

  function round1(v) {
    return Math.round(v * 10) / 10;
  }

  function num(v) {
    var n = typeof v === 'number' ? v : parseFloat(v);
    return typeof n === 'number' && isFinite(n) ? n : NaN;
  }

  // 菜名里常见的食材：关键词 → 食物库里的条目 + 一份菜里常见的克数
  // 匹配时先试长的关键词（「鸡蛋」先于「鸡」，「嫩豆腐」先于「豆腐」）
  var PARTS = [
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

    // 饮品和调料
    { id: 'milk', grams: 250, kw: ['牛奶'] },
    { id: 'soy_milk', grams: 300, kw: ['豆浆'] },
    { id: 'peanut', grams: 15, kw: ['花生米', '花生'] },
    { id: 'sesame_paste', grams: 15, kw: ['芝麻酱', '麻酱'] },
    { id: 'doubanjiang', grams: 15, kw: ['豆瓣酱'] },
    { id: 'doubanjiang', grams: 20, kw: ['炸酱'] },
    { id: 'soy_sauce', grams: 10, kw: ['酱油', '生抽', '老抽'] },
    { id: 'vinegar', grams: 10, kw: ['醋'] },
  ];

  // 几道常见菜直接给配方（比按关键词拆更准）
  var SPECIALS = [
    { kw: ['肉夹馍'], parts: [['shaobing', 100], ['pork_belly', 60]] },
    { kw: ['番茄炒蛋', '西红柿炒蛋', '番茄炒鸡蛋', '西红柿炒鸡蛋'], parts: [['tomato', 150], ['egg', 100], ['cooking_oil', 10]] },
    { kw: ['蛋炒饭'], parts: [['rice', 250], ['egg', 50], ['cooking_oil', 12]] },
    { kw: ['扬州炒饭'], parts: [['rice', 250], ['egg', 50], ['shrimp_meat', 30], ['ham_sausage', 20], ['cooking_oil', 15]] },
    { kw: ['红烧肉'], parts: [['pork_belly', 150], ['cooking_oil', 10], ['soy_sauce', 10]] },
    { kw: ['酸辣土豆丝'], parts: [['potato', 200], ['hot_pepper', 10], ['cooking_oil', 12], ['vinegar', 8]] },
  ];

  // 关键词表：按长度从长到短排，扫描时先试长的
  var KW = [];
  PARTS.forEach(function (p) {
    p.kw.forEach(function (k) { KW.push({ k: k, id: p.id, grams: p.grams }); });
  });
  KW.sort(function (a, b) { return b.k.length - a.k.length; });

  // 做法的油：炸 > 煎 > 炒类 > 焖炖 > 拌 > 切丝切片（多半是炒菜）> 饭面默认 > 多食材默认
  function oilFor(text, hasStaple, n) {
    var t = text.replace(/炸酱/g, '');
    if (/炸/.test(t)) return 25;
    if (/煎/.test(t)) return 12;
    if (/(红烧|干煸|干锅|回锅|宫保|糖醋|鱼香|水煮|香辣|麻辣|麻婆|爆炒|炒)/.test(text)) return 12;
    if (/(焖|炖|卤|烤|烧)/.test(t)) return 10;
    if (/(拌|凉拌)/.test(text)) return 8;
    if (/(丝|丁|片)$/.test(text)) return 12;
    if (hasStaple) return 8;
    if (n >= 2) return 10;
    return 0;
  }

  // 菜名 → 基础食材 [{ id, grams }]；认不出返回 null
  function baseParts(text) {
    for (var s = 0; s < SPECIALS.length; s++) {
      for (var j = 0; j < SPECIALS[s].kw.length; j++) {
        if (text.indexOf(SPECIALS[s].kw[j]) !== -1) {
          return SPECIALS[s].parts.map(function (p) { return { id: p[0], grams: p[1] }; });
        }
      }
    }
    var t = text.replace(/鱼香/g, ''); // 鱼香不是鱼
    var hits = [];
    var i = 0;
    while (i < t.length) {
      var found = null;
      for (var k = 0; k < KW.length; k++) {
        var w = KW[k];
        if (t.substr(i, w.k.length) === w.k) { found = w; break; }
      }
      if (found) { hits.push(found); i += found.k.length; } else i += 1;
    }
    var seen = {};
    var parts = [];
    hits.forEach(function (h) {
      if (seen[h.id]) return;
      seen[h.id] = true;
      parts.push({ id: h.id, grams: h.grams });
    });
    if (!parts.length) return null;
    var staple = !!(seen.rice || seen.noodles || seen.rice_noodles || seen.rice_cake || seen.mantou || seen.pork_bun || seen.pork_dumpling || seen.youtiao || seen.shaobing);
    var oil = oilFor(text, staple, parts.length);
    if (oil > 0) parts.push({ id: 'cooking_oil', grams: oil });
    return parts;
  }

  // name：菜名；grams：可选，给了就按这个份量缩放（默认一份常见克数）
  // 返回 { parts: [{ name, grams, kcal }], grams, kcal }；认不出或份量不对返回 null
  function estimate(name, grams) {
    var text = typeof name === 'string' ? name.replace(/\s+/g, '') : '';
    if (!text) return null;
    var base = baseParts(text);
    if (!base) return null;
    var total = 0;
    base.forEach(function (p) { total += p.grams; });
    if (!(total > 0)) return null;
    var g = grams === undefined || grams === null ? total : num(grams);
    if (!(g > 0 && g <= 5000)) return null;
    var k = g / total;
    var parts = [];
    var kcal = 0;
    base.forEach(function (p) {
      var f = find(p.id);
      if (!f) return;
      var amount = p.grams * k;
      var energy = f.kcal * amount / 100;
      kcal += energy;
      parts.push({ name: f.name, grams: round1(amount), kcal: round1(energy) });
    });
    if (!parts.length) return null;
    return { parts: parts, grams: round1(g), kcal: round1(kcal) };
  }

  // 规则里引用到的食物 id（测试用来核对都在食物库里）
  function usedFoodIds() {
    var ids = {};
    PARTS.forEach(function (p) { ids[p.id] = true; });
    SPECIALS.forEach(function (s) { s.parts.forEach(function (p) { ids[p[0]] = true; }); });
    ids.cooking_oil = true;
    return Object.keys(ids);
  }

  return {
    estimate: estimate,
    usedFoodIds: usedFoodIds,
  };
});
