/**
 * 投稿に添付するアセット。noftha.com の API 仕様に合わせた緩い型。
 * 画像などのアップロード済みアセット識別子を想定している。
 */
export type NofthaAsset = string | Record<string, unknown>;

/** `createPost` に渡す入力。 */
export interface CreatePostInput {
  /** 投稿本文。 */
  text: string;
  /** 添付アセット（省略時は空配列）。 */
  assets?: NofthaAsset[];
  /** センシティブ投稿フラグ（省略時は false）。 */
  isSensitive?: boolean;
}

/** `POST /api/v1/posts` のレスポンス。 */
export interface CreatePostResult {
  /** 作成された投稿の ID（取得できた場合）。 */
  postId?: string;
  /** サーバーが返した生のレスポンスボディ。 */
  raw: unknown;
}

/** `fetch` 互換の関数シグネチャ。ランタイム標準の fetch を上書きしたい場合に使う。 */
export type FetchLike = (
  input: string | URL,
  init?: RequestInit,
) => Promise<Response>;

/** {@link NofthaClient} のオプション。 */
export interface NofthaClientOptions {
  /**
   * noftha.com のセッション Cookie 文字列。
   * ブラウザの DevTools から取得した `cookie:` ヘッダの値をそのまま渡す。
   */
  cookie: string;
  /** API のベース URL。既定は `https://noftha.com`。 */
  baseUrl?: string;
  /** 送信する User-Agent。 */
  userAgent?: string;
  /** リクエスト失敗時のリトライ回数。既定は 3。 */
  retries?: number;
  /** 1 リクエストあたりのタイムアウト（ミリ秒）。既定は 30000。 */
  timeoutMs?: number;
  /** fetch 実装の差し替え（テストや非標準ランタイム向け）。 */
  fetch?: FetchLike;
}
