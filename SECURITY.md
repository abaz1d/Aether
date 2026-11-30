# Security Policy

## Supported Versions

| Version | Supported |
| :--- | :--- |
| `0.1.x` | Yes |

## Data & Token Handling

- Personal access tokens and custom service endpoints are stored exclusively inside browser storage (`chrome.storage.local`) and never synced to external developer servers.
- Avoid using overly broad GitHub/GitLab PAT scopes when configuring developer cockpit widgets; read-only scopes are sufficient.

## Reporting a Vulnerability

If you discover a security vulnerability in **Aether**:

1. **Do not** disclose sensitive exploit details publicly before a fix is available.
2. Open a private [GitHub Security Advisory](https://github.com/abaz1d/Aether/security/advisories/new) on `abaz1d/Aether` (or file a minimal report in [Issues](https://github.com/abaz1d/Aether/issues) requesting private contact).
3. Include steps to reproduce, affected version (`manifest.json`), and potential impact so we can verify and patch it promptly.
