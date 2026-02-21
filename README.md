# こんシェルジュ — LINE Bot (Google Apps Script)

友人関係の継続を支援するキツネキャラクターの LINE Bot。

## ファイル構成

| ファイル | 役割 |
|---|---|
| `Code.gs` | メインエントリー (`doPost`, `checkReminders`, 共通ユーティリティ) |
| `OpenAI.gs` | OpenAI 呼び出し・ツール定義・エージェントループ |
| `Wishlist.gs` | ウィッシュリスト管理 (`manage_wishlist`) |
| `Reminder.gs` | リマインダー管理 (`manage_reminder`) + Flex Message生成 |
| `Memory.gs` | ユーザー記憶管理 (`manage_memory`) |
| `Weather.gs` | 天気取得 (`get_weather` / Open-Meteo) |
| `Gourmet.gs` | グルメ検索 (`search_gourmet` / Hotpepper) |
| `Search.gs` | Web検索 (`search_web` / Tavily) |
| `Line.gs` | LINE reply/push ヘルパー |
| `appsscript.json` | GAS マニフェスト |

## セットアップ

### 1. スプレッドシートの作成

以下のシートを含む Google スプレッドシートを作成します：

- **シート1** — 会話ログ（自動作成・自動管理）
- **設定** — グループごとの会話モード設定
- **ウィッシュ** — ウィッシュリスト
- **リマインダー** — リマインダー（自動作成）
- **メモ** — ユーザー記憶（自動作成）

「設定」シートのヘッダ行（1行目）の列構造：
```
グループID | 頻度 | 更新日 | 週末提案の頻度
```

### 2. Script Properties の設定

GAS エディタの「プロジェクトの設定」→「スクリプト プロパティ」に以下を追加：

| キー | 値 |
|---|---|
| `SPREADSHEET_ID` | スプレッドシートの ID |
| `LINE_TOKEN` | LINE Messaging API のチャンネルアクセストークン |
| `OPENAI_KEY` | OpenAI API キー |
| `TAVILY_API_KEY` | Tavily 検索 API キー |
| `HOTPEPPER_KEY` | ホットペッパー Web サービス API キー |

### 3. デプロイ

1. GAS エディタでウェブアプリとしてデプロイ（アクセス: 全員）
2. 発行された URL を LINE Messaging API の Webhook URL に設定

### 4. 定期トリガーの設定

GAS の「トリガー」から `checkReminders` を **1分間隔**のタイマートリガーとして登録。

---

## 会話モード

| モード | 動作 |
|---|---|
| `おせっかい` | 積極的に話しかける |
| `ほどほど`（デフォルト） | 適度に反応 |
| `控えめ` | 呼ばれたときだけ反応 |
| `聞き役` | 一切返信しない |

モード変更は、グループチャットで「頻度おせっかい」のように送信。

---

## ツール一覧

| ツール | 説明 |
|---|---|
| `manage_wishlist` | やりたいことの登録・一覧・達成・全消し |
| `manage_reminder` | リマインダーの登録・一覧・削除・変更 |
| `manage_memory` | ユーザー情報の記憶・取得・削除 |
| `get_weather` | 明日の天気取得（Open-Meteo） |
| `search_gourmet` | 飲食店検索（Hotpepper） |
| `search_web` | Web検索（Tavily） |

> メンション（`@こんシェルジュ`）がない場合は `manage_wishlist` のみ使用可能。
