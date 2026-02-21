// =====================================================================
// こんシェルジュ LINE Bot - メインエントリーポイント
// =====================================================================

// ---- 定数 -----------------------------------------------------------
var MAX_LOG_ROWS = 7000;
var SPREADSHEET_ID = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
var LINE_TOKEN    = PropertiesService.getScriptProperties().getProperty('LINE_TOKEN');
var OPENAI_KEY    = PropertiesService.getScriptProperties().getProperty('OPENAI_KEY');
var TAVILY_KEY    = PropertiesService.getScriptProperties().getProperty('TAVILY_API_KEY');
var HOTPEPPER_KEY = PropertiesService.getScriptProperties().getProperty('HOTPEPPER_KEY');

// ---- スプレッドシート取得 -------------------------------------------
function getSpreadsheet() {
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

function getSheet(name, headers) {
  var ss = getSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    if (headers) sh.appendRow(headers);
  }
  return sh;
}

// ---- 設定取得 -------------------------------------------------------
function getConfig(groupId) {
  var sh = getSheet('設定');
  var data = sh.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (data[i][0] === groupId) return data[i][1] || 'ほどほど';
  }
  return 'ほどほど';
}

function setConfig(groupId, mode) {
  var sh = getSheet('設定');
  var data = sh.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (data[i][0] === groupId) {
      sh.getRange(i + 1, 2).setValue(mode);
      sh.getRange(i + 1, 3).setValue(new Date());
      return;
    }
  }
  sh.appendRow([groupId, mode, new Date(), '']);
}

// ---- ログ記録 -------------------------------------------------------
function appendLog(datetime, speaker, content, groupId, userId) {
  var sh = getSheet('シート1');
  var lastRow = sh.getLastRow();
  if (lastRow > MAX_LOG_ROWS) {
    sh.deleteRows(2, lastRow - MAX_LOG_ROWS);
  }
  var contentStr = (typeof content === 'object') ? JSON.stringify(content) : content;
  sh.appendRow([datetime, speaker, contentStr, groupId, userId]);
}

// ---- 履歴取得 -------------------------------------------------------
function getHistory(groupId) {
  var sh = getSheet('シート1');
  var data = sh.getDataRange().getValues();
  var rows = [];
  for (var i = 1; i < data.length; i++) {
    if (data[i][3] === groupId) rows.push(data[i]);
  }
  var recent = rows.slice(-20);
  return recent.map(function(r) {
    var speaker = r[1];
    var role = (speaker === 'こんシェルジュ' || speaker === 'システム' || speaker === 'システム（ボタン）')
      ? 'assistant' : 'user';
    var text = r[2];
    try { var obj = JSON.parse(text); if (typeof obj === 'object' && obj !== null) text = JSON.stringify(obj); } catch(e) {}
    return { role: role, content: String(text) };
  });
}

// ---- LINE ユーザー名取得 --------------------------------------------
function getUserName(userId, groupId, sourceType) {
  try {
    var url;
    if (sourceType === 'group') {
      url = 'https://api.line.me/v2/bot/group/' + groupId + '/member/' + userId;
    } else if (sourceType === 'room') {
      url = 'https://api.line.me/v2/bot/room/' + groupId + '/member/' + userId;
    } else {
      url = 'https://api.line.me/v2/bot/profile/' + userId;
    }
    var res = UrlFetchApp.fetch(url, {
      headers: { Authorization: 'Bearer ' + LINE_TOKEN },
      muteHttpExceptions: true
    });
    var body = JSON.parse(res.getContentText());
    return body.displayName || 'メンバー';
  } catch(e) {
    return 'メンバー';
  }
}

// ---- Webhook エントリーポイント -------------------------------------
function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    var events = body.events || [];
    events.forEach(function(event) {
      handleEvent(event);
    });
  } catch(ex) {
    Logger.log('doPost error: ' + ex);
  }
  return ContentService.createTextOutput('OK');
}

function handleEvent(event) {
  // ---- 重複防止 ----
  var cache = CacheService.getScriptCache();
  var eventId = event.webhookEventId;
  if (eventId) {
    if (cache.get(eventId)) return;
    cache.put(eventId, '1', 600);
  }

  // ---- 識別子 ----
  var source     = event.source || {};
  var userId     = source.userId || '';
  var sourceType = source.type || 'user';
  var groupId;
  if (sourceType === 'group') {
    groupId = source.groupId;
  } else if (sourceType === 'room') {
    groupId = source.roomId;
  } else {
    groupId = userId;
  }

  // ---- ポストバック ----
  if (event.type === 'postback') {
    handlePostback(event, userId, groupId, sourceType);
    return;
  }

  // ---- テキストメッセージ ----
  if (event.type === 'message' && event.message && event.message.type === 'text') {
    handleTextMessage(event, userId, groupId, sourceType);
    return;
  }
}

// ---- ポストバック処理 -----------------------------------------------
function handlePostback(event, userId, groupId, sourceType) {
  var data = event.postback.data || '';
  var params = {};
  data.split('&').forEach(function(pair) {
    var kv = pair.split('=');
    params[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || '');
  });

  var now = new Date();
  var result;
  if (params.action === 'delete') {
    result = callReminderTool({ action: 'delete', task: params.task }, groupId, userId);
  } else {
    result = 'unknown action';
  }

  appendLog(now, 'システム（ボタン）', JSON.stringify({ action: params.action, task: params.task }), groupId, userId);

  var replyText = (typeof result === 'string') ? result : JSON.stringify(result);
  replyToLine(event.replyToken, replyText);
}

// ---- テキストメッセージ処理 -----------------------------------------
function handleTextMessage(event, userId, groupId, sourceType) {
  var text    = event.message.text || '';
  var token   = event.replyToken;
  var now     = new Date();

  var isUserContext = (sourceType === 'user');
  var isMentioned   = isUserContext || text.indexOf('@こんシェルジュ') !== -1;

  // ---- 設定ショートカット ----
  if (text.indexOf('頻度') !== -1 || text.indexOf('設定') !== -1) {
    var modes = ['おせっかい', 'ほどほど', '控えめ', '聞き役'];
    for (var m = 0; m < modes.length; m++) {
      if (text.indexOf(modes[m]) !== -1) {
        setConfig(groupId, modes[m]);
        var userName = getUserName(userId, groupId, sourceType);
        appendLog(now, userName, text, groupId, userId);
        replyToLine(token, '了解だコン！これからは「' + modes[m] + '」で行くコン。');
        return;
      }
    }
  }

  // ---- ログ記録 ----
  var userName = getUserName(userId, groupId, sourceType);
  appendLog(now, userName, text, groupId, userId);

  // ---- 聞き役モード ----
  var config = getConfig(groupId);
  if (config === '聞き役') return;

  // ---- 履歴取得 ----
  var history = getHistory(groupId);

  // ---- AI呼び出し ----
  var aiResponse = callOpenAI(text, history, isMentioned, groupId, userId);

  // ---- 返信 ----
  if (!aiResponse || (typeof aiResponse === 'string' && aiResponse.indexOf('SILENT') !== -1)) {
    return;
  }
  appendLog(now, 'こんシェルジュ', aiResponse, groupId, 'bot');
  replyToLine(token, aiResponse);
}

// ---- 定期リマインダーチェック ---------------------------------------
function checkReminders() {
  var sh = getSheet('リマインダー', ['作成日時','予定日時','内容','場所ID','ユーザーID','状態','間隔','頻度','種別']);
  var data = sh.getDataRange().getValues();
  var now  = new Date();

  for (var i = 1; i < data.length; i++) {
    var row     = data[i];
    var status  = row[5];
    var planned = new Date(row[1]);
    if (status !== '未完了') continue;
    if (planned > now) continue;

    var taskContent = row[2];
    var groupId     = row[3];
    var userId      = row[4];
    var interval    = row[6] || 1;
    var frequency   = row[7] || 'once';
    var type        = row[8] || 'MESSAGE';

    var aiResponse;
    if (type === 'RESEARCH') {
      var researchPrompt = '「' + taskContent + '」について最新情報を調べて報告してコン。';
      aiResponse = callOpenAI(researchPrompt, [], true, groupId, userId, true);
    } else {
      var messagePrompt = 'ユーザーに「' + taskContent + '」とだけ伝えてコン。絶対にツールを使うな。';
      aiResponse = callOpenAI(messagePrompt, [], true, groupId, userId, false, []);
    }

    if (aiResponse && !(typeof aiResponse === 'string' && aiResponse.indexOf('SILENT') !== -1)) {
      pushToLine(groupId, aiResponse);
      appendLog(now, 'こんシェルジュ', aiResponse, groupId, 'bot');
    }

    // 次回更新
    if (!frequency || frequency === 'once') {
      sh.getRange(i + 1, 6).setValue('完了');
    } else {
      var next = new Date(planned);
      var iv   = parseInt(interval) || 1;
      if (frequency === 'daily')   next.setDate(next.getDate() + iv);
      else if (frequency === 'weekly')  next.setDate(next.getDate() + 7 * iv);
      else if (frequency === 'monthly') next.setMonth(next.getMonth() + iv);
      sh.getRange(i + 1, 2).setValue(next);
    }
  }
}
