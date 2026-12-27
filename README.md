# wahaw v2.0 — 免费、离线优先、支持 AI 拍照估热量的跨端客户端

> 不收费、不强制注册、数据留在你自己的设备里。拍一张餐桌照，自动拆解食材并由本地营养库确定性核算热量。

---

## 核心特性

### 1. 拍照识别大概热量（Vision-to-Nutrition Grounding）
- **防幻觉端云协同架构**：多模态视觉模型只负责「识别菜品、烹饪油量等级、拆解食材与参考估重区间」，最终热量与三大营养素由客户端内置的 **289 种基础食材 + 208 条连锁菜品 + T/CNSS 020-2023 食物交换份** 进行确定性核算，避免大模型手算瞎编。
- **人机协同微调**：识别后展示估算区间（如 `约 560–650 大卡`）、每个食材的实时克数滑块、以及中餐最关键的「少油 / 正常 / 重油」一键校正档位。
- **多厂商免费 BYOK + 本地私密运行**：
  - 智谱开放平台 `glm-4.6v-flash`（国内直连免费额度）
  - 硅基流动 `Qwen/Qwen2.5-VL-7B-Instruct`
  - Google Gemini `gemini-2.5-flash`
  - OpenRouter 开源视觉路由
  - **本机/局域网 Ollama**（`qwen2.5vl:7b` / `gemma3:4b`，零出网、永久免费）
- **无 Key / 离线优雅降级**：即使不填任何 API Key，依然支持离线菜名规则拆解、食物交换份估算、包装条码扫码与本地 497+ 食物库极速搜索。

### 新手 1 分钟开启「AI 拍照识热量」教程（以智谱免费模型为例）
> **重点提示**：不需要在官网模型广场里逐个找模型，也**不需要充值**就能用官方免费视觉模型（`glm-4.6v-flash` / `glm-4v-flash`），平台上所有模型共用同一把 API Key。

1. **注册并完成个人实名认证（必做）**：注册登录智谱开放平台（[bigmodel.cn](https://bigmodel.cn/)）后，进入「个人中心 → 实名认证」完成个人实名认证。**未实名时平台会禁用 API Key 调用**，实名免费。
2. **创建并复制一把 API Key**：直接打开 [智谱 API 密钥管理页](https://bigmodel.cn/usercenter/proj-mgmt/apikeys)，点「添加新的 API Key」（名字随便填，如 `wahaw`），复制生成的一串密钥。
3. **粘贴进 App 一键自动探测**：打开 `wahaw` → 底部「我的」→「AI 拍照识热量引擎」→ 粘贴密钥 → 点击 **「一键自动探测免费模型」**，提示绿色连接成功后，点底部中间橙色 **「拍一餐」** 即可拍图估算热量！

*(若使用硅基流动，同样在 [cloud.siliconflow.cn/account/ak](https://cloud.siliconflow.cn/account/ak) 完成实名认证并新建一把密钥粘回即可。)*

### 2. 治愈系现代健康风 UI（浅/深双主题 · 响应式跨端）
- 延续原创「微笑鸡蛋」IP，采用奶油浅色与深曜石暗色双主题。
- 手机端采用 **4+1 居中拍餐 C 位底部栏**，彻底告别遮挡列表的悬浮按钮；平板与桌面浏览器自动切换为**左侧导航 + 双栏 Bento Grid 看板**。
- 支持餐食照片缩略图与全屏灯箱预览、饮水快捷打卡、一键复制昨日同餐。

### 3. 科学减脂引擎（EWMA + 动态 TDEE）
- **EWMA 指数移动平均趋势线**：可触控拖拽查看每日实测散点与平滑趋势，过滤日常水分与盐分波动带来的焦虑。
- **动态代谢 TDEE 反推**：连续记录 7 天饮食与 5 次体重后，在本地按能量守恒自动反推你的真实日均消耗并给出温和的每周热量微调建议。

### 4. Local-First 隐私存储、含图完整备份与旧版迁移
- 基于 **Dexie.js v4（IndexedDB）** 本地存储，零后台账号、零统计追踪。
- 支持导出 **`.wahaw.zip` 完整备份（包含所有餐食照片）**，并 100% 兼容一键导入旧版 `wahaw` v1.x 的 `wahaw-备份-YYYY-MM-DD.json`。

---

## 技术栈

- **前端核心**：React 19 · TypeScript (Strict) · Vite 6 · Tailwind CSS 3.4（兼容 Android WebView 91+） · Motion · Lucide Icons
- **数据与状态**：Dexie.js v4 · Zustand v5 · Zod · MiniSearch · fflate
- **跨端客户端**：Capacitor 7（Android 原生相机、文件系统、触觉反馈、分享）· `@zxing/browser` 条码扫码 · PWA
- **测试与发版**：Vitest · Testing Library · fake-indexeddb · GitHub Actions 自动构建 Android APK

---

## 本地运行与开发

```bash
# 1. 安装依赖（需要 Node.js 20+）
npm install

# 2. 启动本地开发预览
npm run dev

# 3. 运行类型检查与自动化测试
npm run typecheck
npm test

# 4. 生产构建（输出至 dist/）
npm run build
```

## Android 客户端打包（Capacitor 7）

- **方式一（推荐，零本机环境配置）**：将仓库推送到 GitHub 后打 Tag（如 `git tag v2.0.0 && git push origin v2.0.0`），`.github/workflows/release-android.yml` 会自动在云端使用 JDK 21 + Android SDK 35 构建 APK 并挂载到 Releases。
- **方式二（本机直打）**：需要本机具备 **JDK 21** 与 **Android SDK 35**，执行：
  ```bash
  npm run build
  npx cap add android   # 首次初始化 Android 工程
  npx cap sync android
  npx cap open android  # 或进入 android/ 运行 ./gradlew assembleDebug
  ```

---

## 隐私与数据来源说明

- 所有饮食、体重、照片和自填 API Key 仅存储在你的设备本地。
- 连锁店官方营养数值（麦当劳 60 条、瑞幸 19 条）采集自品牌官网并保留来源链接与日期，其余连锁估算条目均由本地基础食材按配料加总推算，不凭空编造热量数字。
- 包装条码与联网食品搜索来自 [Open Food Facts](https://world.openfoodfacts.org/)（ODbL 协议开放众包库）。
- 食物交换份兜底遵循中国营养学会 T/CNSS 020-2023《食物交换份》标准。

## 许可证

MIT License — Copyright (c) 2026 leiw19583-dev
