import { describe, expect, it, vi } from "vitest";
import {
  NofthaApiError,
  NofthaClient,
  NofthaError,
  msUntilNextHourJst,
  sample,
} from "../src/index.js";

function mockResponse(status: number, body: unknown): Response {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return new Response(text, { status });
}

describe("NofthaClient", () => {
  it("requires a cookie", () => {
    expect(() => new NofthaClient({ cookie: "" })).toThrow(NofthaError);
  });

  it("posts to /api/v1/posts with the expected payload and headers", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(mockResponse(201, { postId: "abc123" }));
    const client = new NofthaClient({ cookie: "i_l=test", fetch: fetchMock });

    const res = await client.createPost({ text: "hello" });

    expect(res.postId).toBe("abc123");
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://noftha.com/api/v1/posts");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({
      text: "hello",
      assets: [],
      isSensitive: false,
    });
    expect(init.headers.cookie).toBe("i_l=test");
    expect(init.headers["content-type"]).toBe("application/json");
  });

  it("throws NofthaApiError on 401 without retrying", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(() => Promise.resolve(mockResponse(401, "unauthorized")));
    const client = new NofthaClient({ cookie: "x", fetch: fetchMock });

    await expect(client.createPost({ text: "hi" })).rejects.toMatchObject({
      status: 401,
    });
    expect(fetchMock).toHaveBeenCalledOnce();
    const err = await client
      .createPost({ text: "hi" })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(NofthaApiError);
    expect((err as NofthaApiError).isAuthError).toBe(true);
  });

  it("retries on 5xx then succeeds", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(mockResponse(503, "down"))
      .mockResolvedValueOnce(mockResponse(201, { postId: "ok" }));
    const client = new NofthaClient({
      cookie: "x",
      fetch: fetchMock,
      retries: 2,
    });

    // バックオフ待機を飛ばす。
    vi.spyOn(globalThis, "setTimeout").mockImplementation(((fn: () => void) => {
      fn();
      return 0 as unknown as ReturnType<typeof setTimeout>;
    }) as typeof setTimeout);

    const res = await client.createPost({ text: "retry" });
    expect(res.postId).toBe("ok");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    vi.restoreAllMocks();
  });
});

describe("sample", () => {
  it("returns the requested count without duplicates", () => {
    const pool = ["片", "親", "岡", "そ", "う", "ま"];
    const picked = sample(pool, 5);
    expect(picked).toHaveLength(5);
    expect(new Set(picked).size).toBe(5);
    for (const c of picked) expect(pool).toContain(c);
  });

  it("rejects count larger than the pool", () => {
    expect(() => sample([1, 2], 3)).toThrow(RangeError);
  });
});

describe("msUntilNextHourJst", () => {
  it("returns the ms until the next top of the hour in JST", () => {
    // 2026-06-14T00:30:00Z -> JST 09:30 -> next hour JST 10:00 == 00:00:00Z + 9h?
    const now = new Date("2026-06-14T00:30:00Z");
    const ms = msUntilNextHourJst(now);
    expect(ms).toBe(30 * 60 * 1000);
  });
});
