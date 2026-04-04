# Contributing to MCP Instagram DM

Thanks for your interest in contributing! This guide will help you get started.

## Development Setup

```bash
# Clone the repository
git clone https://github.com/KynuxDev/mcp-instagram-dm.git
cd mcp-instagram-dm

# Install dependencies
npm install

# Build the project
npm run build

# Run locally
node dist/index.js
```

## Project Structure

```
src/
├── index.ts        → MCP server, tool definitions, message formatting
├── instagram.ts    → Instagram API client (HTTP layer)
└── types.ts        → TypeScript interfaces for all API responses
```

## Code Guidelines

### TypeScript
- **Strict mode is enforced** — no `any` types allowed
- Use interfaces from `src/types.ts` for all data structures
- All new code must pass `npm run build` with zero errors

### Dependencies
- We ship with **only** `@modelcontextprotocol/sdk` as a runtime dependency
- Think twice before adding a new dependency — if it can be done with native Node.js APIs, do that instead

### Naming Conventions
- Tool names follow the `instagram_*` pattern
- API methods in `InstagramClient` use camelCase
- Type/interface names start with `Insta` prefix

### Error Handling
- All tool handlers must be wrapped in `try-catch`
- Use the `err()` helper to return standardized error responses
- Include useful context in error messages (what was attempted, which IDs were involved)

### Language
- All user-facing text, comments, and documentation in **English**

## Adding a New Tool

1. **API method** — Add the HTTP call to `src/instagram.ts`
2. **Types** — Add any new interfaces to `src/types.ts`
3. **Tool registration** — Register in `src/index.ts` following the existing pattern
4. **Documentation** — Update the Tools Reference table in `README.md`
5. **Changelog** — Add an entry to `CHANGELOG.md`
6. **Build** — Run `npm run build` to verify everything compiles

## Pull Requests

- Keep PRs focused on a **single change** (one feature, one fix)
- Include a clear description of *what* changed and *why*
- Ensure `npm run build` passes before submitting
- Reference any related issues in your PR description

## Reporting Bugs

Use the [Bug Report](https://github.com/KynuxDev/mcp-instagram-dm/issues/new?template=bug_report.md) template and include:
- Server version and Node.js version
- MCP client you're using
- Steps to reproduce
- Error output (if any)

## Suggesting Features

Use the [Feature Request](https://github.com/KynuxDev/mcp-instagram-dm/issues/new?template=feature_request.md) template and describe:
- Your use case
- Proposed solution
- Alternatives you've considered

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
