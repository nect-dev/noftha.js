import type { NofthaClient } from "./client.js";
import type { CreatePostResult } from "./types.js";
import { msUntilNextHourJst } from "./utils.js";

/** 投稿スケジュール。 */
export type BotSchedule =
  /** 毎時 00 分 00 秒（日本時間）に投稿する。 */
  | "hourly-jst"
  /** 固定間隔（ミリ秒）で投稿する。 */
  | { everyMs: number };

/** {@link NofthaBot} のオプション。 */
export interface NofthaBotOptions {
  /** 投稿に使うクライアント。 */
  client: NofthaClient;
  /** 投稿本文を生成する関数（毎回呼ばれる）。同期・非同期どちらも可。 */
  generateText: () => string | Promise<string>;
  /** 投稿スケジュール。既定は `"hourly-jst"`。 */
  schedule?: BotSchedule;
  /** 起動直後に 1 回投稿するか。既定は true。 */
  postOnStart?: boolean;
  /**
   * 起動時の投稿本文を加工する。`generateText` の結果を受け取り、
   * 実際に投稿する文字列を返す。既定は「起動しました\n{本文}」。
   */
  startupText?: (generated: string) => string;
  /** 投稿成功時のコールバック。 */
  onPost?: (result: CreatePostResult, text: string) => void;
  /** 投稿失敗時のコールバック（投げられたエラーを受け取る）。 */
  onError?: (error: unknown, text: string) => void;
}

/**
 * 定期的に noftha へ投稿するボットヘルパー。
 *
 * 元の「片岡そうま bot」と同じく、起動直後に 1 回投稿し、その後
 * 毎時 00 分（日本時間）ごとに投稿する挙動を既定とする。
 *
 * @example
 * ```ts
 * const bot = new NofthaBot({
 *   client,
 *   generateText: () => sample(["片", "親", "岡", "そ", "う", "ま"], 5).join(""),
 * });
 * await bot.start();
 * ```
 */
export class NofthaBot {
  private readonly opts: Required<
    Pick<NofthaBotOptions, "client" | "generateText" | "schedule" | "postOnStart" | "startupText">
  > &
    Pick<NofthaBotOptions, "onPost" | "onError">;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running = false;

  constructor(options: NofthaBotOptions) {
    this.opts = {
      client: options.client,
      generateText: options.generateText,
      schedule: options.schedule ?? "hourly-jst",
      postOnStart: options.postOnStart ?? true,
      startupText:
        options.startupText ?? ((generated) => `起動しました\n${generated}`),
      onPost: options.onPost,
      onError: options.onError,
    };
  }

  /** 起動中かどうか。 */
  get isRunning(): boolean {
    return this.running;
  }

  /**
   * ボットを起動する。`postOnStart` が true なら起動投稿を待ってから
   * スケジューリングを開始する。解決後もスケジュールはバックグラウンドで継続する。
   */
  async start(): Promise<void> {
    if (this.running) return;
    this.running = true;

    if (this.opts.postOnStart) {
      const generated = await this.opts.generateText();
      await this.publish(this.opts.startupText(generated));
    }
    this.scheduleNext();
  }

  /** ボットを停止する。 */
  stop(): void {
    this.running = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  /** 1 回分の投稿を即座に実行する（手動トリガー用）。 */
  async postNow(): Promise<CreatePostResult | undefined> {
    const text = await this.opts.generateText();
    return this.publish(text);
  }

  private async publish(text: string): Promise<CreatePostResult | undefined> {
    try {
      const result = await this.opts.client.createPost({ text });
      this.opts.onPost?.(result, text);
      return result;
    } catch (err) {
      if (this.opts.onError) this.opts.onError(err, text);
      else throw err;
      return undefined;
    }
  }

  private delayMs(): number {
    const s = this.opts.schedule;
    return s === "hourly-jst" ? msUntilNextHourJst() : s.everyMs;
  }

  private scheduleNext(): void {
    if (!this.running) return;
    this.timer = setTimeout(() => {
      void (async () => {
        if (!this.running) return;
        const text = await this.opts.generateText();
        await this.publish(text);
        this.scheduleNext();
      })();
    }, this.delayMs());
    // Node ではタイマーがイベントループを占有しないようにする。
    if (typeof this.timer === "object" && "unref" in this.timer) {
      (this.timer as { unref?: () => void }).unref?.();
    }
  }
}
