/** AES-GCM暗号化・復号ユーティリティ */

/** Base64エンコード */
export function toBase64(buffer: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)));
}

/** Base64デコード */
export function fromBase64(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/** PRF出力からHKDFでAES-GCMキーを導出 */
export async function deriveKey(prfOutput: ArrayBuffer): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    prfOutput,
    "HKDF",
    false,
    ["deriveKey"],
  );

  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: new TextEncoder().encode("get-secret-text-salt"),
      info: new TextEncoder().encode("get-secret-text-aes-key"),
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/** AES-GCMで暗号化 */
export async function encrypt(
  key: CryptoKey,
  plaintext: string,
): Promise<{ ciphertext: string; iv: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoded,
  );
  return {
    ciphertext: toBase64(encrypted),
    iv: toBase64(iv.buffer),
  };
}

/** AES-GCMで復号 */
export async function decrypt(
  key: CryptoKey,
  ciphertext: string,
  iv: string,
): Promise<string> {
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(iv) },
    key,
    fromBase64(ciphertext),
  );
  return new TextDecoder().decode(decrypted);
}

/** PRFなし: 平文をBase64エンコードして保存 */
export function encodePlain(plaintext: string): string {
  return toBase64(new TextEncoder().encode(plaintext).buffer);
}

/** PRFなし: Base64デコードして平文を復元 */
export function decodePlain(encoded: string): string {
  return new TextDecoder().decode(fromBase64(encoded));
}
