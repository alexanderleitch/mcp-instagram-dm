#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { InstagramClient } from "./instagram.js";
import type { InstaMessageItem, InstaThread, InstaUser } from "./types.js";

const ig = new InstagramClient();

// --- Helpers ---

function buildUserMap(thread: InstaThread): Map<string, string> {
  const map = new Map<string, string>();
  for (const u of thread.users ?? []) {
    map.set(String(u.pk), u.username);
  }
  if (ig.viewerUsername) {
    const viewerId = process.env.INSTAGRAM_DS_USER_ID || "";
    if (viewerId) map.set(viewerId, ig.viewerUsername);
  }
  return map;
}

function formatMessage(item: InstaMessageItem, users: Map<string, string>): string {
  const sender = users.get(String(item.user_id)) ?? String(item.user_id);
  const date = new Date(item.timestamp / 1000).toISOString().replace("T", " ").slice(0, 19);

  let content: string;
  switch (item.item_type) {
    case "text":
      content = item.text ?? "";
      break;
    case "media":
      content = "[Media]";
      if (item.media?.image_versions2?.candidates?.[0]?.url) {
        content += ` ${item.media.image_versions2.candidates[0].url.split("?")[0]}`;
      }
      break;
    case "voice_media":
      content = "[Voice message]";
      if (item.voice_media?.media?.audio?.audio_src) {
        content += ` ${item.voice_media.media.audio.audio_src.split("?")[0]}`;
      }
      break;
    case "reel_share":
      content = `[Reel] ${item.reel_share?.text ?? ""}`;
      break;
    case "link":
      content = `[Link] ${item.link?.text ?? ""} ${item.link?.link_url ?? ""}`.trim();
      break;
    case "clip":
      content = `[Clip] ${item.clip?.clip?.caption?.text ?? ""}`;
      break;
    case "animated_media":
      content = "[GIF]";
      if (item.animated_media?.images?.fixed_height?.url) {
        content += ` ${item.animated_media.images.fixed_height.url.split("?")[0]}`;
      }
      break;
    case "media_share":
      content = `[Post share] ${item.media_share?.caption?.text ?? ""}`.trim();
      break;
    case "story_share":
      content = `[Story share] ${item.story_share?.title ?? ""} ${item.story_share?.message ?? ""}`.trim();
      break;
    case "action_log":
      content = `[${item.action_log?.description ?? "Action"}]`;
      break;
    default:
      content = `[${item.item_type}]`;
  }

  if (item.reply_to_message?.text) {
    content = `(reply: "${item.reply_to_message.text.slice(0, 50)}") ${content}`;
  }

  if (item.reactions?.emojis?.length) {
    const reacts = item.reactions.emojis.map((r) => r.emoji).join("");
    content += ` ${reacts}`;
  }

  return `[${date}] ${sender}: ${content}`;
}

function formatThread(t: InstaThread): string {
  const users = t.users?.map((u) => u.username).join(", ") || "";
  const title = t.thread_title || users;
  const userMap = buildUserMap(t);
  const lastItem = t.items?.[0];
  const lastText = lastItem ? formatMessage(lastItem as InstaMessageItem, userMap) : "(empty)";
  const unread = t.read_state === 0 ? " [UNREAD]" : "";
  const group = t.is_group ? " [GROUP]" : "";
  const muted = t.muted ? " [MUTED]" : "";
  const pending = t.pending ? " [PENDING]" : "";
  return `${unread}${group}${muted}${pending} ${title} (thread_id: ${t.thread_id})\n  Last: ${lastText}`;
}

function formatUserInfo(user: InstaUser & {
  biography?: string;
  follower_count?: number;
  following_count?: number;
  media_count?: number;
  external_url?: string;
}): string {
  const parts = [
    `User: @${user.username}`,
    `Name: ${user.full_name || "-"}`,
    user.is_verified ? "Verified" : null,
    user.is_private ? "Private account" : "Public account",
    user.biography ? `Bio: ${user.biography}` : null,
    user.follower_count != null ? `Followers: ${user.follower_count}` : null,
    user.following_count != null ? `Following: ${user.following_count}` : null,
    user.media_count != null ? `Posts: ${user.media_count}` : null,
    user.external_url ? `Link: ${user.external_url}` : null,
    `PK: ${user.pk}`,
  ];
  return parts.filter(Boolean).join("\n");
}

function ok(text: string) {
  return { content: [{ type: "text" as const, text }] };
}

function err(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return { content: [{ type: "text" as const, text: `Error: ${msg}` }], isError: true };
}

// --- MCP Server ---

const server = new McpServer({ name: "instagram-dm", version: "2.1.0" });

// ===== 1. INBOX =====
server.tool(
  "instagram_get_inbox",
  "List recent Instagram DM conversations",
  {
    cursor: z.string().optional().describe("Pagination cursor from previous response"),
    limit: z.number().optional().default(20).describe("Number of conversations to fetch (max 20)"),
  },
  async ({ cursor, limit }) => {
    try {
      const data = await ig.getInbox(cursor, limit);
      const threads = (data.inbox?.threads || []).map(formatThread).join("\n\n");
      const pendingCount = data.pending_requests_total ?? 0;
      const pendingInfo = pendingCount > 0 ? `\nPending requests: ${pendingCount}` : "";
      const footer = data.inbox?.has_older
        ? `\n\n--- More: cursor="${data.inbox.oldest_cursor}" ---`
        : "\n\n--- End ---";
      return ok(`Inbox (${data.inbox?.threads?.length || 0})${pendingInfo}\n\n${threads}${footer}`);
    } catch (e) {
      return err(e);
    }
  }
);

// ===== 2. THREAD =====
server.tool(
  "instagram_get_thread",
  "Get messages from a specific DM conversation. Automatically paginates when limit > 20 (e.g. limit=500 fetches 500 messages at once).",
  {
    thread_id: z.string().describe("Thread ID (from inbox)"),
    cursor: z.string().optional().describe("Pagination cursor"),
    limit: z.number().optional().default(20).describe("Number of messages to fetch (auto-paginates above 20, e.g. 500)"),
  },
  async ({ thread_id, cursor, limit }) => {
    try {
      const allItems: InstaMessageItem[] = [];
      let userMap = new Map<string, string>();
      let title = "";
      let currentCursor = cursor;
      let hasOlder = true;
      let oldestCursor = "";
      const perPage = 20;

      while (allItems.length < limit && hasOlder) {
        const fetchLimit = Math.min(perPage, limit - allItems.length);
        const data = await ig.getThread(thread_id, currentCursor, fetchLimit);
        const t = data.thread;

        if (!title) {
          title = t.thread_title || t.users?.map((u: InstaUser) => u.username).join(", ");
          userMap = buildUserMap(t);
        }

        const items = t.items || [];
        if (items.length === 0) break;

        allItems.push(...items);
        hasOlder = !!t.has_older;
        oldestCursor = t.oldest_cursor || "";
        currentCursor = oldestCursor;

        if (allItems.length < limit && hasOlder) {
          await new Promise((r) => setTimeout(r, 300));
        }
      }

      const messages = [...allItems]
        .reverse()
        .map((item) => formatMessage(item, userMap))
        .join("\n");
      const footer = hasOlder
        ? `\n\n--- Older messages: cursor="${oldestCursor}" ---`
        : "\n\n--- Start ---";
      return ok(`${title} (${allItems.length} messages)\n\n${messages}${footer}`);
    } catch (e) {
      return err(e);
    }
  }
);

// ===== 3. SEARCH =====
server.tool(
  "instagram_search_inbox",
  "Search inbox by username or name (scans all pages)",
  {
    query: z.string().describe("Username or name to search"),
    max_pages: z.number().optional().default(5).describe("Max pages to scan (20 threads per page)"),
  },
  async ({ query, max_pages }) => {
    try {
      const q = query.toLowerCase();
      const matched: InstaThread[] = [];
      let cursor: string | undefined;
      let pages = 0;

      while (pages < max_pages) {
        const data = await ig.getInbox(cursor, 20);
        const threads = data.inbox?.threads || [];

        for (const t of threads) {
          if (t.thread_title?.toLowerCase().includes(q)) {
            matched.push(t);
            continue;
          }
          if (t.users?.some((u: InstaUser) =>
            u.username.toLowerCase().includes(q) || u.full_name?.toLowerCase().includes(q)
          )) {
            matched.push(t);
          }
        }

        if (!data.inbox?.has_older) break;
        cursor = data.inbox.oldest_cursor;
        pages++;
      }

      if (!matched.length) {
        return ok(`"${query}" not found. (${pages + 1} pages scanned)`);
      }
      return ok(`"${query}" - ${matched.length} result(s) (${pages + 1} pages scanned)\n\n${matched.map(formatThread).join("\n\n")}`);
    } catch (e) {
      return err(e);
    }
  }
);

// ===== 4. SEND MESSAGE =====
server.tool(
  "instagram_send_message",
  "Send a text message in an Instagram DM thread",
  {
    thread_id: z.string().describe("Thread ID"),
    text: z.string().describe("Message text to send"),
  },
  async ({ thread_id, text }) => {
    try {
      await ig.sendMessage(thread_id, text);
      return ok(`Message sent: "${text.slice(0, 100)}${text.length > 100 ? "..." : ""}"`);
    } catch (e) {
      return err(e);
    }
  }
);

// ===== 5. SEND LINK =====
server.tool(
  "instagram_send_link",
  "Share a link in an Instagram DM thread",
  {
    thread_id: z.string().describe("Thread ID"),
    url: z.string().describe("URL to share"),
    text: z.string().optional().describe("Optional text to send with the link"),
  },
  async ({ thread_id, url, text }) => {
    try {
      await ig.sendLink(thread_id, url, text);
      return ok(`Link sent: ${url}`);
    } catch (e) {
      return err(e);
    }
  }
);

// ===== 6. REACT =====
server.tool(
  "instagram_like_message",
  "React to a message with an emoji (default: heart)",
  {
    thread_id: z.string().describe("Thread ID"),
    item_id: z.string().describe("Message ID"),
    emoji: z.string().optional().default("\u2764\uFE0F").describe("Reaction emoji (default: heart)"),
  },
  async ({ thread_id, item_id, emoji }) => {
    try {
      await ig.reactToMessage(thread_id, item_id, emoji);
      return ok(`Reaction sent: ${emoji}`);
    } catch (e) {
      return err(e);
    }
  }
);

// ===== 7. UNSEND =====
server.tool(
  "instagram_unsend_message",
  "Unsend a message you sent (your own messages only)",
  {
    thread_id: z.string().describe("Thread ID"),
    item_id: z.string().describe("Message ID to unsend"),
  },
  async ({ thread_id, item_id }) => {
    try {
      await ig.unsendMessage(thread_id, item_id);
      return ok("Message unsent.");
    } catch (e) {
      return err(e);
    }
  }
);

// ===== 8. MARK SEEN =====
server.tool(
  "instagram_mark_seen",
  "Mark a conversation as read",
  {
    thread_id: z.string().describe("Thread ID"),
    item_id: z.string().describe("Last seen message ID"),
  },
  async ({ thread_id, item_id }) => {
    try {
      await ig.markSeen(thread_id, item_id);
      return ok("Marked as seen.");
    } catch (e) {
      return err(e);
    }
  }
);

// ===== 9. PENDING INBOX =====
server.tool(
  "instagram_get_pending",
  "List pending (unapproved) DM requests",
  {
    cursor: z.string().optional().describe("Pagination cursor"),
    limit: z.number().optional().default(20).describe("Number of requests to fetch"),
  },
  async ({ cursor, limit }) => {
    try {
      const data = await ig.getPendingInbox(cursor, limit);
      const threads = (data.inbox?.threads || []).map(formatThread).join("\n\n");
      const footer = data.inbox?.has_older
        ? `\n\n--- More: cursor="${data.inbox.oldest_cursor}" ---`
        : "\n\n--- End ---";
      return ok(`Pending requests (${data.inbox?.threads?.length || 0})\n\n${threads}${footer}`);
    } catch (e) {
      return err(e);
    }
  }
);

// ===== 10. APPROVE PENDING =====
server.tool(
  "instagram_approve_pending",
  "Approve a pending DM request",
  {
    thread_id: z.string().describe("Thread ID to approve"),
  },
  async ({ thread_id }) => {
    try {
      await ig.approvePending(thread_id);
      return ok("Request approved.");
    } catch (e) {
      return err(e);
    }
  }
);

// ===== 11. USER INFO =====
server.tool(
  "instagram_user_info",
  "Get a user's profile information",
  {
    user_id: z.string().describe("User PK ID (from thread user list)"),
  },
  async ({ user_id }) => {
    try {
      const data = await ig.getUserInfo(user_id);
      return ok(formatUserInfo(data.user));
    } catch (e) {
      return err(e);
    }
  }
);

// ===== 12. SEARCH USERS =====
server.tool(
  "instagram_search_users",
  "Search Instagram users (useful for finding users to message)",
  {
    query: z.string().describe("Username or name to search"),
  },
  async ({ query }) => {
    try {
      const data = await ig.searchUsers(query);
      const recipients = data.ranked_recipients || [];
      if (!recipients.length) {
        return ok(`No results for "${query}".`);
      }
      const lines = recipients
        .filter((r) => r.user)
        .map((r) => {
          const u = r.user!;
          return `@${u.username} - ${u.full_name || ""} (pk: ${u.pk})${u.is_verified ? " [Verified]" : ""}`;
        })
        .join("\n");

      const threads = recipients
        .filter((r) => r.thread)
        .map((r) => {
          const t = r.thread!;
          return `[Thread] ${t.thread_title || "Unnamed"} (thread_id: ${t.thread_id})`;
        })
        .join("\n");

      let result = `Results for "${query}":\n\n`;
      if (lines) result += `Users:\n${lines}\n`;
      if (threads) result += `\nExisting threads:\n${threads}\n`;
      return ok(result);
    } catch (e) {
      return err(e);
    }
  }
);

// ===== 13. CREATE THREAD =====
server.tool(
  "instagram_create_thread",
  "Start a new DM conversation by sending a message to one or more users",
  {
    recipient_ids: z.array(z.string()).describe("User PK IDs (use instagram_search_users to find)"),
    text: z.string().describe("Initial message text"),
  },
  async ({ recipient_ids, text }) => {
    try {
      const data = await ig.createThread(recipient_ids, text);
      const threadId = data.payload?.thread_id || data.thread_id || "unknown";
      return ok(`Thread created (thread_id: ${threadId}). Message sent: "${text.slice(0, 100)}${text.length > 100 ? "..." : ""}"`);
    } catch (e) {
      return err(e);
    }
  }
);

// ===== 14. SEARCH MESSAGES =====
server.tool(
  "instagram_search_messages",
  "Search for messages containing specific text within a DM thread",
  {
    thread_id: z.string().describe("Thread ID to search in"),
    query: z.string().describe("Text to search for"),
    max_messages: z.number().optional().default(200).describe("Max messages to scan (default 200)"),
  },
  async ({ thread_id, query, max_messages }) => {
    try {
      const q = query.toLowerCase();
      const allItems: InstaMessageItem[] = [];
      let userMap = new Map<string, string>();
      let title = "";
      let currentCursor: string | undefined;
      let hasOlder = true;

      while (allItems.length < max_messages && hasOlder) {
        const data = await ig.getThread(thread_id, currentCursor, 20);
        const t = data.thread;

        if (!title) {
          title = t.thread_title || t.users?.map((u: InstaUser) => u.username).join(", ");
          userMap = buildUserMap(t);
        }

        const items = t.items || [];
        if (items.length === 0) break;

        allItems.push(...items);
        hasOlder = !!t.has_older;
        currentCursor = t.oldest_cursor || "";

        if (allItems.length < max_messages && hasOlder) {
          await new Promise((r) => setTimeout(r, 300));
        }
      }

      const matches = allItems
        .filter((item) => {
          const text = item.text?.toLowerCase() || "";
          const reel = item.reel_share?.text?.toLowerCase() || "";
          const link = item.link?.text?.toLowerCase() || "";
          const clip = item.clip?.clip?.caption?.text?.toLowerCase() || "";
          const share = item.media_share?.caption?.text?.toLowerCase() || "";
          return text.includes(q) || reel.includes(q) || link.includes(q) || clip.includes(q) || share.includes(q);
        })
        .reverse()
        .map((item) => formatMessage(item, userMap));

      if (!matches.length) {
        return ok(`No messages matching "${query}" in ${title}. (${allItems.length} messages scanned)`);
      }
      return ok(`Found ${matches.length} message(s) matching "${query}" in ${title} (${allItems.length} scanned):\n\n${matches.join("\n")}`);
    } catch (e) {
      return err(e);
    }
  }
);

// ===== 15. THREAD INFO =====
server.tool(
  "instagram_thread_info",
  "Get conversation details: participants, group name, mute status, and more",
  {
    thread_id: z.string().describe("Thread ID"),
  },
  async ({ thread_id }) => {
    try {
      const data = await ig.getThread(thread_id, undefined, 1);
      const t = data.thread;
      const participants = t.users?.map((u: InstaUser) =>
        `@${u.username} (${u.full_name || "-"}, pk: ${u.pk})${u.is_verified ? " [Verified]" : ""}`
      ).join("\n  ") || "None";

      const parts = [
        `Thread: ${t.thread_title || t.users?.map((u: InstaUser) => u.username).join(", ") || "Unnamed"}`,
        `Thread ID: ${t.thread_id}`,
        `Type: ${t.is_group ? "Group" : "Direct"}`,
        `Participants:\n  ${participants}`,
        `Muted: ${t.muted ? "Yes" : "No"}`,
        `Archived: ${t.archived ? "Yes" : "No"}`,
        `Pending: ${t.pending ? "Yes" : "No"}`,
        `Has older messages: ${t.has_older ? "Yes" : "No"}`,
        t.inviter ? `Inviter: @${t.inviter.username}` : null,
      ];
      return ok(parts.filter(Boolean).join("\n"));
    } catch (e) {
      return err(e);
    }
  }
);

// --- Start ---

async function main() {
  await ig.validateSession();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((e) => {
  console.error("Fatal:", e);
  process.exit(1);
});
