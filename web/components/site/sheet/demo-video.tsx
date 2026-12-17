"use client";

import { AnimatePresence, motion } from "motion/react";
import { Play } from "lucide-react";
import { useRef, useState } from "react";

/**
 * The recorded walkthrough, framed like a sheet on the Night table. Before it plays, its title card and one large play button
 * show; the button starts it with sound and hands over to the browser's own controls. Nothing loads but the first bytes until
 * then, and it never plays on its own.
 */
export function DemoVideo({ src, poster, length }: { src: string; poster: string; length: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [isStarted, setIsStarted] = useState(false);

  const handlePlay = () => {
    setIsStarted(true);
    void video.current?.play();
  };

  return (
    <figure className="flex flex-col gap-3">
      <div className="relative overflow-hidden rounded-panel border border-night-line bg-night shadow-float">
        <video
          ref={video}
          src={src}
          poster={poster}
          preload="metadata"
          playsInline
          controls={isStarted}
          onEnded={() => setIsStarted(false)}
          aria-label="Walkthrough of Service Pacts: from equipment intake to an agreement ready to send"
          className="block aspect-[2084/1080] w-full bg-night"
        />
        <AnimatePresence>
          {!isStarted && (
            <motion.button
              type="button"
              onClick={handlePlay}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="group absolute inset-0 flex items-center justify-center bg-night/25 outline-none focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-action-glow"
            >
              <span className="sr-only">Play the walkthrough, {length}</span>
              <span aria-hidden="true" className="flex items-center gap-3 rounded-full bg-action py-3 pr-6 pl-4 text-[15px] font-semibold text-surface shadow-float transition-transform duration-200 group-hover:scale-105 group-active:scale-95">
                <span className="flex size-10 items-center justify-center rounded-full bg-surface/15">
                  <Play className="size-5 translate-x-px fill-current" />
                </span>
                Watch the walkthrough
                <span className="text-surface/75 tabular-nums">{length}</span>
              </span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>
      <figcaption className="text-body-md text-night-ink">A real workspace with sample data: the pipeline, a new agreement from an equipment list, its price and the check before it is sent.</figcaption>
    </figure>
  );
}
