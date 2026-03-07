/** WebAuthn認証ユーティリティ（PRF拡張対応） */

import { fromBase64, toBase64 } from "./crypto";
import type { StoredCredential } from "./types";

/** PRF拡張で使うソルト（固定値） */
const PRF_SALT = new TextEncoder().encode("get-secret-text-prf-salt");

/** PRF拡張の結果型 */
interface PrfExtensionResults {
  prf?: {
    results?: {
      first?: ArrayBuffer;
    };
  };
}

/** Relying Party情報 */
function getRpId(): string {
  // Chrome拡張のオリジンからRP IDを取得
  return chrome.runtime.id;
}

/** WebAuthn認証器がPRF拡張をサポートしているか確認 */
export async function isPlatformAuthenticatorAvailable(): Promise<boolean> {
  if (!window.PublicKeyCredential) return false;
  return PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
}

/** 認証器を登録し、PRF出力を取得 */
export async function registerCredential(): Promise<{
  credential: StoredCredential;
  prfOutput: ArrayBuffer;
}> {
  const rpId = getRpId();
  const userId = crypto.getRandomValues(new Uint8Array(16));

  const credential = (await navigator.credentials.create({
    publicKey: {
      rp: { id: rpId, name: "Get Secret Text" },
      user: {
        id: userId,
        name: "user",
        displayName: "User",
      },
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      pubKeyCredParams: [
        { alg: -7, type: "public-key" }, // ES256
        { alg: -257, type: "public-key" }, // RS256
      ],
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        userVerification: "required",
        residentKey: "preferred",
      },
      extensions: {
        prf: { eval: { first: PRF_SALT } },
      } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential;

  if (!credential) {
    throw new Error("認証器の登録に失敗しました");
  }

  // PRF拡張の結果を取得
  const extResults = credential.getClientExtensionResults() as AuthenticationExtensionsClientOutputs & PrfExtensionResults;
  const prfOutput = extResults.prf?.results?.first;
  if (!prfOutput) {
    throw new Error(
      "PRF拡張がサポートされていません。Chrome 116以降が必要です。",
    );
  }

  const response = credential.response as AuthenticatorAttestationResponse;

  return {
    credential: {
      credentialId: toBase64(credential.rawId),
      publicKey: toBase64(response.getPublicKey()!),
    },
    prfOutput,
  };
}

/** 認証してPRF出力を取得 */
export async function authenticate(
  storedCredential: StoredCredential,
): Promise<ArrayBuffer> {
  const rpId = getRpId();

  const assertion = (await navigator.credentials.get({
    publicKey: {
      rpId,
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      allowCredentials: [
        {
          id: fromBase64(storedCredential.credentialId),
          type: "public-key",
          transports: ["internal"],
        },
      ],
      userVerification: "required",
      extensions: {
        prf: { eval: { first: PRF_SALT } },
      } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential;

  if (!assertion) {
    throw new Error("認証に失敗しました");
  }

  const extResults = assertion.getClientExtensionResults() as AuthenticationExtensionsClientOutputs & PrfExtensionResults;
  const prfOutput = extResults.prf?.results?.first;
  if (!prfOutput) {
    throw new Error("PRF出力の取得に失敗しました");
  }

  return prfOutput;
}
