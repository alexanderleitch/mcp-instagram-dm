# Changelog

## [2.1.0] - 2026-03-29

### Added
- `instagram_create_thread` — start new DM conversations
- `instagram_search_messages` — search for messages within a thread
- `instagram_thread_info` — get conversation details and metadata
- Session validation on startup with clear error messages
- Configurable rate limiting via `INSTAGRAM_RATE_LIMIT_MS` env var
- Enhanced media URL extraction (voice messages, GIFs, shared posts)
- npx support — run with `npx mcp-instagram-dm`
- README with full documentation
- MIT license
- CI/CD with GitHub Actions
- npm publishing workflow

### Changed
- All strings internationalized to English
- Improved TypeScript types — removed all `any` types
- Generic `request<T>()` method with proper return types
- Better error messages for expired sessions

## [2.0.0] - 2026-03-28

### Added
- Initial MCP server with 12 tools
- Cookie-based Instagram authentication
- Auto-pagination for large threads
- Support for 14 message types
