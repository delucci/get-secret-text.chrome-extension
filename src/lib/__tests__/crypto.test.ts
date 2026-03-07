import { describe, expect, it } from "vitest";
import { decrypt, deriveKey, encrypt, fromBase64, toBase64 } from "../crypto";

describe("toBase64 / fromBase64", () => {
  it("ArrayBuffer を Base64 に変換して復元できる", () => {
    const original = new Uint8Array([1, 2, 3, 4, 5]);
    const base64 = toBase64(original.buffer);
    const restored = new Uint8Array(fromBase64(base64));
    expect(restored).toEqual(original);
  });

  it("空のバッファを変換できる", () => {
    const base64 = toBase64(new ArrayBuffer(0));
    const restored = fromBase64(base64);
    expect(restored.byteLength).toBe(0);
  });
});

describe("deriveKey / encrypt / decrypt", () => {
  it("暗号化した文字列を復号できる", async () => {
    // テスト用のPRF出力を模擬
    const prfOutput = crypto.getRandomValues(new Uint8Array(32)).buffer;
    const key = await deriveKey(prfOutput);

    const plaintext = "これはテスト用の秘密テキストです";
    const { ciphertext, iv } = await encrypt(key, plaintext);

    // 暗号化されたデータは元のテキストと異なる
    expect(ciphertext).not.toBe(plaintext);

    // 復号すると元に戻る
    const decrypted = await decrypt(key, ciphertext, iv);
    expect(decrypted).toBe(plaintext);
  });

  it("異なるキーでは復号できない", async () => {
    const prfOutput1 = crypto.getRandomValues(new Uint8Array(32)).buffer;
    const prfOutput2 = crypto.getRandomValues(new Uint8Array(32)).buffer;
    const key1 = await deriveKey(prfOutput1);
    const key2 = await deriveKey(prfOutput2);

    const { ciphertext, iv } = await encrypt(key1, "secret");
    await expect(decrypt(key2, ciphertext, iv)).rejects.toThrow();
  });

  it("同じ平文でも毎回異なる暗号文を生成する（IVが異なる）", async () => {
    const prfOutput = crypto.getRandomValues(new Uint8Array(32)).buffer;
    const key = await deriveKey(prfOutput);

    const result1 = await encrypt(key, "same text");
    const result2 = await encrypt(key, "same text");

    expect(result1.iv).not.toBe(result2.iv);
    expect(result1.ciphertext).not.toBe(result2.ciphertext);
  });
});
