import { useCallback, useEffect, useState } from "preact/hooks";
import {
  isPlatformAuthenticatorAvailable,
  registerCredential,
  authenticate,
} from "@/lib/auth";
import { deriveKey, encodePlain, encrypt } from "@/lib/crypto";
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

export function App() {
  const [setupDone, setSetupDone] = useState<boolean | null>(null);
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
    const [done, itemsData, settingsData, cred] = await Promise.all([
      isSetupComplete(),
      getItems(),
      getSettings(),
      getCredential(),
    ]);
    setSetupDone(done);
    setItems(itemsData);
    setSettings(settingsData);
    setCredential(cred);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const showSuccessMsg = useCallback((msg: string) => {
    setSuccess(msg);
    setError("");
    setTimeout(() => setSuccess(""), 3000);
  }, []);

  /** PRF設定を切り替え */
  const handleTogglePrf = useCallback(
    async (enabled: boolean) => {
      if (enabled && !credential) {
        // PRFを有効にするにはセットアップが必要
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
          const newSettings = { ...settings, usePrf: true };
          await saveSettings(newSettings);
          showSuccessMsg("生体認証を有効にしました");
          await reload();
        } catch (e) {
          setError(e instanceof Error ? e.message : "セットアップに失敗しました");
        } finally {
          setLoading(false);
        }
        return;
      }

      const newSettings = { ...settings, usePrf: enabled };
      await saveSettings(newSettings);
      setSettings(newSettings);
      showSuccessMsg(enabled ? "生体認証を有効にしました" : "生体認証を無効にしました");
    },
    [settings, credential, reload, showSuccessMsg],
  );

  /** アイテムを追加 */
  const handleAdd = useCallback(async () => {
    if (!formLabel.trim() || !formValue.trim()) {
      setError("ラベルと秘密テキストを入力してください");
      return;
    }
    setError("");
    setLoading(true);
    try {
      let encryptedValue: string;
      let iv: string;
      let encrypted: boolean;

      if (settings.usePrf) {
        if (!credential) throw new Error("認証情報が見つかりません");
        const prfOutput = await authenticate(credential);
        const key = await deriveKey(prfOutput);
        const result = await encrypt(key, formValue);
        encryptedValue = result.ciphertext;
        iv = result.iv;
        encrypted = true;
      } else {
        encryptedValue = encodePlain(formValue);
        iv = "";
        encrypted = false;
      }

      const item: SecretItem = {
        id: crypto.randomUUID(),
        label: formLabel.trim(),
        encryptedValue,
        iv,
        encrypted,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      await addItem(item);
      setFormLabel("");
      setFormValue("");
      setShowAddForm(false);
      showSuccessMsg("追加しました");
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "追加に失敗しました");
    } finally {
      setLoading(false);
    }
  }, [formLabel, formValue, settings, credential, reload, showSuccessMsg]);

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
        let encryptedValue: string;
        let iv: string;
        let encrypted: boolean;

        if (settings.usePrf) {
          if (!credential) throw new Error("認証情報が見つかりません");
          const prfOutput = await authenticate(credential);
          const key = await deriveKey(prfOutput);
          const result = await encrypt(key, formValue);
          encryptedValue = result.ciphertext;
          iv = result.iv;
          encrypted = true;
        } else {
          encryptedValue = encodePlain(formValue);
          iv = "";
          encrypted = false;
        }

        await updateItem(id, {
          label: formLabel.trim(),
          encryptedValue,
          iv,
          encrypted,
        });
        setEditingId(null);
        setFormLabel("");
        setFormValue("");
        showSuccessMsg("更新しました");
        await reload();
      } catch (e) {
        setError(e instanceof Error ? e.message : "更新に失敗しました");
      } finally {
        setLoading(false);
      }
    },
    [formLabel, formValue, settings, credential, reload, showSuccessMsg],
  );

  /** アイテムを削除 */
  const handleDelete = useCallback(
    async (id: string) => {
      if (!confirm("このアイテムを削除しますか？")) return;
      setError("");
      try {
        await deleteItem(id);
        showSuccessMsg("削除しました");
        await reload();
      } catch (e) {
        setError(e instanceof Error ? e.message : "削除に失敗しました");
      }
    },
    [reload, showSuccessMsg],
  );

  /** 編集モードを開始 */
  const startEdit = useCallback((item: SecretItem) => {
    setEditingId(item.id);
    setFormLabel(item.label);
    setFormValue("");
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

  /** クリップボード設定を保存 */
  const handleSaveClipboard = useCallback(
    async (seconds: number) => {
      const newSettings = { ...settings, clipboardClearSeconds: seconds };
      await saveSettings(newSettings);
      setSettings(newSettings);
      showSuccessMsg("設定を保存しました");
    },
    [settings, showSuccessMsg],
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
      showSuccessMsg("エクスポートしました");
    } catch (e) {
      setError(e instanceof Error ? e.message : "エクスポートに失敗しました");
    }
  }, [showSuccessMsg]);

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
        showSuccessMsg("インポートしました");
        await reload();
      } catch (e) {
        setError(
          e instanceof Error ? e.message : "インポートに失敗しました",
        );
      }
    };
    input.click();
  }, [reload, showSuccessMsg]);

  if (setupDone === null) return null;

  return (
    <div class="container">
      <h1>Get Secret Text - Settings</h1>

      {error && <div class="error-msg">{error}</div>}
      {success && <div class="success-msg">{success}</div>}

      {/* 生体認証（PRF）設定 */}
      <div class="section">
        <h2>Security</h2>
        <div class="setting-row">
          <label class="toggle-label">
            <input
              type="checkbox"
              checked={settings.usePrf}
              onChange={(e) =>
                handleTogglePrf((e.target as HTMLInputElement).checked)
              }
              disabled={loading}
            />
            <span>生体認証で暗号化 (WebAuthn PRF)</span>
          </label>
        </div>
        <p class="setting-description">
          {settings.usePrf
            ? "データは生体認証で暗号化されます。コピー時に認証が必要です。"
            : "データは暗号化されません。端末のロック機能でデータを保護してください。"}
        </p>
        {settings.usePrf && !credential && (
          <p class="setting-description" style={{ color: "#d32f2f" }}>
            生体認証のセットアップが必要です。チェックを入れ直してセットアップしてください。
          </p>
        )}
      </div>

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
              <span class="item-label">
                {item.label}
                {item.encrypted && <span class="badge-encrypted">PRF</span>}
              </span>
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

      {/* クリップボード設定 */}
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
              handleSaveClipboard(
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
