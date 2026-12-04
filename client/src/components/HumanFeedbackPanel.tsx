/**
 * Human Feedback Panel — #22 UI
 * False Positive / Confirm Attack buttons with analyst notes
 */
import { useState } from "react";

interface FeedbackPanelProps {
  trafficLogId: number;
  currentLabel?: "false_positive" | "true_positive" | "uncertain" | null;
  analystName?: string;
  onSubmit?: (
    label: string,
    confidence: number,
    notes: string
  ) => Promise<void>;
  compact?: boolean;
}

export default function HumanFeedbackPanel({
  trafficLogId,
  currentLabel = null,
  analystName = "Analyst",
  onSubmit,
  compact = false,
}: FeedbackPanelProps) {
  const [label, setLabel] = useState<string | null>(currentLabel);
  const [confidence, setConfidence] = useState(80);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(!!currentLabel);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (selectedLabel: string) => {
    setLabel(selectedLabel);
    setSubmitting(true);
    setError(null);
    try {
      if (onSubmit) {
        await onSubmit(selectedLabel, confidence / 100, notes);
      } else {
        // Default: POST to REST endpoint
        const resp = await fetch("/api/feedback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            trafficLogId,
            label: selectedLabel,
            confidence: confidence / 100,
            notes,
          }),
        });
        if (!resp.ok) throw new Error(await resp.text());
      }
      setSubmitted(true);
    } catch (err: any) {
      setError(err?.message ?? "Submit failed");
    } finally {
      setSubmitting(false);
    }
  };

  const S = {
    container: {
      background: "rgba(255,255,255,0.03)",
      border: "1px solid rgba(255,255,255,0.08)",
      borderRadius: compact ? 10 : 14,
      padding: compact ? "10px 12px" : "16px",
      fontFamily: "'Inter', sans-serif",
      color: "#e2e8f0",
    } as React.CSSProperties,
  };

  if (submitted && label) {
    const labelConfig = {
      false_positive: {
        label: "✅ Marked as False Positive",
        color: "#10b981",
        bg: "rgba(16,185,129,0.1)",
      },
      true_positive: {
        label: "🚨 Confirmed as True Attack",
        color: "#ef4444",
        bg: "rgba(239,68,68,0.1)",
      },
      uncertain: {
        label: "❓ Marked as Uncertain",
        color: "#f59e0b",
        bg: "rgba(245,158,11,0.1)",
      },
    }[label] ?? { label: "Labelled", color: "#6b7280", bg: "rgba(0,0,0,0.2)" };

    return (
      <div
        style={{
          ...S.container,
          background: labelConfig.bg,
          borderColor: labelConfig.color + "33",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span
            style={{ fontSize: 12, fontWeight: 600, color: labelConfig.color }}
          >
            {labelConfig.label}
          </span>
          <button
            onClick={() => {
              setSubmitted(false);
              setLabel(null);
            }}
            style={{
              fontSize: 10,
              color: "rgba(255,255,255,0.35)",
              background: "none",
              border: "none",
              cursor: "pointer",
            }}
          >
            Change
          </button>
        </div>
        {notes && (
          <div
            style={{
              fontSize: 11,
              color: "rgba(255,255,255,0.4)",
              marginTop: 4,
            }}
          >
            "{notes}"
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={S.container}>
      {!compact && (
        <div
          style={{
            fontSize: 11,
            color: "rgba(255,255,255,0.4)",
            marginBottom: 10,
          }}
        >
          🧑‍💻 <strong>{analystName}</strong> — Label this event for model
          training:
        </div>
      )}

      {/* Main buttons */}
      <div style={{ display: "flex", gap: 8, marginBottom: compact ? 0 : 10 }}>
        <button
          onClick={() =>
            !compact
              ? setLabel("false_positive")
              : handleSubmit("false_positive")
          }
          disabled={submitting}
          style={{
            flex: 1,
            padding: compact ? "6px 8px" : "8px 12px",
            borderRadius: 8,
            fontSize: 12,
            fontWeight: 700,
            cursor: "pointer",
            background:
              label === "false_positive"
                ? "rgba(16,185,129,0.25)"
                : "rgba(16,185,129,0.08)",
            color: "#10b981",
            border: `1px solid ${label === "false_positive" ? "#10b981" : "rgba(16,185,129,0.2)"}`,
            transition: "all 0.2s",
          }}
        >
          ✅ False Positive
        </button>
        <button
          onClick={() =>
            !compact ? setLabel("true_positive") : handleSubmit("true_positive")
          }
          disabled={submitting}
          style={{
            flex: 1,
            padding: compact ? "6px 8px" : "8px 12px",
            borderRadius: 8,
            fontSize: 12,
            fontWeight: 700,
            cursor: "pointer",
            background:
              label === "true_positive"
                ? "rgba(239,68,68,0.25)"
                : "rgba(239,68,68,0.08)",
            color: "#ef4444",
            border: `1px solid ${label === "true_positive" ? "#ef4444" : "rgba(239,68,68,0.2)"}`,
            transition: "all 0.2s",
          }}
        >
          🚨 Confirm Attack
        </button>
        {!compact && (
          <button
            onClick={() => setLabel("uncertain")}
            style={{
              padding: "8px 10px",
              borderRadius: 8,
              fontSize: 11,
              cursor: "pointer",
              background:
                label === "uncertain"
                  ? "rgba(245,158,11,0.2)"
                  : "rgba(255,255,255,0.04)",
              color:
                label === "uncertain" ? "#f59e0b" : "rgba(255,255,255,0.35)",
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            ❓
          </button>
        )}
      </div>

      {/* Expanded form */}
      {!compact && label && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
            marginTop: 10,
            paddingTop: 10,
            borderTop: "1px solid rgba(255,255,255,0.07)",
          }}
        >
          {/* Confidence slider */}
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 11,
                color: "rgba(255,255,255,0.4)",
                marginBottom: 4,
              }}
            >
              <span>Confidence</span>
              <span style={{ color: "#fff", fontWeight: 600 }}>
                {confidence}%
              </span>
            </div>
            <input
              type="range"
              min={50}
              max={100}
              value={confidence}
              onChange={e => setConfidence(Number(e.target.value))}
              style={{ width: "100%", accentColor: "#3b82f6" }}
            />
          </div>

          {/* Notes */}
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Optional: add context for the retraining team..."
            rows={2}
            style={{
              width: "100%",
              borderRadius: 8,
              padding: "8px 10px",
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.1)",
              color: "#e2e8f0",
              fontSize: 12,
              resize: "none",
              fontFamily: "inherit",
              boxSizing: "border-box",
            }}
          />

          <button
            onClick={() => handleSubmit(label)}
            disabled={submitting}
            style={{
              padding: "8px 0",
              borderRadius: 8,
              fontSize: 12,
              fontWeight: 700,
              border: "none",
              cursor: submitting ? "not-allowed" : "pointer",
              background: "linear-gradient(90deg, #3b82f6, #8b5cf6)",
              color: "#fff",
              opacity: submitting ? 0.7 : 1,
            }}
          >
            {submitting ? "Submitting…" : "Submit Label for Retraining"}
          </button>
        </div>
      )}

      {error && (
        <div style={{ fontSize: 11, color: "#ef4444", marginTop: 6 }}>
          ⚠️ {error}
        </div>
      )}

      <div
        style={{
          fontSize: 10,
          color: "rgba(255,255,255,0.2)",
          marginTop: 6,
          textAlign: "center",
        }}
      >
        Labels are reviewed before being used in model retraining
      </div>
    </div>
  );
}
