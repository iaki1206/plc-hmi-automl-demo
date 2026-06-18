import crypto from "crypto";

export const ENV = {
  appId: process.env.VITE_APP_ID ?? "hermes-platform",
  cookieSecret:
    process.env.JWT_SECRET || crypto.randomBytes(32).toString("hex"),
  databaseUrl: process.env.DATABASE_URL ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",
  allowInsecureNoAuth: (() => {
    const raw = process.env.ALLOW_INSECURE_NOAUTH;
    return raw === "1" || raw === "true" || raw === "TRUE";
  })(),
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
  demoSeedAllowed: process.env.DEMO_SEED_ALLOWED === "1",
  host:
    process.env.HOST ??
    (process.env.NODE_ENV === "production" ? "0.0.0.0" : "localhost"),
  preferredPort: Number(process.env.PORT ?? 3000),
  corsAllowlist: (process.env.CORS_ALLOWLIST ?? "")
    .split(",")
    .map(s => s.trim())
    .filter(Boolean),
  trustProxy: (() => {
    const raw = process.env.TRUST_PROXY;
    if (raw === "1" || raw === "true" || raw === "TRUE") return true;
    if (raw === "0" || raw === "false" || raw === "FALSE") return false;
    return process.env.NODE_ENV === "production";
  })(),
  // Hermes Agent (Ollama local LLM)
  // Default: hermes3:8b — single model for all AI tasks (Q&A, asset classification,
  // drift narration, AutoML insights, pattern suggestion). ~5 GB RAM.
  // Override: HERMES_MODEL=qwen2.5-coder:7b (structured output only, ~4.5 GB RAM)
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434",
  hermesModel:
    process.env.HERMES_MODEL ??
    process.env.OLLAMA_MODEL ??
    "qwen2.5-coder:1.5b",
};
