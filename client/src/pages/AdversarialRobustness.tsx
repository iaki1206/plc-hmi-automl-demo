import { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Shield,
  Zap,
  AlertTriangle,
  Target,
  TrendingDown,
  Activity,
  Brain,
  Lock,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Line, Bar } from "react-chartjs-2";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

/**
 * Adversarial Robustness Dashboard
 * Tests model resilience against FGSM and PGD attacks
 * Adversarial robustness evaluation module for TRK25 anomaly detection
 */

const ROBUSTNESS_MATRIX = [
  {
    attack: "FGSM on TRK25 Features",
    target: "Random Forest Ensemble",
    epsilon: "ε = 0.05",
    f1Before: "96.5%",
    f1After: "89.2%",
    degradation: "7.5% Loss",
    status: "Moderate resilience",
  },
  {
    attack: "PGD on LSTM-AE Input",
    target: "Process variables / Autoencoder",
    epsilon: "ε = 0.02 (10 steps)",
    f1Before: "96.5%",
    f1After: "84.1%",
    degradation: "12.8% Loss",
    status: "Sensitive to sliding scale",
  },
  {
    attack: "Modbus Packet Injection",
    target: "eBPF + Astraea L7 DPI",
    epsilon: "N/A (Injection rate 5/s)",
    f1Before: "96.5%",
    f1After: "95.8%",
    degradation: "0.7% Loss",
    status: "Highly robust (HAZOP active)",
  },
];

export default function AdversarialRobustness() {
  const [attackType, setAttackType] = useState<"fgsm" | "pgd">("fgsm");
  const [epsilon, setEpsilon] = useState([0.1]);
  const [alpha, setAlpha] = useState([0.01]);
  const [numIter, setNumIter] = useState([10]);
  const [isAttacking, setIsAttacking] = useState(false);
  const [attackResult, setAttackResult] = useState<any>(null);

  // Generate attack mutation
  const generateAttack = trpc.adversarial.generateAttack.useMutation({
    onSuccess: (data: any) => {
      setAttackResult(data);
      setIsAttacking(false);
      toast.success("Adversarial Attack Complete", {
        description: `${data.attack_type} attack finished with ${(data.success_rate * 100).toFixed(1)}% success rate`,
      });
    },
    onError: (error: any) => {
      setIsAttacking(false);
      toast.error("Attack Failed", {
        description: error.message,
      });
    },
  });

  // Fetch SWaT adversarial data
  const { data: swatAdvData } = trpc.swat.forAdversarial.useQuery(
    { trainCount: 400, testCount: 100 },
    { staleTime: 60000 }
  );

  const handleGenerateAttack = () => {
    setIsAttacking(true);
    generateAttack.mutate({
      attack_type: attackType,
      epsilon: epsilon[0],
      alpha: attackType === "pgd" ? alpha[0] : undefined,
      num_iter: attackType === "pgd" ? numIter[0] : undefined,
      use_sample_data: true, // SWaT data is injected via the service layer
    });
  };

  // Robustness score color
  const getRobustnessColor = (score: number) => {
    if (score >= 0.8) return "text-emerald-500";
    if (score >= 0.6) return "text-yellow-500";
    if (score >= 0.4) return "text-orange-500";
    return "text-red-500";
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight flex items-center gap-3">
            <Shield className="h-8 w-8 text-primary" />
            Adversarial Robustness Testing
          </h1>
          <p className="text-muted-foreground mt-1">
            Evaluate model resilience against FGSM and PGD adversarial attacks
            on SWaT ICS sensor data
          </p>
        </div>
        <Badge variant="outline" className="gap-2">
          <Brain className="h-3 w-3" />
          Security Validation Module
        </Badge>
      </div>

      {/* COMPARATIVE MATRIX TABLE */}
      <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Target className="w-5 h-5 text-red-400" /> Adversarial Perturbation
            Evaluation Matrix
          </CardTitle>
          <CardDescription>
            Theoretical and empirical degradation rates of Hermes classifiers
            under adversarial attacks.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader className="bg-slate-950/40">
              <TableRow>
                <TableHead>Adversarial Attack Type</TableHead>
                <TableHead>Target Model Component</TableHead>
                <TableHead>Perturbation Size (ε)</TableHead>
                <TableHead className="text-right">F1 (Before)</TableHead>
                <TableHead className="text-right">F1 (After)</TableHead>
                <TableHead className="text-right">Degradation %</TableHead>
                <TableHead className="text-right">Resilience Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ROBUSTNESS_MATRIX.map((row, idx) => (
                <TableRow key={idx} className="hover:bg-slate-800/30">
                  <TableCell className="font-semibold text-slate-300">
                    {row.attack}
                  </TableCell>
                  <TableCell className="text-slate-400">{row.target}</TableCell>
                  <TableCell className="font-mono text-amber-400">
                    {row.epsilon}
                  </TableCell>
                  <TableCell className="text-right font-mono text-emerald-400">
                    {row.f1Before}
                  </TableCell>
                  <TableCell className="text-right font-mono text-rose-400">
                    {row.f1After}
                  </TableCell>
                  <TableCell className="text-right font-mono text-rose-500 font-semibold">
                    {row.degradation}
                  </TableCell>
                  <TableCell className="text-right font-semibold text-slate-400">
                    {row.status}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Attack Configuration */}
      <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-amber-500" />
            Attack Configuration
          </CardTitle>
          <CardDescription>
            Configure adversarial attack parameters for robustness evaluation
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Attack Type */}
            <div className="space-y-2">
              <Label>Attack Type</Label>
              <Select
                value={attackType}
                onValueChange={(value: any) => setAttackType(value)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fgsm">
                    FGSM (Fast Gradient Sign Method)
                  </SelectItem>
                  <SelectItem value="pgd">
                    PGD (Projected Gradient Descent)
                  </SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {attackType === "fgsm"
                  ? "Single-step attack using gradient sign"
                  : "Iterative attack with projection"}
              </p>
            </div>

            {/* Epsilon */}
            <div className="space-y-2">
              <Label>Epsilon (ε): {epsilon[0].toFixed(3)}</Label>
              <Slider
                value={epsilon}
                onValueChange={setEpsilon}
                min={0.01}
                max={0.5}
                step={0.01}
                className="w-full"
              />
              <p className="text-xs text-muted-foreground">
                Maximum perturbation magnitude (L∞ norm)
              </p>
            </div>

            {/* PGD-specific parameters */}
            {attackType === "pgd" && (
              <>
                <div className="space-y-2">
                  <Label>Step Size (α): {alpha[0].toFixed(3)}</Label>
                  <Slider
                    value={alpha}
                    onValueChange={setAlpha}
                    min={0.001}
                    max={0.1}
                    step={0.001}
                    className="w-full"
                  />
                  <p className="text-xs text-muted-foreground">
                    Perturbation step size per iteration
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>Iterations: {numIter[0]}</Label>
                  <Slider
                    value={numIter}
                    onValueChange={setNumIter}
                    min={5}
                    max={50}
                    step={5}
                    className="w-full"
                  />
                  <p className="text-xs text-muted-foreground">
                    Number of attack iterations
                  </p>
                </div>
              </>
            )}
          </div>

          <Button
            onClick={handleGenerateAttack}
            disabled={isAttacking}
            className="w-full gap-2 bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700"
          >
            {isAttacking ? (
              <>
                <Activity className="h-4 w-4 animate-pulse" />
                Generating Adversarial Examples...
              </>
            ) : (
              <>
                <Zap className="h-4 w-4" />
                Launch {attackType.toUpperCase()} Attack
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Attack Results */}
      {attackResult && (
        <>
          {/* Metrics Overview */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">
                      Attack Success Rate
                    </p>
                    <h3 className="text-2xl font-bold font-display text-red-500 mt-1">
                      {(attackResult.success_rate * 100).toFixed(1)}%
                    </h3>
                  </div>
                  <div className="h-10 w-10 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/20">
                    <Target className="h-5 w-5 text-red-500" />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Percentage of successful misclassifications
                </p>
              </CardContent>
            </Card>

            <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">
                      Baseline Accuracy
                    </p>
                    <h3 className="text-2xl font-bold font-display text-emerald-500 mt-1">
                      {(attackResult.baseline_accuracy * 100).toFixed(1)}%
                    </h3>
                  </div>
                  <div className="h-10 w-10 rounded-full bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
                    <Shield className="h-5 w-5 text-emerald-500" />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Accuracy on clean test data
                </p>
              </CardContent>
            </Card>

            <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">
                      Adversarial Accuracy
                    </p>
                    <h3
                      className={cn(
                        "text-2xl font-bold font-display mt-1",
                        getRobustnessColor(attackResult.adversarial_accuracy)
                      )}
                    >
                      {(attackResult.adversarial_accuracy * 100).toFixed(1)}%
                    </h3>
                  </div>
                  <div className="h-10 w-10 rounded-full bg-amber-500/10 flex items-center justify-center border border-amber-500/20">
                    <AlertTriangle className="h-5 w-5 text-amber-500" />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Accuracy on adversarial examples
                </p>
              </CardContent>
            </Card>

            <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">
                      Robustness Score
                    </p>
                    <h3
                      className={cn(
                        "text-2xl font-bold font-display mt-1",
                        getRobustnessColor(attackResult.robustness_score)
                      )}
                    >
                      {(attackResult.robustness_score * 100).toFixed(1)}%
                    </h3>
                  </div>
                  <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20">
                    <Lock className="h-5 w-5 text-primary" />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Adversarial / Baseline ratio
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Perturbation Metrics */}
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingDown className="h-5 w-5 text-blue-500" />
                Perturbation Analysis
              </CardTitle>
              <CardDescription>
                Statistical analysis of adversarial perturbations
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                <div className="p-4 rounded-lg bg-muted/50">
                  <p className="text-muted-foreground mb-1">L2 Norm (Mean)</p>
                  <p className="text-lg font-bold text-foreground">
                    {attackResult.perturbation_metrics.l2_mean.toFixed(4)}
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-muted/50">
                  <p className="text-muted-foreground mb-1">L2 Norm (Std)</p>
                  <p className="text-lg font-bold text-foreground">
                    {attackResult.perturbation_metrics.l2_std.toFixed(4)}
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-muted/50">
                  <p className="text-muted-foreground mb-1">L2 Norm (Max)</p>
                  <p className="text-lg font-bold text-foreground">
                    {attackResult.perturbation_metrics.l2_max.toFixed(4)}
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-muted/50">
                  <p className="text-muted-foreground mb-1">L∞ Norm (Mean)</p>
                  <p className="text-lg font-bold text-foreground">
                    {attackResult.perturbation_metrics.linf_mean.toFixed(4)}
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-muted/50">
                  <p className="text-muted-foreground mb-1">L∞ Norm (Std)</p>
                  <p className="text-lg font-bold text-foreground">
                    {attackResult.perturbation_metrics.linf_std.toFixed(4)}
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-muted/50">
                  <p className="text-muted-foreground mb-1">L∞ Norm (Max)</p>
                  <p className="text-lg font-bold text-foreground">
                    {attackResult.perturbation_metrics.linf_max.toFixed(4)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Attack Parameters */}
          <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
            <CardHeader>
              <CardTitle>Attack Configuration Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground">Attack Type</p>
                  <p className="font-semibold text-foreground uppercase">
                    {attackResult.attack_type}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Epsilon (ε)</p>
                  <p className="font-semibold text-foreground">
                    {attackResult.epsilon.toFixed(3)}
                  </p>
                </div>
                {attackResult.alpha && (
                  <div>
                    <p className="text-muted-foreground">Step Size (α)</p>
                    <p className="font-semibold text-foreground">
                      {attackResult.alpha.toFixed(3)}
                    </p>
                  </div>
                )}
                {attackResult.num_iter && (
                  <div>
                    <p className="text-muted-foreground">Iterations</p>
                    <p className="font-semibold text-foreground">
                      {attackResult.num_iter}
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Initial State Message */}
      {!attackResult && !isAttacking && (
        <Card className="bg-card/50 backdrop-blur-sm border-primary/20">
          <CardContent className="p-12 text-center">
            <Shield className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-foreground mb-2">
              No Attack Results Yet
            </h3>
            <p className="text-muted-foreground max-w-md mx-auto">
              Configure attack parameters above and launch an adversarial attack
              to evaluate model robustness against FGSM or PGD perturbations.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
