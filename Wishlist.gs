// =====================================================================
// ウィッシュリスト管理 (manage_wishlist)
// =====================================================================

function callWishlistTool(args, groupId, userId) {
  var action  = args.action;
  var content = args.content || '';
  var sh = getSheet('ウィッシュ');
  var data = sh.getDataRange().getValues();

  // ---- add ----
  if (action === 'add') {
    // 重複チェック（同一groupId・content・未達成）→ 先に削除
    for (var i = data.length - 1; i >= 1; i--) {
      if (data[i][3] === groupId && data[i][2] === content && data[i][4] === '未達成') {
        sh.deleteRow(i + 1);
      }
    }
    var userName = getUserNameById(userId, groupId);
    sh.appendRow([new Date(), userName, content, groupId, '未達成']);
    return 'SUCCESS_ADD';
  }

  // ---- list ----
  if (action === 'list') {
    var items = [];
    for (var i = 1; i < data.length; i++) {
      if (data[i][3] === groupId && data[i][4] === '未達成') {
        items.push('・' + data[i][1] + 'さん: ' + data[i][2]);
      }
    }
    if (items.length === 0) return 'ウィッシュリストは空っぽコン！';
    return '【現在のウィッシュリスト】\n' + items.join('\n');
  }

  // ---- achieve ----
  if (action === 'achieve') {
    var found = false;
    for (var i = 1; i < data.length; i++) {
      if (data[i][3] === groupId && data[i][4] === '未達成' && String(data[i][2]).indexOf(content) !== -1) {
        sh.getRange(i + 1, 5).setValue('達成済');
        found = true;
      }
    }
    return found ? '「' + content + '」を達成済にしたコン！おめでとうコン！' : '該当するウィッシュが見つからなかったコン。';
  }

  // ---- clear ----
  if (action === 'clear') {
    for (var i = data.length - 1; i >= 1; i--) {
      if (data[i][3] === groupId) {
        sh.deleteRow(i + 1);
      }
    }
    return 'ウィッシュリストを全部消したコン！';
  }

  return 'unknown action: ' + action;
}

// ユーザー名のキャッシュ付き取得（Wishlist用）
function getUserNameById(userId, groupId) {
  try {
    var url = 'https://api.line.me/v2/bot/profile/' + userId;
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
