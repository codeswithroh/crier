// The two Telegram Bot API calls the bridge needs, over fetch.

export interface TgMessage {
  message_id: number;
  chat: { id: number; type: string };
  from?: { id: number; username?: string };
  text?: string;
}

export interface TgUpdate {
  update_id: number;
  message?: TgMessage;
}

export interface Telegram {
  getUpdates(offset: number, timeoutSec: number): Promise<TgUpdate[]>;
  sendMessage(chatId: number, html: string): Promise<void>;
}

/** Telegram rejected the bot token. Retrying will not help. */
export class TokenRejected extends Error {}

/** The chat blocked the bot or no longer exists. Stop delivering there. */
export class ChatGone extends Error {}

/** Telegram refused this message (400). Sending it again will fail again. */
export class BadRequest extends Error {}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class BotApi implements Telegram {
  private readonly base: string;

  constructor(
    private readonly token: string,
    private readonly f: typeof fetch = (...a) => fetch(...a),
  ) {
    this.base = `https://api.telegram.org/bot${token}`;
  }

  /** fetch errors can quote the URL, and the URL holds the token. */
  private scrub(e: unknown, method: string): Error {
    const hide = (s: string) => (this.token ? s.split(this.token).join("<token>") : s);
    const cause = (e as { cause?: { message?: string } })?.cause?.message;
    const out = new Error(hide(`telegram ${method}: ${(e as Error)?.message ?? String(e)}${cause ? ` (${cause})` : ""}`));
    out.stack = out.message;
    return out;
  }

  private async call<T>(method: string, body: Record<string, unknown>, timeoutMs = 30_000): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      let res: Response;
      try {
        res = await this.f(`${this.base}/${method}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (e) {
        throw this.scrub(e, method);
      }
      const out = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        result?: T;
        description?: string;
        error_code?: number;
        parameters?: { retry_after?: number };
      };
      if (out.ok) return out.result as T;
      // Rate limited: Telegram says how long to wait.
      if (out.error_code === 429 && attempt < 3) {
        await sleep((out.parameters?.retry_after ?? 1) * 1000);
        continue;
      }
      if (out.error_code === 401 || out.error_code === 404) throw new TokenRejected("Telegram rejected TELEGRAM_BOT_TOKEN");
      if (out.error_code === 403 || (out.error_code === 400 && /chat not found/i.test(out.description ?? ""))) {
        throw new ChatGone(out.description ?? "chat gone");
      }
      if (out.error_code === 400) throw new BadRequest(`telegram ${method}: ${out.description ?? "400"}`);
      // Never echo the URL: it contains the bot token.
      throw new Error(`telegram ${method}: ${out.error_code ?? res.status} ${out.description ?? ""}`.trim());
    }
  }

  getUpdates(offset: number, timeoutSec: number): Promise<TgUpdate[]> {
    return this.call<TgUpdate[]>("getUpdates", { offset, timeout: timeoutSec, allowed_updates: ["message"] }, (timeoutSec + 15) * 1000);
  }

  async sendMessage(chatId: number, html: string): Promise<void> {
    await this.call("sendMessage", { chat_id: chatId, text: html, parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  }
}
