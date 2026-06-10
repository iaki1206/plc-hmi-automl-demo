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
      "Direct connection to real industrial equipment. Awaiting live data.",
    hermesStatus: "standby",
    icon: "Radio",
    dataset: null,
  },
  hai: {
    id: "hai",
    label: "SIMULATION: HAI",
    color: "#eab308", // galben
    description:
      "Simulation using HAI 1.0 academic dataset. HIL-based analysis.",
    hermesStatus: "active",
    icon: "Database",
    dataset: "hai-1.0",
  },
  swat: {
    id: "swat",
    label: "SIMULATION: SWaT",
    color: "#22c55e", // verde
    description:
      "Simulation using SWaT-2015 dataset. Water treatment security.",
    hermesStatus: "active",
    icon: "Droplet",
    dataset: "swat-2015",
  },
};
