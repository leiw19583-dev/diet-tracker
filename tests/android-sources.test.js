'use strict';
// 安卓工程源文件的静态检查。
//
// 这里只能证明「源码里写了什么」，不能证明「运行起来对不对」：
//   - 清单和资源：不涉及行为，静态检查就是最合适的手段
//   - 纯逻辑（文件名清理、备份解码、消息排队、给网页的脚本）：由 android-logic.test.js 编译后实际运行来验证
//   - 要在安卓系统上才能跑的部分（WebView、文件选择器、写入下载文件夹）：没有模拟器，全部未验证
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const A = path.join(__dirname, '..', 'android');
const read = (p) => fs.readFileSync(path.join(A, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(A, p));

const MANIFEST = 'AndroidManifest.xml';
const JAVA = [
  'src/local/diettracker/MainActivity.java',
  'src/local/diettracker/Bridge.java',
  'src/local/diettracker/DownloadsStore.java',
  'src/local/diettracker/PendingScripts.java',
  'src/local/diettracker/BackupText.java',
  'src/local/diettracker/Js.java',
  'src/local/diettracker/Online.java',
  'src/local/diettracker/Photos.java',
];

test('源文件：都存在', () => {
  for (const f of [
    MANIFEST, 'res/values/strings.xml', 'res/values/styles.xml', 'res/values/colors.xml',
    'res/values-v27/styles.xml',
    'res/mipmap-anydpi-v26/ic_launcher.xml', ...JAVA,
  ]) {
    assert.ok(exists(f), '缺少 ' + f);
  }
});

test('清单：包名、入口、只允许竖屏', () => {
  const m = read(MANIFEST);
  assert.match(m, /package="local\.diettracker"/);
  assert.match(m, /<activity[^>]*android:name="\.MainActivity"/);
  assert.match(m, /android:exported="true"/, '目标 API 31 以上要求入口页声明 exported');
  assert.match(m, /android\.intent\.action\.MAIN/);
  assert.match(m, /android\.intent\.category\.LAUNCHER/);
  assert.match(m, /android:screenOrientation="portrait"/);
  assert.match(m, /android:icon="@mipmap\/ic_launcher"/);
  assert.match(m, /android:label="@string\/app_name"/);
});

test('清单：只申请联网权限，不带调试标记，不允许明文网络', () => {
  const m = read(MANIFEST);
  const perms = [...m.matchAll(/<uses-permission[^>]*android:name="([^"]+)"/g)].map((x) => x[1]);
  assert.deepEqual(perms, ['android.permission.INTERNET'], '只应有联网权限');
  assert.ok(!/CAMERA|READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE|READ_MEDIA_IMAGES|ACCESS_FINE_LOCATION/.test(m), '不应申请相机、存储、定位等权限');
  assert.ok(!/android:debuggable/.test(m), '不应带调试标记');
  assert.ok(!/usesCleartextTraffic/.test(m));
  // 联网只走明文以外的地址：搜索地址是 https
  assert.match(read('src/local/diettracker/Online.java'), /"https:\/\/"/, '搜索地址必须是 https');
});

test('清单：没有任何网址', () => {
  // 命名空间声明里的网址是安卓的固定写法，不算应用访问的地址
  const m = read(MANIFEST).replace(/xmlns:android="http:\/\/schemas\.android\.com\/apk\/res\/android"/g, '');
  assert.ok(!/https?:\/\//.test(m), '清单里不应出现网址');
});

test('Java：包名和类名对得上', () => {
  for (const f of JAVA) {
    const src = read(f);
    assert.match(src, /^package local\.diettracker;/m, f);
    // 只有网址白名单那一处可以出现地址，而且只能是搜索服务
    const urls = (src.match(/https?:\/\/[^"\s]+/g) || []).filter((u) => u !== 'https://"');
    if (f.endsWith('Online.java')) {
      assert.deepEqual(urls.filter((u) => !u.startsWith('https://"')), [], 'Online.java 里只应有搜索地址的拼接');
      assert.match(src, /search\.openfoodfacts\.org/, '应写着搜索服务的域名');
    } else {
      assert.ok(!/https?:\/\//.test(src), f + ' 里不应出现网址');
    }
  }
  assert.match(read(JAVA[0]), /public class MainActivity extends Activity/);
  assert.match(read(JAVA[1]), /public class Bridge/);
});

test('Java：桥的两个方法都带 @JavascriptInterface', () => {
  const src = read(JAVA[1]);
  for (const sig of [/public boolean saveFile\(String name, String text\)/, /public void pickFile\(\)/]) {
    const at = src.indexOf('@JavascriptInterface');
    const idx = src.search(sig);
    assert.ok(idx > 0, '找不到方法 ' + sig);
    const before = src.slice(0, idx);
    assert.match(before.slice(Math.max(0, before.lastIndexOf('@JavascriptInterface') - 40)), /@JavascriptInterface\s*$/,
      sig + ' 前面应紧挨着 @JavascriptInterface');
  }
});

test('Java：桥只暴露这几个方法，每个都有 @JavascriptInterface', () => {
  const src = read(JAVA[1]);
  const methods = [...src.matchAll(/@JavascriptInterface\s*public\s+[\w<>\[\]]+\s+(\w+)\s*\(/g)].map((m) => m[1]).sort();
  assert.deepEqual(methods, ['deletePhoto', 'listPhotos', 'loadPhoto', 'onlineGet', 'pickFile', 'saveFile', 'savePhoto']);
  assert.ok(!/exec\(|Runtime|ProcessBuilder|loadUrl\("javascript:/.test(src));
});

test('Java：联网只走白名单里的搜索服务', () => {
  const bridge = read(JAVA[1]);
  const online = read(JAVA[6]);
  const main = read(JAVA[0]);
  assert.match(bridge, /Online\.allowed\(url\)/, 'onlineGet 必须先过白名单');
  assert.match(bridge, /new Thread\(/, '联网取数应在后台线程，不卡界面');
  assert.match(bridge, /setConnectTimeout\(8000\)/, '应有连接超时');
  assert.match(bridge, /setReadTimeout\(8000\)/, '应有读取超时');
  assert.match(bridge, /setInstanceFollowRedirects\(false\)/, '不跟着跳转到别的地址');
  assert.match(bridge, /Online\.readLimited\(/, '响应要有大小上限');
  assert.match(bridge, /User-Agent/, '带上能认出 App 的 User-Agent');
  assert.match(online, /HTTPS\/\/|https:\/\//i, '白名单用 https');
  assert.ok(!/http:\/\//.test(online.replace('https://', '')), '不能有 http:// 的地址');
  assert.match(main, /notifyOnline/);
  assert.match(main, /Js\.callback\("onOnline"/, '取到内容应通过 onOnline 告诉网页');
});

test('Java：照片存在应用私有目录，文件选择器接管 input[type=file]', () => {
  const bridge = read(JAVA[1]);
  const main = read(JAVA[0]);
  assert.match(bridge, /getFilesDir\(\), "photos"/, '照片存在应用私有目录');
  assert.match(bridge, /Photos\.validId\(id\)/, '存、读、删之前都要核对编号');
  assert.match(bridge, /Photos\.validData\(dataUrl\)/, '存之前核对数据形状');
  assert.match(main, /setWebChromeClient/, '应接管网页里的文件选择框');
  assert.match(main, /onShowFileChooser/);
  assert.match(main, /ACTION_IMAGE_CAPTURE/, '新系统上可以直接拍照（系统相机，不需要权限）');
  assert.ok(!/requestPermissions\(|checkSelfPermission\(/.test(main + bridge), '不应申请运行时权限');
});

test('Java：页面设置——开脚本、开本地存储、关掉跨文件访问', () => {
  const src = read(JAVA[0]);
  assert.match(src, /setJavaScriptEnabled\(true\)/);
  assert.match(src, /setDomStorageEnabled\(true\)/);
  assert.match(src, /setAllowFileAccessFromFileURLs\(false\)/);
  assert.match(src, /setAllowUniversalAccessFromFileURLs\(false\)/);
  assert.ok(!/setGeolocationEnabled\(true\)/.test(src));
  assert.ok(!/setAllowContentAccess\(true\)/.test(src));
  assert.ok(!/setWebContentsDebuggingEnabled\(true\)/.test(src), '正式包不应打开调试');
  // 系统开深色模式时不应把浅色页面自动反色：Android 10–12 和 13 以上用的是两个不同的接口
  assert.match(src, /setForceDark\(WebSettings\.FORCE_DARK_OFF\)/);
  assert.match(src, /setAlgorithmicDarkeningAllowed\(false\)/);
  assert.match(src, /addJavascriptInterface\([^,]+,\s*"DietApp"\)/, '注入的名字必须是 DietApp（网页按这个名字找）');
});

test('Java：只加载安装包里的网页', () => {
  const src = read(JAVA[0]);
  assert.match(src, /file:\/\/\/android_asset\/index\.html/, '应加载 assets 里的单文件');
  assert.ok(!/loadUrl\([^)]*https?:/.test(src), '不应加载任何网址');
  assert.match(src, /file:\/\/\/android_asset\//, '应有网址白名单');
  assert.match(src, /shouldOverrideUrlLoading/, '应拦截跳转到别的地址');
  assert.match(src, /shouldInterceptRequest/, '应拦截对外的请求');
});

test('Java：返回键交给网页处理，网页处理不了才退出', () => {
  const src = read(JAVA[0]);
  assert.match(src, /onBackPressed/);
  assert.match(src, /Js\.backCheck\(\)/, '应询问网页有没有开着的抽屉');
  assert.match(src, /!"true"\.equals\(value\)/, '只有网页明确回答 true 才不退出');
  assert.match(src, /finish\(\)/, '网页处理不了时应退出');
  assert.match(src, /pending\.isReady\(\)/, '页面没加载完时不应等网页回答');
});

test('Java：导出写进下载文件夹，导入用系统文件选择器', () => {
  const main = read(JAVA[0]);
  const bridge = read(JAVA[1]);
  const all = read(JAVA[1]) + read(JAVA[2]);
  assert.match(all, /MediaStore/, '新系统应写进系统的下载文件夹');
  assert.match(all, /IS_PENDING/, '写完之前不应被别的应用看到');
  assert.match(read(JAVA[2]), /DISPLAY_NAME/, '应告诉用户实际存成的文件名');
  assert.match(bridge, /uniqueFile/, '旧系统上不应覆盖同名的旧备份');
  assert.match(bridge, /getExternalFilesDir/, '旧系统写进应用自己的文件夹');
  assert.match(bridge, /Build\.VERSION\.SDK_INT\s*>=\s*29/, '应按系统版本分开处理');
  assert.match(bridge, /UTF_8|UTF-8/, '备份文件是 UTF-8');
  assert.match(bridge, /DownloadsStore\.save\(/, '新系统的保存方式应放在单独的类里');
  assert.ok(!/MediaStore/.test(bridge), 'Bridge 本身不应直接引用新系统才有的类');
  assert.match(read(JAVA[2]), /final class DownloadsStore/);
  assert.match(bridge, /runOnUiThread/, '打开文件选择器必须在主线程');
  assert.match(main, /ACTION_OPEN_DOCUMENT/);
  assert.match(main, /CATEGORY_OPENABLE/);
  assert.match(main, /startActivityForResult/);
  assert.match(main, /onActivityResult/);
  assert.match(main, /Js\.callback\("onFile"/, '选好文件后应把内容送回网页');
  assert.match(main, /Js\.callback\("onFileError"/, '读取失败应告诉网页');
  assert.match(main, /Js\.callback\("onSaved"/, '写完文件应告诉网页结果');
  assert.match(main, /Js\.callback\("onReading"/, '开始读取时应告诉网页');
  assert.match(main, /BackupText\.decode\(/, '读到的字节应交给解码器（备份文件不一定是 UTF-8）');
  assert.match(main, /pending\.submit\(/, '网页没就绪时消息应排队');
  assert.match(main, /onPageFinished/, '页面加载完应把排队的消息发出去');
});

test('Java：读取导入文件有大小上限', () => {
  const main = read(JAVA[0]);
  assert.match(main, /5 \* 1024 \* 1024|5242880/, '读取上限应和网页一致（5 MB）');
});

test('Java：导出前对文件名做清理', () => {
  // 清理的具体行为由 android-logic.test.js 编译后实际运行验证
  assert.match(read(JAVA[1]), /BackupText\.cleanName\(name\)/, 'saveFile 应先清理文件名');
});

test('资源：名称、主题、图标', () => {
  assert.match(read('res/values/strings.xml'), /<string name="app_name">wahaw<\/string>/);
  const styles = read('res/values/styles.xml');
  assert.match(styles, /Theme\.DeviceDefault\.Light\.NoActionBar/, '主题应是浅色、无标题栏');
  assert.match(styles, /android:statusBarColor/, '状态栏配色应和网页顶部一致');
  assert.match(read('res/values/colors.xml'), /#E7E1FA/i);
  const adaptive = read('res/mipmap-anydpi-v26/ic_launcher.xml');
  assert.match(adaptive, /<adaptive-icon/);
  assert.match(adaptive, /@mipmap\/ic_launcher_foreground/);
  assert.match(adaptive, /@color\/ic_launcher_background/);
  // 底色由图标脚本生成，取自源图的背景色
  const bg = read('res/values/icon_background.xml');
  assert.match(bg, /<color name="ic_launcher_background">#[0-9A-F]{6}<\/color>/);
  // 五种密度的方形图标（给旧系统）和自适应图标的前景：必须是真 PNG，尺寸正确
  const png = (f) => {
    const b = fs.readFileSync(path.join(A, f));
    assert.ok(b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), f + ' 应是 PNG');
    return b.readUInt32BE(16);
  };
  for (const [density, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
    assert.equal(png('res/mipmap-' + density + '/ic_launcher.png'), Math.round(48 * k), density + ' 方形图标尺寸');
    assert.equal(png('res/mipmap-' + density + '/ic_launcher_foreground.png'), Math.round(108 * k), density + ' 前景尺寸');
  }
  assert.ok(!fs.existsSync(path.join(A, 'res/drawable/ic_launcher_foreground.xml')), '旧的矢量前景应已删除');
  assert.ok(!fs.existsSync(path.join(A, 'res/mipmap/ic_launcher.png')), '旧的无密度图标应已删除');
});

test('资源：引用的资源都有定义', () => {
  const valueDirs = fs.readdirSync(path.join(A, 'res')).filter((d) => /^values/.test(d));
  const xml = ['AndroidManifest.xml',
    ...valueDirs.flatMap((d) => fs.readdirSync(path.join(A, 'res', d)).map((f) => 'res/' + d + '/' + f)),
    'res/mipmap-anydpi-v26/ic_launcher.xml'].map(read).join('\n');
  const defined = new Set([...xml.matchAll(/<(?:string|color|style) name="([^"]+)"/g)].map((m) => m[1]));
  for (const m of xml.matchAll(/@(string|color|style)\/(\w+)/g)) {
    assert.ok(defined.has(m[2]), '引用了没定义的资源 @' + m[1] + '/' + m[2]);
  }
  for (const m of xml.matchAll(/@drawable\/(\w+)/g)) {
    assert.ok(exists('res/drawable/' + m[1] + '.xml'), '引用了没定义的图片 @drawable/' + m[1]);
  }
});
