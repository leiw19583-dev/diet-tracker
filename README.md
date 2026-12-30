<div align="center">

<img src="public/icons/icon-192.png" alt="wahaw 微笑鸡蛋图标" width="88" height="88" />

# wahaw

**免费、离线优先、默认紫韵手绘手账风、自带防幻觉 AI 拍照估热量与女生专属科学护航的跨端减脂客户端**

默认紫韵手绘主题 · AI 视觉拆解 × 本地营养库确定性核验 · 生理期智能护航 + 四维身材围度 · 小红书 3:4 打卡海报 · 免费 AI 厨神 · 1:1 跟手伴侣抽屉

[![License: MIT](https://img.shields.io/badge/License-MIT-7C5CBF.svg)](LICENSE)
[![Latest Release](https://img.shields.io/github/v/release/leiw19583-dev/wahaw?label=Release&color=D47198)](https://github.com/leiw19583-dev/wahaw/releases/latest)
[![CI](https://github.com/leiw19583-dev/wahaw/actions/workflows/ci.yml/badge.svg)](https://github.com/leiw19583-dev/wahaw/actions/workflows/ci.yml)
[![Android](https://img.shields.io/badge/Android-7.0%2B%20%28API%2024%E2%80%9335%29-2F855A?logo=android&logoColor=white)](android/app/build.gradle)
[![Stack](https://img.shields.io/badge/Stack-React%2019%20%2B%20Capacitor%207-7C5CBF)](#技术架构)
[![Local-First](https://img.shields.io/badge/Data-100%25%20Local--First-F59E0B)](#隐私与数据来源说明)

[下载最新 Android APK (v2.2.1)](https://github.com/leiw19583-dev/wahaw/releases/latest) · [真机实拍展示](#真机实拍展示) · [核心亮点](#为什么选择-wahaw) · [零基础保姆级教程](#1-分钟零费用保姆级上手指南新手必看) · [本地开发](#本地开发与打包)

</div>

---

## 真机实拍展示

> 以下全部为 **Android 15 实机截图**（默认展示全新 **「紫韵手绘」** 淡紫手账主题，应用内同时提供 **奶油浅色** 与 **深曜石暗色** 随时切换）。

### 核心工作流：今日看板 · AI 拍照拆解 · 油量与克数微调

| 今日轻盈看板（对称 4+1 底栏） | AI 拍照拆解与本地库 100% 核验 | 烹调油量三档校正 + 克数实时滑块 |
| :---: | :---: | :---: |
| <img src="docs/screenshots/01-today-sketch.webp" alt="今日主屏" width="250" /> | <img src="docs/screenshots/02-ai-photo-breakdown.webp" alt="AI拍照拆解热量" width="250" /> | <img src="docs/screenshots/03-ai-photo-sliders.webp" alt="油量校正与克数滑块" width="250" /> |
| 240° 仪表盘热量环、微笑鸡蛋情绪反馈、饮水/体重快记；左上角实时展示伴侣情绪头像，右滑即可 1:1 跟手拉出伴侣抽屉。 | 结合餐具参照物估算食材克数区间（诚实展示上下限），全部营养素强制由本地 497+ 营养库确定性重算，拒绝大模型胡编热量。 | 针对中餐最大误差源提供「少油 / 正常 / 偏油」一键校正，支持逐项拖动滑块微调份量或手动补录配菜。 |

### 伴侣养成 · 免费 AI 厨神定制 · 科学代谢趋势

| 1:1 跟手左侧 84% 元气伴侣抽屉 | 懒人减脂餐定制（免费 GLM-4-Flash） | 分步做法教学 + 份量倍率重算 |
| :---: | :---: | :---: |
| <img src="docs/screenshots/04-companion-drawer.webp" alt="左侧伴侣抽屉" width="250" /> | <img src="docs/screenshots/05-recipes-studio.webp" alt="懒人减脂餐定制台" width="250" /> | <img src="docs/screenshots/06-recipes-detail.webp" alt="减脂餐分步教学与精准热量" width="250" /> |
| 仅在今日主屏右滑跟手拉出，右侧露出 16% 变暗主屏；支持治愈成长 / 铁血奖惩双模式，超标变圆滚滚并派发运动赎罪任务！ | 选好冰箱现有食材一键免费生成专属减脂餐；透明标注官方免费模型 0 扣费，同时支持零权限粘贴小布/豆包/小红书菜谱算热量。 | 支持 `0.7x 轻食 / 1.0x 标准 / 1.3x 饱腹` 实时重算克数与蛋碳脂，步骤可边做边打勾，做好一键记入今日餐次。 |

### 科学趋势与透明零费用配置

| EWMA 平滑体重曲线（防误触滚动） | 动态代谢 TDEE 反推 + 7 日柱图 | 智谱免费引导 + 财务总览一键核对 |
| :---: | :---: | :---: |
| <img src="docs/screenshots/07-trends-ewma.webp" alt="EWMA体重平滑曲线" width="250" /> | <img src="docs/screenshots/08-trends-tdee.webp" alt="动态TDEE代谢反推" width="250" /> | <img src="docs/screenshots/09-settings-finance.webp" alt="免费API引导与财务总览" width="250" /> |
| 自动过滤单日水分/盐分波动焦虑；采用 `touch-pan-y` 方向判别，上下滑动页面丝滑流畅、轻点才查看对应日期。 | 连续记录 7 天饮食与 5 次体重后，本地按能量守恒反推你的真实日消耗，比静态公式更贴合个人代谢。 | 内置 3 步实名与密钥引导，一键直达智谱「API 密钥页」与「财务总览」，随时核对免费模型 0 扣费账单。 |

---

## 原创动漫伴侣图鉴（100% 原创零侵权）

延展 wahaw 微笑鸡蛋视觉基因，内置 **「蛋宝」** 与 **「阿柴」** 两套原创日系 Q 版动漫伴侣与 8 张高清多形态动态立绘（512px WebP 全套仅占 131 KB，完全离线加载、零商业角色 SDK 依赖）：

| 角色 | 日常元气 | 高阶闪耀进化 | 铁血超标软惩罚 | 运动赎罪翻盘 |
| :---: | :---: | :---: | :---: | :---: |
| **蛋宝**<br/><sub>元气微笑蛋精灵</sub> | <img src="src/assets/companion/egg_happy.webp" alt="蛋宝日常" width="110" /> | <img src="src/assets/companion/egg_evolved.webp" alt="蛋宝进化" width="110" /> | <img src="src/assets/companion/egg_chubby.webp" alt="蛋宝超标" width="110" /> | <img src="src/assets/companion/egg_workout.webp" alt="蛋宝运动" width="110" /> |
| **阿柴**<br/><sub>Q版健身小柴搭子</sub> | <img src="src/assets/companion/shiba_happy.webp" alt="阿柴日常" width="110" /> | <img src="src/assets/companion/shiba_evolved.webp" alt="阿柴进化" width="110" /> | <img src="src/assets/companion/shiba_chubby.webp" alt="阿柴超标" width="110" /> | <img src="src/assets/companion/shiba_workout.webp" alt="阿柴运动" width="110" /> |

- **治愈成长 · 不罚**：完成每日 4 项联动任务（饮食打卡、守住预算、优质蛋白、饮水/运动/称重）自动升级，Lv.1–Lv.5 五阶进化并解锁徽章，偶尔超标温和鼓励不处罚。
- **铁血自律 · 奖惩**：今日净热量超标即变身圆滚滚委屈形态、扣减元气盾并暂时封印最高徽章；只需完成自动换算的 **「运动赎罪翻盘任务」**（快走 / 慢跑 / 跳绳一键记消耗），抵消超标后当场解除封印并额外奖励 `+30` 翻盘经验！

---

## 为什么选择 wahaw？

市面上大多数减肥 App 要么满屏会员弹窗和云端强制登录，要么直接让大模型“拍脑袋报一个离谱总热量”。`wahaw v2.0` 从第一天起就按**「永久免费 + 本地隐私 + 防幻觉精准 + 情绪陪伴」**重新设计：

| 对比维度 | 传统商业减肥 App | 纯大模型拍图小程序 | **wahaw v2.0** |
| :--- | :--- | :--- | :--- |
| **费用与账号** | 强制手机号登录、AI 拍照/趋势开会员 | 按次收费或限次订阅 | **完全免费开源、零强制账号、精选 2 家国内直连免费平台 + 纯小白保姆级图文教程** |
| **拍照估热量原理** | 黑盒识别或纯手动搜表 | 大模型直接手算总卡路里（极易瞎编） | **端云防幻觉 Grounding + 拍照/厨神双前置模型可用性审核**（不可用自动跳配置页） |
| **中餐用油误差** | 经常忽略炒菜隐形油 | 难以可控调节 | **少油 / 正常 / 重油三档一键校正 + 每项克数实时滑块** |
| **懒人吃什么** | 固定模板食谱、食材对不上冰箱 | 纯聊天文字、还要自己手算热量 | **按手头现有食材免费 `GLM-4-Flash` 定制 + 本地库精准算热量 + 一键入账** |
| **女生专属科学护航** | 单一冰冷体重秤制造焦虑 | 无生理周期与围度追踪 | **生理期智能护航（经期水肿参考带 + 减脂黄金周）+ 四维身材围度与腰臀比 WHR** |
| **情绪陪伴与分享** | 枯燥数字表单，两周弃坑率极高 | 无养成陪伴与高颜值打卡图 | **1:1 跟手左侧伴侣抽屉 + 一键离线生成小红书 3:4 手账风打卡海报（隐私体重一键隐藏）** |
| **数据归属与迁移** | 锁死在云端服务器 | 换号即丢失 | **100% 本地 IndexedDB**，支持 **`.wahaw.zip` 含照片整包备份** 与 v1.x 无损迁移 |

---

## 五大核心技术亮点

### 1. Vision-to-Nutrition Grounding 防幻觉架构
```mermaid
flowchart LR
    A["拍餐盘照片\n(本地压缩 768px + 防重哈希)"] --> B["免费 VLM 视觉模型\n(深度思考 / 极速双模式)"]
    B --> C["结构化 JSON 拆解\n食材名 · 克数区间 · 烹调油档"]
    C --> D["本地确定性校验引擎\n289 基础库 + 208 连锁库 + 交换份"]
    D --> E["诚实热量区间 + 实时滑块\n+ 少油/正常/重油校正"]
    E --> F["一键记入今日餐食\n同步触发伴侣成长任务"]
```
- **深度思考 / 极速双模式**：默认开启「深度思考 · 更准」（120 秒超时、4096 tokens、实时读秒、可折叠查看 `reasoning_content` 推理过程），也可随时切换「极速直出 · 更快」。
- **多模型自动容灾与原生 HTTP 穿透**：在 Android 端自动通过 `CapacitorHttp` 原生直连（彻底绕开 WebView 跨域 CORS 拦截）；主免费模型遇 `429` 限流时自动切至同平台备用免费视觉模型，**绝不偷偷扣付费额度**；多平台 API Key 严格按平台隔离存储，自动检测误填格式。

### 2. 透明零费用「懒人减脂餐定制台」+ 纯小白保姆级引导
- 精选 **智谱开放平台** 与 **硅基流动 SiliconFlow** 两家国内直连免费平台，应用内自带 **「零基础保姆级 API Key 图文教程」**（含手机端菜单滑找实名认证、蓝色新建按钮、表格左滑避坑 API Key ID 的红框示意对照与 FAQ）。
- **拍照识热量** 与 **免费 AI 厨神** 均内置前置模型可用性审核：进入即检测并清晰展示当前生效模型与延迟，无可用 Key 时自动拦截并引导至 API Key 配置区。
- 选好冰箱现有食材即可调用官方永久免费高速文本模型（智谱 **`GLM-4-Flash`**、硅基流动 **`Qwen2.5-7B-Instruct`**），并支持零权限粘贴小布/豆包/小红书菜谱自动核算热量。

### 3. 女生专属科学护航 + 小红书 3:4 手账打卡海报（v2.1 新增）
- **🌸 生理期智能护航**：全本地私密记录经期开始日与周期参数，自动识别「经期暖护期 / 卵泡减脂黄金周 / 排卵活力期 / 黄体抗水肿期」，在 EWMA 体重曲线上叠加 **粉色经期水肿参考带**，让女生直观区分水分波动与真实减脂。
- **📏 四维身材围度追踪**：记录腰围、臀围、大腿围、手臂围变化量与 **腰臀比（WHR）** 曲线，打破“单一体重秤焦虑”。
- **✨ 小红书手账风 3:4 高清打卡海报**：纯前端离线 Canvas 渲染 `1080×1440` 竖版高清图，提供 **紫韵手账 / 奶油胶片 / 极简杂志** 三套风格，汇集热量环、营养素、伴侣立绘与真实餐食拍立得照片，默认一键隐藏具体体重与经期隐私标签，支持直接保存或系统分享。

### 4. 默认「紫韵手绘」主题 + 原生级 Android 15 防遮挡与手势打磨
- **默认采用「紫韵手绘（淡紫手账钢笔描边风）」**作为开屏与全局主色，并保留 **奶油浅色**、**深曜石暗色** 与 **跟随系统** 随时切换。
- **Android 15 Edge-to-Edge 安全区 + 软键盘自动上翻防遮挡**：在 [MainActivity.java](android/app/src/main/java/com/wahaw/client/MainActivity.java) 通过 `WindowInsetsCompat` 同时处理状态栏/挖孔/手势条与软键盘 `Type.ime()`，弹出输入法时自动收缩 WebView、隐藏底部导航并平滑将输入框滚至可视区中央；数字输入支持自由清空与改写第一位数字。
- **原生返回键逐层拦截 & 防误触**：通过 `OnBackPressedCallback` 与前端统一返回栈协同，边缘侧滑返回按 **弹窗 → 左侧伴侣抽屉 → 返回今日主屏** 逐层收起；仅今日主屏支持中段右滑 1:1 跟手拉出左侧 84% 伴侣抽屉；体重趋势图采用 `touch-pan-y` 方向判别，纵向滑动零卡顿。
- 样式基于 Tailwind CSS 3.4 + RGB 通道 CSS 变量编译，零 `oklch()` / `@layer` / `color-mix()` 依赖，实测通吃 **Android 12（WebView 91）至 Android 15（WebView 157）**。

### 5. 应用内直连更新（多通道 + SHA-256 强制校验）与 Local-First 整包备份
- **应用内一键检查与覆盖升级**（「我的 → 关于 wahaw」）：启动时静默检测 GitHub 最新版本，提供 **自动 / 国内加速 / GitHub 直连** 三通道切换（直连超时自动回退国内开源加速镜像），下载后 **强制校验 SHA-256 完整性** 再调起 Android 原生安装器，覆盖安装完整保留本地数据。
- **EWMA 指数移动平均趋势线**（叠加经期水肿参考带）+ **MacroFactor 同源能量守恒动态 TDEE 反推** + **四维身材围度与腰臀比 WHR**。
- 基于 **Dexie.js v4** 本地存储，支持 `.wahaw.zip`（含高清餐食原图、生理期护航记录与身材围度）完整导出导入，100% 无损兼容旧版 `wahaw v1.x` JSON 备份。

---

## 1 分钟零费用保姆级上手指南（新手必看）

> **完全离线也能用**：不填任何 API Key，依然支持本地 497+ 食物搜索、包装条码扫码、离线菜名推算、伴侣养成、体重趋势与小布/小红书粘贴算热量。

如需开启 **AI 拍照估热量 + 免费 AI 厨神定制**，推荐 **智谱开放平台**（国内直连，拍照用 `GLM-4.6V-Flash`、做减脂餐用 `GLM-4-Flash`，官方免费模型 **0 扣费、不用充值**），按下面 4 步操作即可：

1. **注册并完成个人实名认证（免费、必做）**
   - 打开 [智谱开放平台 bigmodel.cn](https://bigmodel.cn/) 注册登录 → 点击页面右上角 **三条横线「≡」菜单** → **把菜单往下滑动** 找到 **「个人中心 → 实名认证」** 完成个人实名认证（0 元免费，无需充值）。
   - *说明：未完成实名认证时，平台会禁用所有 API Key 调用。*
2. **新建一把专属 API Key**
   - 直接打开 [智谱「标准 API key」管理页](https://bigmodel.cn/usercenter/proj-mgmt/apikeys)（不需要去模型广场找模型，全平台所有模型共用同一把 Key）。
   - 点击页面右上角蓝色按钮 **`+ 新建API Key`** → 名称填 **`wahaw`** → 点击确认创建。
3. **正确复制并妥善保存完整 API Key（⚠️ 新手最容易踩的坑！）**
   - 手机浏览器打开列表页时，屏幕默认只显示 **`名称`** 和 **`API Key ID`** 两列——**千万不要把 `API Key ID` 当成密钥复制！**
   - 请把列表表格**向左滑动**，找到最右侧的 **`复制`** 按钮（或直接复制创建成功弹窗里的完整密钥），并顺手保存到备忘录留底。
   - **自查技巧**：正确的智谱 API Key 中间**一定带有一个英文小数点 `.`**（形如 `32位字符.16位密钥`）；如果误粘了不含小数点的 `API Key ID`，App 内也会自动红字提醒你。
4. **粘贴回 App 一键探测开拍**
   - 打开 `wahaw` → 底部「我的」→ 点击 **「📖 零基础保姆级图文教程」** 可随时查看带红框标注的 4 步示意图与常见问题解答；
   - 粘贴刚刚复制的完整 API Key → 点击 **「一键自动探测免费模型」**，提示绿色连接成功即可同时解锁 **拍照识热量** 与 **免费 AI 厨神**（两者进入时都会先自动检测模型可用性并展示模型名，不可用时自动引导跳回本页）。
   - 随时可点设置页中的 **[智谱财务总览](https://bigmodel.cn/finance-center/finance/overview)** 核对余额与账单，确认免费模型 0 扣费。

*(应用内精选 **智谱开放平台** 与 **硅基流动 SiliconFlow** 两家国内直连免费平台，清爽零杂乱，开箱即用。)*

---

## 技术架构

- **前端核心**：React 19 · TypeScript (Strict) · Vite 6 · Tailwind CSS 3.4 · Motion (`motion/react`) · Lucide Icons
- **数据与算法**：Dexie.js v4 (IndexedDB) · Zustand v5 · Zod · MiniSearch · fflate · `@zxing/browser` · Canvas 2D 离线海报渲染
- **原生客户端**：Capacitor 7（Android 原生 `CapacitorHttp` / 相机 / 文件系统 / 触觉反馈 / 分享 / Android 15 IME 软键盘自动缩放与返回键拦截）
- **工程与发版**：Vitest (46 项单元与集成测试) · Testing Library · fake-indexeddb · GitHub Actions 自动测试、生成 `wahaw-update.json` / `.sha256` 清单与云端 APK 发版

```text
src/
├── domain/
│   ├── companion/     # 双角色 / 双模式成长引擎、软惩罚与运动赎罪状态机
│   ├── data/          # 289 基础食材 + 9 大连锁 208 条菜品库
│   ├── lookup/        # 条码直查与 Open Food Facts 相关性过滤
│   ├── nutrition/     # BMR/TDEE、数字草稿规范化、营养汇总与离线菜名推算
│   ├── poster/        # 小红书 3:4 竖版手账打卡海报 Canvas 离线高清渲染引擎
│   ├── recipes/       # 懒人减脂餐核算、免费 AI 厨神前置审核与剪贴板解析器
│   ├── science/       # EWMA 体重平滑曲线 + 动态 TDEE 反推算法
│   ├── update/        # 应用内版本检测、三通道回退镜像与 SHA-256 清单解析
│   ├── vision/        # 双平台免费 VLM 路由容灾、前置可用性检测与 Grounding 核验
│   └── wellness/      # 女生生理期智能护航状态机 + 四维身材围度与腰臀比 WHR
├── features/          # 今日看板 / 懒人减脂餐 / 科学趋势 / 伴侣抽屉 / 拍照 / 海报 / 围度与周期 / 设置、教程与更新
├── platform/          # Android 原生 HTTP、相机、APK 更新安装器、触觉反馈、文件分享与全局返回栈
└── storage/           # Dexie v4 本地数据库、.wahaw.zip 整包备份与 v1.x 无损迁移
```

---

## 本地开发与打包

```bash
# 1. 安装依赖（Node.js 20+）
npm install

# 2. 启动本地开发预览
npm run dev

# 3. 类型检查与全量自动化测试
npm run typecheck
npm test

# 4. 生产构建
npm run build
```

### Android APK 打包

- **云端自动构建（推荐）**：推送代码并打 Tag（如 `git tag v2.2.1 && git push origin v2.2.1`），[release-android.yml](.github/workflows/release-android.yml) 会自动在云端完成测试、同步与 APK 构建并发布到 GitHub Releases。
- **本机直打**（需 JDK 21 与 Android SDK 35）：
  ```bash
  npm run build && npx cap sync android
  cd android && ./gradlew assembleDebug
  ```

---

## 版本演进

- **`v2.2.1`**（当前最新）：
  - **高留存功能三连升级**：
    - **日常活动量 4 档科学选型**（久坐办公 / 轻度日常 / 规律运动 / 高频训练），首次引导与设置页实时联动 Mifflin-St Jeor TDEE 与每日热量推荐；
    - **我的常吃套餐（1 秒复记）**：任意已记餐次可一键「存为常吃套餐」，空餐次卡片与「搜食物」顶部支持 1 秒整套复记，告别每天重复录同一套早餐/减脂餐；
    - **16+8 轻断食手账计时器**：支持 `14:10 / 16:8 / 18:6 / 12:12` 四档方案、离线本地实时倒计时、阶段科普、补改开始时间与近 7 日达标历史，并与女生生理期护航联动（经期自动温柔提醒不硬扛）；
  - **关键体验修复与备份补全**：
    - 修复经期/黄体期 `+100 / +60` 大卡暖护缓冲未真正计入热量环与伴侣超标判定的问题，实现主屏热量环、打卡海报与蛋宝/阿柴状态 100% 同步；
    - 全项目彻底消除剩余 14 处原生 `type="number"` 数字输入框（统一升级防首位卡死草稿输入），并统一全端体重有效范围为 `25–300 kg`；
    - 修复 `.wahaw.zip` 与 JSON 备份导入导出链路：动态写入真实版本号，完整保留并无损恢复**生理期护航、四维围度、收藏菜谱、常吃套餐与轻断食记录**。
- **`v2.2.0`**：
  - **应用内一键检查更新与无缝升级**（「我的 → 关于 wahaw」）：启动静默检查 GitHub 最新版本并在底部栏/关于入口轻提醒「有新版本」；
  - 支持 **自动 / 国内加速 / GitHub 直连** 三通道切换（优先 GitHub 直连，超时自动回退国内开源加速镜像）；
  - 原生 Android 端实现断点防错流式下载、**安装前强制 SHA-256 完整性校验**、`REQUEST_INSTALL_PACKAGES` 权限自动续装及系统安装器一键覆盖升级（同时支持「浏览器打开」兜底）；
  - GitHub Release 自动附带 `wahaw-update.json` 与 `wahaw-android.apk.sha256` 清单，并支持配置固定 Release Keystore 签名实现长期无损覆盖更新。
- **`v2.1.0`**：
  - **默认「紫韵手绘」淡紫手账主题**（Web / Android 开屏、状态栏与手账海报全端统一）；
  - AI 供应商精简为 **智谱开放平台 + 硅基流动 SiliconFlow** 两家国内直连免费平台，新增应用内 **「零基础保姆级 API Key 图文教程」** 独立弹窗（含手机端实名菜单、新建按钮与左滑避坑红框示意 + FAQ）；
  - **减脂餐 AI 厨神** 接入前置 API Key / 模型可用性审核，无可用 Key 自动跳转配置页；
  - 重磅新增三大女生专属进阶模块：**🌸 生理期智能护航（联动趋势图经期水肿带）**、**📏 四维身材围度追踪与腰臀比 WHR**、**✨ 小红书 3:4 手账风高清打卡海报（3 套模板 + 隐私体重一键隐藏）**。
- **`v2.0.2`**：彻底修复身体数据输入框无法删改第一位数字的问题；新增 Android 15 原生 IME 软键盘自动上翻防遮挡机制；新增拍照识热量前置 AI 模型可用性检测、当前模型展示与无可用模型自动跳 API Key 配置页。
- **`v2.0.1`**：升级智谱 API Key 保姆级 4 步创建与手机端表格左滑防错复制指引，新增误填 `API Key ID` 智能拦截提示，并全面升级 GitHub 主页紫韵手绘真机实拍画廊。
- **`v2.0.0`**：全新 React 19 + Capacitor 7 跨端架构；AI 拍照深度思考估热量与本地营养库防幻觉核验；免费 `GLM-4-Flash` 懒人减脂餐定制台；左侧 1:1 跟手 84% 原创动漫伴侣抽屉（蛋宝 & 阿柴）；紫韵手绘 / 奶油浅色 / 深曜石三大主题；EWMA + 动态 TDEE；Android 15 原生安全区与返回键拦截。
- **`v1.1.0`**（[历史归档标签](https://github.com/leiw19583-dev/wahaw/tree/v1.1.0)）：首代轻量单文件离线记账版，内置连锁菜品库与食物交换份估算（v2.0 100% 兼容其 JSON 备份无损迁移）。

---

## 隐私与数据来源说明

- 所有饮食记录、体重、照片、定制菜谱和自填 API Key 仅保存在用户设备本地，无服务端账号与统计埋点。
- 伴侣动漫角色立绘均为本项目原创设计，无任何第三方商业 IP 或收费 SDK 依赖。
- 连锁店官方营养数据（麦当劳 60 条、瑞幸 19 条）采自品牌官网并保留来源与采集日期；其余估算遵循中国营养学会 T/CNSS 020-2023《食物交换份》标准；包装条码数据来自 [Open Food Facts](https://world.openfoodfacts.org/)（ODbL 协议）。

## 许可证

MIT License — Copyright (c) 2026 [leiw19583-dev](https://github.com/leiw19583-dev)
