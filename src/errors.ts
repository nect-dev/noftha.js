/** noftha.js が投げるエラーの基底クラス。 */
export class NofthaError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "NofthaError";
  }
}

/** API が 2xx 以外を返したときに投げられる。 */
export class NofthaApiError extends NofthaError {
  /** HTTP ステータスコード。 */
  readonly status: number;
  /** レスポンスボディ（テキスト）。 */
  readonly body: string;

  constructor(status: number, body: string) {
    super(`noftha API request failed with status ${status}: ${body.slice(0, 200)}`);
    this.name = "NofthaApiError";
    this.status = status;
    this.body = body;
  }

  /** 認証切れ（401 / 403）かどうか。Cookie の取り直しが必要なサイン。 */
  get isAuthError(): boolean {
    return this.status === 401 || this.status === 403;
  }
}
