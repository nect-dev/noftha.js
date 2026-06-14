import { NofthaApiError, NofthaError } from "./errors.js";
import type {
  CreatePostInput,
  CreatePostResult,
  FetchLike,
  NofthaClientOptions,
} from "./types.js";
import { sleep } from "./utils.js";

const DEFAULT_BASE_URL = "https://noftha.com";
const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36";

/**
 * noftha.com の API クライアント。
 *
 * セッション Cookie を使って認証し、投稿などの操作を行う。
 *
 * @example
 * ```ts
 * const client = new NofthaClient({ cookie: process.env.NOFTHA_COOKIE! });
 * const res = await client.createPost({ text: "こんにちは" });
 * console.log(res.postId);
 * ```
 */
export class NofthaClient {
  private readonly cookie: string;
  private readonly baseUrl: string;
  private readonly userAgent: string;
  private readonly retries: number;
  private readonly timeoutMs: number;
  private readonly fetchImpl: FetchLike;

  constructor(options: NofthaClientOptions) {
    if (!options.cookie || !options.cookie.trim()) {
      throw new NofthaError(
        "cookie is required. Provide the session cookie obtained from noftha.com.",
      );
    }
    this.cookie = options.cookie.trim();
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
    this.retries = options.retries ?? 3;
    this.timeoutMs = options.timeoutMs ?? 30_000;

    const f = options.fetch ?? (globalThis.fetch as FetchLike | undefined);
    if (!f) {
      throw new NofthaError(
        "global fetch is not available in this runtime. Pass a `fetch` implementation in options.",
      );
    }
    this.fetchImpl = f;
  }

  /** 共通リクエストヘッダを組み立てる。 */
  private headers(extra?: Record<string, string>): Record<string, string> {
    return {
      "content-type": "application/json",
      accept: "*/*",
      "accept-language": "ja,en-US;q=0.9,en;q=0.8",
      origin: this.baseUrl,
      referer: `${this.baseUrl}/home/latest`,
      "user-agent": this.userAgent,
      cookie: this.cookie,
      ...extra,
    };
  }

  /**
   * 任意の API エンドポイントに対してリクエストを送る低レベルメソッド。
   * リトライ（指数的バックオフ）とタイムアウトを内蔵する。
   *
   * @param path `/api/v1/...` のようなパス、または絶対 URL。
   */
  async request<T = unknown>(
    path: string,
    init: Omit<RequestInit, "body"> & { body?: unknown } = {},
  ): Promise<{ status: number; data: T; text: string }> {
    const url = path.startsWith("http") ? path : `${this.baseUrl}${path}`;
    const { body, headers, ...rest } = init;
    const serializedBody =
      body === undefined
        ? undefined
        : typeof body === "string"
          ? body
          : JSON.stringify(body);

    let lastError: unknown;
    for (let attempt = 1; attempt <= this.retries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const res = await this.fetchImpl(url, {
          method: "GET",
          ...rest,
          headers: this.headers(headers as Record<string, string> | undefined),
          body: serializedBody,
          signal: controller.signal,
        });
        const text = await res.text();
        if (res.ok) {
          let data: unknown = text;
          try {
            data = text ? JSON.parse(text) : null;
          } catch {
            // JSON でなければテキストのまま返す。
          }
          return { status: res.status, data: data as T, text };
        }

        const apiError = new NofthaApiError(res.status, text);
        // 4xx（認証エラー含む）はリトライしても無駄なので即時投げる。
        if (res.status >= 400 && res.status < 500) throw apiError;
        lastError = apiError;
      } catch (err) {
        if (err instanceof NofthaApiError && err.status < 500) throw err;
        lastError = err;
      } finally {
        clearTimeout(timer);
      }

      if (attempt < this.retries) {
        await sleep(Math.min(5_000 * attempt, 30_000));
      }
    }

    if (lastError instanceof NofthaError) throw lastError;
    throw new NofthaError("noftha API request failed after retries", {
      cause: lastError,
    });
  }

  /**
   * 投稿を作成する（`POST /api/v1/posts`）。
   *
   * @returns 作成された投稿の `postId` と生レスポンス。
   */
  async createPost(input: CreatePostInput): Promise<CreatePostResult> {
    if (typeof input.text !== "string") {
      throw new NofthaError("createPost: `text` must be a string");
    }
    const payload = {
      text: input.text,
      assets: input.assets ?? [],
      isSensitive: input.isSensitive ?? false,
    };
    const { data } = await this.request<Record<string, unknown>>(
      "/api/v1/posts",
      { method: "POST", body: payload },
    );
    const postId =
      data && typeof data === "object" && typeof data.postId === "string"
        ? data.postId
        : undefined;
    return { postId, raw: data };
  }
}
