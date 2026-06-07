export type OperationModeID = "live" | "hai" | "swat";

export interface OperationModeDef {
  id: OperationModeID;
  label: string;
  color: string;
  description: string;
  hermesStatus: "standby" | "active";
  icon: string;
  dataset: string | null;
}

export const OPERATION_MODES: Record<OperationModeID, OperationModeDef> = {
  live: {
    id: "live",
    label: "LIVE MODE",
    color: "#ef4444", // roșu
    description:
      "Conectare directă la echipamentul industrial real. Așteptare date live.",
    hermesStatus: "standby",
    icon: "Radio",
    dataset: null,
  },
  hai: {
    id: "hai",
    label: "SIMULATION: HAI",
    color: "#eab308", // galben
    description:
      "Simulare folosind dataset-ul academic HAI 1.0. Analiză HIL-based.",
    hermesStatus: "active",
    icon: "Database",
    dataset: "hai-1.0",
  },
  swat: {
    id: "swat",
    label: "SIMULATION: SWaT",
    color: "#22c55e", // verde
    description:
      "Simulare folosind dataset-ul SWaT-2015. Securitate tratare apă.",
    hermesStatus: "active",
    icon: "Droplet",
    dataset: "swat-2015",
  },
};
