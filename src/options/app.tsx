import { useCallback, useEffect, useState } from "preact/hooks";
import {
  isPlatformAuthenticatorAvailable,
  registerCredential,
  authenticate,
} from "@/lib/auth";
import { deriveKey, encrypt } from "@/lib/crypto";
import {
  addItem,
  deleteItem,
  exportData,
  getCredential,
  getItems,
  getSettings,
  importData,
  isSetupComplete,
  saveCredential,
  saveSettings,
  updateItem,
} from "@/lib/storage";
import type { AppSettings, SecretItem, StoredCredential } from "@/lib/types";
import { DEFAULT_SETTINGS } from "@/lib/types";

type View = "setup" | "main";

export function App() {
  const [view, setView] = useState<View | null>(null);
  const [items, setItems] = useState<SecretItem[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [credential, setCredential] = useState<StoredCredential | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  // 編集フォームの状態
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formLabel, setFormLabel] = useState("");
  const [formValue, setFormValue] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);

  const reload = useCallback(async () => {
    const done = await isSetupComplete();
    if (!done) {
      setView("setup");
      return;
    }
    setView("main");
    const [itemsData, settingsData, cred] = await Promise.all([
      getItems(),
      getSettings(),
      getCredential(),
    ]);
    setItems(itemsData);
    setSettings(settingsData);
    setCredential(cred);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const showSuccess = useCallback((msg: string) => {
    setSuccess(msg);
    setError("");
    setTimeout(() => setSuccess(""), 3000);
  }, []);

  /** セットアップ: WebAuthn認証器を登録 */
  const handleSetup = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const available = await isPlatformAuthenticatorAvailable();
      if (!available) {
        throw new Error(
          "この端末では生体認証が利用できません。Touch IDまたはWindows Helloが必要です。",
        );
      }
      const result = await registerCredential();
      await saveCredential(result.credential);
      showSuccess("セットアップが完了しました");
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "セットアップに失敗しました");
    } finally {
      setLoading(false);
    }
  }, [reload, showSuccess]);

  /** アイテムを追加 */
  const handleAdd = useCallback(async () => {
    if (!formLabel.trim() || !formValue.trim()) {
      setError("ラベルと秘密テキストを入力してください");
      return;
    }
    setError("");
    setLoading(true);
    try {
      if (!credential) throw new Error("認証情報が見つかりません");
      const prfOutput = await authenticate(credential);
      const key = await deriveKey(prfOutput);
      const { ciphertext, iv } = await encrypt(key, formValue);

      const item: SecretItem = {
        id: crypto.randomUUID(),
        label: formLabel.trim(),
        encryptedValue: ciphertext,
        iv,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      await addItem(item);
      setFormLabel("");
      setFormValue("");
      setShowAddForm(false);
      showSuccess("追加しました");
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "追加に失敗しました");
    } finally {
      setLoading(false);
    }
  }, [formLabel, formValue, credential, reload, showSuccess]);

  /** アイテムを編集 */
  const handleEdit = useCallback(
    async (id: string) => {
      if (!formLabel.trim() || !formValue.trim()) {
        setError("ラベルと秘密テキストを入力してください");
        return;
      }
      setError("");
      setLoading(true);
      try {
        if (!credential) throw new Error("認証情報が見つかりません");
        const prfOutput = await authenticate(credential);
        const key = await deriveKey(prfOutput);
        const { ciphertext, iv } = await encrypt(key, formValue);

        await updateItem(id, {
          label: formLabel.trim(),
          encryptedValue: ciphertext,
          iv,
        });
        setEditingId(null);
        setFormLabel("");
        setFormValue("");
        showSuccess("更新しました");
        await reload();
      } catch (e) {
        setError(e instanceof Error ? e.message : "更新に失敗しました");
      } finally {
        setLoading(false);
      }
    },
    [formLabel, formValue, credential, reload, showSuccess],
  );

  /** アイテムを削除 */
  const handleDelete = useCallback(
    async (id: string) => {
      if (!confirm("このアイテムを削除しますか？")) return;
      setError("");
      try {
        await deleteItem(id);
        showSuccess("削除しました");
        await reload();
      } catch (e) {
        setError(e instanceof Error ? e.message : "削除に失敗しました");
      }
    },
    [reload, showSuccess],
  );

  /** 編集モードを開始 */
  const startEdit = useCallback((item: SecretItem) => {
    setEditingId(item.id);
    setFormLabel(item.label);
    setFormValue(""); // 秘密テキストは新しく入力する必要がある
    setShowAddForm(false);
    setError("");
  }, []);

  /** フォームをキャンセル */
  const cancelForm = useCallback(() => {
    setEditingId(null);
    setShowAddForm(false);
    setFormLabel("");
    setFormValue("");
    setError("");
  }, []);

  /** 設定を保存 */
  const handleSaveSettings = useCallback(
    async (seconds: number) => {
      const newSettings = { ...settings, clipboardClearSeconds: seconds };
      await saveSettings(newSettings);
      setSettings(newSettings);
      showSuccess("設定を保存しました");
    },
    [settings, showSuccess],
  );

  /** エクスポート */
  const handleExport = useCallback(async () => {
    try {
      const data = await exportData();
      const blob = new Blob([data], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "get-secret-text-backup.json";
      a.click();
      URL.revokeObjectURL(url);
      showSuccess("エクスポートしました");
    } catch (e) {
      setError(e instanceof Error ? e.message : "エクスポートに失敗しました");
    }
  }, [showSuccess]);

  /** インポート */
  const handleImport = useCallback(async () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        await importData(text);
        showSuccess("インポートしました");
        await reload();
      } catch (e) {
        setError(
          e instanceof Error ? e.message : "インポートに失敗しました",
        );
      }
    };
    input.click();
  }, [reload, showSuccess]);

  if (view === null) return null;

  // セットアップ画面
  if (view === "setup") {
    return (
      <div class="container">
        <h1>Get Secret Text</h1>
        <div class="section setup-screen">
          <h2>初回セットアップ</h2>
          <p>
            この拡張機能を使用するには、生体認証（Touch ID / Windows
            Hello）のセットアップが必要です。
          </p>
          <p>
            セットアップボタンを押すと、生体認証の登録が始まります。
          </p>
          <button
            class="btn btn-primary"
            onClick={handleSetup}
            disabled={loading}
          >
            {loading ? "セットアップ中..." : "セットアップを開始"}
          </button>
          {error && <div class="error-msg">{error}</div>}
        </div>
      </div>
    );
  }

  // メイン画面
  return (
    <div class="container">
      <h1>Get Secret Text - Settings</h1>

      {error && <div class="error-msg">{error}</div>}
      {success && <div class="success-msg">{success}</div>}

      {/* アイテム一覧 */}
      <div class="section">
        <h2>Saved Items</h2>
        {items.length === 0 && (
          <div class="empty-msg">データが登録されていません</div>
        )}
        {items.map((item) =>
          editingId === item.id ? (
            <div key={item.id}>
              <div class="form-group">
                <label>ラベル</label>
                <input
                  type="text"
                  value={formLabel}
                  onInput={(e) =>
                    setFormLabel((e.target as HTMLInputElement).value)
                  }
                />
              </div>
              <div class="form-group">
                <label>秘密テキスト（新しい値）</label>
                <textarea
                  value={formValue}
                  onInput={(e) =>
                    setFormValue((e.target as HTMLTextAreaElement).value)
                  }
                  placeholder="新しい秘密テキストを入力"
                />
              </div>
              <div class="form-actions">
                <button
                  class="btn btn-primary"
                  onClick={() => handleEdit(item.id)}
                  disabled={loading}
                >
                  {loading ? "保存中..." : "保存"}
                </button>
                <button class="btn btn-secondary" onClick={cancelForm}>
                  キャンセル
                </button>
              </div>
            </div>
          ) : (
            <div class="item-row" key={item.id}>
              <span class="item-label">{item.label}</span>
              <div class="item-actions">
                <button
                  class="btn btn-secondary"
                  onClick={() => startEdit(item)}
                >
                  Edit
                </button>
                <button
                  class="btn btn-danger"
                  onClick={() => handleDelete(item.id)}
                >
                  Delete
                </button>
              </div>
            </div>
          ),
        )}

        {/* 追加フォーム */}
        {showAddForm ? (
          <div style={{ marginTop: "16px" }}>
            <div class="form-group">
              <label>ラベル</label>
              <input
                type="text"
                value={formLabel}
                onInput={(e) =>
                  setFormLabel((e.target as HTMLInputElement).value)
                }
                placeholder="例: GitHub Token"
              />
            </div>
            <div class="form-group">
              <label>秘密テキスト</label>
              <textarea
                value={formValue}
                onInput={(e) =>
                  setFormValue((e.target as HTMLTextAreaElement).value)
                }
                placeholder="秘密テキストを入力"
              />
            </div>
            <div class="form-actions">
              <button
                class="btn btn-primary"
                onClick={handleAdd}
                disabled={loading}
              >
                {loading ? "追加中..." : "追加"}
              </button>
              <button class="btn btn-secondary" onClick={cancelForm}>
                キャンセル
              </button>
            </div>
          </div>
        ) : (
          <button
            class="btn btn-primary"
            style={{ marginTop: "12px" }}
            onClick={() => {
              setShowAddForm(true);
              setEditingId(null);
              setFormLabel("");
              setFormValue("");
            }}
          >
            + Add New Item
          </button>
        )}
      </div>

      {/* 設定 */}
      <div class="section">
        <h2>Clipboard</h2>
        <div class="setting-row">
          <span>Auto-clear:</span>
          <input
            type="number"
            min="5"
            max="300"
            value={settings.clipboardClearSeconds}
            onChange={(e) =>
              handleSaveSettings(
                parseInt((e.target as HTMLInputElement).value, 10) || 30,
              )
            }
          />
          <span>seconds</span>
        </div>
      </div>

      {/* データ */}
      <div class="section">
        <h2>Data</h2>
        <div class="data-actions">
          <button class="btn btn-secondary" onClick={handleExport}>
            Export
          </button>
          <button class="btn btn-secondary" onClick={handleImport}>
            Import
          </button>
        </div>
      </div>
    </div>
  );
}
