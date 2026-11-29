"use client";

import { createContext, useContext } from "react";

const CommercialStorefrontContext = createContext(false);
export const useCommercialStorefront = () => useContext(CommercialStorefrontContext);

export function ExperienceProvider({ enabled, children }: { enabled:boolean; children:React.ReactNode }) {
  return <CommercialStorefrontContext.Provider value={enabled}>{children}</CommercialStorefrontContext.Provider>;
}
