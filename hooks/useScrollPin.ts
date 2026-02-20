"use client";

import { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const SECTION_SELECTOR = ".section";
const CONTAINER_SELECTOR = ".container";

export interface UseScrollPinOptions {
  /** Selector for the pin container (default ".container"). */
  containerSelector?: string;
  /** Selector for each scroll section (default ".section"). */
  sectionSelector?: string;
}

/**
 * Pins the container and scrubs a vertical tween so sections stack and scroll as one.
 * Updates scrollProgressRef.current (0..1) on each scroll. Cleanup on unmount.
 */
export function useScrollPin(options: UseScrollPinOptions = {}) {
  const scrollProgressRef = useRef(0);
  const {
    containerSelector = CONTAINER_SELECTOR,
    sectionSelector = SECTION_SELECTOR,
  } = options;

  useLayoutEffect(() => {
    if (typeof window === "undefined") return;

    const sections = gsap.utils.toArray<HTMLElement>(sectionSelector);
    if (!sections.length) return;

    let maxHeight = 0;

    const getMaxHeight = () => {
      maxHeight = 0;
      sections.forEach((section) => {
        maxHeight += section.offsetHeight;
      });
    };

    getMaxHeight();
    ScrollTrigger.addEventListener("refreshInit", getMaxHeight);

    const scrollTween = gsap.to(sections, {
      y: () => -(maxHeight - window.innerHeight),
      ease: "none",
      scrollTrigger: {
        trigger: containerSelector,
        pin: true,
        scrub: true,
        start: 1,
        end: () => "+=" + (maxHeight || window.innerHeight) * 2,
        invalidateOnRefresh: true,
        onUpdate(self) {
          scrollProgressRef.current = self.progress;
        },
        onLeave(self) {
          self.scroll(self.start + 2);
          ScrollTrigger.update();
        },
        onLeaveBack(self) {
          self.scroll(self.end - 2);
          ScrollTrigger.update();
        },
      },
    });

    return () => {
      ScrollTrigger.removeEventListener("refreshInit", getMaxHeight);
      scrollTween.scrollTrigger?.kill();
      scrollTween.kill();
    };
  }, [containerSelector, sectionSelector]);

  return scrollProgressRef;
}
