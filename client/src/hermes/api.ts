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
   * Inițializează modul de operare pe baza parametrului din URL.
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
   * Schimbă modul de operare (Live, HAI, SWaT).
   * Actualizează automat tot state-ul derivat (assets, traffic, etc)
   * și notifică agentul Hermes și URL-ul.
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

    // Notificare Pub/Sub
    this.notifyAll();

    // Notificare Hermes Agent (mock logging pt demo)
    console.log(
      `[Hermes Agent] Operation mode switched to: ${newMode.toUpperCase()}`
    );
    console.log(
      `[Hermes Agent] Status: ${this.state.operationInfo.hermesStatus}`
    );
  }

  /**
   * Obține o proprietate din state.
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
   * Abonează-te la modificările unei chei (ex: 'assets', 'mode', 'traffic')
   */
  public subscribe(key: string, callback: Listener): () => void {
    if (!this.listeners[key]) {
      this.listeners[key] = [];
    }
    this.listeners[key].push(callback);

    // Întoarce funcția de unsubscribe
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
   * Notifică toți ascultătorii atunci când se schimbă modul global.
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

// Exportăm instanța unică globală
export const Hermes = new HermesStateAPI();
