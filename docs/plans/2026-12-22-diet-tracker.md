# wahaw — 实施计划

> 实施方式：本会话内自己按任务顺序实现，每个任务先写测试再写实现。

**目标：** 一个免收费、可在手机浏览器使用的网页应用（wahaw）。

**架构：** 纯前端、零依赖、零构建。逻辑层（`core.js`、`store.js`、`chart.js`）与界面层（`app.js`）分开；逻辑层可在 Node 里直接测试，界面层在浏览器预览里验证。所有脚本用经典 `<script>`（不用 ES module），这样双击 `index.html` 也能运行。

**技术栈：** HTML + CSS + 原生 JavaScript；`localStorage` 存数据；Node 自带 `node --test` 跑测试。

**设计文档：** [../2026-12-22-diet-tracker-design.md](../2026-12-22-diet-tracker-design.md)

## 全局约束

- 零依赖：不用任何第三方库、CDN 字体、统计脚本；应用运行时不发任何网络请求
- 存储键：`diet-tracker-v1`；日期一律是本地时区的 `YYYY-MM-DD` 字符串
- 所有用户输入的文本（食物名、自定义食物、导入的备份）在插入 HTML 前必须经过 `esc()` 转义
- 移动端优先，内容最大宽度 480px 居中；适配刘海屏安全区
- 配色沿用参考截图：淡紫到淡粉渐变背景、白色圆角卡片、深蓝主按钮 `#1E2A44`、圆环蓝 `#2E5C9A`
- 界面文字用中文；热量单位写「大卡」
- 目录不是 git 仓库，不做提交

## 审查重点

这些是设计文档没有逐条写、但用户真用起来最容易出问题的地方，每个都归到一个任务里用测试钉住：

1. 本地存储里是损坏或旧版本的 JSON → 应用不能白屏，回退到空数据并提示（任务 2）
2. 导入的备份缺字段或字段是垃圾值 → 拒绝导入并给提示，原有数据不动（任务 1、2）
3. 输入 0、负数、超大数（克数、体重、身高）→ 拒绝或限制，界面不出现 NaN（任务 1、6、7）
4. 某天没有任何记录 / 目标为 0 / 同一天记了两次体重 → 合计显示 0、圆环不除零、体重表一天一条（任务 1、2）
5. 食物名里含 `<`、`&`、引号 → 当文本显示，不当 HTML 执行（任务 5）
6. 跨月、跨年、跨夏令时边界加减日期 → 不差一天（任务 1）

---

### 任务 1：核心逻辑

**文件：**
- 新建：`js/core.js`
- 新建：`tests/core.test.js`

**接口（后续任务依赖，必须照此命名）：**

```js
Core = {
  MEALS: [{ key:'breakfast', name:'早餐', icon:'🍣', share:0.25 }, { key:'lunch', name:'午餐', icon:'🍱', share:0.35 },
          { key:'dinner', name:'晚餐', icon:'🍲', share:0.28 }, { key:'snack', name:'加餐', icon:'🍎', share:0.12 }],
  todayStr() -> 'YYYY-MM-DD',
  addDays(dateStr, n) -> 'YYYY-MM-DD',
  formatDateCN(dateStr) -> '12月22日',
  weekdayCN(dateStr) -> '日'|'一'|…|'六',
  weekOf(dateStr) -> [7 个 dateStr，周日到周六],
  defaultProfile() -> { sex:'female', age:28, height:165, weight:60, targetWeight:55, goalType:'lose',
                        calorieGoal:0, macroGoals:{p:0,c:0,f:0}, setupDone:false },
  createEmptyState() -> { profile, days:{}, weights:[], foods:[], foodUsage:{} },
  calcGoals(profile) -> { calorieGoal, p, c, f },
  scaleNutrients(food, grams) -> { kcal, p, c, f },
  sumItems(items) -> { kcal, p, c, f },
  dayTotals(day) -> { kcal, p, c, f, burned },
  remaining(goal, intake, burned) -> number,
  bmi(heightCm, kg) -> number,
  bmiLabel(bmi) -> '偏瘦'|'正常'|'超重'|'肥胖',
  weightSeries(weights, days, endDate) -> [{ date, kg }]  升序，窗口内每天至多一条,
  weightChange(weights, days, endDate) -> number | null,
  validateBackup(obj) -> { ok:true } | { ok:false, error:'中文提示' },
  esc(str) -> string
}
```

规则：
- `calcGoals`：若 `profile.calorieGoal > 0` 直接用；否则按 Mifflin-St Jeor 算基础代谢 × 1.375，再按 `goalType` 调整（lose ×0.8，maintain ×1，gain ×1.1），取整到 10。若 `macroGoals` 三项都 > 0 直接用；否则按热量 25% 蛋白 / 50% 碳水 / 25% 脂肪换算成克（蛋白、碳水 ÷4，脂肪 ÷9），保留 1 位小数。任何非法输入都不能返回 NaN。
- `scaleNutrients`：按 `food` 每 100 克的 `kcal/p/c/f` 乘 `grams/100`，保留 1 位小数；`grams` 非正数时返回全 0。
- `weightSeries`：窗口是 `[endDate-days+1, endDate]`，同一天多条取最后一条。
- `bmiLabel`：<18.5 偏瘦，<24 正常，<28 超重，否则肥胖。
- `validateBackup`：顶层必须是对象；`profile` 是对象；`days` 是对象、键是合法日期、值里 `meals` 是对象、四个餐次都是数组、每条记录有字符串 `id`、字符串 `name`、数值 `grams/kcal/p/c/f`；`weights` 是数组、每条有合法日期和正数 `kg`；`foods` 是数组、每条有字符串 `id`/`name` 和非负数值营养素；`foodUsage` 是对象且值是数字。不合格返回 `{ok:false, error}`。

**步骤：**
- [ ] 写 `tests/core.test.js`：
  - 日期：`addDays('2026-12-31', 1) === '2027-01-01'`，`addDays('2026-03-01', -1) === '2026-02-28'`，`weekOf('2026-12-22')` 长度为 7 且首项是周日、`weekOf` 跨月时仍连续
  - 目标：60kg/165cm/28 岁女性减脂得到一个 1200–1800 之间的整数；手动 `calorieGoal:1428` 时原样返回；非法身高（0、NaN、字符串）返回默认值而不是 NaN
  - 营养素：`scaleNutrients({kcal:116,p:2.6,c:25.9,f:0.3}, 150)` 得到 `{kcal:174, p:3.9, c:38.9, f:0.5}`（各 1 位小数内）；`grams` 为 0 / -5 / NaN 时全 0
  - 合计：`dayTotals(undefined)` 全 0；`remaining(1428, 864, 0) === 564`；`remaining(1428, 1600, 0) === -172`
  - 体重：`weightSeries` 同一天两条取最后一条、窗口外的不含；`weightChange` 窗口不足两条时为 null
  - BMI：165cm/60kg 为 22.0，标签「正常」；边界 18.5 → 正常，24 → 超重
  - 备份校验：合法备份通过；缺 `days`、某餐不是数组、记录缺 `kcal`、`kg` 是字符串、`days` 键不是日期这五种情况各自返回 `ok:false` 且 error 是非空中文
  - `esc('<a href="x">&')` 不含裸 `<`
- [ ] 运行 `node --test tests/core.test.js`，确认失败
- [ ] 实现 `js/core.js`（UMD：浏览器挂 `window.Core`，Node 走 `module.exports`）
- [ ] 运行测试，确认全部通过

### 任务 2：数据存取

**文件：**
- 新建：`js/store.js`
- 新建：`tests/store.test.js`

**接口：**

```js
Store.create(storage) -> store
  storage 只需 getItem / setItem / removeItem
  store.state                      当前状态（同 Core.createEmptyState 的形状）
  store.corrupted                  load 时发现旧数据损坏则为 true
  store.persistent                 storage 可写则为 true，否则 false（退回内存）
  store.load()
  store.save()
  store.getDay(date) -> { meals:{breakfast:[],lunch:[],dinner:[],snack:[]}, burned:0 }
  store.addEntry(date, meal, { foodId, name, grams, kcal, p, c, f }) -> entry（含生成的 id）
  store.updateEntry(date, meal, entryId, patch)
  store.removeEntry(date, meal, entryId)
  store.setBurned(date, kcal)
  store.setWeight(date, kg)         同一天覆盖
  store.removeWeight(date)
  store.latestWeight(date) -> { date, kg } | null   该日期及之前最近的一条
  store.addCustomFood({ name, kcal, p, c, f, unitName, unitGrams }) -> food
  store.updateCustomFood(id, patch)
  store.removeCustomFood(id)
  store.recordFoodUse(foodId)
  store.updateProfile(patch)
  store.allFoods() -> [内置 + 自定义]
  store.findFood(id) -> food | null
  store.exportJSON() -> string
  store.importJSON(string) -> { ok:true } | { ok:false, error }
  store.clearAll()
```

规则：每次写操作后立刻 `save()`；`importJSON` 先 `validateBackup`，不通过则不动现有数据；`load` 遇到 JSON 解析失败或校验不通过时把 `corrupted` 置 true 并使用空状态（不覆盖原存储，等用户下次保存时才覆盖）；`storage.setItem` 抛异常时 `persistent` 置 false 并继续用内存。

**步骤：**
- [ ] 写 `tests/store.test.js`（用带 `getItem/setItem/removeItem` 的假 storage）：
  - 添加一条早餐记录后 `getDay` 能读到，合计正确；`removeEntry` 后消失
  - 重新 `Store.create(storage).load()` 后数据还在
  - 同一天两次 `setWeight` 只留一条且是后一次的值
  - 损坏的 JSON → `corrupted === true` 且状态为空、storage 里原字符串未被改动
  - `importJSON` 合法备份能恢复；非法备份返回 `ok:false` 且原状态不变
  - `setItem` 抛异常的 storage → `persistent === false`，操作不抛错
  - `allFoods()` 包含内置食物和自定义食物；`removeCustomFood` 后不再包含
- [ ] 运行，确认失败
- [ ] 实现 `js/store.js`（同样 UMD）
- [ ] 运行，确认通过

### 任务 3：内置食物库

**文件：**
- 新建：`js/foods.js`
- 新建：`tests/foods.test.js`

**接口：** `Foods.BUILTIN = [{ id, name, category, kcal, p, c, f, unit:{name, grams} }]`，营养素按每 100 克可食部计；`Foods.CATEGORIES` 是分类名数组。

**步骤：**
- [ ] 写 `tests/foods.test.js`：
  - 条数 ≥ 180，`id` 和 `name` 都唯一
  - 每条：`name` 非空、`category` 在 `CATEGORIES` 里、`kcal/p/c/f` 是有限非负数
  - 营养素自洽：`4p + 4c + 9f` 落在 `kcal` 的 0.7–1.3 倍之间（酒类除外：宏量营养素全为 0 而热量 > 0）——这条用来抓蛋白/碳水/脂肪写反的错
  - 每条有 `unit.name` 和正数 `unit.grams`
  - 必须包含：米饭、鸡蛋、牛奶、鸡胸肉、苹果、西兰花
- [ ] 运行，确认失败
- [ ] 写 `js/foods.js`：约 200 种中国常见食物，分类为 主食 / 蛋奶 / 肉禽 / 水产 / 豆制品 / 蔬菜 / 水果 / 坚果 / 饮料 / 零食 / 菜肴
- [ ] 运行，确认通过

### 任务 4：体重曲线

**文件：**
- 新建：`js/chart.js`
- 新建：`tests/chart.test.js`

**接口：** `Chart.line({ width, height, points:[{date,kg}], target }) -> SVG 字符串`（纯函数）。0 个点返回空状态图形；1 个点画一个圆点；≥2 个点画折线、面积、目标虚线、最高最低标注；文字用 `Core.esc` 处理。

**步骤：**
- [ ] 写 `tests/chart.test.js`：0 点时输出不含 `<path`；1 点时含 `<circle`；3 点时折线 `d` 里有 3 个坐标；`target` 超出数据范围时坐标仍在画布内；点里 `kg` 含 `<` 时输出里没有裸 `<`
- [ ] 运行，确认失败
- [ ] 实现 `js/chart.js`（UMD）
- [ ] 运行，确认通过

### 任务 5：应用骨架与首页

**文件：**
- 新建：`index.html`、`css/style.css`、`js/app.js`

**步骤：**
- [ ] `index.html`：容器、底部四个标签（记录 / 体重 / 食物库 / 设置）、悬浮「+」、弹层容器、提示条；按顺序引入 `core.js`、`foods.js`、`store.js`、`chart.js`、`app.js`
- [ ] `css/style.css`：渐变背景、卡片、圆环、进度条、底部栏、弹层（底部抽屉）、提示条；`max-width: 480px`；安全区内边距
- [ ] `js/app.js` 首页部分：
  - 日期条（左右箭头、「今天」按钮、一周日期条）和参考截图一致
  - 热量卡片：SVG 圆环显示剩余、已摄入、已消耗（点「已消耗」可填当日运动消耗）、三条营养素进度条
  - 体重卡片：当天体重、与上一条的差值、「记录」按钮
  - 四个餐次卡片：图标、名称、「已摄入 / 目标 大卡」、食物明细、「记录」按钮
  - 所有动态文本经 `esc()`
- [ ] 浏览器验证（手机宽度 390×844）：截图对照参考图；无控制台报错；切换日期、点「今天」正常；空数据时各数字为 0 不出现 NaN

### 任务 6：添加 / 编辑饮食与食物库页

**文件：**
- 修改：`js/app.js`、`css/style.css`

**步骤：**
- [ ] 「添加饮食」抽屉：选餐次、搜索框（按名称匹配）、常用置顶、食物列表、「找不到？手动添加」
- [ ] 份量抽屉：食物名、克数输入、常用份量快捷按钮（按食物自带的单位 + 50/100/150/200/250/300 克）、实时热量和营养素、「添加」
- [ ] 编辑抽屉：改克数保存、删除这一条
- [ ] 手动添加：名称、热量、克数，可勾选「同时存入食物库」
- [ ] 食物库页：搜索、按分类浏览、添加自定义食物、编辑 / 删除自定义食物
- [ ] 输入校验：克数 ≤ 0 或非数字时「添加」不可用；名称为空时不可用；热量为负时不可用
- [ ] 浏览器验证：走一遍 搜索「鸡蛋」→ 选 1 个 → 添加到早餐 → 首页早餐合计更新、圆环更新；编辑克数、删除各一次；食物名输入 `<b>饭</b>` 后首页按纯文本显示

### 任务 7：体重页、设置页、首次引导、备份

**文件：**
- 修改：`js/app.js`、`css/style.css`

**步骤：**
- [ ] 体重页：7/30/90 天切换、曲线、当前体重 / 距目标 / 期间变化 / BMI、历史列表（可删）
- [ ] 体重记录抽屉：数字输入、±0.1 按钮、校验（30–300 公斤，保留 1 位小数）
- [ ] 设置页：性别、年龄、身高、当前体重、目标体重、目标类型；热量目标自动 / 手动；三大营养素自动 / 手动；导出备份、导入备份、清空数据（需确认）
- [ ] 首次打开弹出引导（同设置页字段），可「先跳过」
- [ ] 设置页底部注明「内置食物热量为近似值」
- [ ] 浏览器验证：记体重 → 首页和体重页同步；改目标热量 → 首页圆环目标变化；导出后导入到清空的数据里能恢复；导入垃圾文件给出提示且数据不变

### 任务 8：离线与单文件打包、全量回归

**文件：**
- 新建：`manifest.webmanifest`、`sw.js`、`icons/icon.svg`、`scripts/make-icons.js`、`build.js`、`package.json`
- 新建：`tests/build.test.js`

**步骤：**
- [ ] `scripts/make-icons.js` 用 Node 自带 `zlib` 生成 192 和 512 的 PNG 图标（深蓝圆角底 + 白色圆环），输出到 `icons/`
- [ ] `manifest.webmanifest` + `sw.js`（缓存优先，仅在 http/https 下注册）；`index.html` 加 `apple-touch-icon`、`theme-color`
- [ ] `build.js`：把 CSS 和 JS 内联成单个 `dist/index.html`
- [ ] 写 `tests/build.test.js`：打包后的文件不含 `<script src=` 和 `<link rel="stylesheet"`；运行 `node build.js` 后测试通过
- [ ] 跑全部测试 `npm test`
- [ ] 浏览器全量回归（390×844）：四个标签页逐个截图；添加饮食、记体重、切换日期、导出导入各走一遍；检查控制台无报错

## 自查

- 设计文档的每一节都有对应任务：首页（5）、添加饮食（6）、体重（7）、食物库（6）、设置（7）、首次引导（7）、备份（7）、数据模型（1、2）、界面（5）、交付（8）
- 接口命名前后一致：`Core`/`Store`/`Foods`/`Chart` 四个全局对象，任务 2–7 都按任务 1、2 的签名调用
- 审查重点 6 条分别落在任务 1（2、3、4、6）、任务 2（1、2、4）、任务 5（5）
