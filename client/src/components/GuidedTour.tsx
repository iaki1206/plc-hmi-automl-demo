/**
 * Guided Tour — #30 Interactive Tutorial
 * Custom implementation (no external deps).
 * Highlights DOM elements, shows step-by-step guidance.
 * Persisted via localStorage so it only runs once per user.
 *
 * Usage:
 *   import { GuidedTour, useTour } from "./GuidedTour";
 *   const { startTour } = useTour();
 *   <GuidedTour tourId="main" />
 *   <button onClick={() => startTour("main")}>Start Tour</button>
 */
import {
  useState,
  useEffect,
  useCallback,
  createContext,
  useContext,
  useRef,
} from "react";

// ─── Types ────────────────────────────────────────────────────────────────────
interface TourStep {
  id: string;
  target?: string; // CSS selector of element to highlight
  title: string;
  content: string;
  position?: "top" | "bottom" | "left" | "right" | "center";
  action?: string; // Button label for interactive step
  onAction?: () => void;
  icon?: string;
}

interface Tour {
  id: string;
  title: string;
  description: string;
  steps: TourStep[];
}

// ─── Tour definitions ─────────────────────────────────────────────────────────
const TOURS: Tour[] = [
  {
    id: "main",
    title: "Welcome to Hermes",
    description: "ICS/OT Security Platform — 5-minute guided tour",
    steps: [
      {
        id: "welcome",
        target: undefined,
        position: "center",
        icon: "🛡️",
        title: "Welcome to Hermes Enterprise",
        content:
          "Hermes monitors your OT/ICS network in real-time using AI-powered anomaly detection. This tour will show you the key features in 2 minutes.",
      },
      {
        id: "dashboard",
        target: "[data-tour='home']",
        position: "bottom",
        icon: "🏠",
        title: "Security Dashboard",
        content:
          "The home dashboard shows your KPI metrics (MTTD, FPR, Sensor Status, Model Confidence) and real-time anomaly scores at a glance.",
      },
      {
        id: "topology",
        target: "[data-tour='topology']",
        position: "right",
        icon: "🗺️",
        title: "OT Network Map",
        content:
          "The Visual Map shows your Purdue Model topology (Level 0-3). Anomalous devices pulse in red. Click any device to see details and risk score.",
      },
      {
        id: "incidents",
        target: "[data-tour='incidents']",
        position: "right",
        icon: "🚨",
        title: "Incident Timeline",
        content:
          "All detected anomalies become incidents. The Gantt timeline shows Detect → Investigate → Resolve phases. Filter by severity or attack type.",
      },
      {
        id: "automl",
        target: "[data-tour='automl']",
        position: "right",
        icon: "🧠",
        title: "Astraea Engine",
        content:
          "The Astraea engine trains and evaluates models automatically. The Ensemble uses 3 detectors: Isolation Forest + Time-Series + ICS Signatures.",
      },
      {
        id: "feedback",
        target: "[data-tour='traffic']",
        position: "right",
        icon: "👍",
        title: "Human Feedback Loop",
        content:
          "Mark detections as False Positive or Confirm Attack. Your labels feed the model retraining pipeline — improving accuracy over time.",
      },
      {
        id: "compliance",
        target: "[data-tour='compliance']",
        position: "right",
        icon: "📋",
        title: "Compliance Dashboard",
        content:
          "Monitor your IEC 62443-4-2 compliance metrics. Automated gap analysis with remediation recommendations.",
      },
      {
        id: "runbooks",
        target: "[data-tour='runbooks']",
        position: "right",
        icon: "📖",
        title: "Digital Runbooks",
        content:
          "For each attack type, step-by-step remediation runbooks aligned with IEC 62443, Siemens, Schneider, and Rockwell guidelines.",
      },
      {
        id: "finish",
        target: undefined,
        position: "center",
        icon: "🎉",
        title: "You're Ready!",
        content:
          "Hermes is now configured and monitoring your OT network. Remember: any anomaly above 60% triggers the ensemble detection pipeline. Good luck!",
      },
    ],
  },
  {
    id: "simulate-attack",
    title: "Simulate an Attack",
    description: "Learn how Hermes detects a simulated Modbus attack",
    steps: [
      {
        id: "intro",
        target: undefined,
        position: "center",
        icon: "⚔️",
        title: "Attack Simulation",
        content:
          "We'll simulate a Modbus FC08 Diagnostics attack — one of the most common ICS reconnaissance techniques.",
      },
      {
        id: "traffic",
        target: "[data-tour='traffic']",
        position: "right",
        icon: "📡",
        title: "Step 1: Traffic Monitoring",
        content:
          "Navigate to Traffic Monitor. You'll see live traffic logs. In a real scenario, the attacker sends FC08 packets to enumerate PLC capabilities.",
      },
      {
        id: "detect",
        target: "[data-tour='automl']",
        position: "right",
        icon: "🧠",
        title: "Step 2: Detection",
        content:
          "The Ensemble detector flags the FC08 burst. Signature rule SIG-001 triggers (score: 0.90). Time-series Z-score shows 4.8σ deviation from baseline.",
      },
      {
        id: "incident",
        target: "[data-tour='incidents']",
        position: "right",
        icon: "🚨",
        title: "Step 3: Incident Created",
        content:
          "An incident is automatically created and SOAR playbook PLAY-003 (Protocol Abuse) executes: PLC snapshot + SOC notification.",
      },
      {
        id: "investigate",
        target: "[data-tour='incidents']",
        position: "right",
        icon: "🔍",
        title: "Step 4: Investigate",
        content:
          "Click the incident to see SHAP explanation: which features drove the detection. Open the Runbook for remediation steps.",
      },
      {
        id: "label",
        target: undefined,
        position: "center",
        icon: "✅",
        title: "Step 5: Label & Retrain",
        content:
          "Confirm as True Positive. The label enters the retraining queue. Model improves for next time. Drift detection monitors ongoing accuracy.",
      },
    ],
  },
];

// ─── Context ──────────────────────────────────────────────────────────────────
const TourContext = createContext<{
  activeTour: string | null;
  startTour: (id: string) => void;
  stopTour: () => void;
}>({ activeTour: null, startTour: () => {}, stopTour: () => {} });

export function useTour() {
  return useContext(TourContext);
}

export function TourProvider({ children }: { children: React.ReactNode }) {
  const [activeTour, setActiveTour] = useState<string | null>(null);

  const startTour = useCallback((id: string) => setActiveTour(id), []);
  const stopTour = useCallback(() => setActiveTour(null), []);

  // Auto-start on first visit
  useEffect(() => {
    const key = "neoflame_tour_completed";
    if (!localStorage.getItem(key)) {
      setTimeout(() => setActiveTour("main"), 1500);
      localStorage.setItem(key, "1");
    }
  }, []);

  return (
    <TourContext.Provider value={{ activeTour, startTour, stopTour }}>
      {children}
      {activeTour && (
        <GuidedTourOverlay tourId={activeTour} onClose={stopTour} />
      )}
    </TourContext.Provider>
  );
}

// ─── Main overlay ─────────────────────────────────────────────────────────────
function GuidedTourOverlay({
  tourId,
  onClose,
}: {
  tourId: string;
  onClose: () => void;
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [highlight, setHighlight] = useState<DOMRect | null>(null);

  const tour = TOURS.find(t => t.id === tourId);
  if (!tour) return null;

  const step = tour.steps[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === tour.steps.length - 1;

  useEffect(() => {
    if (!step.target) {
      setHighlight(null);
      return;
    }
    const el = document.querySelector(step.target);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest" });
      setHighlight(el.getBoundingClientRect());
    } else {
      setHighlight(null);
    }
  }, [step]);

  const next = () => {
    if (!isLast) setStepIndex(i => i + 1);
    else onClose();
  };
  const prev = () => {
    if (!isFirst) setStepIndex(i => i - 1);
  };

  // Popover positioning
  const POPOVER_W = 340,
    POPOVER_H = 240;
  let popoverStyle: React.CSSProperties = {
    position: "fixed",
    width: POPOVER_W,
    zIndex: 10001,
    top: "50%",
    left: "50%",
    transform: "translate(-50%, -50%)",
  };

  if (highlight && step.position !== "center") {
    const pad = 16;
    const vw = window.innerWidth,
      vh = window.innerHeight;
    switch (step.position ?? "bottom") {
      case "bottom":
        popoverStyle = {
          ...popoverStyle,
          top: highlight.bottom + pad,
          left: Math.min(vw - POPOVER_W - pad, highlight.left),
          transform: "none",
        };
        break;
      case "top":
        popoverStyle = {
          ...popoverStyle,
          top: highlight.top - POPOVER_H - pad,
          left: Math.min(vw - POPOVER_W - pad, highlight.left),
          transform: "none",
        };
        break;
      case "right":
        popoverStyle = {
          ...popoverStyle,
          top: highlight.top,
          left: highlight.right + pad,
          transform: "none",
        };
        break;
      case "left":
        popoverStyle = {
          ...popoverStyle,
          top: highlight.top,
          left: highlight.left - POPOVER_W - pad,
          transform: "none",
        };
        break;
    }
  }

  return (
    <>
      {/* Dimmed backdrop */}
      <div
        style={{
          position: "fixed",
          inset: 0,
          background: "rgba(0,0,0,0.65)",
          zIndex: 9999,
          pointerEvents: "none",
        }}
      />

      {/* Highlight cutout (pseudo via box-shadow) */}
      {highlight && (
        <div
          style={{
            position: "fixed",
            zIndex: 10000,
            pointerEvents: "none",
            top: highlight.top - 4,
            left: highlight.left - 4,
            width: highlight.width + 8,
            height: highlight.height + 8,
            borderRadius: 8,
            boxShadow: "0 0 0 9999px rgba(0,0,0,0.65)",
            border: "2px solid #3b82f6",
            outline: "4px solid rgba(59,130,246,0.3)",
          }}
        />
      )}

      {/* Popover card */}
      <div
        style={{
          ...popoverStyle,
          zIndex: 10001,
          background: "linear-gradient(135deg, #1e293b 0%, #0f172a 100%)",
          border: "1px solid rgba(59,130,246,0.4)",
          borderRadius: 16,
          padding: "20px",
          boxShadow: "0 24px 64px rgba(0,0,0,0.7)",
          fontFamily: "'Inter', sans-serif",
          color: "#e2e8f0",
          animation: "tourFadeIn 0.2s ease",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            marginBottom: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 20 }}>{step.icon ?? "💡"}</span>
            <div>
              <div
                style={{
                  fontSize: 11,
                  color: "rgba(255,255,255,0.4)",
                  marginBottom: 1,
                }}
              >
                Step {stepIndex + 1} of {tour.steps.length} — {tour.title}
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#fff" }}>
                {step.title}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              color: "rgba(255,255,255,0.4)",
              cursor: "pointer",
              fontSize: 16,
              padding: "0 4px",
            }}
          >
            ✕
          </button>
        </div>

        {/* Progress bar */}
        <div
          style={{
            height: 3,
            background: "rgba(255,255,255,0.1)",
            borderRadius: 2,
            marginBottom: 14,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${((stepIndex + 1) / tour.steps.length) * 100}%`,
              background: "linear-gradient(90deg, #3b82f6, #8b5cf6)",
              borderRadius: 2,
              transition: "width 0.3s",
            }}
          />
        </div>

        {/* Content */}
        <p
          style={{
            fontSize: 13,
            lineHeight: 1.7,
            color: "rgba(255,255,255,0.75)",
            margin: "0 0 16px",
          }}
        >
          {step.content}
        </p>

        {/* Action */}
        {step.action && step.onAction && (
          <button
            onClick={step.onAction}
            style={{
              marginBottom: 12,
              padding: "6px 14px",
              borderRadius: 8,
              background: "rgba(59,130,246,0.2)",
              border: "1px solid rgba(59,130,246,0.4)",
              color: "#3b82f6",
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
              width: "100%",
            }}
          >
            {step.action}
          </button>
        )}

        {/* Navigation */}
        <div style={{ display: "flex", gap: 8 }}>
          {!isFirst && (
            <button
              onClick={prev}
              style={{
                flex: 1,
                padding: "8px",
                borderRadius: 8,
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.1)",
                color: "rgba(255,255,255,0.6)",
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              ← Back
            </button>
          )}
          <button
            onClick={next}
            style={{
              flex: 2,
              padding: "8px",
              borderRadius: 8,
              border: "none",
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
              background: isLast
                ? "linear-gradient(90deg, #10b981, #3b82f6)"
                : "linear-gradient(90deg, #3b82f6, #8b5cf6)",
              color: "#fff",
            }}
          >
            {isLast ? "🎉 Finish Tour" : "Next →"}
          </button>
        </div>

        {/* Tour selector */}
        <div
          style={{
            marginTop: 10,
            display: "flex",
            gap: 4,
            justifyContent: "center",
          }}
        >
          {tour.steps.map((_, i) => (
            <div
              key={i}
              onClick={() => setStepIndex(i)}
              style={{
                width: i === stepIndex ? 20 : 6,
                height: 6,
                borderRadius: 3,
                cursor: "pointer",
                background:
                  i === stepIndex ? "#3b82f6" : "rgba(255,255,255,0.15)",
                transition: "all 0.2s",
              }}
            />
          ))}
        </div>
      </div>

      <style>{`@keyframes tourFadeIn { from { opacity:0; transform: scale(0.95) translateY(8px); } to { opacity:1; transform: scale(1) translateY(0); } }`}</style>
    </>
  );
}

// ─── Tour trigger button ──────────────────────────────────────────────────────
export function TourTriggerButton({ tourId = "main" }: { tourId?: string }) {
  const { startTour } = useTour();
  const tour = TOURS.find(t => t.id === tourId);

  return (
    <button
      onClick={() => startTour(tourId)}
      title={tour?.description}
      style={{
        padding: "6px 12px",
        borderRadius: 8,
        fontSize: 11,
        fontWeight: 600,
        border: "1px solid rgba(59,130,246,0.3)",
        background: "rgba(59,130,246,0.1)",
        color: "#3b82f6",
        cursor: "pointer",
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        transition: "all 0.2s",
      }}
    >
      🎓 {tour?.title ?? "Start Tour"}
    </button>
  );
}

export { TOURS };
