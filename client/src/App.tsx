import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { lazy, Suspense } from "react";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { ReportProvider } from "./contexts/ReportContext";
import { OperationModeProvider } from "./hooks/useOperationMode";
import Layout from "./components/Layout";
const Home = lazy(() => import("./pages/Home"));
const Traffic = lazy(() => import("./pages/Traffic"));
const Attacks = lazy(() => import("./pages/Attacks"));
const AutoML = lazy(() => import("./pages/AutoML"));
const DataLibrary = lazy(() => import("./pages/DataLibrary"));
const HermesChat = lazy(() => import("./pages/HermesChat"));
const Experiments = lazy(() => import("./pages/Experiments"));
const ExperimentDetail = lazy(() => import("./pages/ExperimentDetail"));
const Metrics = lazy(() => import("./pages/Metrics"));
const Reports = lazy(() => import("./pages/Reports"));
const Assets = lazy(() => import("./pages/Assets"));
const Incidents = lazy(() => import("./pages/Incidents"));
const Settings = lazy(() => import("./pages/Settings"));
const BaselineAnalytics = lazy(() => import("./pages/BaselineAnalytics"));
const ModelEvaluation = lazy(() => import("./pages/ModelEvaluation"));
const DatasetLoader = lazy(() => import("./pages/DatasetLoader"));
const AdversarialRobustness = lazy(
  () => import("./pages/AdversarialRobustness")
);
const ComparativeReport = lazy(() => import("./pages/ComparativeReport"));
const ComparativeMethodology = lazy(
  () => import("./pages/ComparativeMethodology")
);
const AttackTaxonomy = lazy(() => import("./pages/AttackTaxonomy"));
const HaiDatasetExplorer = lazy(() => import("./pages/HaiDatasetExplorer"));
const DataIngestion = lazy(() => import("./pages/DataIngestion"));
const EdgeDeployment = lazy(() => import("./pages/EdgeDeployment"));
const ThreatIntelligence = lazy(() => import("./pages/ThreatIntelligence"));
const OtTopology = lazy(() => import("./pages/OtTopology"));
const OtDiscovery = lazy(() => import("./pages/OtDiscovery"));
const Research = lazy(() => import("./pages/Research"));
const RunbookViewer = lazy(() => import("./pages/RunbookViewer"));
const Whitepaper = lazy(() => import("./pages/Whitepaper"));
const AuthPage = lazy(() => import("./pages/AuthPage"));
const Compliance = lazy(() => import("./pages/Compliance"));
const Features = lazy(() => import("./pages/Features"));
const Audit = lazy(() => import("./pages/Audit"));
const AstraeaDPI = lazy(() => import("./pages/AstraeaDPI"));
const ZeroTrust = lazy(() => import("./pages/ZeroTrust"));
const ProcessSafety = lazy(() => import("./pages/ProcessSafety"));
const AutonomousHardening = lazy(() => import("./pages/AutonomousHardening"));
const CrossProtocol = lazy(() => import("./pages/CrossProtocol"));
const Ablation = lazy(() => import("./pages/Ablation"));
const TransferLearning = lazy(() => import("./pages/TransferLearning"));
const Sensitivity = lazy(() => import("./pages/Sensitivity"));
const DigitalTwin = lazy(() => import("./pages/DigitalTwin"));
const Ecosystem = lazy(() => import("./pages/Ecosystem"));
const Architecture = lazy(() => import("./pages/Architecture"));
const Product = lazy(() => import("./pages/Product"));
const About = lazy(() => import("./pages/About"));
const Blog = lazy(() => import("./pages/Blog"));
const BlogPostDissertation = lazy(() => import("./pages/BlogPostDissertation"));
const BlogPostAIParadox = lazy(() => import("./pages/BlogPostAIParadox"));
const BlogPostRustSerialization = lazy(
  () => import("./pages/BlogPostRustSerialization")
);
const BlogPostSerialisationMechanism = lazy(
  () => import("./pages/BlogPostSerialisationMechanism")
);
const BlogPostIntentBasedTrafficAnalysis = lazy(
  () => import("./pages/BlogPostIntentBasedTrafficAnalysis")
);
const Documentation = lazy(() => import("./pages/Documentation"));
const MitreAttack = lazy(() => import("./pages/MitreAttack"));
const Roadmap = lazy(() => import("./pages/Roadmap"));
const Hermes = lazy(() => import("./pages/Hermes"));
const HermesMemory = lazy(() => import("./pages/HermesMemory"));
const HermesLogs = lazy(() => import("./pages/HermesLogs"));
import { TourProvider } from "./components/GuidedTour";

function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
      <h1 className="text-6xl font-bold text-white mb-4">404</h1>
      <p className="text-muted-foreground text-lg">Page not found</p>
    </div>
  );
}

function Router() {
  // make sure to consider if you need authentication for certain routes
  const devFeaturesEnabled =
    import.meta.env.DEV || import.meta.env.VITE_DEV_FEATURES === "1";
  return (
    <Layout>
      <Suspense
        fallback={
          <div className="flex h-screen w-full items-center justify-center bg-background">
            <div className="flex flex-col items-center gap-4">
              <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-t-2 border-emerald-500"></div>
              <p className="text-sm font-medium text-emerald-500/80 animate-pulse">
                Initializing Module...
              </p>
            </div>
          </div>
        }
      >
        <Switch>
          <Route path="/login" component={AuthPage} />
          <Route path="/" component={Home} />
          <Route path="/traffic" component={Traffic} />
          <Route path="/attacks" component={Attacks} />
          <Route path="/automl" component={AutoML} />
          <Route path="/data-library" component={DataLibrary} />
          <Route path="/experiments" component={Experiments} />
          <Route path="/experiments/:id" component={ExperimentDetail} />
          <Route path="/performance" component={Metrics} />
          <Route path="/reports" component={Reports} />
          <Route path="/assets" component={Assets} />
          <Route path="/incidents" component={Incidents} />
          <Route path="/settings" component={Settings} />
          <Route path="/baseline-analytics" component={BaselineAnalytics} />
          <Route path="/evaluation" component={ModelEvaluation} />

          <Route path="/dataset-loader" component={DatasetLoader} />
          <Route path="/adversarial" component={AdversarialRobustness} />
          <Route path="/ablation" component={Ablation} />
          <Route path="/transfer-learning" component={TransferLearning} />
          <Route path="/sensitivity" component={Sensitivity} />
          <Route path="/attack-taxonomy" component={AttackTaxonomy} />
          <Route path="/hai-dataset" component={HaiDatasetExplorer} />
          <Route path="/data-ingestion" component={DataIngestion} />
          <Route path="/threat-intel" component={ThreatIntelligence} />
          <Route path="/ot-topology" component={OtTopology} />
          <Route path="/ot-discovery" component={OtDiscovery} />
          <Route path="/edge-optimization" component={EdgeDeployment} />
          <Route path="/compliance" component={Compliance} />
          <Route path="/features" component={Features} />
          <Route path="/audit" component={Audit} />
          <Route path="/astraea-dpi" component={AstraeaDPI} />
          <Route path="/zero-trust" component={ZeroTrust} />
          <Route path="/process-safety" component={ProcessSafety} />
          <Route path="/autonomous-hardening" component={AutonomousHardening} />
          <Route path="/cross-protocol" component={CrossProtocol} />
          <Route path="/digital-twin" component={DigitalTwin} />
          <Route path="/ecosystem" component={Ecosystem} />
          <Route path="/architecture" component={Architecture} />
          <Route path="/product" component={Product} />
          <Route path="/research" component={Research} />
          <Route path="/about" component={About} />
          <Route path="/blog" component={Blog} />
          <Route path="/blog/dissertation" component={BlogPostDissertation} />
          <Route path="/blog/ai-paradox" component={BlogPostAIParadox} />
          <Route
            path="/blog/rust-serialization"
            component={BlogPostRustSerialization}
          />
          <Route
            path="/blog/serialisation-mechanism"
            component={BlogPostSerialisationMechanism}
          />
          <Route
            path="/blog/intent-based-traffic-analysis"
            component={BlogPostIntentBasedTrafficAnalysis}
          />
          <Route path="/documentation" component={Documentation} />
          <Route path="/mitre" component={MitreAttack} />
          <Route path="/roadmap" component={Roadmap} />
          <Route path="/hermes" component={Hermes} />
          <Route path="/hermes/memory" component={HermesMemory} />
          <Route path="/hermes/logs" component={HermesLogs} />

          <Route path="/runbooks">{() => <RunbookViewer />}</Route>
          <Route path="/whitepaper" component={Whitepaper} />
          <Route
            path="/comparative-report"
            component={ComparativeMethodology}
          />
          <Route
            path="/comparative-report-legacy"
            component={ComparativeReport}
          />

          <Route component={NotFound} />
        </Switch>
      </Suspense>
      <HermesChat />
    </Layout>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <ReportProvider>
          <OperationModeProvider>
            <TooltipProvider>
              <Toaster />
              <Router />
            </TooltipProvider>
          </OperationModeProvider>
        </ReportProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
