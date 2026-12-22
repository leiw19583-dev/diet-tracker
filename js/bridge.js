/* App 桥：网页运行在安卓 App 里时，和 App 通信用。
   没有 App（普通浏览器）时这些函数都返回 false，调用方照常用浏览器的做法。

   两个方向各用一个名字，互不干扰：
   - 网页调 App：window.DietApp.saveFile / pickFile / onlineGet（App 注入的，网页只读不写）
   - App 调网页：window.DietBridge.onFile / onSaved / onFileError / onBack / onOnline（网页自己的） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Bridge = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var handlers = { file: null, fileError: null, saved: null, reading: null, back: null };
  var MAX_BYTES = 5 * 1024 * 1024;
  var onlinePending = {};
  var onlineSeq = 0;

  function app() {
    var a = typeof window !== 'undefined' ? window.DietApp : null;
    return a && typeof a.saveFile === 'function' && typeof a.pickFile === 'function' ? a : null;
  }

  var Bridge = {
    MAX_BYTES: MAX_BYTES,

    // 是否运行在 App 里
    available: function () {
      return app() !== null;
    },

    // 注册网页这一侧的回调。事件名：file、fileError、saved、back
    on: function (event, fn) {
      if (Object.prototype.hasOwnProperty.call(handlers, event)) handlers[event] = typeof fn === 'function' ? fn : null;
    },

    // 把文件交给 App 去写。返回 true = App 已收下；false = 没桥或 App 拒绝，调用方改用浏览器下载
    exportFile: function (name, text) {
      var a = app();
      if (!a) return false;
      try {
        return a.saveFile(name, text) === true;
      } catch (e) {
        return false;
      }
    },

    // 请 App 打开系统文件选择器。返回 true = 已交给 App
    pickFile: function () {
      var a = app();
      if (!a) return false;
      try {
        a.pickFile();
        return true;
      } catch (e) {
        return false;
      }
    },

    // 联网取一段文本。App 里交给 Java 在后台线程去取，结果通过 DietBridge.onOnline 回来；
    // 普通浏览器用 fetch。永远 reject 成一个 Error（调用方当作「这次没搜到」）。
    onlineGet: function (url) {
      return new Promise(function (resolve, reject) {
        var a = app();
        if (a && typeof a.onlineGet === 'function') {
          var id = String(++onlineSeq);
          onlinePending[id] = { resolve: resolve, reject: reject };
          try {
            a.onlineGet(url, id);
          } catch (e) {
            delete onlinePending[id];
            reject(e);
          }
          return;
        }
        if (typeof fetch !== 'function') {
          reject(new Error('这里不能联网'));
          return;
        }
        fetch(url).then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.text();
        }).then(resolve, function () { reject(new Error('联网失败')); });
      });
    },
  };

  // App 调网页的入口。回调没注册时什么也不做
  if (typeof window !== 'undefined') {
    window.DietBridge = {
      onFile: function (text) {
        return handlers.file ? handlers.file(text) : false;
      },
      onFileError: function (message) {
        return handlers.fileError ? handlers.fileError(message) : false;
      },
      onSaved: function (ok, message) {
        return handlers.saved ? handlers.saved(!!ok, message) : false;
      },
      // App 开始读取选中的文件（云盘上的大文件可能要等一会儿）
      onReading: function () {
        return handlers.reading ? !!handlers.reading() : false;
      },
      // 返回 true = 网页处理了（有抽屉，关掉一层）；false = 没东西可关，App 自行退出
      onBack: function () {
        return handlers.back ? handlers.back() : false;
      },
      // App 取完一段文本：ok 为 true 时 text 是内容；false 时 text 是原因
      onOnline: function (id, ok, text) {
        var p = onlinePending[id];
        if (!p) return false;
        delete onlinePending[id];
        if (ok) p.resolve(text === null || text === undefined ? '' : String(text));
        else p.reject(new Error(text || '联网失败'));
        return true;
      },
    };
  }

  return Bridge;
});
