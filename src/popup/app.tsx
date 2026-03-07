import { useCallback, useEffect, useState } from "preact/hooks";
import { authenticate } from "@/lib/auth";
import { decodePlain, decrypt, deriveKey } from "@/lib/crypto";
import { getCredential, getItems, getSettings, isSetupComplete } from "@/lib/storage";
import type { SecretItem } from "@/lib/types";

export function App() {
  const [items, setItems] = useState<SecretItem[]>([]);
  const [filter, setFilter] = useState("");
  const [setupDone, setSetupDone] = useState<boolean | null>(null);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [copyingId, setCopyingId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const done = await isSetupComplete();
      setSetupDone(done);
      if (done) {
        setItems(await getItems());
      }
    })();
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2000);
  }, []);

  const handleCopy = useCallback(async (item: SecretItem) => {
    setError("");
    setCopyingId(item.id);
    try {
      let plaintext: string;

      if (item.encrypted) {
        // PRF暗号化されたアイテム: 生体認証が必要
        const credential = await getCredential();
        if (!credential) throw new Error("認証情報が見つかりません");
        const prfOutput = await authenticate(credential);
        const key = await deriveKey(prfOutput);
        plaintext = await decrypt(key, item.encryptedValue, item.iv);
      } else {
        // 非暗号化アイテム: Base64デコードのみ
        plaintext = decodePlain(item.encryptedValue);
      }

      await navigator.clipboard.writeText(plaintext);

      // クリップボード自動クリアをスケジュール
      const settings = await getSettings();
      chrome.runtime.sendMessage({
        type: "schedule-clipboard-clear",
        seconds: settings.clipboardClearSeconds,
      });

      showToast("コピーしました");
    } catch (e) {
      setError(e instanceof Error ? e.message : "エラーが発生しました");
    } finally {
      setCopyingId(null);
    }
  }, [showToast]);

  const openOptions = useCallback(() => {
    chrome.runtime.openOptionsPage();
  }, []);

  // クリップボードクリアメッセージを受信
  useEffect(() => {
    const listener = (message: { type: string }) => {
      if (message.type === "clear-clipboard") {
        navigator.clipboard.writeText("").catch(() => {});
        showToast("クリップボードをクリアしました");
      }
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, [showToast]);

  const filtered = items.filter((item) =>
    item.label.toLowerCase().includes(filter.toLowerCase()),
  );

  // ロード中
  if (setupDone === null) return null;

  // 未セットアップ（PRF ON かつ未登録の場合のみ）
  if (!setupDone) {
    return (
      <div>
        <div class="header">
          <h1>Get Secret Text</h1>
        </div>
        <div class="setup-required">
          <p>生体認証のセットアップが必要です</p>
          <a onClick={openOptions}>セットアップを開始</a>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div class="header">
        <h1>Get Secret Text</h1>
        <div class="header-actions">
          <button onClick={openOptions} title="設定">+</button>
        </div>
      </div>

      {items.length > 0 && (
        <div class="search-bar">
          <input
            type="text"
            placeholder="検索..."
            value={filter}
            onInput={(e) => setFilter((e.target as HTMLInputElement).value)}
          />
        </div>
      )}

      {error && <div class="error-msg">{error}</div>}

      <div class="item-list">
        {filtered.length === 0 && items.length === 0 && (
          <div class="empty-state">
            <p>データが登録されていません</p>
            <a onClick={openOptions}>オプションページで追加</a>
          </div>
        )}
        {filtered.length === 0 && items.length > 0 && (
          <div class="empty-state">
            <p>一致する項目がありません</p>
          </div>
        )}
        {filtered.map((item) => (
          <button
            class="item-row"
            key={item.id}
            onClick={() => handleCopy(item)}
            disabled={copyingId === item.id}
          >
            <span class="item-label">{item.label}</span>
            {copyingId === item.id && <span class="item-loading">...</span>}
          </button>
        ))}
      </div>

      <div class={`toast ${toast ? "visible" : ""}`}>{toast}</div>
    </div>
  );
}
