/** Service Worker: インストール時にオプションページを開く & クリップボードクリアのアラーム管理 */

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    // 初回インストール時にオプションページを開く
    chrome.runtime.openOptionsPage();
  }
});

/** クリップボードクリア用のアラーム */
const CLIPBOARD_CLEAR_ALARM = "clipboard-clear";

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === CLIPBOARD_CLEAR_ALARM) {
    // Service Workerからはクリップボードに直接アクセスできないため、
    // オフスクリーンドキュメントまたはメッセージでポップアップに通知
    // ここではメッセージを送信して、開いているページ側でクリアする
    chrome.runtime.sendMessage({ type: "clear-clipboard" }).catch(() => {
      // ポップアップが閉じている場合は無視
    });
  }
});

/** メッセージハンドラ */
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "schedule-clipboard-clear") {
    const seconds = message.seconds as number;
    chrome.alarms.create(CLIPBOARD_CLEAR_ALARM, {
      delayInMinutes: seconds / 60,
    });
    sendResponse({ ok: true });
  }
  return false;
});
