// =====================================================================
// LINE 送信ヘルパー (reply / push)
// =====================================================================

var LINE_API_BASE = 'https://api.line.me/v2/bot/message';

/**
 * reply: replyToken を使った返信
 * @param {string} replyToken
 * @param {string|Object} payload  文字列ならtext、objectならそのまま（Flex等）
 */
function replyToLine(replyToken, payload) {
  if (!payload) return;
  if (typeof payload === 'string' && payload.indexOf('SILENT') !== -1) return;

  var messages = buildMessages(payload);
  if (!messages || messages.length === 0) return;

  UrlFetchApp.fetch(LINE_API_BASE + '/reply', {
    method:      'post',
    contentType: 'application/json',
    headers:     { Authorization: 'Bearer ' + LINE_TOKEN },
    payload:     JSON.stringify({ replyToken: replyToken, messages: messages }),
    muteHttpExceptions: true
  });
}

/**
 * push: Push送信（checkReminders等）
 * @param {string} to      groupId or userId
 * @param {string|Object} payload
 */
function pushToLine(to, payload) {
  if (!payload) return;
  if (typeof payload === 'string' && payload.indexOf('SILENT') !== -1) return;

  var messages = buildMessages(payload);
  if (!messages || messages.length === 0) return;

  UrlFetchApp.fetch(LINE_API_BASE + '/push', {
    method:      'post',
    contentType: 'application/json',
    headers:     { Authorization: 'Bearer ' + LINE_TOKEN },
    payload:     JSON.stringify({ to: to, messages: messages }),
    muteHttpExceptions: true
  });
}

/**
 * payload → LINE messages 配列に変換
 */
function buildMessages(payload) {
  if (typeof payload === 'string') {
    // 長さ制限（LINEは5000文字）
    var text = payload.length > 5000 ? payload.substring(0, 4997) + '...' : payload;
    return [{ type: 'text', text: text }];
  }
  if (typeof payload === 'object' && payload !== null) {
    // Flex Message などはそのまま配列に包む
    return [payload];
  }
  return [];
}
