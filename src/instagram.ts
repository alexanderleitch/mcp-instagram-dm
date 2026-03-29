import type {
  InstaInboxResponse,
  InstaThreadResponse,
  InstaUserInfoResponse,
  InstaActionResponse,
  InstaSearchUsersResponse,
} from "./types.js";

const IG_APP_ID = "936619743392459";

const RATE_LIMIT_MS = parseInt(process.env.INSTAGRAM_RATE_LIMIT_MS || "300", 10);
const ERROR_TRUNCATE = 500;
const DEFAULT_PAGE_SIZE = 20;

export class InstagramClient {
  private sessionId: string;
  private csrfToken: string;
  private dsUserId: string;
  public viewerUsername: string = "";

  constructor() {
    this.sessionId = process.env.INSTAGRAM_SESSION_ID || "";
    this.csrfToken = process.env.INSTAGRAM_CSRF_TOKEN || "";
    this.dsUserId = process.env.INSTAGRAM_DS_USER_ID || "";

    if (!this.sessionId || !this.csrfToken || !this.dsUserId) {
      throw new Error(
        "Missing Instagram credentials. Required env variables: INSTAGRAM_SESSION_ID, INSTAGRAM_CSRF_TOKEN, INSTAGRAM_DS_USER_ID"
      );
    }
  }

  private get headers(): Record<string, string> {
    return {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      "X-CSRFToken": this.csrfToken,
      "X-IG-App-ID": IG_APP_ID,
      "X-Requested-With": "XMLHttpRequest",
      Referer: "https://www.instagram.com/direct/inbox/",
      Cookie: `sessionid=${this.sessionId}; csrftoken=${this.csrfToken}; ds_user_id=${this.dsUserId}`,
    };
  }

  private async request<T>(
    path: string,
    params?: Record<string, string>,
    method: "GET" | "POST" = "GET",
    body?: Record<string, string>
  ): Promise<T> {
    const url = new URL(path, "https://www.instagram.com");
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        url.searchParams.set(k, v);
      }
    }

    const opts: RequestInit = {
      method,
      headers: this.headers,
    };

    if (body && method === "POST") {
      const formBody = new URLSearchParams(body).toString();
      opts.body = formBody;
      (opts.headers as Record<string, string>)["Content-Type"] =
        "application/x-www-form-urlencoded";
    }

    const res = await fetch(url.toString(), opts);

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Instagram API error: ${res.status} ${res.statusText} - ${text.slice(0, ERROR_TRUNCATE)}`);
    }

    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(`JSON parse error. Response (first ${ERROR_TRUNCATE} chars): ${text.slice(0, ERROR_TRUNCATE)}`);
    }
  }

  // --- Session Validation ---

  async validateSession(): Promise<void> {
    try {
      await this.request<InstaInboxResponse>("/api/v1/direct_v2/inbox/", {
        limit: "1",
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes("401") || msg.includes("403") || msg.includes("login")) {
        throw new Error(
          "Instagram session expired or invalid. Please update your cookies (INSTAGRAM_SESSION_ID, INSTAGRAM_CSRF_TOKEN, INSTAGRAM_DS_USER_ID)."
        );
      }
      throw e;
    }
  }

  // --- READ ---

  async getInbox(cursor?: string, limit = DEFAULT_PAGE_SIZE): Promise<InstaInboxResponse> {
    const params: Record<string, string> = {
      visual_message_return_type: "unseen",
      thread_message_limit: "1",
      persistentBadging: "true",
      limit: String(limit),
    };
    if (cursor) params.cursor = cursor;
    const data = await this.request<InstaInboxResponse>("/api/v1/direct_v2/inbox/", params);

    if (data.viewer?.username && !this.viewerUsername) {
      this.viewerUsername = data.viewer.username;
    }

    return data;
  }

  async getThread(
    threadId: string,
    cursor?: string,
    limit = DEFAULT_PAGE_SIZE
  ): Promise<InstaThreadResponse> {
    const params: Record<string, string> = {
      visual_message_return_type: "unseen",
      limit: String(limit),
    };
    if (cursor) params.cursor = cursor;
    return this.request<InstaThreadResponse>(`/api/v1/direct_v2/threads/${threadId}/`, params);
  }

  async getPendingInbox(cursor?: string, limit = DEFAULT_PAGE_SIZE): Promise<InstaInboxResponse> {
    const params: Record<string, string> = {
      visual_message_return_type: "unseen",
      thread_message_limit: "1",
      persistentBadging: "true",
      limit: String(limit),
    };
    if (cursor) params.cursor = cursor;
    return this.request<InstaInboxResponse>("/api/v1/direct_v2/pending_inbox/", params);
  }

  async getUserInfo(userId: string): Promise<InstaUserInfoResponse> {
    return this.request<InstaUserInfoResponse>(`/api/v1/users/${userId}/info/`);
  }

  // --- WRITE ---

  async sendMessage(threadId: string, text: string): Promise<InstaActionResponse> {
    return this.request<InstaActionResponse>(
      `/api/v1/direct_v2/threads/${threadId}/items/`,
      undefined,
      "POST",
      {
        item_type: "text",
        text,
      }
    );
  }

  async sendLink(threadId: string, linkUrl: string, text?: string): Promise<InstaActionResponse> {
    const body: Record<string, string> = {
      item_type: "link",
      link_urls: JSON.stringify([linkUrl]),
    };
    if (text) body.link_text = text;
    return this.request<InstaActionResponse>(
      `/api/v1/direct_v2/threads/${threadId}/items/`,
      undefined,
      "POST",
      body
    );
  }

  async reactToMessage(
    threadId: string,
    itemId: string,
    emoji: string = "\u2764\uFE0F"
  ): Promise<InstaActionResponse> {
    return this.request<InstaActionResponse>(
      `/api/v1/direct_v2/threads/${threadId}/items/${itemId}/reactions/`,
      undefined,
      "POST",
      {
        reaction_type: "like",
        reaction_status: "created",
        emoji,
        item_id: itemId,
        node_type: "item",
        client_context: String(Date.now()),
      }
    );
  }

  async unsendMessage(threadId: string, itemId: string): Promise<InstaActionResponse> {
    return this.request<InstaActionResponse>(
      `/api/v1/direct_v2/threads/${threadId}/items/${itemId}/delete/`,
      undefined,
      "POST",
      {}
    );
  }

  async markSeen(threadId: string, itemId: string): Promise<InstaActionResponse> {
    return this.request<InstaActionResponse>(
      `/api/v1/direct_v2/threads/${threadId}/items/${itemId}/seen/`,
      undefined,
      "POST",
      {
        use_unified_inbox: "true",
        action: "mark_seen",
      }
    );
  }

  async approvePending(threadId: string): Promise<InstaActionResponse> {
    return this.request<InstaActionResponse>(
      `/api/v1/direct_v2/threads/${threadId}/approve/`,
      undefined,
      "POST",
      {}
    );
  }

  async searchUsers(query: string): Promise<InstaSearchUsersResponse> {
    return this.request<InstaSearchUsersResponse>("/api/v1/direct_v2/ranked_recipients/", {
      mode: "raven",
      query,
      show_threads: "true",
    });
  }

  // --- NEW ---

  async createThread(recipientIds: string[], text: string): Promise<InstaActionResponse> {
    return this.request<InstaActionResponse>(
      "/api/v1/direct_v2/threads/broadcast/text/",
      undefined,
      "POST",
      {
        recipient_users: JSON.stringify(recipientIds),
        action: "send_item",
        text,
        client_context: String(Date.now()),
      }
    );
  }
}
