"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/report-client-error";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    void reportClientError(error, error.digest);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ background: "#0B0C0E", color: "#F4F1EA", fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100dvh", margin: 0 }}>
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontWeight: 400, letterSpacing: "0.08em", textTransform: "uppercase" }}>HorseHub is temporarily unavailable</h1>
          <button onClick={reset} style={{ marginTop: 24, background: "#B99A65", color: "#0B0C0E", border: 0, padding: "12px 24px", cursor: "pointer", textTransform: "uppercase", letterSpacing: "0.2em" }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
