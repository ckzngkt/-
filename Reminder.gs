// =====================================================================
// リマインダー管理 (manage_reminder)
// =====================================================================

var REMINDER_HEADERS = ['作成日時','予定日時','内容','場所ID','ユーザーID','状態','間隔','頻度','種別'];

function callReminderTool(args, groupId, userId) {
  var action    = args.action;
  var sh = getSheet('リマインダー', REMINDER_HEADERS);
  var data = sh.getDataRange().getValues();

  // ---- list ----
  if (action === 'list') {
    var items = [];
    for (var i = 1; i < data.length; i++) {
      if (data[i][3] === groupId && data[i][5] === '未完了') {
        items.push({ row: i + 1, planned: data[i][1], task: data[i][2], type: data[i][8] });
      }
    }
    if (items.length === 0) {
      return '今、登録されているリマインドはないコン！';
    }
    // LINE Flex Message 生成
    return buildReminderFlex(items);
  }

  // ---- add ----
  if (action === 'add') {
    var planned   = args.datetime ? new Date(args.datetime) : new Date();
    var task      = args.task || '';
    var frequency = args.frequency || 'once';
    var interval  = args.interval  || 1;
    var type      = args.type      || 'MESSAGE';
    sh.appendRow([new Date(), planned, task, groupId, userId, '未完了', interval, frequency, type]);
    var dateStr = Utilities.formatDate(planned, 'Asia/Tokyo', 'M月d日(E) H時m分');
    return 'SUCCESS:' + dateStr + 'に「' + task + '」をセットしたコン！';
  }

  // ---- delete ----
  if (action === 'delete') {
    var task = args.task || '';
    var found = false;
    for (var i = data.length - 1; i >= 1; i--) {
      if (data[i][3] === groupId && data[i][5] === '未完了' && String(data[i][2]).indexOf(task) !== -1) {
        sh.getRange(i + 1, 6).setValue('キャンセル');
        found = true;
      }
    }
    return found ? '「' + task + '」のリマインドを削除したコン！' : '該当するリマインドが見つからなかったコン。';
  }

  // ---- clear ----
  if (action === 'clear') {
    for (var i = 1; i < data.length; i++) {
      if (data[i][3] === groupId && data[i][5] === '未完了') {
        sh.getRange(i + 1, 6).setValue('キャンセル');
      }
    }
    return 'リマインダーを全部消したコン！';
  }

  // ---- modify ----
  if (action === 'modify') {
    var task    = args.task || '';
    var newDate = args.datetime ? new Date(args.datetime) : null;
    var found   = false;
    for (var i = 1; i < data.length; i++) {
      if (data[i][3] === groupId && data[i][5] === '未完了' && String(data[i][2]).indexOf(task) !== -1) {
        if (newDate) sh.getRange(i + 1, 2).setValue(newDate);
        found = true;
        break;
      }
    }
    if (!found) return '該当するリマインドが見つからなかったコン。';
    var dateStr = newDate ? Utilities.formatDate(newDate, 'Asia/Tokyo', 'M月d日(E) H時m分') : '（日時変更なし）';
    return '「' + task + '」を' + dateStr + 'に変更したコン！';
  }

  return 'unknown action: ' + action;
}

// ---- Flex Message ビルダー ------------------------------------------
function buildReminderFlex(items) {
  var bubbles = items.map(function(item) {
    var icon   = (item.type === 'RESEARCH') ? '🔍' : '🔔';
    var planned = item.planned ? Utilities.formatDate(new Date(item.planned), 'Asia/Tokyo', 'M/d H:mm') : '未定';
    return {
      type: 'bubble',
      size: 'kilo',
      body: {
        type: 'box',
        layout: 'vertical',
        contents: [
          {
            type: 'text',
            text: icon + ' ' + item.task,
            wrap: true,
            weight: 'bold',
            size: 'sm'
          },
          {
            type: 'text',
            text: '📅 ' + planned,
            size: 'xs',
            color: '#888888',
            margin: 'sm'
          }
        ]
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        contents: [
          {
            type: 'button',
            action: {
              type: 'postback',
              label: '削除',
              data: 'action=delete&task=' + encodeURIComponent(item.task)
            },
            style: 'secondary',
            height: 'sm'
          }
        ]
      }
    };
  });

  return {
    type: 'flex',
    altText: 'リマインダー一覧',
    contents: {
      type: 'carousel',
      contents: bubbles
    }
  };
}
