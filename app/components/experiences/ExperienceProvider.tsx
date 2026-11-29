"use client";

import { createContext, useContext } from "react";

const PreviewContext = createContext(false);
export const useExperiencePreview = () => useContext(PreviewContext);

export function ExperienceProvider({ enabled, children }: { enabled:boolean; children:React.ReactNode }) {
  return <PreviewContext.Provider value={enabled}>{children}</PreviewContext.Provider>;
}
