document.addEventListener('DOMContentLoaded', async () => {
  const elements = {
    currentUrl: document.getElementById('currentUrl'),
    enableToggle: document.getElementById('enableToggle'),
    cssEditor: document.getElementById('cssEditor'),
    saveBtn: document.getElementById('saveBtn'),
    deleteBtn: document.getElementById('deleteBtn'),
    status: document.getElementById('status'),
    savedList: document.getElementById('savedList'),
    matchTypes: document.querySelectorAll('input[name="matchType"]')
  };

  let currentTab = null;
  let currentUrl = '';

  // 現在のタブ情報を取得
  async function getCurrentTab() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return tab;
  }

  // URLからキーを生成
  function getUrlKey(url, matchType) {
    try {
      const urlObj = new URL(url);
      switch (matchType) {
        case 'domain':
          return `domain:${urlObj.hostname}`;
        case 'prefix':
          return `prefix:${urlObj.origin}${urlObj.pathname}`;
        case 'exact':
        default:
          return `exact:${url.split('#')[0]}`;
      }
    } catch {
      return `exact:${url}`;
    }
  }

  // マッチタイプを取得
  function getMatchType() {
    for (const radio of elements.matchTypes) {
      if (radio.checked) return radio.value;
    }
    return 'exact';
  }

  // マッチタイプを設定
  function setMatchType(type) {
    for (const radio of elements.matchTypes) {
      radio.checked = radio.value === type;
    }
  }

  // ステータス表示
  function showStatus(message, type = 'success') {
    elements.status.textContent = message;
    elements.status.className = `status show ${type}`;
    setTimeout(() => {
      elements.status.classList.remove('show');
    }, 2500);
  }

  // 保存済みスタイルを読み込み
  async function loadStyles() {
    const result = await chrome.storage.local.get(null);
    return result;
  }

  // 現在のURLに適用されるスタイルを検索
  async function findMatchingStyle(url) {
    const styles = await loadStyles();
    
    // 完全一致を優先
    const exactKey = `exact:${url.split('#')[0]}`;
    if (styles[exactKey]) {
      return { key: exactKey, data: styles[exactKey], type: 'exact' };
    }

    try {
      const urlObj = new URL(url);
      
      // プレフィックス一致
      for (const [key, data] of Object.entries(styles)) {
        if (key.startsWith('prefix:')) {
          const prefix = key.replace('prefix:', '');
          if (url.startsWith(prefix)) {
            return { key, data, type: 'prefix' };
          }
        }
      }

      // ドメイン一致
      const domainKey = `domain:${urlObj.hostname}`;
      if (styles[domainKey]) {
        return { key: domainKey, data: styles[domainKey], type: 'domain' };
      }
    } catch {}

    return null;
  }

  // 保存済みリストを更新
  async function updateSavedList() {
    const styles = await loadStyles();
    const keys = Object.keys(styles).filter(k => 
      k.startsWith('exact:') || k.startsWith('domain:') || k.startsWith('prefix:')
    );

    if (keys.length === 0) {
      elements.savedList.innerHTML = '<div class="empty-message">保存されたスタイルはありません</div>';
      return;
    }

    elements.savedList.innerHTML = keys.map(key => {
      const type = key.split(':')[0];
      const url = key.replace(/^(exact|domain|prefix):/, '');
      const typeLabel = { exact: '完全一致', domain: 'ドメイン', prefix: '前方一致' }[type];
      
      return `
        <div class="saved-item" data-key="${key}">
          <div class="saved-item-info">
            <div class="saved-item-url" title="${url}">${url}</div>
            <div class="saved-item-type">${typeLabel}</div>
          </div>
          <button class="saved-item-delete" data-key="${key}" title="削除">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
      `;
    }).join('');

    // 削除ボタンのイベント
    elements.savedList.querySelectorAll('.saved-item-delete').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const key = btn.dataset.key;
        await chrome.storage.local.remove(key);
        showStatus('削除しました');
        updateSavedList();
        
        // コンテンツスクリプトに通知
        if (currentTab?.id) {
          chrome.tabs.sendMessage(currentTab.id, { action: 'refreshStyles' });
        }
      });
    });

    // アイテムクリックで編集
    elements.savedList.querySelectorAll('.saved-item').forEach(item => {
      item.addEventListener('click', async (e) => {
        if (e.target.closest('.saved-item-delete')) return;
        
        const key = item.dataset.key;
        const styles = await loadStyles();
        const data = styles[key];
        
        if (data) {
          elements.cssEditor.value = data.css || '';
          elements.enableToggle.checked = data.enabled !== false;
          setMatchType(key.split(':')[0]);
        }
      });
    });
  }

  // スタイルを保存
  async function saveStyle() {
    const css = elements.cssEditor.value.trim();
    const matchType = getMatchType();
    const enabled = elements.enableToggle.checked;
    const key = getUrlKey(currentUrl, matchType);

    if (!css) {
      showStatus('CSSを入力してください', 'error');
      return;
    }

    await chrome.storage.local.set({
      [key]: {
        css,
        enabled,
        url: currentUrl,
        matchType,
        updatedAt: Date.now()
      }
    });

    showStatus('保存しました！');
    updateSavedList();

    // コンテンツスクリプトにスタイル適用を通知
    if (currentTab?.id) {
      chrome.tabs.sendMessage(currentTab.id, { 
        action: 'applyStyle', 
        css: enabled ? css : '',
        enabled
      });
    }
  }

  // スタイルを削除
  async function deleteStyle() {
    const matchType = getMatchType();
    const key = getUrlKey(currentUrl, matchType);

    await chrome.storage.local.remove(key);
    elements.cssEditor.value = '';
    showStatus('削除しました');
    updateSavedList();

    // コンテンツスクリプトに通知
    if (currentTab?.id) {
      chrome.tabs.sendMessage(currentTab.id, { action: 'removeStyle' });
    }
  }

  // 初期化
  async function init() {
    currentTab = await getCurrentTab();
    currentUrl = currentTab?.url || '';
    
    elements.currentUrl.textContent = currentUrl;

    // 現在のURLに適用されるスタイルを検索
    const match = await findMatchingStyle(currentUrl);
    if (match) {
      elements.cssEditor.value = match.data.css || '';
      elements.enableToggle.checked = match.data.enabled !== false;
      setMatchType(match.type);
    }

    updateSavedList();
  }

  // イベントリスナー
  elements.saveBtn.addEventListener('click', saveStyle);
  elements.deleteBtn.addEventListener('click', deleteStyle);

  elements.enableToggle.addEventListener('change', async () => {
    const matchType = getMatchType();
    const key = getUrlKey(currentUrl, matchType);
    const styles = await loadStyles();
    
    if (styles[key]) {
      styles[key].enabled = elements.enableToggle.checked;
      await chrome.storage.local.set({ [key]: styles[key] });
      
      if (currentTab?.id) {
        chrome.tabs.sendMessage(currentTab.id, { 
          action: 'applyStyle', 
          css: elements.enableToggle.checked ? styles[key].css : '',
          enabled: elements.enableToggle.checked
        });
      }
    }
  });

  // Ctrl+S で保存
  elements.cssEditor.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      saveStyle();
    }
  });

  init();
});
