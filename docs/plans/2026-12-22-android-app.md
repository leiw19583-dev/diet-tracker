# 安卓 App — 实施计划

> 实施方式：本会话内自己按任务顺序实现，每个任务先写测试再写实现。

**目标：** 把现有的 wahaw 网页打成一个能装在安卓手机上的 APK。

**架构：** 外壳 App 只有一个页面，里面是系统自带的 WebView，加载打包在 `assets/index.html` 里的网页。
网页和 App 之间通过一个 JavaScript 桥通信：导出备份、导入备份、返回键。网页本身在浏览器里也照常可用（没有桥就走浏览器下载）。

**技术栈：** Android SDK（aapt2、d8、apksigner）、JDK 8 的 javac 和 keytool、Node 自带测试。不用 Gradle，不用 Android Studio，不联网。

**设计文档：** [../2026-12-22-android-app-design.md](../2026-12-22-android-app-design.md)

## 全局约束

- 包名 `local.diettracker`；版本 1.0.0（versionCode 1）；最低 Android 7.0（API 24）；目标 API 33
- 不申请任何权限
- 签名密钥放在 `android/keystore.jks`，密码写在 `android/keystore.txt`；**换密钥等于不能让已装的 App 升级**
- 网页只从 `file:///android_asset/index.html` 加载，不允许跳到别的网址
- 打包脚本只依赖本机已有的工具，不联网下载任何东西
- 临时产物放在系统临时目录，打完包删掉

## 审查重点

1. 导出备份在 App 里走原生写入，不能触发浏览器下载（App 里没有下载器）—— 任务 1、2
2. 导出文件名里的中文和日期不能丢，文件内容必须是合法 JSON —— 任务 2、3
3. 没有桥时（浏览器里）行为不变：仍用浏览器下载 —— 任务 1
4. 损坏状态下导出旧数据也要能走通 —— 任务 1
5. 安装包不能带任何权限、不能有调试标记、签名必须有效 —— 任务 2、3
6. 清单里不能出现 `android.permission.*` —— 任务 2、3
7. 返回键：有抽屉先关抽屉，没有才退出 —— 任务 1、2

---

### 任务 1：网页接入 App 桥

**文件：**
- 新建：`js/bridge.js`
- 修改：`js/app.js`（导出、导入、返回键三处）
- 修改：`index.html`（引入 `bridge.js`）
- 新建：`tests/bridge.test.js`

**接口：**

```js
Bridge = {
  available() -> boolean,          // 是否运行在 App 里
  exportFile(name, text) -> boolean // true = 已交给 App 写文件；false = 没桥，调用方走浏览器下载
}
```

`index.html` 末尾、`app.js` 之前引入 `bridge.js`。App 启动时注入 `window.DietApp`：
- `DietApp.saveFile(name, text)`：同步返回 `true` 表示已收到，异步写入
- `DietApp.pickFile()`：打开系统文件选择器；选好后 App 调 `window.DietApp.onFile(text)` 把内容送回网页
- `DietApp.onFile` 由 `bridge.js` 定义：把内容交给回调

`app.js` 的改动：
- `download()`：先问 `Bridge.exportFile(name, text)`；返回 `false` 才用浏览器下载
- `importBackup()`：把「读取文件」抽成 `readBackupText(text)`（可测试）；有桥时改为点「导入备份」直接调 `DietApp.pickFile()`
- 返回键：App 在页面历史里压了记录后按返回键会触发 `popstate`，现有逻辑已处理抽屉；这里不加新东西，只加测试保证不回归

**步骤：**
- [ ] 写 `tests/bridge.test.js`：在 Node 里用假的 `window` 跑 `bridge.js` 和 `app.js` 的导出函数
  - 没有 `DietApp` 时 `available()` 为 false，`exportFile` 返回 false
  - 有 `DietApp.saveFile` 时 `exportFile` 调它一次、参数原样、返回 true
  - `DietApp.onFile(text)` 能把内容交给 `readBackupText`：合法备份导入成功，垃圾内容被拒且原数据不变
  - `saveFile` 抛异常时 `exportFile` 返回 false（退回浏览器下载）
- [ ] 运行，确认失败
- [ ] 实现 `js/bridge.js`；改 `app.js`、`index.html`
- [ ] 运行 `npm test`，确认 105 个旧测试 + 新测试全过
- [ ] 浏览器验证（开发版）：没有桥时点「导出备份」仍触发浏览器下载；页面无报错

### 任务 2：安卓工程源文件

**文件：**
- 新建：`android/AndroidManifest.xml`
- 新建：`android/res/values/strings.xml`、`android/res/values/styles.xml`、`android/res/values/colors.xml`
- 新建：`android/res/drawable/ic_launcher_foreground.xml`、`android/res/mipmap-anydpi-v26/ic_launcher.xml`、`ic_launcher_round.xml`
- 新建：`android/src/local/diettracker/MainActivity.java`、`Bridge.java`
- 新建：`tests/android-sources.test.js`

**接口：**

```java
package local.diettracker;
public class MainActivity extends Activity {
  // 加载 assets/index.html；开 JS 和本地存储；只允许 file:///android_asset/ 的页面；
  // 返回键：有抽屉交给网页处理（popstate），没有则退出
}
public class Bridge {
  @JavascriptInterface public boolean saveFile(String name, String text)  // 写到下载文件夹
  @JavascriptInterface public void pickFile()                            // 打开文件选择器
}
```

约束：
- `Bridge` 的每个方法都带 `@JavascriptInterface`
- 导出：API 29 及以上用 MediaStore 写进「下载」，更早用 `getExternalFilesDir`；文件已存在时先删旧的；写完回调 `window.DietApp.onSaved(ok, message)`
- 导入：`startActivityForResult` 打开 `ACTION_OPEN_DOCUMENT`，选好后读成文本调 `window.DietApp.onFile(text)`；读失败调 `onFileError(message)`
- 网址白名单：只放行 `file:///android_asset/` 开头的地址，其余请求直接拒绝
- 关闭 `setAllowFileAccessFromFileURLs` / `setAllowUniversalAccessFromFileURLs`；不开定位

**步骤：**
- [ ] 写 `tests/android-sources.test.js`（静态检查源码）：
  - 清单里没有 `uses-permission`、没有 `android:debuggable`、包名是 `local.diettracker`、有 `MAIN`/`LAUNCHER`
  - `Bridge` 的 `saveFile` / `pickFile` 都有 `@JavascriptInterface`
  - `MainActivity` 里有 `setJavaScriptEnabled(true)`、`setDomStorageEnabled(true)`、`addJavascriptInterface`
  - 源码里没有 `http://` 或 `https://` 开头的网址常量
- [ ] 运行，确认失败
- [ ] 写清单、资源和两个 Java 文件
- [ ] 运行，确认通过

### 任务 3：打包脚本与安装包验证

**文件：**
- 新建：`android/build-apk.js`
- 新建：`tests/apk.test.js`（跑 `node android/build-apk.js` 之后才通过）

**步骤：**
- [ ] 写 `tests/apk.test.js`：
  - `dist/app.apk` 存在
  - 压缩包里有 `assets/index.html`、`classes.dex`、`AndroidManifest.xml`、`resources.arsc`
  - `assets/index.html` 和 `dist/index.html` 逐字节相同，且包含 App 桥
  - `aapt2 dump permissions` 输出为空
  - `aapt2 dump badging` 里包名 `local.diettracker`、版本 `1.0.0`、`sdkVersion:'24'`、`targetSdkVersion:'33'`
  - `aapt2 dump badging` 的 `application-debuggable` 不存在
  - `apksigner verify` 通过，证书指纹与 `android/keystore.jks` 一致
- [ ] 运行，确认失败
- [ ] 写 `android/build-apk.js`：编译资源 → 链接（带 assets）→ javac → d8 → 合并 dex → zipalign → 签名；密钥不存在时生成；临时目录用完即删
- [ ] 运行 `node android/build-apk.js` 再跑测试，确认通过
- [ ] 跑全量 `npm test`

### 任务 4：回归、审查、清理

**步骤：**
- [ ] 浏览器回归开发版：添加饮食、记体重、导出、导入各走一遍，控制台无报错
- [ ] 用独立审查者通读 `android/` 源码和打包脚本
- [ ] 处理发现的严重问题
- [ ] 删除测试残留（临时目录、`.playwright-mcp` 里的截图）
- [ ] 写 `android/README.md`：怎么打包、怎么装到手机、密钥丢了怎么办
