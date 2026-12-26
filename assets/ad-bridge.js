/* TapTap H5 激励视频广告桥（官方 API：tap.createRewardedVideoAd）
 * 文档：https://developer.taptap.cn/minigameapidoc/dev/tutorial/open-capabilities/ad/rewarded-video-ad/
 * - H5 小游戏无需传 adUnitId，tap.createRewardedVideoAd({}) 为全局单例；
 * - 只有 onClose 回调里 res.isEnded === true 才视为完整观看，发放奖励；
 * - 素材未加载好时 show() 会 reject，自动 load() 后重试一次，仍失败则不发奖；
 * - 非 TapTap 容器（普通浏览器调试）不存在 window.tap，本桥保持 null，ads.js 自动降级为本地模拟广告。
 * 约定：window.TapRewardedBridge.show(tag) -> Promise<boolean>
 */
(function () {
  var tapApi = (typeof window !== 'undefined' && window.tap) || null;
  if (!tapApi || typeof tapApi.createRewardedVideoAd !== 'function') {
    window.TapRewardedBridge = window.TapRewardedBridge || null;
    return;
  }

  var ad = null;
  var pendingDone = null; // 当前一次 show() 的兑奖回调

  function finish(ok) {
    var done = pendingDone;
    pendingDone = null;
    if (done) done(!!ok);
  }

  function getAd() {
    if (ad) return ad;
    try {
      ad = tapApi.createRewardedVideoAd({});
    } catch (e) {
      ad = null;
      return null;
    }
    if (!ad) return null;
    if (typeof ad.onLoad === 'function') {
      ad.onLoad(function () {});
    }
    if (typeof ad.onError === 'function') {
      ad.onError(function (err) {
        try { console.warn('[TapAd] rewarded video error', err); } catch (e2) {}
        finish(false);
      });
    }
    if (typeof ad.onClose === 'function') {
      ad.onClose(function (res) {
        finish(!!(res && res.isEnded));
      });
    }
    return ad;
  }

  function showOnce(instance) {
    var p;
    try {
      p = instance.show();
    } catch (e) {
      finish(false);
      return;
    }
    if (p && typeof p.then === 'function') {
      p.catch(function () {
        // 广告素材尚未加载完成：尝试 load() 后再 show()，仍失败则不发奖
        try {
          var lp = instance.load();
          if (lp && typeof lp.then === 'function') {
            lp.then(function () { return instance.show(); }).catch(function () { finish(false); });
          } else {
            finish(false);
          }
        } catch (e3) {
          finish(false);
        }
      });
    }
  }

  function show(tag) {
    return new Promise(function (resolve) {
      var instance = getAd();
      if (!instance || pendingDone) { resolve(false); return; }
      var settled = false;
      pendingDone = function (ok) {
        if (settled) return;
        settled = true;
        resolve(!!ok);
      };
      try { console.log('[TapAd] show rewarded ad:', tag || 'default'); } catch (e) {}
      showOnce(instance);
    });
  }

  window.TapRewardedBridge = { show: show };
})();