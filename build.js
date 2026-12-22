/* 打包：把样式、脚本、图标内联成单个 dist/index.html。
   这个文件可以直接发到手机上打开，不需要服务器，也不联网。 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const base64 = (p) => fs.readFileSync(path.join(ROOT, p)).toString('base64');

const SCRIPTS = ['js/core.js', 'js/foods.js', 'js/dishes.js', 'js/chains.js', 'js/store.js', 'js/chart.js', 'js/bridge.js', 'js/lookup.js', 'js/photos.js', 'js/app.js'];

let html = read('index.html');

// 1. 样式内联
html = html.replace(
  /<link rel="stylesheet" href="css\/style\.css">/,
  () => '<style>\n' + read('css/style.css').trim() + '\n</style>'
);

// 2. 图标内联成 data: 地址（页面图标和主屏幕图标都指向 icons/icon-192.png）
const iconData = 'data:image/png;base64,' + base64('icons/icon-192.png');
html = html.replace(/href="icons\/icon-192\.png"/g, () => 'href="' + iconData + '"');

// 3. 去掉清单引用（单文件里没有这个文件）
html = html.replace(/\s*<link rel="manifest" href="manifest\.webmanifest">/, '');
if (/href="icons\//.test(html)) throw new Error('还有没内联的图标引用');

// 4. 脚本内联。源文件里的 </script> 会被浏览器当成结束标签，必须转义
for (const file of SCRIPTS) {
  const code = read(file).trim().replace(/<\/script/gi, '<\\/script');
  const tag = new RegExp('<script src="' + file.replace(/[/.]/g, '\\$&') + '"></script>');
  if (!tag.test(html)) throw new Error('index.html 里找不到 ' + file + ' 的引用');
  html = html.replace(tag, () => '<script>\n' + code + '\n</script>');
}

if (/<script[^>]+src=/.test(html)) throw new Error('还有没内联的脚本');
if (/<link[^>]+rel="stylesheet"/.test(html)) throw new Error('还有没内联的样式');

// 默认写到 dist/index.html；给了参数就写到参数指定的位置（测试用它，避免和别的测试抢同一个文件）
const OUT = process.argv[2] ? path.resolve(process.argv[2]) : path.join(ROOT, 'dist', 'index.html');
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, html);
console.log('已生成 ' + path.relative(ROOT, OUT) + '（' + Buffer.byteLength(html) + ' 字节）');
