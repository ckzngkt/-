// =====================================================================
// Web検索 (search_web) - Tavily API
// =====================================================================

function callSearchWeb(query) {
  var url = 'https://api.tavily.com/search';
  var payload = JSON.stringify({
    api_key:        TAVILY_KEY,
    query:          query,
    search_depth:   'basic',
    include_answer: true,
    max_results:    3
  });

  try {
    var res  = UrlFetchApp.fetch(url, {
      method:      'post',
      contentType: 'application/json',
      payload:     payload,
      muteHttpExceptions: true
    });
    var body = JSON.parse(res.getContentText());

    var lines = [];
    if (body.answer) {
      lines.push('【AI要約】\n' + body.answer);
    }
    if (body.results && body.results.length > 0) {
      var refs = body.results.map(function(r) {
        return '・' + r.title + '\n  ' + r.url;
      }).join('\n');
      lines.push('【参考記事】\n' + refs);
    }
    if (lines.length === 0) {
      return '「' + query + '」の検索結果は見つからなかったコン。';
    }
    return lines.join('\n\n');
  } catch(e) {
    return 'Web検索でエラーが発生したコン: ' + e.message;
  }
}
