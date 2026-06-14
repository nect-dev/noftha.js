/**
 * 元の「片岡そうま bot」を noftha.js で再現した例。
 *
 * `片 親 岡 そ う ま` の 6 文字から 5 文字を選んで連結し、
 * 起動直後と毎時 00 分（日本時間）に投稿する。
 *
 * 実行:
 *   NOFTHA_COOKIE="..." npx tsx examples/souma-bot.ts
 */
import { NofthaBot, NofthaClient, sample } from "../src/index.js";

const cookie = process.env.NOFTHA_COOKIE;
if (!cookie) {
  console.error("NOFTHA_COOKIE が未設定です。");
  process.exit(1);
}

const POOL = ["片", "親", "岡", "そ", "う", "ま"];
const PICK = 5;

const client = new NofthaClient({ cookie });

const bot = new NofthaBot({
  client,
  schedule: "hourly-jst",
  generateText: () => sample(POOL, PICK).join(""),
  onPost: (res, text) =>
    console.log(`[${new Date().toISOString()}] 投稿成功 text=${text} postId=${res.postId ?? ""}`),
  onError: (err, text) =>
    console.error(`[${new Date().toISOString()}] 投稿失敗 text=${text}`, err),
});

await bot.start();
console.log("bot started. Ctrl+C で停止します。");

process.on("SIGINT", () => {
  bot.stop();
  console.log("停止しました");
  process.exit(0);
});
