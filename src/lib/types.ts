/** 保存データの型定義 */
export interface SecretItem {
  id: string;
  label: string;
  encryptedValue: string; // Base64エンコード
  iv: string; // Base64エンコード
  createdAt: number;
  updatedAt: number;
}

/** WebAuthn認証情報 */
export interface StoredCredential {
  credentialId: string; // Base64エンコード
  publicKey: string; // Base64エンコード
}

/** アプリ設定 */
export interface AppSettings {
  clipboardClearSeconds: number;
}

/** ストレージ全体の型 */
export interface StorageData {
  credential: StoredCredential | null;
  items: SecretItem[];
  settings: AppSettings;
}

export const DEFAULT_SETTINGS: AppSettings = {
  clipboardClearSeconds: 30,
};
