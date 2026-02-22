"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";

const BODY_CLASS = "custom-cursor-active";

function useCanUseCustomCursor() {
  const [canUse, setCanUse] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const coarsePointer = window.matchMedia("(pointer: coarse)");

    const update = () => {
      setCanUse(!reducedMotion.matches && !coarsePointer.matches);
    };

    update();
    reducedMotion.addEventListener("change", update);
    coarsePointer.addEventListener("change", update);

    return () => {
      reducedMotion.removeEventListener("change", update);
      coarsePointer.removeEventListener("change", update);
    };
  }, []);

  return canUse;
}

export default function CustomCursor() {
  const cursorRef = useRef<HTMLDivElement>(null);
  const quickToXRef = useRef<((v: number) => void) | null>(null);
  const quickToYRef = useRef<((v: number) => void) | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const canUse = useCanUseCustomCursor();

  useEffect(() => {
    if (!canUse || typeof window === "undefined") return;

    const el = cursorRef.current;
    if (!el) return;

    document.body.classList.add(BODY_CLASS);

    gsap.set(el, { x: 0, y: 0, xPercent: -50, yPercent: -50 });

    quickToXRef.current = gsap.quickTo(el, "x", {
      duration: 0.25,
      ease: "power2.out",
    });
    quickToYRef.current = gsap.quickTo(el, "y", {
      duration: 0.25,
      ease: "power2.out",
    });

    const onPointerMove = (e: PointerEvent) => {
      if (!isVisible) setIsVisible(true);
      quickToXRef.current?.(e.clientX);
      quickToYRef.current?.(e.clientY);
    };

    const onPointerLeave = () => setIsVisible(false);
    const onPointerEnter = () => setIsVisible(true);

    window.addEventListener("pointermove", onPointerMove);
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
    document.documentElement.addEventListener("pointerenter", onPointerEnter);

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      document.documentElement.removeEventListener(
        "pointerleave",
        onPointerLeave
      );
      document.documentElement.removeEventListener(
        "pointerenter",
        onPointerEnter
      );
      document.body.classList.remove(BODY_CLASS);
    };
  }, [canUse]);

  if (!canUse) return null;

  return (
    <div
      ref={cursorRef}
      className="pointer-events-none fixed left-0 top-0 z-[9999] hidden will-change-transform sm:block"
      style={{
        opacity: isVisible ? 1 : 0,
        transition: "opacity 0.15s ease-out",
      }}
      aria-hidden
    >
      <div
        className="h-3 w-3 rounded-full border-2 border-white bg-white/20"
        style={{ boxShadow: "0 0 0 1px rgba(0,0,0,0.1)" }}
      />
    </div>
  );
}
