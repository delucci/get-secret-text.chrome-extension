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
- 秘密データは chrome.storage.local に暗号化して保存
- 生体認証には WebAuthn API を使用し、PRF拡張でデータ暗号化キーを導出
- ポップアップから1クリック+生体認証でクリップボードにコピー

## Development
- ビルド: `npm run build`
- 開発: `npm run dev`
- Lint: `npm run lint`
- テスト: `npm run test`

## Setup Flow
- 初回インストール時にオプションページを自動で開く
- オプションページでWebAuthn認証器を登録（セットアップ）
- セットアップ完了後にデータの追加が可能になる

## Conventions
- 言語: TypeScript strict mode
- コードのコメントは日本語
- commit message は英語
- ファイル名はkebab-case
