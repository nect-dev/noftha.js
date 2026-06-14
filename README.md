# noftha.js (`@nect-dev/noftha`)

A JavaScript / TypeScript client library for [noftha.com](https://noftha.com/).
It provides a client that posts using your session cookie, plus a helper for building scheduled posting bots.

This is a TypeScript rewrite of the original Python implementation ([nofthabot](https://github.com/nect-dev/nofthabot)).

*日本語の説明は[下にあります](#noftha-js-日本語)。*

## Features

- 🟦 **Written in TypeScript** — type definitions bundled. ESM / CommonJS dual support.
- 🔁 **Built-in retry & timeout** — 5xx are retried with exponential backoff, 4xx fail fast.
- 🤖 **Bot helper** — startup post + hourly (JST) scheduling in a few lines.
- 🪶 **Zero dependencies** — uses the runtime's built-in `fetch` (Node 18+).

## Install

```bash
npm install @nect-dev/noftha
```

## Usage

### Create a post

```ts
import { NofthaClient } from "@nect-dev/noftha";

const client = new NofthaClient({
  cookie: process.env.NOFTHA_COOKIE!, // noftha.com session cookie
});

const res = await client.createPost({ text: "Hello noftha" });
console.log("postId:", res.postId);
```

`createPost` options:

```ts
await client.createPost({
  text: "body",
  assets: [],          // attached assets (optional)
  isSensitive: false,  // sensitive flag (optional)
});
```

### Getting the session cookie

This library posts using your noftha.com login state (cookie).

1. Log in to <https://noftha.com> in Chrome.
2. Open `F12` → **Network** tab → trigger a request by doing something.
3. From a `noftha.com` request's **Request Headers**, copy the whole `cookie:` value.
4. Set it to the `NOFTHA_COOKIE` environment variable (it contains special characters, so a file or secret is recommended).

> Cookies expire. If posting starts failing with 401 / 403, get a fresh one.
> You can detect auth errors with `NofthaApiError#isAuthError`.

### Build a bot

`NofthaBot` posts once on startup, then keeps posting on a schedule.
The default schedule is every hour at minute 00 (Japan time).

```ts
import { NofthaBot, NofthaClient, sample } from "@nect-dev/noftha";

const client = new NofthaClient({ cookie: process.env.NOFTHA_COOKIE! });

const bot = new NofthaBot({
  client,
  schedule: "hourly-jst", // or { everyMs: 60 * 60 * 1000 }
  generateText: () => sample(["片", "親", "岡", "そ", "う", "ま"], 5).join(""),
  onPost: (res, text) => console.log("posted", text, res.postId),
  onError: (err) => console.error("post failed", err),
});

await bot.start();
// to stop: bot.stop();
```

This reproduces the original "Kataoka Souma bot" behavior. See
[`examples/souma-bot.ts`](./examples/souma-bot.ts) for a full example.

## API

### `new NofthaClient(options)`

| Option | Default | Description |
|--------|---------|-------------|
| `cookie` *(required)* | — | noftha.com session cookie string |
| `baseUrl` | `https://noftha.com` | API base URL |
| `userAgent` | Chrome UA | User-Agent to send |
| `retries` | `3` | Retry count |
| `timeoutMs` | `30000` | Request timeout (ms) |
| `fetch` | global `fetch` | Custom fetch implementation |

- `createPost(input)` → `{ postId?, raw }`
- `request(path, init)` → low-level request (for any endpoint)

### `new NofthaBot(options)`

| Option | Default | Description |
|--------|---------|-------------|
| `client` *(required)* | — | `NofthaClient` instance |
| `generateText` *(required)* | — | function returning the post body (sync/async) |
| `schedule` | `"hourly-jst"` | `"hourly-jst"` or `{ everyMs }` |
| `postOnStart` | `true` | post once on startup |
| `startupText` | `起動しました\n{body}` | startup post formatter |
| `onPost` / `onError` | — | callbacks |

Methods: `start()`, `stop()`, `postNow()`, `isRunning`

### Utilities

- `sample(items, count)` — random pick without duplicates
- `sleep(ms)` — wait
- `msUntilNextHourJst(now?)` — ms until the next top of the hour (JST)

### Errors

- `NofthaError` — base error
- `NofthaApiError` — API error with `status` / `body` / `isAuthError`

## Development

```bash
npm install
npm run build      # generate dist/ with tsup
npm test           # vitest
npm run typecheck
```

## License

[AGPL-3.0](./LICENSE) © Nect.Dev

---

# noftha.js (日本語)

[noftha.com](https://noftha.com/) 用の JavaScript / TypeScript クライアントライブラリ。
セッション Cookie を使って投稿を行うクライアントと、定期投稿ボットを作るためのヘルパーを提供します。

元の Python 実装（[nofthabot](https://github.com/nect-dev/nofthabot)）を TypeScript ライブラリとして再構築したものです。

## 特長

- 🟦 **TypeScript 製** — 型定義同梱。ESM / CommonJS 両対応。
- 🔁 **リトライ & タイムアウト内蔵** — 5xx は指数バックオフで再送、4xx は即時失敗。
- 🤖 **ボットヘルパー** — 起動投稿 + 毎時 00 分（JST）など、定期投稿を数行で。
- 🪶 **依存ゼロ** — ランタイム標準の `fetch` を使用（Node 18+）。

## インストール

```bash
npm install @nect-dev/noftha
```

## 使い方

### 投稿する

```ts
import { NofthaClient } from "@nect-dev/noftha";

const client = new NofthaClient({
  cookie: process.env.NOFTHA_COOKIE!, // noftha.com のセッション Cookie
});

const res = await client.createPost({ text: "こんにちは noftha" });
console.log("postId:", res.postId);
```

`createPost` のオプション:

```ts
await client.createPost({
  text: "本文",
  assets: [],          // 添付アセット（省略可）
  isSensitive: false,  // センシティブフラグ（省略可）
});
```

### セッション Cookie の取得

このライブラリは noftha.com のログイン状態（Cookie）を使って投稿します。

1. Chrome で <https://noftha.com> にログイン
2. `F12` → **Network** タブ → 何か操作してリクエストを発生させる
3. `noftha.com` 宛リクエストの **Request Headers** から `cookie:` の値をまるごとコピー
4. 環境変数 `NOFTHA_COOKIE` に設定（特殊文字を含むのでファイルや secret 経由を推奨）

> Cookie には有効期限があります。投稿が 401 / 403 で失敗し始めたら取り直してください。
> `NofthaApiError#isAuthError` で認証エラーを判定できます。

### ボットを作る

`NofthaBot` は起動直後に 1 回投稿し、その後スケジュールに従って投稿し続けます。
既定スケジュールは毎時 00 分 00 秒（日本時間）です。

```ts
import { NofthaBot, NofthaClient, sample } from "@nect-dev/noftha";

const client = new NofthaClient({ cookie: process.env.NOFTHA_COOKIE! });

const bot = new NofthaBot({
  client,
  schedule: "hourly-jst", // または { everyMs: 60 * 60 * 1000 }
  generateText: () => sample(["片", "親", "岡", "そ", "う", "ま"], 5).join(""),
  onPost: (res, text) => console.log("投稿成功", text, res.postId),
  onError: (err) => console.error("投稿失敗", err),
});

await bot.start();
// 停止するとき: bot.stop();
```

これは元の「片岡そうま bot」と同じ挙動です。完全な例は
[`examples/souma-bot.ts`](./examples/souma-bot.ts) を参照してください。

## API

### `new NofthaClient(options)`

| オプション | 既定値 | 説明 |
|------------|--------|------|
| `cookie` *(必須)* | — | noftha.com のセッション Cookie 文字列 |
| `baseUrl` | `https://noftha.com` | API のベース URL |
| `userAgent` | Chrome の UA | 送信する User-Agent |
| `retries` | `3` | リトライ回数 |
| `timeoutMs` | `30000` | リクエストタイムアウト（ms） |
| `fetch` | グローバル `fetch` | fetch 実装の差し替え |

- `createPost(input)` → `{ postId?, raw }`
- `request(path, init)` → 低レベルリクエスト（任意のエンドポイント用）

### `new NofthaBot(options)`

| オプション | 既定値 | 説明 |
|------------|--------|------|
| `client` *(必須)* | — | `NofthaClient` インスタンス |
| `generateText` *(必須)* | — | 投稿本文を返す関数（同期/非同期） |
| `schedule` | `"hourly-jst"` | `"hourly-jst"` または `{ everyMs }` |
| `postOnStart` | `true` | 起動直後に投稿するか |
| `startupText` | `起動しました\n{本文}` | 起動投稿の整形関数 |
| `onPost` / `onError` | — | コールバック |

メソッド: `start()`, `stop()`, `postNow()`, `isRunning`

### ユーティリティ

- `sample(items, count)` — 重複なしランダム選出
- `sleep(ms)` — 待機
- `msUntilNextHourJst(now?)` — 次の毎時 00 分（JST）までの ms

### エラー

- `NofthaError` — 基底エラー
- `NofthaApiError` — `status` / `body` / `isAuthError` を持つ API エラー

## 開発

```bash
npm install
npm run build      # tsup で dist/ を生成
npm test           # vitest
npm run typecheck
```

## ライセンス

[AGPL-3.0](./LICENSE) © Nect.Dev
