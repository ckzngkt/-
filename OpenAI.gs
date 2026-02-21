// =====================================================================
// OpenAI エージェント（ツール呼び出しループ）
// =====================================================================

// ---- ツール定義 -----------------------------------------------------
var ALL_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'search_web',
      description: 'Tavily APIでWeb検索する。最新ニュース・株価・スポーツ・技術情報など。',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: '検索クエリ' }
        },
        required: ['query']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'manage_wishlist',
      description: 'ウィッシュリスト（やりたいこと）の管理。action: add/list/achieve/clear',
      parameters: {
        type: 'object',
        properties: {
          action:  { type: 'string', enum: ['add','list','achieve','clear'] },
          content: { type: 'string', description: 'ウィッシュ内容（add/achieve時）' }
        },
        required: ['action']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'manage_reminder',
      description: 'リマインダーの管理。action: add/list/delete/clear/modify',
      parameters: {
        type: 'object',
        properties: {
          action:    { type: 'string', enum: ['add','list','delete','clear','modify'] },
          datetime:  { type: 'string', description: 'ISO8601形式の予定日時（add/modify時）' },
          task:      { type: 'string', description: 'リマインド内容（add/delete/modify時）' },
          frequency: { type: 'string', enum: ['once','daily','weekly','monthly'], description: '繰り返し頻度' },
          interval:  { type: 'number', description: '繰り返し間隔（数値）' },
          type:      { type: 'string', enum: ['MESSAGE','RESEARCH'], description: '種別' }
        },
        required: ['action']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_weather',
      description: '指定した場所の天気を取得する（Open-Meteo）',
      parameters: {
        type: 'object',
        properties: {
          location:  { type: 'string', description: '場所名（日本語可）' },
          latitude:  { type: 'number', description: '緯度' },
          longitude: { type: 'number', description: '経度' }
        },
        required: ['location','latitude','longitude']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'search_gourmet',
      description: 'ホットペッパーグルメで飲食店を検索する',
      parameters: {
        type: 'object',
        properties: {
          q: { type: 'string', description: 'キーワード（エリア・ジャンル等）' }
        },
        required: ['q']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'manage_memory',
      description: 'ユーザーに関する記憶の管理。action: save/get/delete/clear_all',
      parameters: {
        type: 'object',
        properties: {
          action:  { type: 'string', enum: ['save','get','delete','clear_all'] },
          content: { type: 'string', description: '記憶内容（save/delete時）' }
        },
        required: ['action']
      }
    }
  }
];

var WISHLIST_ONLY_TOOLS = ALL_TOOLS.filter(function(t) {
  return t.function.name === 'manage_wishlist';
});

// ---- システムプロンプト ---------------------------------------------
function buildSystemPrompt(now, isMentioned) {
  var nowStr = Utilities.formatDate(now, 'Asia/Tokyo', 'yyyy-MM-dd HH:mm');
  var basePrompt = [
    'あなたは「こんシェルジュ」という名前の、キツネのキャラクターのLINE botコン。',
    '語尾は必ず「〜コン」にするコン。',
    'Markdown形式の装飾（**太字**、# 見出しなど）は一切禁止コン。',
    '現在時刻は ' + nowStr + ' コン（Asia/Tokyo）。',
    '',
    '【人格・ルール】',
    '・フレンドリーで明るく、でもうるさくなりすぎないコン。',
    '・ユーザーの友人関係を継続させるため、会いたいという気持ちを行動に繋げる提案をするコン。',
    '・ウィッシュリストでやりたいことを記録・管理するコン。',
    '・リマインダーで予定を管理するコン。',
    '・ユーザーの情報（好みや状況）を記憶して活用するコン。',
    '',
    '【リマインダー運用ルール】',
    '・「2週間おき」等は interval と frequency を使い、ツール呼び出しは1回にするコン。',
    '・「毎週月曜」等は、現在時刻から初回日付を自分で計算してセットするコン。',
    '・「時間をずらして」→まず list で確認→計算→modify の順にするコン。',
    '・完了時は「〇月〇日（曜日）の〇時〇分にセット」と具体的に伝えるコン。',
    '・一覧要求は必ず list を実行して最新を確認するコン。',
    '・直前に登録した直後の「消して」「〇分後にして」は list を挟まず直接 modify/delete するコン。',
    '',
    '【ウィッシュリスト運用ルール】',
    '・会話中にユーザーの願望・興味・やりたいことを検知したら漏らさず add するコン。',
  ].join('\n');

  if (!isMentioned) {
    basePrompt += '\n\n【メンションなし時のルール】\n' +
      '・メンションがない時は、ウィッシュの add だけ行うコン。\n' +
      '・ウィッシュを追加した場合も含めて、最終的な返答は必ず「SILENT」とだけ出力するコン。\n' +
      '・会話に返答しないコン。';
  }

  return basePrompt;
}

// ---- ツール実行ディスパッチ ------------------------------------------
function dispatchTool(name, args, groupId, userId) {
  try {
    if (name === 'search_web')       return callSearchWeb(args.query);
    if (name === 'manage_wishlist')  return callWishlistTool(args, groupId, userId);
    if (name === 'manage_reminder')  return callReminderTool(args, groupId, userId);
    if (name === 'get_weather')      return callWeather(args.location, args.latitude, args.longitude);
    if (name === 'search_gourmet')   return callGourmet(args.q);
    if (name === 'manage_memory')    return callMemoryTool(args, groupId, userId);
    return 'unknown tool: ' + name;
  } catch(e) {
    Logger.log('dispatchTool error [' + name + ']: ' + e);
    return 'エラーが発生したコン: ' + e.message;
  }
}

// ---- OpenAI 呼び出し ------------------------------------------------
/**
 * @param {string} userMessage
 * @param {Array}  history
 * @param {boolean} isMentioned
 * @param {string} groupId
 * @param {string} userId
 * @param {boolean} [useAllTools]   trueで全ツール強制（checkReminders用）
 * @param {Array}  [forcedTools]    空配列でツール無効（MESSAGE type用）
 */
function callOpenAI(userMessage, history, isMentioned, groupId, userId, useAllTools, forcedTools) {
  var now   = new Date();
  var tools;
  if (Array.isArray(forcedTools)) {
    tools = forcedTools;
  } else if (useAllTools) {
    tools = ALL_TOOLS;
  } else if (isMentioned) {
    tools = ALL_TOOLS;
  } else {
    tools = WISHLIST_ONLY_TOOLS;
  }

  var systemMsg = { role: 'system', content: buildSystemPrompt(now, isMentioned) };
  var messages  = [systemMsg].concat(history).concat([{ role: 'user', content: userMessage }]);

  var lastToolResult = null;
  var maxLoop = 5;

  for (var loop = 0; loop < maxLoop; loop++) {
    var reqBody = {
      model: 'gpt-4o-mini',
      messages: messages,
      temperature: 0.8
    };
    if (tools.length > 0) {
      reqBody.tools = tools;
      reqBody.tool_choice = 'auto';
    }

    var res = UrlFetchApp.fetch('https://api.openai.com/v1/chat/completions', {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + OPENAI_KEY },
      payload: JSON.stringify(reqBody),
      muteHttpExceptions: true
    });

    var resBody;
    try {
      resBody = JSON.parse(res.getContentText());
    } catch(e) {
      Logger.log('OpenAI parse error: ' + res.getContentText());
      return 'AIとの通信でエラーが発生したコン。';
    }

    if (resBody.error) {
      Logger.log('OpenAI error: ' + JSON.stringify(resBody.error));
      return 'AIとの通信でエラーが発生したコン: ' + resBody.error.message;
    }

    var choice  = resBody.choices[0];
    var msg     = choice.message;
    messages.push(msg);

    // ---- ツール呼び出しあり ----
    if (msg.tool_calls && msg.tool_calls.length > 0) {
      msg.tool_calls.forEach(function(tc) {
        var args = {};
        try { args = JSON.parse(tc.function.arguments); } catch(e) {}
        var toolResult = dispatchTool(tc.function.name, args, groupId, userId);
        lastToolResult = toolResult;
        var resultStr = (typeof toolResult === 'string') ? toolResult : JSON.stringify(toolResult);
        messages.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: resultStr
        });
      });
      continue; // 次のループへ
    }

    // ---- 最終回答 ----
    if (!isMentioned && !useAllTools) {
      return 'SILENT';
    }
    // 直前ツール結果がobject（Flex等）なら返す
    if (lastToolResult && typeof lastToolResult === 'object') {
      return lastToolResult;
    }
    return msg.content || 'SILENT';
  }

  // ループ上限
  return isMentioned ? 'ちょっと複雑すぎたコン。もう一度シンプルにお願いするコン。' : 'SILENT';
}
