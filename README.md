# Get Secret Text

生体認証（WebAuthn）を使って保存済みの秘密テキストデータを安全に取得し、クリップボードにコピーするChrome拡張機能。

## Features

- ポップアップから1クリックで秘密テキストをクリップボードにコピー
- WebAuthn PRF拡張によるデータ暗号化（AES-GCM）をオプションで利用可能
- PRF無効時でも端末のロック機能を前提に安全に利用可能
- クリップボードの自動クリア（デフォルト30秒）
- データのエクスポート/インポート
- 完全オフライン動作（外部通信なし）

## Requirements

- Chrome 116以降
- PRF暗号化を利用する場合: Touch ID / Windows Hello 等の生体認証デバイス

## Development

### Setup

```bash
npm install
```

### Commands

```bash
npm run dev      # 開発サーバー起動
npm run build    # プロダクションビルド (dist/)
npm run test     # テスト実行
npm run lint     # Lint
```

### Chrome に読み込む

1. `npm run build` を実行
2. Chrome で `chrome://extensions` を開く
3. 「デベロッパーモード」を有効にする
4. 「パッケージ化されていない拡張機能を読み込む」から `dist/` フォルダを選択

## Security & Data Lifecycle

### データの保存

- **PRF有効時**: 秘密テキストは WebAuthn PRF拡張から導出した AES-GCM キーで暗号化され、`chrome.storage.local` に保存される
- **PRF無効時（デフォルト）**: 秘密テキストは Base64 エンコードされて `chrome.storage.local` に保存される。端末自体のロック機能でデータを保護する前提
- 各アイテムは `encrypted` フラグで暗号化状態を個別管理
- 外部通信は一切行わない（`host_permissions` なし、Content Script なし）

### クリップボード

- コピー後、設定した時間（デフォルト30秒）でクリップボードを自動クリア

### 重要な注意点

- **PRF有効時**: WebAuthn認証器をリセットすると、PRFで暗号化されたデータは全て復号不可能になる（PRFキーが失われるため）
- **PRF有効時**: エクスポート/インポートは暗号化されたまま行われるため、同じ認証器でないと復号できない
- PRF無効で保存されたデータはエクスポート/インポート後も認証なしで利用可能
- 拡張機能をアンインストールすると `chrome.storage.local` のデータも削除される

## Tech Stack

- Chrome Extension Manifest V3
- TypeScript (strict mode)
- Preact
- Vite + @crxjs/vite-plugin
- Vitest

## TODO

- [ ] GitHub Releases でビルド済みZIPを配布し、一般ユーザーがビルド不要でインストールできるようにする
- [ ] Chrome Web Store への公開
- [ ] リリースビルド用のGitHub Actions CI/CDの整備
