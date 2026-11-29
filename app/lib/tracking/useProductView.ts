"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { KMCartItem } from "@/app/lib/ga";
import { trackViewContent } from "./index";

export function useProductView(item: KMCartItem | undefined, enabled = true, target?: RefObject<HTMLElement | null>) {
  const last = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!item || !enabled) return;
    const node = target?.current;
    let visible = !node || !("IntersectionObserver" in window);
    function report() {
      const id = item?.shopifyId || item?.id;
      if (!visible || !item || !id || id === last.current || window.__kmConsentChoice !== "accept") return;
      last.current = id;
      trackViewContent(item);
    }
    const observer = node && !visible ? new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      report();
    }) : null;
    if (node && observer) observer.observe(node);
    report();
    window.addEventListener("km:consent", report);
    return () => { observer?.disconnect(); window.removeEventListener("km:consent", report); };
  }, [item, enabled, target]);
}
