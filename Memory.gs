// =====================================================================
// ユーザー記憶管理 (manage_memory)
// =====================================================================

var MEMO_HEADERS = ['日時','ユーザー名','内容','ユーザーID','カテゴリ'];

function callMemoryTool(args, groupId, userId) {
  var action  = args.action;
  var content = args.content || '';
  var sh = getSheet('メモ', MEMO_HEADERS);
  var data = sh.getDataRange().getValues();

  // ---- save ----
  if (action === 'save') {
    var userName = getUserNameById(userId, groupId);
    sh.appendRow([new Date(), userName, content, userId, '一般']);
    return 'ちゃんと覚えたコン！「' + content + '」';
  }

  // ---- get ----
  if (action === 'get') {
    var memories = [];
    for (var i = 1; i < data.length; i++) {
      if (data[i][3] === userId) {
        memories.push(data[i][2]);
      }
    }
    if (memories.length === 0) return 'まだ何も覚えてないコン。';
    return '【ボクが覚えていること】\n' + memories.join('\n');
  }

  // ---- delete ----
  if (action === 'delete') {
    var found = false;
    for (var i = data.length - 1; i >= 1; i--) {
      if (data[i][3] === userId && String(data[i][2]).indexOf(content) !== -1) {
        sh.deleteRow(i + 1);
        found = true;
      }
    }
    return found ? '「' + content + '」に関する記憶を消したコン。' : '該当する記憶が見つからなかったコン。';
  }

  // ---- clear_all ----
  if (action === 'clear_all') {
    for (var i = data.length - 1; i >= 1; i--) {
      if (data[i][3] === userId) {
        sh.deleteRow(i + 1);
      }
    }
    return 'あなたに関する記憶を全部消したコン。';
  }

  return 'unknown action: ' + action;
}
