// Custom Style Manager - Content Script
(function() {
  const STYLE_ID = 'custom-style-manager-injected';

  // スタイル要素を作成または取得
  function getStyleElement() {
    let styleEl = document.getElementById(STYLE_ID);
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = STYLE_ID;
      styleEl.setAttribute('data-custom-style-manager', 'true');
      document.head.appendChild(styleEl);
    }
    return styleEl;
  }

  // スタイルを適用
  function applyStyle(css) {
    const styleEl = getStyleElement();
    styleEl.textContent = css || '';
  }

  // スタイルを削除
  function removeStyle() {
    const styleEl = document.getElementById(STYLE_ID);
    if (styleEl) {
      styleEl.textContent = '';
    }
  }

  // URLからマッチするスタイルを検索
  async function findAndApplyMatchingStyle() {
    const url = window.location.href;
    
    try {
      const styles = await chrome.storage.local.get(null);
      
      // 優先順位: 完全一致 > プレフィックス一致 > ドメイン一致
      const urlObj = new URL(url);
      const urlWithoutHash = url.split('#')[0];
      
      // 完全一致
      const exactKey = `exact:${urlWithoutHash}`;
      if (styles[exactKey] && styles[exactKey].enabled !== false) {
        applyStyle(styles[exactKey].css);
        return;
      }

      // プレフィックス一致
      for (const [key, data] of Object.entries(styles)) {
        if (key.startsWith('prefix:') && data.enabled !== false) {
          const prefix = key.replace('prefix:', '');
          if (url.startsWith(prefix)) {
            applyStyle(data.css);
            return;
          }
        }
      }

      // ドメイン一致
      const domainKey = `domain:${urlObj.hostname}`;
      if (styles[domainKey] && styles[domainKey].enabled !== false) {
        applyStyle(styles[domainKey].css);
        return;
      }

      // マッチなし - スタイルをクリア
      removeStyle();
    } catch (error) {
      console.error('Custom Style Manager: Error loading styles', error);
    }
  }

  // メッセージリスナー
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    switch (message.action) {
      case 'applyStyle':
        applyStyle(message.enabled ? message.css : '');
        break;
      case 'removeStyle':
        removeStyle();
        break;
      case 'refreshStyles':
        findAndApplyMatchingStyle();
        break;
    }
    sendResponse({ success: true });
  });

  // ストレージ変更を監視
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local') {
      findAndApplyMatchingStyle();
    }
  });

  // ページロード完了時にスタイルを適用
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', findAndApplyMatchingStyle);
  } else {
    findAndApplyMatchingStyle();
  }

  // SPAのURL変更を検知
  let lastUrl = location.href;
  const urlObserver = new MutationObserver(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      findAndApplyMatchingStyle();
    }
  });

  urlObserver.observe(document.body, { childList: true, subtree: true });

  // History APIの変更を監視
  const originalPushState = history.pushState;
  const originalReplaceState = history.replaceState;

  history.pushState = function(...args) {
    originalPushState.apply(this, args);
    findAndApplyMatchingStyle();
  };

  history.replaceState = function(...args) {
    originalReplaceState.apply(this, args);
    findAndApplyMatchingStyle();
  };

  window.addEventListener('popstate', findAndApplyMatchingStyle);
})();
