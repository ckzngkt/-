// =====================================================================
// グルメ検索 (search_gourmet) - Hotpepper Gourmet API
// =====================================================================

function callGourmet(keyword) {
  var url = 'https://webservice.recruit.co.jp/hotpepper/gourmet/v1/'
    + '?key=' + HOTPEPPER_KEY
    + '&keyword=' + encodeURIComponent(keyword)
    + '&count=3'
    + '&format=json';

  try {
    var res   = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    var body  = JSON.parse(res.getContentText());
    var results = body.results;

    if (!results || !results.shop || results.shop.length === 0) {
      return 'ホットペッパーでは「' + keyword + '」の店が見つからなかったコン。'
        + 'Web検索（search_web）で探してみるコン？';
    }

    var lines = results.shop.map(function(shop) {
      return [
        '【' + shop.name + '】',
        'ジャンル: ' + shop.genre.name,
        '予算: ' + (shop.budget && shop.budget.average ? shop.budget.average : '不明'),
        'URL: ' + shop.urls.pc
      ].join('\n');
    });

    return lines.join('\n\n');
  } catch(e) {
    return 'グルメ検索でエラーが発生したコン: ' + e.message;
  }
}
