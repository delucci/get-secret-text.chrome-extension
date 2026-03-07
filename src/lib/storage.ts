/** chrome.storage.local のラッパー */

import type {
  AppSettings,
  SecretItem,
  StorageData,
  StoredCredential,
} from "./types";
import { DEFAULT_SETTINGS } from "./types";

/** ストレージから全データを取得 */
async function getAll(): Promise<StorageData> {
  const data = await chrome.storage.local.get([
    "credential",
    "items",
    "settings",
  ]);
  return {
    credential: data.credential ?? null,
    items: data.items ?? [],
    settings: { ...DEFAULT_SETTINGS, ...data.settings },
  };
}

/** 認証情報を保存 */
export async function saveCredential(
  credential: StoredCredential,
): Promise<void> {
  await chrome.storage.local.set({ credential });
}

/** 認証情報を取得 */
export async function getCredential(): Promise<StoredCredential | null> {
  const data = await getAll();
  return data.credential;
}

/** セットアップ済みかどうかを確認（PRF OFF なら常にtrue） */
export async function isSetupComplete(): Promise<boolean> {
  const settings = await getSettings();
  if (!settings.usePrf) return true;
  const credential = await getCredential();
  return credential !== null;
}

/** アイテム一覧を取得 */
export async function getItems(): Promise<SecretItem[]> {
  const data = await getAll();
  return data.items;
}

/** アイテムを追加 */
export async function addItem(item: SecretItem): Promise<void> {
  const items = await getItems();
  items.push(item);
  await chrome.storage.local.set({ items });
}

/** アイテムを更新 */
export async function updateItem(
  id: string,
  updates: Partial<Pick<SecretItem, "label" | "encryptedValue" | "iv" | "encrypted">>,
): Promise<void> {
  const items = await getItems();
  const index = items.findIndex((item) => item.id === id);
  if (index === -1) throw new Error("アイテムが見つかりません");
  items[index] = { ...items[index], ...updates, updatedAt: Date.now() };
  await chrome.storage.local.set({ items });
}

/** アイテムを削除 */
export async function deleteItem(id: string): Promise<void> {
  const items = await getItems();
  const filtered = items.filter((item) => item.id !== id);
  await chrome.storage.local.set({ items: filtered });
}

/** 設定を取得 */
export async function getSettings(): Promise<AppSettings> {
  const data = await getAll();
  return data.settings;
}

/** 設定を保存 */
export async function saveSettings(settings: AppSettings): Promise<void> {
  await chrome.storage.local.set({ settings });
}

/** 全データをエクスポート（暗号化されたまま） */
export async function exportData(): Promise<string> {
  const data = await getAll();
  return JSON.stringify({ items: data.items, settings: data.settings });
}

/** データをインポート */
export async function importData(json: string): Promise<void> {
  const data = JSON.parse(json) as Pick<StorageData, "items" | "settings">;
  if (!Array.isArray(data.items)) {
    throw new Error("無効なインポートデータです");
  }
  await chrome.storage.local.set({
    items: data.items,
    settings: { ...DEFAULT_SETTINGS, ...data.settings },
  });
}
