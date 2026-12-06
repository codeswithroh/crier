import { describe, expect, it } from "vitest";
import { BadRequest, BotApi, ChatGone, TokenRejected } from "../src/telegram.ts";

const TOKEN = "123:SECRET";

function fakeFetch(replies: unknown[]) {
  const calls: { url: string; body: Record<string, unknown> }[] = [];
  const f = (async (url: string, init: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init.body)) });
    return new Response(JSON.stringify(replies.shift()), { status: 200 });
  }) as unknown as typeof fetch;
  return { f, calls };
}

describe("BotApi", () => {
  it("sends HTML with link previews off", async () => {
    const { f, calls } = fakeFetch([{ ok: true, result: {} }]);
    await new BotApi(TOKEN, f).sendMessage(5, "<b>x</b>");
    expect(calls[0]!.url).toBe(`https://api.telegram.org/bot${TOKEN}/sendMessage`);
    expect(calls[0]!.body).toEqual({ chat_id: 5, text: "<b>x</b>", parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  it("waits out a 429 and retries", async () => {
    const { f, calls } = fakeFetch([{ ok: false, error_code: 429, parameters: { retry_after: 0 } }, { ok: true, result: [] }]);
    expect(await new BotApi(TOKEN, f).getUpdates(10, 25)).toEqual([]);
    expect(calls).toHaveLength(2);
    expect(calls[1]!.body).toMatchObject({ offset: 10, timeout: 25 });
  });

  it("reports blocked chats as ChatGone and never leaks the token", async () => {
    const { f } = fakeFetch([
      { ok: false, error_code: 403, description: "Forbidden: bot was blocked by the user" },
      { ok: false, error_code: 400, description: "Bad Request: can't parse entities" },
    ]);
    const api = new BotApi(TOKEN, f);
    await expect(api.sendMessage(1, "x")).rejects.toBeInstanceOf(ChatGone);
    const err = await api.sendMessage(1, "<b").catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    expect(err).not.toBeInstanceOf(ChatGone);
    expect(String((err as Error).message)).not.toContain("SECRET");
  });

  it("stops on a rejected token", async () => {
    const { f } = fakeFetch([{ ok: false, error_code: 401, description: "Unauthorized" }]);
    await expect(new BotApi(TOKEN, f).getUpdates(0, 25)).rejects.toBeInstanceOf(TokenRejected);
  });
});

describe("BotApi network errors", () => {
  it("never puts the token in an error message, even when fetch does", async () => {
    const f = (async (url: string) => {
      throw new TypeError(`Failed to parse URL from ${url}`);
    }) as unknown as typeof fetch;
    const err = await new BotApi(TOKEN, f).getUpdates(0, 25).catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    expect(String((err as Error).message)).not.toContain("SECRET");
    expect(String((err as Error).stack)).not.toContain("SECRET");
  });

  it("reports other 400s as BadRequest, so one bad message cannot stall delivery", async () => {
    const { f } = fakeFetch([{ ok: false, error_code: 400, description: "Bad Request: can't parse entities" }]);
    await expect(new BotApi(TOKEN, f).sendMessage(1, "<b")).rejects.toBeInstanceOf(BadRequest);
  });
});
