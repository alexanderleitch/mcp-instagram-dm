---
title: I Built an MCP Server That Lets AI Read & Send Your Instagram DMs
published: false
description: How I built mcp-instagram-dm — a Model Context Protocol server that bridges Instagram Direct Messages with AI assistants like Claude and Cursor.
tags: mcp, ai, typescript, opensource
cover_image:
---

# I Built an MCP Server That Lets AI Read & Send Your Instagram DMs

Last week I was managing 50+ Instagram DM conversations and thought: *"Why can't I just ask Claude to handle this?"*

Turns out, I could build exactly that. So I did.

## What is MCP?

[Model Context Protocol (MCP)](https://modelcontextprotocol.io) is an open protocol that lets AI assistants like Claude, Cursor, and others connect to external tools and data sources. Think of it as a plugin system for AI — you write a server that exposes "tools," and the AI can call them.

## What mcp-instagram-dm Does

It's an MCP server that gives your AI assistant full access to your Instagram DMs:

- **Read** your inbox, threads, pending requests
- **Send** messages, links, reactions
- **Search** conversations and users
- **Manage** threads — create, approve, mark as read

All through natural language. You literally just say *"Read my unread DMs"* and it works.

## The Architecture (Intentionally Simple)

I kept it minimal on purpose:

```
AI Assistant ←→ MCP Server (15 tools) ←→ Instagram Web API
```

**Single dependency.** The only runtime dependency is `@modelcontextprotocol/sdk`. No axios, no puppeteer, no bloat. Just native `fetch` (Node 18+) talking to Instagram's private web API with cookie-based auth.

**TypeScript strict mode.** Zero `any` types. Every API response is fully typed.

**Auto-pagination.** Ask for 500 messages and the server handles multiple API calls with rate limiting automatically.

## How It Works

Instagram's web app at instagram.com uses a private API. By extracting your session cookies from the browser, the MCP server can make the same authenticated requests.

Setup takes 60 seconds:

1. Grab 3 cookies from Chrome DevTools (`sessionid`, `csrftoken`, `ds_user_id`)
2. Add them to your MCP config
3. Done

```json
{
  "mcpServers": {
    "instagram": {
      "command": "npx",
      "args": ["-y", "mcp-instagram-dm"],
      "env": {
        "INSTAGRAM_SESSION_ID": "your_session_id",
        "INSTAGRAM_CSRF_TOKEN": "your_csrf_token",
        "INSTAGRAM_DS_USER_ID": "your_user_id"
      }
    }
  }
}
```

## Real Usage Examples

Here's what talking to Claude with this MCP server looks like:

**Reading your inbox:**
> You: "Show me my unread Instagram DMs"
> Claude: *calls instagram_get_inbox* → Shows 3 unread conversations with previews

**Searching messages:**
> You: "Find all messages about 'meeting' in my conversation with @alice"
> Claude: *calls instagram_search_messages* → Found 7 messages matching "meeting"

**Starting a new conversation:**
> You: "Message @johndoe saying 'Hey, loved your latest post!'"
> Claude: *calls instagram_search_users, then instagram_create_thread* → Thread created, message sent

## Challenges I Faced

**Rate limiting.** Instagram's API will throttle you if you make too many requests. I added configurable delays between paginated requests (default: 300ms).

**Message types.** Instagram DMs aren't just text — there are reels, voice messages, GIFs, story shares, media shares, clips, links, action logs... The server handles 14+ different message types.

**Session management.** Cookies expire. The server validates the session on startup and gives clear error messages when credentials need refreshing.

## What's Next

I'm actively working on:
- Media sending (photos/videos in DMs)
- Message scheduling
- Multi-account support
- Webhook notifications for new messages

## Try It Out

The project is open source and available on npm:

```bash
npx mcp-instagram-dm
```

GitHub: [github.com/KynuxDev/mcp-instagram-dm](https://github.com/KynuxDev/mcp-instagram-dm)
npm: [npmjs.com/package/mcp-instagram-dm](https://www.npmjs.com/package/mcp-instagram-dm)

If you find it useful, a ⭐ on GitHub really helps with discoverability. Contributions are welcome too — the codebase is intentionally clean and well-documented.

---

*Have questions or ideas? Open an issue on GitHub or drop a comment below!*
