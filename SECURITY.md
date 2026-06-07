# NeoFlame — Dependency Security Report

_Generated: 2026-05-03_

## Summary

| Category                 | Count                         |
| ------------------------ | ----------------------------- |
| Production dependencies  | 50                            |
| Dev dependencies         | 21                            |
| Overrides (patched CVEs) | 8                             |
| Known critical CVEs      | 0 (all patched via overrides) |

---

## ✅ Patched Vulnerabilities (via `pnpm.overrides`)

All known high/critical vulnerabilities are already addressed in `package.json` via forced version overrides:

| Package           | CVE / Issue                                     | Vulnerable Range | Fixed Version |
| ----------------- | ----------------------------------------------- | ---------------- | ------------- |
| `axios`           | SSRF + ReDoS (CVE-2023-45857, CVE-2024-39338)   | `< 1.7.4`        | `1.13.5` ✅   |
| `tar`             | Path traversal (CVE-2021-37701, CVE-2021-37712) | `< 6.1.9`        | `7.5.11` ✅   |
| `path-to-regexp`  | ReDoS (CVE-2024-45296)                          | `0.1.x < 0.1.10` | `0.1.13` ✅   |
| `minimatch`       | ReDoS (CVE-2022-3517)                           | `< 3.0.5`        | `9.0.7` ✅    |
| `lodash`          | Prototype pollution (CVE-2021-23337)            | `< 4.17.21`      | `4.18.0` ✅   |
| `lodash-es`       | Same as lodash                                  | `< 4.17.21`      | `4.18.0` ✅   |
| `nanoid`          | Insecure randomness (CVE-2021-23566)            | `< 3.1.31`       | `3.3.7` ✅    |
| `picomatch`       | ReDoS (via glob)                                | `< 2.3.1`        | `4.0.4` ✅    |
| `glob`            | Outdated API                                    | `< 10.0.0`       | `11.1.0` ✅   |
| `fast-xml-parser` | Prototype pollution (CVE-2023-26920)            | `< 4.2.5`        | `5.5.6` ✅    |
| `drizzle-orm`     | Pinned to stable                                | —                | `0.45.2` ✅   |

---

## ⚠️ Packages to Monitor

These packages have had past CVEs — monitor for new advisories:

| Package   | Current Version | Risk Area                                                | Advisory                                                                      |
| --------- | --------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `express` | `^4.21.2`       | HTTP header injection, prototype pollution               | [Express Advisories](https://expressjs.com/en/advanced/security-updates.html) |
| `multer`  | `^2.1.1`        | File upload bypass, DoS                                  | Watch GHSA                                                                    |
| `ws`      | `^8.20.0`       | DoS via large payloads (CVE-2024-37890 affects < 8.17.1) | ✅ Already above fix                                                          |
| `mysql2`  | `^3.15.0`       | SQL injection if query not parameterized                 | Use prepared statements only                                                  |
| `jose`    | `6.1.0`         | JWT algorithm confusion                                  | Pinned — do not auto-update                                                   |

---

## 🔍 OT-Specific Security Considerations

Since NeoFlame processes OT/ICS traffic, additional checks beyond CVE scanning:

### 1. Network Isolation

- NeoFlame should run in a **DMZ or monitoring VLAN** — never on the OT network directly
- NeoAgent probes should be **read-only** — disable write capabilities in Modbus config

### 2. API Key Rotation

```bash
# Change default Neo API key in production!
NEO_API_KEY=neo-dev-key-change-in-prod   # ← MUST CHANGE
```

### 3. Telegram Bot Security

- Use a **private group** or direct chat with Neo bot
- Enable 2FA on your Telegram account
- Rotate `NEO_TELEGRAM_BOT_TOKEN` if compromised

### 4. Docker Security

- Container runs as non-root (`node` user)
- `nmap` requires root in container — consider using `--cap-add=NET_RAW` instead of full root
- Secrets mounted as env vars, not files — OK for dev, use Docker Secrets for production

---

## 🔧 How to Run Security Audit Locally

```bash
# 1. pnpm built-in audit (no account needed)
pnpm audit --audit-level=moderate

# 2. Snyk CLI (free tier available)
npm install -g snyk
snyk auth                                    # opens browser
snyk test --severity-threshold=high

# 3. Trivy Docker image scan (no account needed)
docker build -t neoflame:local .
trivy image neoflame:local --severity HIGH,CRITICAL --exit-code 0

# 4. Check for secrets in git history
git log --all --diff-filter=A --follow -p -- "*.env*" | grep -i "password\|token\|secret\|key"

# 5. Gitleaks (secret scanner)
docker run --rm -v $(pwd):/path zricethezav/gitleaks detect --source=/path
```

---

## 🚀 CI/CD Security Gates

The `security.yml` workflow runs on every PR and weekly:

```
Push / PR → security.yml
  ├── Snyk (SAST + SCA)         → results in GitHub Security tab
  ├── CodeQL (static analysis)  → results in GitHub Security tab
  ├── pnpm audit (deps)         → console output, non-blocking
  ├── Trivy (Docker image)      → results in GitHub Security tab
  └── Gitleaks (secrets)        → fails if hardcoded secrets found
```

**Setup required:**

- Add `SNYK_TOKEN` to GitHub repo Secrets (get from https://app.snyk.io)
- Optionally add `GITLEAKS_LICENSE` for advanced rules

---

## 📋 Recommendations

1. **Immediate:** Change `NEO_API_KEY` from default in `.env`
2. **Before production:** Enable HTTPS (Caddy already configured)
3. **Before production:** Add proper auth (JWT / OAuth) — current local mode uses admin bypass
4. **Ongoing:** Review GitHub Security tab after each push for new Snyk/CodeQL findings
5. **Monthly:** Run `pnpm update --interactive` and review changelogs for security packages
