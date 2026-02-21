// =====================================================================
// 天気取得 (get_weather) - Open-Meteo
// =====================================================================

function callWeather(location, latitude, longitude) {
  var url = 'https://api.open-meteo.com/v1/forecast'
    + '?latitude=' + latitude
    + '&longitude=' + longitude
    + '&daily=weather_code,temperature_2m_max,temperature_2m_min'
    + '&timezone=Asia%2FTokyo'
    + '&forecast_days=3';

  try {
    var res  = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    var body = JSON.parse(res.getContentText());
    var daily = body.daily;
    // daily.*[1] = 明日
    var maxTemp  = daily.temperature_2m_max[1];
    var minTemp  = daily.temperature_2m_min[1];
    var wmoCode  = daily.weather_code[1];
    var condition = wmoCodeToJa(wmoCode);
    return location + 'の明日：' + condition + '、最高' + maxTemp + '度/最低' + minTemp + '度だコン。';
  } catch(e) {
    return '天気の取得に失敗したコン: ' + e.message;
  }
}

// WMO Weather Interpretation Codes → 日本語
function wmoCodeToJa(code) {
  var c = parseInt(code);
  if (c === 0)           return '快晴';
  if (c === 1)           return 'おおむね晴れ';
  if (c === 2)           return '一部曇り';
  if (c === 3)           return '曇り';
  if (c >= 45 && c <= 48) return '霧';
  if (c >= 51 && c <= 55) return '霧雨';
  if (c >= 61 && c <= 65) return '雨';
  if (c >= 71 && c <= 75) return '雪';
  if (c >= 80 && c <= 82) return 'にわか雨';
  if (c >= 85 && c <= 86) return 'にわか雪';
  if (c >= 95 && c <= 99) return '雷雨';
  return '不明（コード:' + code + '）';
}
