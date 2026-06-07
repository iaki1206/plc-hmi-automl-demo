/**
 * OpenAPI 3.0 Specification — #31
 * Served at /api/openapi.json and /api/docs (Swagger UI)
 * Includes code samples: Python, PowerShell, Go
 */
import type { Express } from "express";

// ─── Spec ─────────────────────────────────────────────────────────────────────
export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "SentinelGuard Enterprise API",
    version: "2.0.0",
    description: `
## SentinelGuard OT/ICS Security Platform API

REST and tRPC API for integrating SentinelGuard with external systems:
- **SIEM integrations** (Splunk, QRadar, Microsoft Sentinel)
- **Ticketing systems** (Jira, ServiceNow)
- **Dashboards** (Grafana, Power BI)
- **Automation** (Python scripts, PowerShell runbooks)

### Authentication
All endpoints require Bearer token authentication:
\`\`\`
Authorization: Bearer <your-api-token>
\`\`\`

Obtain tokens via OAuth 2.0 (see /auth/token) or API key generation in Settings → API Keys.

### Rate Limiting
- Standard: **60 req/min** per token
- Bulk endpoints: **10 req/min** per token
- Headers: \`X-RateLimit-Remaining\`, \`X-RateLimit-Reset\`
    `,
    contact: { name: "SentinelGuard SOC", email: "api@sentinelguard.io" },
    license: {
      name: "Enterprise License",
      url: "https://sentinelguard.io/license",
    },
  },
  servers: [
    { url: "/api", description: "Current instance" },
    {
      url: "https://your-instance.sentinelguard.io/api",
      description: "Production",
    },
  ],
  tags: [
    { name: "Incidents", description: "Security incident management" },
    { name: "Traffic", description: "OT network traffic logs and analysis" },
    { name: "Assets", description: "Asset inventory management" },
    { name: "AutoML", description: "ML model management and inference" },
    { name: "Compliance", description: "Compliance scoring and gap analysis" },
    { name: "Alerts", description: "Multi-channel alerting" },
    { name: "Audit", description: "Immutable audit trail (WORM)" },
    { name: "Topology", description: "OT network topology" },
    { name: "SOAR", description: "Automated playbook execution" },
    { name: "Digital Twin", description: "Process model comparison" },
  ],
  components: {
    securitySchemes: {
      BearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      ApiKey: { type: "apiKey", in: "header", name: "X-API-Key" },
    },
    schemas: {
      Incident: {
        type: "object",
        properties: {
          id: { type: "integer", example: 42 },
          title: {
            type: "string",
            example: "Modbus FC08 Diagnostics on PLC-S7-01",
          },
          severity: {
            type: "string",
            enum: ["critical", "high", "medium", "low"],
          },
          status: {
            type: "string",
            enum: ["open", "investigating", "resolved", "false_positive"],
          },
          anomalyScore: {
            type: "number",
            example: 0.94,
            minimum: 0,
            maximum: 1,
          },
          sourceIp: { type: "string", example: "192.168.1.55" },
          attackType: { type: "string", example: "Protocol Abuse" },
          mitreTechniques: {
            type: "array",
            items: { type: "string" },
            example: ["T0836", "T0855"],
          },
          detectedAt: { type: "string", format: "date-time" },
          resolvedAt: { type: "string", format: "date-time", nullable: true },
        },
      },
      TrafficLog: {
        type: "object",
        properties: {
          id: { type: "integer" },
          timestamp: { type: "string", format: "date-time" },
          sourceIp: { type: "string" },
          destIp: { type: "string" },
          protocol: { type: "string", example: "Modbus/TCP" },
          functionCode: { type: "string", example: "FC08" },
          packetSize: { type: "integer" },
          anomalyScore: { type: "number" },
          isAnomaly: { type: "boolean" },
          ensembleScore: { type: "number", nullable: true },
        },
      },
      Asset: {
        type: "object",
        properties: {
          id: { type: "integer" },
          ipAddress: { type: "string" },
          hostname: { type: "string", nullable: true },
          deviceType: { type: "string", example: "PLC" },
          vendor: { type: "string", nullable: true },
          riskScore: { type: "number", minimum: 0, maximum: 10 },
          isActive: { type: "boolean" },
          isAuthorized: { type: "boolean" },
        },
      },
      ComplianceReport: {
        type: "object",
        properties: {
          standard: {
            type: "string",
            enum: ["IEC62443", "NIST_CSF", "ISO27001", "NIS2", "NERC_CIP"],
          },
          overallScore: { type: "integer", minimum: 0, maximum: 100 },
          tier: { type: "string", example: "Security Level 2" },
          gapCount: { type: "integer" },
          generatedAt: { type: "string", format: "date-time" },
        },
      },
      EnsembleResult: {
        type: "object",
        properties: {
          finalScore: { type: "number" },
          isAnomaly: { type: "boolean" },
          dominantDetector: { type: "string" },
          explanation: { type: "string" },
          detectors: {
            type: "array",
            items: {
              type: "object",
              properties: {
                detector: {
                  type: "string",
                  enum: ["isolation_forest", "time_series", "signature"],
                },
                score: { type: "number" },
                triggered: { type: "boolean" },
                reason: { type: "string" },
                confidence: { type: "number" },
              },
            },
          },
        },
      },
      Error: {
        type: "object",
        properties: {
          error: { type: "string" },
          message: { type: "string" },
          code: { type: "integer" },
        },
      },
    },
    responses: {
      Unauthorized: {
        description: "Missing or invalid authentication token",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/Error" },
          },
        },
      },
      Forbidden: {
        description: "Insufficient permissions (RBAC)",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/Error" },
          },
        },
      },
      NotFound: { description: "Resource not found" },
      RateLimit: {
        description: "Rate limit exceeded",
        headers: { "Retry-After": { schema: { type: "integer" } } },
      },
    },
  },
  security: [{ BearerAuth: [] }],
  paths: {
    "/incidents": {
      get: {
        tags: ["Incidents"],
        operationId: "listIncidents",
        summary: "List incidents",
        description:
          "Returns paginated list of security incidents with optional filters.",
        parameters: [
          {
            name: "severity",
            in: "query",
            schema: {
              type: "string",
              enum: ["critical", "high", "medium", "low"],
            },
          },
          {
            name: "status",
            in: "query",
            schema: {
              type: "string",
              enum: ["open", "investigating", "resolved"],
            },
          },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", default: 50, maximum: 500 },
          },
          {
            name: "offset",
            in: "query",
            schema: { type: "integer", default: 0 },
          },
          {
            name: "from",
            in: "query",
            schema: { type: "string", format: "date-time" },
          },
        ],
        responses: {
          "200": {
            description: "Incidents list",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    data: {
                      type: "array",
                      items: { $ref: "#/components/schemas/Incident" },
                    },
                    total: { type: "integer" },
                    hasMore: { type: "boolean" },
                  },
                },
                examples: {
                  python: {
                    summary: "Python",
                    value: `import requests\nresp = requests.get(\n  'https://your-instance/api/incidents',\n  headers={'Authorization': 'Bearer YOUR_TOKEN'},\n  params={'severity': 'critical', 'limit': 10}\n)\nprint(resp.json())`,
                  },
                  powershell: {
                    summary: "PowerShell",
                    value: `$headers = @{ Authorization = 'Bearer YOUR_TOKEN' }\n$resp = Invoke-RestMethod -Uri 'https://your-instance/api/incidents?severity=critical' -Headers $headers\n$resp.data | Format-Table`,
                  },
                },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "403": { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
    "/incidents/{id}": {
      get: {
        tags: ["Incidents"],
        operationId: "getIncident",
        summary: "Get incident by ID",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: {
          "200": {
            description: "Incident detail",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Incident" },
              },
            },
          },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/traffic": {
      get: {
        tags: ["Traffic"],
        operationId: "listTrafficLogs",
        summary: "List traffic logs",
        parameters: [
          { name: "isAnomaly", in: "query", schema: { type: "boolean" } },
          { name: "protocol", in: "query", schema: { type: "string" } },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", default: 100 },
          },
        ],
        responses: {
          "200": {
            description: "Traffic logs",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    data: {
                      type: "array",
                      items: { $ref: "#/components/schemas/TrafficLog" },
                    },
                    total: { type: "integer" },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/traffic/{id}/ensemble": {
      get: {
        tags: ["Traffic", "AutoML"],
        operationId: "getEnsembleResult",
        summary: "Get ensemble detection result for a traffic log",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: {
          "200": {
            description: "Ensemble result",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/EnsembleResult" },
              },
            },
          },
        },
      },
    },
    "/assets": {
      get: {
        tags: ["Assets"],
        operationId: "listAssets",
        summary: "List OT assets",
        parameters: [
          { name: "authorized", in: "query", schema: { type: "boolean" } },
          { name: "active", in: "query", schema: { type: "boolean" } },
          { name: "deviceType", in: "query", schema: { type: "string" } },
        ],
        responses: {
          "200": {
            description: "Assets",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/Asset" },
                },
              },
            },
          },
        },
      },
    },
    "/compliance/run": {
      post: {
        tags: ["Compliance"],
        operationId: "runCompliance",
        summary: "Run compliance assessment",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["standard"],
                properties: {
                  standard: {
                    type: "string",
                    enum: [
                      "IEC62443",
                      "NIST_CSF",
                      "ISO27001",
                      "NIS2",
                      "NERC_CIP",
                    ],
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Compliance report",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ComplianceReport" },
              },
            },
          },
        },
      },
    },
    "/audit": {
      get: {
        tags: ["Audit"],
        operationId: "queryAuditTrail",
        summary: "Query audit trail (WORM log)",
        description:
          "Returns immutable audit log entries. Requires **analyst** role or higher.",
        parameters: [
          { name: "userId", in: "query", schema: { type: "integer" } },
          { name: "eventType", in: "query", schema: { type: "string" } },
          {
            name: "severity",
            in: "query",
            schema: {
              type: "string",
              enum: ["low", "medium", "high", "critical"],
            },
          },
          {
            name: "from",
            in: "query",
            schema: { type: "string", format: "date-time" },
          },
          {
            name: "to",
            in: "query",
            schema: { type: "string", format: "date-time" },
          },
        ],
        responses: { "200": { description: "Audit entries" } },
      },
    },
    "/soar/run": {
      post: {
        tags: ["SOAR"],
        operationId: "executePlaybook",
        summary: "Execute SOAR playbook",
        description: "Requires **security_engineer** role.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: [
                  "playbookId",
                  "assetIp",
                  "attackType",
                  "anomalyScore",
                ],
                properties: {
                  playbookId: {
                    type: "string",
                    enum: [
                      "PLAY-001-voltruptor",
                      "PLAY-002-recon",
                      "PLAY-003-protocol-abuse",
                      "PLAY-004-rogue-device",
                      "PLAY-005-dos-flood",
                    ],
                  },
                  assetIp: { type: "string", example: "192.168.1.55" },
                  attackType: { type: "string", example: "Protocol Abuse" },
                  anomalyScore: { type: "number", example: 0.94 },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Playbook run result" },
          "403": { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
  },
};

// ─── Express route registration ───────────────────────────────────────────────
export function registerOpenApiRoutes(app: Express) {
  // Serve OpenAPI JSON
  app.get("/api/openapi.json", (_req, res) => {
    res.json(openApiSpec);
  });

  // Serve Swagger UI (via CDN)
  app.get("/api/docs", (_req, res) => {
    res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>SentinelGuard API — Swagger UI</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.11.0/swagger-ui.css">
  <style>
    body { margin:0; background:#0a0f1e; }
    .swagger-ui { font-family: 'Inter', sans-serif; }
    .swagger-ui .topbar { background: linear-gradient(135deg, #1e293b, #0f172a); }
    .swagger-ui .topbar .download-url-wrapper input { background:#1e293b; color:#fff; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5.11.0/swagger-ui-bundle.js"></script>
  <script>
    SwaggerUIBundle({
      url: '/api/openapi.json',
      dom_id: '#swagger-ui',
      presets: [SwaggerUIBundle.presets.apis, SwaggerUIBundle.SwaggerUIStandalonePreset],
      layout: 'BaseLayout',
      deepLinking: true,
      tryItOutEnabled: true,
      syntaxHighlight: { activate: true, theme: 'monokai' },
      defaultModelsExpandDepth: 2,
      displayRequestDuration: true,
    });
  </script>
</body>
</html>`);
  });
}
