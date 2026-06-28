import { router, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import { ENV } from "./_core/env";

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
      // Simulate LLM processing delay
      await new Promise(resolve => setTimeout(resolve, 1500));

      const msg = input.message.toLowerCase();
      let response =
        "I am analyzing the network traffic. No immediate anomalies detected.";
      let reasoning =
        "Input processed. No regex match for specific OT events. Defaulting to nominal status report.";
      let toolsUsed: string[] = [];

      // Update state dynamically based on user input
      internalSystemState.lastUpdated = new Date().toISOString();

      if (msg.includes("isolate") || msg.includes("block")) {
        response =
          "Understood. Executing isolation sequence on the target port.";
        reasoning =
          "User requested isolation. Verifying IEC 62443 zone boundaries before applying firewall rules.";
        toolsUsed = [
          "CALL isolate_port(502)",
          "CALL log_action('Isolation initiated')",
        ];
        internalSystemState.quarantineMode = true;
        internalSystemState.agentStatus = "Enforcing Security Rules";
      } else if (msg.includes("status") || msg.includes("state")) {
        response =
          "The system is currently operational. All sensors are within normal thresholds.";
        reasoning =
          "Querying internal state representation. Sensors FIT101 and LIT101 are stable.";
        toolsUsed = ["CALL read_sensors()"];
      } else if (msg.includes("attack") || msg.includes("alert")) {
        response =
          "I have reviewed the latest incident logs. A potential Modbus manipulation was detected 5 minutes ago.";
        reasoning =
          "Cross-referencing memory with MITRE ATT&CK for ICS (T0821). Found matching signature.";
        toolsUsed = ["CALL query_incidents(time='5m')"];
        internalSystemState.activeAlerts = 1;
      }

      return {
        role: "assistant",
        content: response,
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
        reasoning,
        toolsUsed,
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
