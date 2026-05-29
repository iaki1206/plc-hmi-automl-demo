import { AssetsState, initialAssetsState } from './assets';

type Listener = (state: any) => void;

class NeoCore {
  private state: {
    assets: AssetsState;
    [key: string]: any;
  };
  
  private listeners: Record<string, Listener[]> = {};

  constructor() {
    this.state = {
      assets: JSON.parse(JSON.stringify(initialAssetsState))
    };
  }

  /**
   * Obține tot state-ul pentru o cheie anume folosind "dot notation"
   * ex: getState('assets'), getState('assets.categories.plcs')
   */
  public getState(key: string): any {
    const keys = key.split('.');
    let result = this.state;
    for (const k of keys) {
      if (result === undefined) return undefined;
      result = result[k];
    }
    return result;
  }

  // --- API SPECIFIC PENTRU ASSETS ---
  
  public getAssetsSummary(): AssetsState {
    return this.getState('assets');
  }

  public getAssetsStatus(): string {
    return this.getState('assets.status');
  }

  /**
   * Sistem de tip Pub/Sub (Observer)
   * UI-ul se poate abona pentru a asculta doar modificările specifice pe o porțiune din state.
   */
  public subscribe(key: string, callback: Listener): () => void {
    if (!this.listeners[key]) {
      this.listeners[key] = [];
    }
    this.listeners[key].push(callback);

    // Returnăm funcția de cleanup (dezabonare)
    return () => {
      this.listeners[key] = this.listeners[key].filter(cb => cb !== callback);
    };
  }

  /**
   * Actualizează starea și notifică automat toate componentele UI abonate
   */
  public updateAssets(payload: Partial<AssetsState>) {
    this.state.assets = { ...this.state.assets, ...payload };
    
    // Declanșează apelul callback-urilor pentru toți subscriberii interesați
    this.notify('assets');
    
    // (Opțional) Se pot declanșa și notificări detaliate, ex: 'assets.status' dacă acesta s-a schimbat
    if (payload.status) {
      this.notify('assets.status');
    }
    if (payload.categories) {
      this.notify('assets.categories');
    }
  }

  private notify(key: string) {
    if (this.listeners[key]) {
      const currentState = this.getState(key);
      this.listeners[key].forEach(callback => callback(currentState));
    }
  }
}

// Exportăm un Singleton global pentru a avea o singură instanță în tot proiectul.
export const Neo = new NeoCore();
