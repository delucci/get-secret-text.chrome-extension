# Get Secret Text

生体認証（WebAuthn）を使って保存済みの秘密テキストデータを安全に取得し、クリップボードにコピーするChrome拡張機能。

## Features

- Touch ID / Windows Hello などの生体認証でデータを保護
- WebAuthn PRF拡張によるデータ暗号化（AES-GCM）
- ポップアップから1クリック+生体認証でクリップボードにコピー
- クリップボードの自動クリア（デフォルト30秒）
- データのエクスポート/インポート
- 完全オフライン動作（外部通信なし）

## Requirements

- Chrome 116以降（WebAuthn PRF拡張サポート）
- Touch ID / Windows Hello 等の生体認証デバイス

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

- 秘密テキストは WebAuthn PRF拡張から導出した AES-GCM キーで暗号化され、`chrome.storage.local` に保存される
- 平文がストレージに書き込まれることはない
- 外部通信は一切行わない（`host_permissions` なし、Content Script なし）

### クリップボード

- コピー後、設定した時間（デフォルト30秒）でクリップボードを自動クリア

### 重要な注意点

- **WebAuthn認証器をリセットすると、保存済みデータは全て復号不可能になる**（PRFキーが失われるため）
- エクスポート/インポートは暗号化されたまま行われるため、**同じ認証器でないと復号できない**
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
