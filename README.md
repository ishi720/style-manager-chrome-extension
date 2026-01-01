# Custom Style Manager

URLごとにカスタムCSSスタイルを保存・適用できるChrome拡張機能です。

## 機能

- **URLごとのスタイル管理**: 各サイトに独自のCSSを適用
- **3つのマッチングモード**:
  - **完全一致**: 特定のページのみに適用
  - **ドメイン全体**: サイト全体に適用
  - **URL前方一致**: 特定のパス以下に適用
- **有効/無効の切り替え**: スタイルを削除せずに一時的にオフにできる
- **SPA対応**: シングルページアプリケーションでもURL変更を検知

## インストール方法

1. このフォルダをダウンロードまたはクローン
2. Chromeで `chrome://extensions/` を開く
3. 右上の「デベロッパーモード」をオンにする
4. 「パッケージ化されていない拡張機能を読み込む」をクリック
5. このフォルダを選択

## 使い方

1. スタイルを変更したいサイトを開く
2. 拡張機能アイコンをクリックしてポップアップを開く
3. CSSエディタにカスタムスタイルを入力
4. マッチングタイプを選択
5. 「保存」をクリック

### ショートカット

- `Ctrl+S` / `Cmd+S`: エディタ内で保存

## 例

```css
/* ダークモード化 */
body {
  background: #1a1a1a !important;
  color: #e0e0e0 !important;
}

/* 広告を非表示 */
.ad-container, [class*="advertisement"] {
  display: none !important;
}

/* フォントサイズ変更 */
article {
  font-size: 18px !important;
  line-height: 1.8 !important;
}
```

## ファイル構成

```
custom-style-manager/
├── manifest.json      # 拡張機能の設定
├── popup.html         # ポップアップUI
├── popup.css          # ポップアップのスタイル
├── popup.js           # ポップアップのロジック
├── content.js         # ページにスタイルを適用
└── icons/             # アイコン画像
```

## 注意事項

- `!important` を使用することで、サイトのデフォルトスタイルを上書きできます
- 一部のサイトではContent Security Policy (CSP) により制限される場合があります
