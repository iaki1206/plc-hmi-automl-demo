import {
  OperationModeID,
  OPERATION_MODES,
  OperationModeDef,
} from "./operationMode";
import { ASSETS_DATA, AssetsState } from "./assets";
import { TRAFFIC_DATA, TrafficState } from "./traffic";
import { ANOMALIES_DATA, AnomaliesState } from "./anomalies";
import { SYSTEM_DATA, SystemState } from "./system";

type Listener = (state: any) => void;

class HermesStateAPI {
  private state = {
    mode: "live" as OperationModeID,
    operationInfo: OPERATION_MODES["live"],
    assets: ASSETS_DATA["live"],
    traffic: TRAFFIC_DATA["live"],
    anomalies: ANOMALIES_DATA["live"],
    system: SYSTEM_DATA["live"],
  };

  private listeners: Record<string, Listener[]> = {};

  constructor() {
    this.initOperationMode();
  }

  /**
   * Initialises the operation mode based on the URL query parameter.
   */
  public initOperationMode() {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const urlMode = params.get("mode") as OperationModeID;
      if (urlMode && OPERATION_MODES[urlMode]) {
        this.setOperationMode(urlMode, false);
      }
    }
  }

  /**
   * Switches the operation mode (Live, HAI, SWaT).
   * Automatically updates all derived state (assets, traffic, etc.)
   * and notifies the Hermes agent and persists the URL parameter.
   */
  public setOperationMode(newMode: OperationModeID, updateUrl: boolean = true) {
    if (!OPERATION_MODES[newMode]) return;

    this.state.mode = newMode;
    this.state.operationInfo = OPERATION_MODES[newMode];
    this.state.assets = ASSETS_DATA[newMode];
    this.state.traffic = TRAFFIC_DATA[newMode];
    this.state.anomalies = ANOMALIES_DATA[newMode];
    this.state.system = SYSTEM_DATA[newMode];

    // Update URL query param to persist state
    if (updateUrl && typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("mode", newMode);
      window.history.pushState({}, "", url.toString());
    }

    // Pub/Sub notification
    this.notifyAll();

    // Hermes Agent notification (mock logging for demo)
    console.log(
      `[Hermes Agent] Operation mode switched to: ${newMode.toUpperCase()}`
    );
    console.log(
      `[Hermes Agent] Status: ${this.state.operationInfo.hermesStatus}`
    );
  }

  /**
   * Retrieves a property from state.
   */
  public getState(key: string): any {
    const keys = key.split(".");
    let result: any = this.state;
    for (const k of keys) {
      if (result === undefined) return undefined;
      result = result[k];
    }
    return result;
  }

  /**
   * Subscribes to changes on a state key (e.g. 'assets', 'mode', 'traffic').
   */
  public subscribe(key: string, callback: Listener): () => void {
    if (!this.listeners[key]) {
      this.listeners[key] = [];
    }
    this.listeners[key].push(callback);

    // Returns the unsubscribe function
    return () => {
      this.listeners[key] = this.listeners[key].filter(cb => cb !== callback);
    };
  }

  private notify(key: string) {
    if (this.listeners[key]) {
      const currentState = this.getState(key);
      this.listeners[key].forEach(callback => callback(currentState));
    }
  }

  /**
   * Notifies all listeners when the global mode changes.
   */
  private notifyAll() {
    this.notify("mode");
    this.notify("operationInfo");
    this.notify("assets");
    this.notify("traffic");
    this.notify("anomalies");
    this.notify("system");
  }
}

// Export the global singleton instance
export const Hermes = new HermesStateAPI();
