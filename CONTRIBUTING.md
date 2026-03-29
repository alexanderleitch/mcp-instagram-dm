# Contributing

Thanks for your interest in contributing!

## Development Setup

```bash
git clone https://github.com/Kynuxdev/mcp-instagram-dm.git
cd mcp-instagram-dm
npm install
npm run build
```

## Guidelines

- **TypeScript strict mode** — no `any` types, use proper interfaces from `src/types.ts`
- **Minimal dependencies** — we ship with only `@modelcontextprotocol/sdk`. Think twice before adding a new dependency.
- **Tool naming** — follow the `instagram_*` pattern
- **Error handling** — all tool handlers must wrap in try-catch and use the `err()` helper
- **English strings** — all user-facing text in English

## Adding a New Tool

1. If needed, add the API method to `src/instagram.ts`
2. Add any new interfaces to `src/types.ts`
3. Register the tool in `src/index.ts` following the existing pattern
4. Update the Tools Reference table in `README.md`
5. Run `npm run build` to verify

## Pull Requests

- Keep PRs focused on a single change
- Include a clear description of what and why
- Ensure `npm run build` passes
