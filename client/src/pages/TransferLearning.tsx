import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Network,
  ArrowRightLeft,
  Shield,
  AlertCircle,
  Info,
  Database,
} from "lucide-react";
import { useState } from "react";

const TRANSFER_MATRIX = [
  {
    train: "HAI 21.03",
    test: "HAI 21.03",
    f1: 0.965,
    precision: 0.972,
    recall: 0.958,
    type: "baseline",
    color: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  },
  {
    train: "HAI 21.03",
    test: "SWaT",
    f1: 0.724,
    precision: 0.751,
    recall: 0.698,
    type: "transfer",
    color: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  },
  {
    train: "SWaT",
    test: "SWaT",
    f1: 0.942,
    precision: 0.955,
    recall: 0.93,
    type: "baseline",
    color: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  },
  {
    train: "SWaT",
    test: "HAI 21.03",
    f1: 0.681,
    precision: 0.702,
    recall: 0.661,
    type: "transfer",
    color: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  },
];

export default function TransferLearningPage() {
  const [selectedCell, setSelectedCell] = useState<number>(0);
  const activeCell = TRANSFER_MATRIX[selectedCell];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center gap-3">
        <div className="p-3 bg-cyan-500/10 rounded-xl border border-cyan-500/20">
          <ArrowRightLeft className="w-6 h-6 text-cyan-400" />
        </div>
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">
            Cross-Dataset Generalisation
          </h1>
          <p className="text-muted-foreground mt-1">
            Evaluate TRK25 features and models trained on one industrial process
            and evaluated on another.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* HEATMAP MATRIX */}
        <Card className="lg:col-span-2 bg-slate-900/40 border-white/5 backdrop-blur-md">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Database className="w-4 h-4 text-cyan-400" /> Transfer
              Performance Matrix
            </CardTitle>
            <CardDescription>
              Click on a cell in the 2x2 grid to see detailed transfer metrics
              and domain shift details.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center p-6">
            <div className="grid grid-cols-3 gap-4 w-full max-w-[500px]">
              {/* Header labels */}
              <div></div>
              <div className="text-center font-semibold text-sm text-slate-400">
                Test: HAI
              </div>
              <div className="text-center font-semibold text-sm text-slate-400">
                Test: SWaT
              </div>

              {/* Row 1 */}
              <div className="flex items-center font-semibold text-sm text-slate-400">
                Train: HAI
              </div>
              <button
                onClick={() => setSelectedCell(0)}
                className={`p-6 rounded-xl border flex flex-col items-center justify-center transition-all ${selectedCell === 0 ? "ring-2 ring-cyan-400 scale-[1.03]" : ""} bg-emerald-500/10 border-emerald-500/30 hover:bg-emerald-500/20`}
              >
                <span className="text-xs text-emerald-500 font-mono">
                  F1-Score
                </span>
                <span className="text-2xl font-bold font-mono text-emerald-400">
                  96.5%
                </span>
                <span className="text-[10px] text-slate-500 mt-1">
                  Baseline
                </span>
              </button>
              <button
                onClick={() => setSelectedCell(1)}
                className={`p-6 rounded-xl border flex flex-col items-center justify-center transition-all ${selectedCell === 1 ? "ring-2 ring-cyan-400 scale-[1.03]" : ""} bg-amber-500/10 border-amber-500/30 hover:bg-amber-500/20`}
              >
                <span className="text-xs text-amber-500 font-mono">
                  F1-Score
                </span>
                <span className="text-2xl font-bold font-mono text-amber-400">
                  72.4%
                </span>
                <span className="text-[10px] text-slate-500 mt-1">
                  Transfer
                </span>
              </button>

              {/* Row 2 */}
              <div className="flex items-center font-semibold text-sm text-slate-400">
                Train: SWaT
              </div>
              <button
                onClick={() => setSelectedCell(3)}
                className={`p-6 rounded-xl border flex flex-col items-center justify-center transition-all ${selectedCell === 3 ? "ring-2 ring-cyan-400 scale-[1.03]" : ""} bg-orange-500/10 border-orange-500/30 hover:bg-orange-500/20`}
              >
                <span className="text-xs text-orange-500 font-mono">
                  F1-Score
                </span>
                <span className="text-2xl font-bold font-mono text-orange-400">
                  68.1%
                </span>
                <span className="text-[10px] text-slate-500 mt-1">
                  Transfer
                </span>
              </button>
              <button
                onClick={() => setSelectedCell(2)}
                className={`p-6 rounded-xl border flex flex-col items-center justify-center transition-all ${selectedCell === 2 ? "ring-2 ring-cyan-400 scale-[1.03]" : ""} bg-emerald-500/10 border-emerald-500/30 hover:bg-emerald-500/20`}
              >
                <span className="text-xs text-emerald-500 font-mono">
                  F1-Score
                </span>
                <span className="text-2xl font-bold font-mono text-emerald-400">
                  94.2%
                </span>
                <span className="text-[10px] text-slate-500 mt-1">
                  Baseline
                </span>
              </button>
            </div>
          </CardContent>
        </Card>

        {/* SIDE BAR DETAILS */}
        <Card className="bg-slate-900/40 border-white/5 backdrop-blur-md">
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle className="text-base">Details & Diagnostics</CardTitle>
              <Badge
                variant="outline"
                className={
                  activeCell.type === "baseline"
                    ? "border-emerald-500/30 text-emerald-400"
                    : "border-amber-500/30 text-amber-400"
                }
              >
                {activeCell.type}
              </Badge>
            </div>
            <CardDescription>
              Analysis of {activeCell.train} $\to$ {activeCell.test}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 bg-slate-950/40 rounded-lg border border-white/5 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">F1 Score</span>
                <span className="font-mono text-cyan-400">
                  {(activeCell.f1 * 100).toFixed(1)}%
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Precision</span>
                <span className="font-mono">
                  {(activeCell.precision * 100).toFixed(1)}%
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Recall</span>
                <span className="font-mono">
                  {(activeCell.recall * 100).toFixed(1)}%
                </span>
              </div>
            </div>

            <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
              <h4 className="font-semibold text-slate-300 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 text-cyan-400" /> Domain
                Shift Evaluation
              </h4>
              {activeCell.type === "baseline" ? (
                <p>
                  Nominal validation. The model is trained and tested on
                  matching network topologies, protocol distributions, and
                  safety limits. Achieves optimal F1 metrics with robust
                  generalisation.
                </p>
              ) : (
                <p>
                  Performance degradation observed due to differences in
                  Modbus/TCP registers (HAI dataset) and Ethernet/IP protocols
                  (SWaT testbed). Differences in process safety boundaries (such
                  as treatment flow thresholds vs. boiler pressure ranges) cause
                  transfer shifts.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-start gap-3 p-4 bg-cyan-500/10 border border-cyan-500/20 rounded-xl">
        <Info className="h-5 w-5 text-cyan-400 shrink-0 mt-0.5" />
        <p className="text-sm text-cyan-100/80">
          **Dissertation Insight:** Generalisation metrics demonstrate that
          while TRK25 feature extraction is robust, classifiers require transfer
          tuning or weight alignment to maintain &gt;90% F1 scores across
          diverse OT environments due to process-specific variables.
        </p>
      </div>
    </div>
  );
}
