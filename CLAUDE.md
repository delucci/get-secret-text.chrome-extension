# Get Secret Text - Chrome Extension

## Project Overview
生体認証（WebAuthn）を使って保存済みの秘密テキストデータを安全に取得し、クリップボードにコピーするChrome拡張機能。

## Tech Stack
- Chrome Extension Manifest V3
- TypeScript (strict mode)
- Preact (UI framework)
- Vite + @crxjs/vite-plugin (build tool)
- Vitest (testing)
- Web Authentication API (WebAuthn) for biometric authentication
- Chrome Storage API (chrome.storage.local) for encrypted data storage
- Clipboard API

## Project Structure
```
src/
  popup/        # Popup UI (HTML/CSS/TS)
  background/   # Service Worker
  options/      # Options page for managing saved data
  lib/          # Shared utilities (crypto, auth, storage)
manifest.json
```

## Architecture Decisions
- Manifest V3 を使用（Chrome Web Store の要件）
- WebAuthn PRF 暗号化はオプション（デフォルト: 無効）
  - 有効時: PRF拡張でAES-GCMキーを導出し暗号化して保存
  - 無効時: Base64エンコードのみ（端末のロック機能で保護する前提）
- 各アイテムは `encrypted` フラグで暗号化状態を個別管理（PRF ON/OFF 混在対応）
- ポップアップから1クリック（+PRF有効時は生体認証）でクリップボードにコピー

## Development
- ビルド: `npm run build`
- 開発: `npm run dev`
- Lint: `npm run lint`
- テスト: `npm run test`

## Setup Flow
- 初回インストール時にオプションページを自動で開く
- PRFはデフォルト無効のため、初回セットアップ不要（すぐにデータ追加可能）
- PRFを有効にする場合はオプションページの Security セクションで切替 → WebAuthn認証器を登録

## Conventions
- 言語: TypeScript strict mode
- コードのコメントは日本語
- commit message は英語
- ファイル名はkebab-case
