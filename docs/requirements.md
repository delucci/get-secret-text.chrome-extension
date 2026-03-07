# 要件定義: Get Secret Text Chrome Extension

## 1. 概要

ユーザーが保存した秘密テキスト（パスワード、APIキー、メモなど）を、生体認証を通じて安全にクリップボードへコピーできるChrome拡張機能。

## 2. ユーザーストーリー

### 基本フロー
1. ユーザーがポップアップを開く
2. 保存済みのデータ一覧が表示される（内容は非表示）
3. コピーしたい項目を選択する
4. PRF有効かつ暗号化済みアイテムの場合、生体認証（指紋/顔認証）が求められる
5. 認証成功後（またはPRF無効時は即座に）、選択した秘密テキストがクリップボードにコピーされる
6. 一定時間後にクリップボードが自動クリアされる

### データ管理フロー
1. オプションページでデータの追加・編集・削除ができる
2. PRF有効時はデータの追加・編集時に生体認証が必要（無効時は不要）
3. 各データには「ラベル」と「秘密テキスト」を持つ

## 3. 機能要件

### 3.1 生体認証（オプション）
- WebAuthn API を使用（オプションページで有効/無効を切替可能、デフォルト: 無効）
- デバイスのプラットフォーム認証器（Touch ID, Windows Hello等）を利用
- PRF拡張（hmac-secret）を使ってデータ暗号化キーを導出
- PRF無効時はBase64エンコードのみで保存（端末のロック機能で保護する前提）
- 認証器が利用不可の場合はエラーメッセージを表示

### 3.2 データ保存
- chrome.storage.local に暗号化して保存
- 保存データの構造:
  - `id`: 一意識別子（UUID）
  - `label`: 表示用ラベル（平文）
  - `encryptedValue`: 暗号化された秘密テキスト（PRF無効時はBase64エンコード）
  - `iv`: 暗号化に使用したIV（PRF無効時は空文字）
  - `encrypted`: PRFで暗号化されているかどうかのフラグ
  - `createdAt`: 作成日時
  - `updatedAt`: 更新日時
- PRF有効時: AES-GCM で暗号化（WebAuthn PRFから導出したキーを使用）
- PRF無効時: Base64エンコードのみ

### 3.3 クリップボード操作
- Clipboard API (navigator.clipboard.writeText) を使用
- コピー成功時にトースト通知を表示
- コピー後、設定可能な時間（デフォルト30秒）でクリップボードを自動クリア

### 3.4 ポップアップUI
- 保存済みデータの一覧表示（ラベルのみ）
- 各項目にコピーボタン
- 検索/フィルター機能（項目が多い場合）
- データが未登録の場合はオプションページへの誘導

### 3.5 オプションページ
- データの追加・編集・削除（CRUD）
- WebAuthn PRF 暗号化の有効/無効切替（Security セクション）
- クリップボード自動クリア時間の設定
- データのエクスポート/インポート（暗号化されたまま）

## 4. 非機能要件

### 4.1 セキュリティ
- PRF有効時: 秘密テキストはAES-GCMで暗号化して保存
- PRF無効時: Base64エンコードで保存（端末のロック機能で保護する前提）
- メモリ上の秘密テキストは使用後速やかに破棄
- Content Security Policy を厳格に設定
- 外部通信は一切行わない（完全オフライン動作）

### 4.2 対応環境
- Chrome 116以降（WebAuthn PRF拡張を使用する場合）
- PRF無効モードでは WebAuthn 非対応端末でも動作可能
- Manifest V3

### 4.3 技術選定
- UI: Preact
- ビルド: Vite + @crxjs/vite-plugin
- テスト: Vitest
- 言語: TypeScript (strict mode)

### 4.4 パフォーマンス
- ポップアップの初期表示: 200ms以内
- 認証後のコピー完了: 100ms以内

## 5. 画面構成

### ポップアップ（popup.html）
```
+---------------------------+
|  Get Secret Text      [+] |
+---------------------------+
|  [Search...]              |
+---------------------------+
|  Label 1          [Copy]  |
|  Label 2          [Copy]  |
|  Label 3          [Copy]  |
+---------------------------+
```

### オプションページ（options.html）
```
+-----------------------------------+
|  Settings                         |
+-----------------------------------+
|  Saved Items                      |
|  +-----------------------------+  |
|  | Label 1  [Edit] [Delete]   |  |
|  | Label 2  [Edit] [Delete]   |  |
|  +-----------------------------+  |
|  [+ Add New Item]                 |
+-----------------------------------+
|  Clipboard                        |
|  Auto-clear: [30] seconds        |
+-----------------------------------+
|  Data                             |
|  [Export] [Import]                |
+-----------------------------------+
```

## 6. 技術仕様

### 初回セットアップフロー
1. 拡張機能インストール時に `chrome.runtime.onInstalled` でオプションページを自動で開く
2. PRF はデフォルト無効のため、初回セットアップは不要（すぐにデータ追加可能）
3. PRF を有効にする場合、オプションページの Security セクションでトグルを ON にすると WebAuthn 認証器の登録が始まる

### WebAuthn PRF フロー
1. 初回セットアップ: `navigator.credentials.create()` で認証器を登録（PRF拡張有効）
2. 認証時: `navigator.credentials.get()` で認証 + PRF出力を取得
3. PRF出力からHKDFでAES-GCMキーを導出
4. このキーでデータを暗号化/復号

### データフロー

#### PRF有効時
```
[ユーザー入力] → [WebAuthn認証] → [PRF出力] → [HKDF] → [AES-GCMキー]
                                                            ↓
[平文データ] → [AES-GCM暗号化] → [chrome.storage.local保存] (encrypted: true)
[chrome.storage.local読取] → [AES-GCM復号] → [クリップボードコピー]
```

#### PRF無効時
```
[平文データ] → [Base64エンコード] → [chrome.storage.local保存] (encrypted: false)
[chrome.storage.local読取] → [Base64デコード] → [クリップボードコピー]
```

---

## 7. 変更仕様

### 7.1 WebAuthn PRF のオプション化

#### 背景
端末によっては WebAuthn PRF 拡張が利用できないケースがある。端末自体にロック機構（Touch ID、パスコード等）が備わっている前提で、認証なしでも利用可能とする。

#### 変更内容

**設定の追加**
- `AppSettings` に `usePrf: boolean` を追加（デフォルト: `false`）
- オプションページの Security セクションにトグル（チェックボックス）を配置
- PRF を有効にする際、未登録であれば WebAuthn 認証器の登録フローを実行

**データ構造の変更**
- `SecretItem` に `encrypted: boolean` フィールドを追加
  - `true`: WebAuthn PRF で暗号化済み（AES-GCM）
  - `false`: Base64 エンコードのみ（暗号化なし）

**PRF OFF 時の動作**
- データ保存時: 平文を Base64 エンコードして `encryptedValue` に格納、`iv` は空文字、`encrypted` は `false`
- データ読取時: `encryptedValue` を Base64 デコードして平文を復元（認証不要）
- 初回セットアップ: 不要（`isSetupComplete()` は常に `true` を返す）

**PRF ON 時の動作**
- 従来通り WebAuthn 認証 → PRF 出力 → HKDF → AES-GCM で暗号化/復号
- `encrypted` は `true`

**既存データとの互換性**
- 各アイテムの `encrypted` フラグにより、PRF ON/OFF 混在のデータを正しく処理
- PRF ON で保存したデータは PRF OFF に切り替えても復号に認証が必要

#### 影響範囲
- `src/lib/types.ts` — `SecretItem`, `AppSettings`, `DEFAULT_SETTINGS`
- `src/lib/crypto.ts` — `encodePlain()`, `decodePlain()` 追加
- `src/lib/storage.ts` — `isSetupComplete()`, `updateItem()` 型変更
- `src/popup/app.tsx` — `encrypted` フラグに応じた分岐
- `src/options/app.tsx` — PRF トグル UI、セットアップ画面廃止
