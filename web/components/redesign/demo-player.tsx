"use client";

import { useState } from "react";
import { DEMO_VIDEO_POSTER, DEMO_VIDEO_URL } from "@/components/site/content";

/**
 * The demo page's screen from the approved mockup (docs/redesign-mockup): the gradient panel with one dark play button. Pressing it swaps in the
 * recorded walkthrough in the same frame, with sound and the browser's own controls. Nothing plays on its own.
 */
export function DemoPlayer() {
  const [isPlaying, setIsPlaying] = useState(false);
  if (isPlaying && DEMO_VIDEO_URL) {
    return (
      <video
        src={DEMO_VIDEO_URL}
        poster={DEMO_VIDEO_POSTER}
        controls
        autoPlay
        playsInline
        aria-label="Walkthrough of Service Pacts: from equipment intake to an agreement ready to send"
        style={{ display: "block", width: "100%", aspectRatio: "16/9", background: "#030712" }}
      />
    );
  }
  return (
    <div style={{ aspectRatio: "16/9", display: "grid", placeItems: "center", background: "linear-gradient(115deg,var(--g1),var(--g2) 60%,var(--g3))", position: "relative" }}>
      <button className="btn dark" type="button" onClick={() => setIsPlaying(true)} disabled={!DEMO_VIDEO_URL} style={{ minHeight: "64px", padding: "0 28px", fontSize: "17px" }}>
        {"▶ Play the walkthrough, 1 min 12 s"}
      </button>
    </div>
  );
}
