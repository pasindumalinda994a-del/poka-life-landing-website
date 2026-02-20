"use client";

import { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const SECTION_SELECTOR = ".section";

/**
 * Creates ScrollTriggers so each section's audio plays when in view (top center to bottom center)
 * and pauses when leaving. Uses audioRefsRef.current[index] for each .section index.
 * Cleanup on unmount.
 */
export function useSectionAudio(audioRefsRef: React.RefObject<HTMLAudioElement[]>) {
  useLayoutEffect(() => {
    if (typeof window === "undefined") return;

    const sections = gsap.utils.toArray<HTMLElement>(SECTION_SELECTOR);
    const triggers: ScrollTrigger[] = [];

    sections.forEach((section, index) => {
      const audio = audioRefsRef.current?.[index];
      if (!audio) return;

      const trigger = ScrollTrigger.create({
        trigger: section,
        start: "top center",
        end: "bottom center",
        onEnter: () => {
          audio.play().catch(() => {});
        },
        onEnterBack: () => {
          audio.play().catch(() => {});
        },
        onLeave: () => {
          audio.pause();
        },
        onLeaveBack: () => {
          audio.pause();
        },
      });

      triggers.push(trigger);
    });

    return () => {
      triggers.forEach((t) => t.kill());
    };
  }, [audioRefsRef]);
}
