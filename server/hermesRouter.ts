import { router, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import { ENV } from "./_core/env";
import { searchMemory, saveMemoryFact } from "./memory/qdrantClient";

// Simulated memory state to allow the state inspector to show changes
let internalSystemState = {
  lastUpdated: new Date().toISOString(),
  sensors: { FIT101: 2.54, LIT101: 520.1, MV101: 2, P101: 2 },
  activeAlerts: 0,
  agentStatus: "Monitoring",
  quarantineMode: false,
};

export const hermesRouter = router({
  chat: protectedProcedure
    .input(
      z.object({
        message: z.string(),
        history: z
          .array(z.object({ role: z.string(), content: z.string() }))
          .optional(),
      })
    )
    .mutation(async ({ input }) => {
      // Update internal state timestamp
      internalSystemState.lastUpdated = new Date().toISOString();

      const model = ENV.hermesModel; // qwen2.5-coder:1.5b (or override via HERMES_MODEL env)
      const ollamaUrl = `${ENV.ollamaBaseUrl}/api/chat`;

      // Gather live DB context for the system prompt
      let liveCtx = "";
      try {
        const { getDashboardStats, getDashboardTrafficMetrics, getAllIncidents, getAllAssets } = await import("./db");
        const [stats, traffic, incidents, assets] = await Promise.allSettled([
          getDashboardStats(),
          getDashboardTrafficMetrics(),
          getAllIncidents(),
          getAllAssets(),
        ]);
        const s = stats.status === "fulfilled" ? stats.value : null;
        const t = traffic.status === "fulfilled" ? traffic.value : null;
        const inc = incidents.status === "fulfilled" ? (incidents.value as any[]) : [];
        const ast = assets.status === "fulfilled" ? (assets.value as any[]) : [];
        const openInc = inc.filter((i: any) => ["Open", "Investigating"].includes(i.status));
        liveCtx = [
          s ? `Dashboard: ${s.totalAssets} assets, ${s.activeIncidents} active incidents, ${s.anomalyRate}% anomaly rate, detection rate: ${s.detectionRate}%.` : "",
          t ? `Traffic: ${t.packetsLastHour} pkts/hr, throughput: ${t.currentThroughput} Mbps, anomaly rate: ${t.anomalyRate}.` : "",
          openInc.length > 0 ? `Open Incidents (${openInc.length}): ${openInc.slice(0, 3).map((i: any) => `${i.title} [${i.severity}]`).join("; ")}.` : "No open incidents.",
          `Assets online: ${ast.filter((a: any) => a.status === "Online").length}/${ast.length}.`,
        ].filter(Boolean).join(" ");
      } catch { /* non-critical — continue without live context */ }

      // Gather long-term memory context
      let longTermCtx = "";
      try {
        const memoryResults = await searchMemory(input.message, 3);
        if (memoryResults && memoryResults.length > 0) {
          longTermCtx = memoryResults
            .map((r: any) => `- ${r.payload.text}`)
            .join("\n");
        }
      } catch { /* non-critical — continue without long-term memory */ }

      const systemPrompt = [
        "You are Hermes, an intelligent OT/ICS security AI assistant integrated into NeoFlame — a local-first industrial network security platform.",
        "You specialize in OT Cybersecurity, SCADA, PLC security, HMI hardening, and ICS threat analysis.",
        "You have expertise in protocols: Modbus, DNP3, PROFINET, EtherNet/IP, OPC-UA, IEC 60870, BACnet.",
        "You have access to real-time platform data. Use it when answering questions about the active state, alerts, or assets.",
        "Compliance frameworks you follow: IEC 62443, NIS2, NIST SP 800-82 Rev.3, ISO 27001.",
        "Keep responses concise, technically accurate, and use markdown where appropriate.",
        "Language: Always reply in English (UK), regardless of the language used in the user's message. Use British spelling, date formats, and number formatting.",
        liveCtx ? `\nLive Platform State: ${liveCtx}` : "",
        longTermCtx ? `\nRelevant Past Memories (Context from previous conversations):\n${longTermCtx}` : "",
        `\nInternal Sensor State: FIT101=${internalSystemState.sensors.FIT101}, LIT101=${internalSystemState.sensors.LIT101}, QuarantineMode=${internalSystemState.quarantineMode}, AgentStatus=${internalSystemState.agentStatus}.`,
      ].filter(Boolean).join("\n");

      // Build message list: system + history + current user message
      const messages = [
        { role: "system", content: systemPrompt },
        ...(input.history ?? []).slice(-10), // last 10 messages for context window
        { role: "user", content: input.message },
      ];

      const t0 = Date.now();
      let responseText = "";
      let ollamaAvailable = true;

      try {
        const ctrl = new AbortController();
        const timeout = setTimeout(() => ctrl.abort(), 180_000);

        const ollamaRes = await fetch(ollamaUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model, messages, stream: false }),
          signal: ctrl.signal,
        });
        clearTimeout(timeout);

        if (!ollamaRes.ok) {
          throw new Error(`Ollama returned ${ollamaRes.status}: ${ollamaRes.statusText}`);
        }

        const data: any = await ollamaRes.json();
        responseText = data?.message?.content?.trim() ?? "";
      } catch (err: any) {
        ollamaAvailable = false;
        // Graceful fallback — Ollama offline or timeout
        const msg = input.message.toLowerCase();
        if (msg.includes("isolate") || msg.includes("block")) {
          responseText = "⚠️ Ollama offline — Fallback: Isolation sequence acknowledged. Please verify IEC 62443 zone boundaries manually before applying firewall rules.";
          internalSystemState.quarantineMode = true;
          internalSystemState.agentStatus = "Enforcing Security Rules (Manual)";
        } else if (msg.includes("status") || msg.includes("state")) {
          responseText = `⚠️ Ollama offline — Fallback: System Status: ${internalSystemState.agentStatus}. FIT101=${internalSystemState.sensors.FIT101}, LIT101=${internalSystemState.sensors.LIT101}.`;
        } else {
          responseText = `⚠️ Hermes AI (${model}) is currently offline. Start Ollama locally: \`ollama serve\` then \`ollama run ${model}\`.`;
        }
      }

      if (ollamaAvailable && responseText) {
        // Save the interaction to long-term memory asynchronously
        saveMemoryFact(`User: ${input.message}\nHermes: ${responseText}`, { source: "chat", model }).catch(err => {
          console.error("[Hermes] Failed to save memory", err);
        });
      }

      // Update agent state based on content keywords (works with real or fallback responses)
      const lower = responseText.toLowerCase();
      if (lower.includes("isolat") || lower.includes("quarantin")) {
        internalSystemState.agentStatus = "Enforcing Security Rules";
      } else if (lower.includes("alert") || lower.includes("attack") || lower.includes("anomaly")) {
        internalSystemState.agentStatus = "Threat Investigation";
        internalSystemState.activeAlerts = (internalSystemState.activeAlerts || 0) + 1;
      } else {
        internalSystemState.agentStatus = "Monitoring";
      }

      const durationMs = Date.now() - t0;

      return {
        role: "assistant",
        content: responseText,
        timestamp: new Date().toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
        reasoning: ollamaAvailable
          ? `Processed by ${model} via Ollama in ${durationMs}ms.`
          : `Ollama unavailable — fallback response generated.`,
        toolsUsed: ollamaAvailable ? [`CALL ollama(model=${model})`] : ["FALLBACK_MODE"],
        model,
        durationMs,
      };
    }),

  getSkills: protectedProcedure.query(() => {
    return [
      {
        id: "anomaly_detection",
        name: "anomaly_detection",
        description:
          "Detect anomalies in ICS traffic using ML ensemble (RF + XGBoost + IF)",
        status: "active",
        triggerCount: 247,
        icon: "zap",
      },
      {
        id: "incident_response",
        name: "incident_response",
        description:
          "Generate automated response playbooks mapped to MITRE ATT&CK for ICS",
        status: "active",
        triggerCount: 89,
        icon: "shield",
      },
      {
        id: "iec_62443_compliance",
        name: "iec_62443_compliance",
        description:
          "Verify OT architecture alignment with IEC 62443 zones and conduits standard",
        status: "active",
        triggerCount: 42,
        icon: "shield",
      },
      {
        id: "nis2_reporting",
        name: "nis2_reporting",
        description:
          "Format critical OT alerts for EU NIS2 Directive rapid reporting",
        status: "active",
        triggerCount: 15,
        icon: "book",
      },
      {
        id: "nist_ot_security",
        name: "nist_ot_security",
        description:
          "Enforce NIST SP 800-82 Rev.3 compliance across industrial control systems",
        status: "active",
        triggerCount: 120,
        icon: "shield",
      },
      {
        id: "iso27001_ot_audit",
        name: "iso27001_ot_audit",
        description:
          "Correlate ICS traffic logs for ISO 27001 Information Security Management audit",
        status: "active",
        triggerCount: 56,
        icon: "network",
      },
    ];
  }),

  getSystemState: protectedProcedure.query(() => {
    // Return live state tree to be shown in the Hermes State Inspector
    return internalSystemState;
  }),

  status: protectedProcedure.query(async () => {
    let isOllamaActive = false;
    try {
      const res = await fetch(`${ENV.ollamaBaseUrl}/api/tags`, {
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        const json: any = await res.json().catch(() => ({}));
        const models: any[] = json?.models ?? [];
        isOllamaActive = models.length > 0; // Only active if a model is actually loaded
      }
    } catch (e) {
      isOllamaActive = false;
    }

    // Return current stats and last decision details for the header dropdown
    return {
      isOllamaActive,
      decisionsCount: 6,
      lastDecision: {
        timestamp: new Date(Date.now() - 300000).toISOString(),
        action: "Investigating",
        tool: "anomaly_detection",
        trigger: "Unauthorized Modbus Write — FC16 @ Register 40001",
      },
    };
  }),
});
