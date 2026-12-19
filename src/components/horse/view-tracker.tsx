"use client";

import { useEffect } from "react";

/** Counts one view per browser session for a horse (default) or an equipment item. */
export function ViewTracker({ horseId, kind = "horses" }: { horseId: string; kind?: "horses" | "equipment" }) {
  useEffect(() => {
    const key = `hh:viewed:${kind}:${horseId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* storage unavailable — still count once per page load */
    }
    fetch(`/api/${kind}/${horseId}/view`, { method: "POST", keepalive: true }).catch(() => {});
  }, [horseId, kind]);
  return null;
}
