import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { lazy, Suspense } from "react";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { ReportProvider } from "./contexts/ReportContext";
import { OperationModeProvider } from "./hooks/useOperationMode";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import Traffic from "./pages/Traffic";
import Attacks from "./pages/Attacks";
import AutoML from "./pages/AutoML";
import NeoChat from "./pages/NeoChat";
import Experiments from "./pages/Experiments";
import ExperimentDetail from "./pages/ExperimentDetail";
import Metrics from "./pages/Metrics";
import Reports from "./pages/Reports";
import Assets from "./pages/Assets";
import Incidents from "./pages/Incidents";
import Settings from "./pages/Settings";
import BaselineAnalytics from "./pages/BaselineAnalytics";
import ModelEvaluation from "./pages/ModelEvaluation";
import DatasetLoader from "./pages/DatasetLoader";
import AdversarialRobustness from "./pages/AdversarialRobustness";
import ComparativeReport from "./pages/ComparativeReport";
import ComparativeMethodology from "./pages/ComparativeMethodology";
import AttackTaxonomy from "./pages/AttackTaxonomy";
import HaiDatasetExplorer from "./pages/HaiDatasetExplorer";
import DataIngestion from "./pages/DataIngestion";
import EdgeDeployment from "./pages/EdgeDeployment";
import ThreatIntelligence from "./pages/ThreatIntelligence";
import OtTopology from "./pages/OtTopology";
import OtDiscovery from "./pages/OtDiscovery";
import Research from "./pages/Research";
import RunbookViewer from "./pages/RunbookViewer";
import Whitepaper from "./pages/Whitepaper";
import AuthPage from "./pages/AuthPage";
import Compliance from "./pages/Compliance";
import Features from "./pages/Features";
import Audit from "./pages/Audit";
import AstraeaDPI from "./pages/AstraeaDPI";
import ZeroTrust from "./pages/ZeroTrust";
import ProcessSafety from "./pages/ProcessSafety";
import AutonomousHardening from "./pages/AutonomousHardening";
import CrossProtocol from "./pages/CrossProtocol";
import DigitalTwin from "./pages/DigitalTwin";
import Ecosystem from "./pages/Ecosystem";
import Architecture from "./pages/Architecture";
import Product from "./pages/Product";
import About from "./pages/About";
import Blog from "./pages/Blog";
import BlogPostDissertation from "./pages/BlogPostDissertation";
import BlogPostAIParadox from "./pages/BlogPostAIParadox";
import BlogPostRustSerialization from "./pages/BlogPostRustSerialization";
import BlogPostSerialisationMechanism from "./pages/BlogPostSerialisationMechanism";
import Documentation from "./pages/Documentation";
import MitreAttack from "./pages/MitreAttack";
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
  const devFeaturesEnabled = import.meta.env.DEV || import.meta.env.VITE_DEV_FEATURES === "1";
  return (
    <Layout>
      <Switch>
        <Route path="/login" component={AuthPage} />
        <Route path="/" component={Home} />
        <Route path="/traffic" component={Traffic} />
        <Route path="/attacks" component={Attacks} />
        <Route path="/automl" component={AutoML} />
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
        <Route path="/blog/rust-serialization" component={BlogPostRustSerialization} />
        <Route path="/blog/serialisation-mechanism" component={BlogPostSerialisationMechanism} />
        <Route path="/documentation" component={Documentation} />
        <Route path="/mitre" component={MitreAttack} />

        <Route path="/runbooks">
          {() => <RunbookViewer />}
        </Route>
        <Route path="/whitepaper" component={Whitepaper} />
        <Route path="/comparative-report" component={ComparativeMethodology} />
        <Route path="/comparative-report-legacy" component={ComparativeReport} />

        <Route component={NotFound} />
      </Switch>
      <NeoChat />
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
