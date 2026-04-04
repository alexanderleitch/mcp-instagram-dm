# Security Policy

## Supported Versions

| Version | Supported |
|---|---|
| 2.x | ✅ |
| < 2.0 | ❌ |

## Reporting a Vulnerability

If you discover a security vulnerability, **please do not open a public issue.**

Instead, report it privately:

1. Go to the [Security Advisories](https://github.com/KynuxDev/mcp-instagram-dm/security/advisories) page
2. Click **"Report a vulnerability"**
3. Provide a detailed description of the issue

You can also reach out via email or GitHub DM to [@KynuxDev](https://github.com/KynuxDev).

## Credential Safety

This project handles sensitive Instagram session cookies. To protect your account:

- **Never** commit cookies or credentials to version control
- **Never** share your `sessionid`, `csrftoken`, or `ds_user_id` publicly
- Use environment variables exclusively — the server reads credentials at runtime only
- Rotate your session regularly by logging out and back in on instagram.com
- If you suspect your session was compromised, log out of all sessions immediately via Instagram settings

## Security Design

- **No credential storage** — cookies exist only in memory during server runtime
- **No third-party data sharing** — all communication is directly with Instagram's API
- **No logging of sensitive data** — session tokens are never written to stdout/stderr
- **Minimal attack surface** — single runtime dependency (`@modelcontextprotocol/sdk`)
