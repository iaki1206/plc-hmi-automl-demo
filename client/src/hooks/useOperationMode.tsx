import React, { createContext, useContext, useState, useEffect } from "react";
import { useLocation } from "wouter";

export type OperationMode = "live" | "hai" | "swat";

interface OperationModeContextType {
  mode: OperationMode;
  setMode: (mode: OperationMode) => void;
}

const OperationModeContext = createContext<
  OperationModeContextType | undefined
>(undefined);

export function OperationModeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [location, navigate] = useLocation();
  const [mode, setModeState] = useState<OperationMode>("live");

  // Read initial mode from URL
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const modeParam = searchParams.get("mode");
    if (modeParam === "hai" || modeParam === "swat" || modeParam === "live") {
      setModeState(modeParam as OperationMode);
    }
  }, [location]);

  const setMode = (newMode: OperationMode) => {
    setModeState(newMode);
    const url = new URL(window.location.href);
    url.searchParams.set("mode", newMode);
    window.history.pushState({}, "", url);
    // Not using navigate to avoid full re-render, just updating URL and state
  };

  return (
    <OperationModeContext.Provider value={{ mode, setMode }}>
      {children}
    </OperationModeContext.Provider>
  );
}

export function useOperationMode() {
  const context = useContext(OperationModeContext);
  if (!context) {
    throw new Error(
      "useOperationMode must be used within an OperationModeProvider"
    );
  }
  return context;
}
