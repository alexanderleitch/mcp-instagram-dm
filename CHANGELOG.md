# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.1.0] - 2026-03-29

### Added
- `instagram_create_thread` — start new DM conversations with one or multiple users
- `instagram_search_messages` — search for messages containing specific text within a thread
- `instagram_thread_info` — get conversation details and metadata (participants, group info, mute status)
- Session validation on startup with clear, actionable error messages
- Configurable rate limiting via `INSTAGRAM_RATE_LIMIT_MS` environment variable
- Enhanced media URL extraction for voice messages, GIFs, and shared posts
- npx support — run instantly with `npx mcp-instagram-dm`
- Comprehensive README with full documentation
- SECURITY.md with vulnerability reporting guidelines
- CI/CD with GitHub Actions (Node 18, 20, 22)
- Automated npm publishing workflow with provenance
- MIT license

### Changed
- All user-facing strings standardized to English
- Improved TypeScript types — removed all `any` types
- Generic `request<T>()` method with proper typed return values
- Better error messages for expired sessions (detects 401/403 and login redirects)

## [2.0.0] - 2026-03-28

### Added
- Initial MCP server implementation with 12 tools
- Cookie-based Instagram authentication (session ID, CSRF token, user ID)
- Auto-pagination for fetching large threads (e.g., 500+ messages)
- Support for 14+ message types (text, media, voice, reels, links, clips, GIFs, posts, stories, action logs)
- Rate-limited pagination to avoid API throttling
- Zod-based input validation for all tool parameters
- Formatted message output with sender names, timestamps, and media indicators
- Thread status indicators: `[UNREAD]`, `[GROUP]`, `[MUTED]`, `[PENDING]`

[2.1.0]: https://github.com/KynuxDev/mcp-instagram-dm/compare/v2.0.0...v2.1.0
[2.0.0]: https://github.com/KynuxDev/mcp-instagram-dm/releases/tag/v2.0.0
