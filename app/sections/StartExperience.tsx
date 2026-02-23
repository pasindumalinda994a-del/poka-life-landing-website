"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/app/components/ui/Button";

const IDLE_LOOP_END = 192; // idle loop: frames 1–192
const TOTAL_FRAME_COUNT = 576;
const SPEED_TO_FRAME = 192; // on click: only speed from current to frame 192 (index 191)
const PLAYOUT_END_FRAME = 576; // then play to 576 at normal speed, then loop 385–576
const SECOND_LOOP_START = 385;
const SECOND_LOOP_END = 576;
const FRAMES_BASE_PATH = "/images/startexperienceframes/frame_";
const FRAME_EXT = ".webp";
const LOOP_FPS = 24;
const PLAYOUT_FPS = 85; // used only for current → 192 segment
const RAMP_192_DURATION_SEC = 0.03; // hold frame 192 + ease-in frame 193 (no blend)
const RAMP_384_DURATION_SEC = 0.03; // hold frame 384 + ease-in frame 385 (no blend)

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Ease-in for speed ramp: first RAMP_SEC counts less toward frame advancement. */
function easeInCubic(t: number): number {
  return t * t * t;
}

const getFramePath = (index: number) =>
  `${FRAMES_BASE_PATH}${index + 1}${FRAME_EXT}`;

function getDrawRect(img: HTMLImageElement) {
  const canvasWidth = window.innerWidth;
  const canvasHeight = window.innerHeight;
  if (!img?.complete || img.naturalWidth <= 0)
    return { drawX: 0, drawY: 0, drawWidth: canvasWidth, drawHeight: canvasHeight };
  const imageAspect = img.naturalWidth / img.naturalHeight;
  const canvasAspect = canvasWidth / canvasHeight;
  let drawWidth: number;
  let drawHeight: number;
  let drawX: number;
  let drawY: number;
  if (imageAspect > canvasAspect) {
    drawHeight = canvasHeight;
    drawWidth = drawHeight * imageAspect;
    drawX = (canvasWidth - drawWidth) / 2;
    drawY = 0;
  } else {
    drawWidth = canvasWidth;
    drawHeight = drawWidth / imageAspect;
    drawX = 0;
    drawY = (canvasHeight - drawHeight) / 2;
  }
  return { drawX, drawY, drawWidth, drawHeight };
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  images: HTMLImageElement[],
  frameIndex: number
) {
  const canvasWidth = window.innerWidth;

  const canvasHeight = window.innerHeight;
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);
  const img = images[frameIndex];
  if (img?.complete && img.naturalWidth > 0) {
    const { drawX, drawY, drawWidth, drawHeight } = getDrawRect(img);
    ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);
  }
}

function drawBlendedFrames(
  ctx: CanvasRenderingContext2D,
  images: HTMLImageElement[],
  frameIndexA: number,
  frameIndexB: number,
  t: number // 0 = all A, 1 = all B
): void {
  const canvasWidth = window.innerWidth;
  const canvasHeight = window.innerHeight;
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);
  const clampedT = Math.min(1, Math.max(0, t));
  const imgA = images[frameIndexA];
  const imgB = images[frameIndexB];
  const aReady = imgA?.complete && imgA.naturalWidth > 0;
  const bReady = imgB?.complete && imgB.naturalWidth > 0;
  if (!aReady && !bReady) return;
  if (!aReady) {
    if (bReady) {
      const { drawX, drawY, drawWidth, drawHeight } = getDrawRect(imgB);
      ctx.drawImage(imgB, drawX, drawY, drawWidth, drawHeight);
    }
    return;
  }
  if (!bReady) {
    const { drawX, drawY, drawWidth, drawHeight } = getDrawRect(imgA);
    ctx.drawImage(imgA, drawX, drawY, drawWidth, drawHeight);
    return;
  }
  const { drawX: xA, drawY: yA, drawWidth: wA, drawHeight: hA } = getDrawRect(imgA);
  const { drawX: xB, drawY: yB, drawWidth: wB, drawHeight: hB } = getDrawRect(imgB);
  ctx.globalAlpha = 1 - clampedT;
  ctx.drawImage(imgA, xA, yA, wA, hA);
  ctx.globalAlpha = clampedT;
  ctx.drawImage(imgB, xB, yB, wB, hB);
  ctx.globalAlpha = 1;
}

export interface StartExperienceProps {
  onAnimationComplete?: () => void;
}

export default function StartExperience({ onAnimationComplete }: StartExperienceProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [animationStarted, setAnimationStarted] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imagesRef = useRef<HTMLImageElement[]>([]);
  const currentLoopFrameRef = useRef(0);
  const playoutStartFrameRef = useRef(0);
  const onAnimationCompleteRef = useRef(onAnimationComplete);
  onAnimationCompleteRef.current = onAnimationComplete;

  const handleStartExperience = () => {
    playoutStartFrameRef.current = Math.min(
      Math.max(0, currentLoopFrameRef.current),
      IDLE_LOOP_END - 1
    );
    setAnimationStarted(true);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const images: HTMLImageElement[] = [];

    const setCanvasSize = () => {
      const pixelRatio = window.devicePixelRatio || 1;
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = w * pixelRatio;
      canvas.height = h * pixelRatio;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(pixelRatio, pixelRatio);
    };
    setCanvasSize();

    let imagesToLoad = TOTAL_FRAME_COUNT;
    const onLoad = () => {
      imagesToLoad -= 1;
      if (imagesToLoad === 0) {
        imagesRef.current = images;
        setIsLoading(false);
        drawFrame(ctx, images, 0);
      }
    };

    for (let i = 0; i < TOTAL_FRAME_COUNT; i++) {
      const img = new Image();
      img.onload = onLoad;
      img.onerror = onLoad;
      img.src = getFramePath(i);
      images.push(img);
    }

    const handleResize = () => {
      setCanvasSize();
    };

    window.addEventListener("resize", handleResize);

    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (isLoading || animationStarted) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const images = imagesRef.current;
    if (!images.length) return;

    const videoFrames = { frame: 0 };
    let currentFrame = 0;
    let rafId: number | null = null;
    let lastTime = performance.now();

    const render = () => drawFrame(ctx, images, videoFrames.frame);

    const tick = () => {
      const now = performance.now();
      const deltaSec = (now - lastTime) / 1000;
      lastTime = now;
      currentFrame += deltaSec * LOOP_FPS;
      if (currentFrame >= IDLE_LOOP_END) currentFrame -= IDLE_LOOP_END;
      videoFrames.frame = Math.min(
        Math.floor(currentFrame),
        IDLE_LOOP_END - 1
      );
      currentLoopFrameRef.current = videoFrames.frame;
      render();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [animationStarted, isLoading]);

  useEffect(() => {
    if (!animationStarted) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const images = imagesRef.current;
    if (!images.length) return;

    const startFrame = Math.min(
      Math.max(0, playoutStartFrameRef.current),
      IDLE_LOOP_END - 1
    );
    const speedToIndex = SPEED_TO_FRAME - 1; // 191 — only speed current → 192
    const playoutEndIndex = PLAYOUT_END_FRAME - 1; // 575
    const timeToReach192 = (speedToIndex - startFrame) / PLAYOUT_FPS; // index 191 = frame 192
    const phaseADurationSec = timeToReach192 + RAMP_192_DURATION_SEC; // hold frame 192 for RAMP
    const phaseBStartIndex = SPEED_TO_FRAME; // 192 = first frame of B (frame 193 = index 192 after ease-in start)
    const phaseBFrameCount = playoutEndIndex - phaseBStartIndex + 1;
    const phaseBDurationSec = phaseBFrameCount / LOOP_FPS;

    const secondLoopStartIndex = SECOND_LOOP_START - 1; // 384
    const secondLoopEndIndex = SECOND_LOOP_END - 1; // 575
    const secondLoopFrameCount = secondLoopEndIndex - secondLoopStartIndex + 1;

    const phaseBStartSec = phaseADurationSec;

    let rafId: number | null = null;
    const startTime = performance.now();
    let phase: "A" | "B" | "B_hold384" | "B_ease385" | "C" = "A";
    let phaseBElapsedOffset = 0;
    let ramp384StartTime = 0;
    let ramp384EaseStartTime = 0;
    let ramp384Done = false;

    drawFrame(ctx, images, startFrame);

    const tick = () => {
      const now = performance.now();
      const elapsedSec = (now - startTime) / 1000;

      if (phase === "A") {
        if (elapsedSec >= phaseADurationSec) {
          phase = "B";
          drawFrame(ctx, images, phaseBStartIndex);
        } else if (elapsedSec >= timeToReach192) {
          drawFrame(ctx, images, speedToIndex); // hold frame 192 (index 191)
        } else {
          const elapsedFrames = elapsedSec * PLAYOUT_FPS;
          const frameIndex = Math.min(
            startFrame + Math.floor(elapsedFrames),
            speedToIndex
          );
          drawFrame(ctx, images, frameIndex);
        }
      } else if (phase === "B_hold384") {
        if ((now - ramp384StartTime) / 1000 >= RAMP_384_DURATION_SEC) {
          phase = "B_ease385";
          ramp384EaseStartTime = now;
          drawFrame(ctx, images, 384); // frame 385 (index 384)
        } else {
          drawFrame(ctx, images, 383); // hold frame 384 (index 383)
        }
      } else if (phase === "B_ease385") {
        const easeElapsed = (now - ramp384EaseStartTime) / 1000;
        if (easeElapsed >= RAMP_384_DURATION_SEC) {
          phase = "B";
          phaseBElapsedOffset += RAMP_384_DURATION_SEC;
          const frameIndex = 384 + Math.floor(RAMP_384_DURATION_SEC * LOOP_FPS);
          drawFrame(ctx, images, Math.min(frameIndex, playoutEndIndex));
        } else {
          const t = Math.min(1, easeElapsed / RAMP_384_DURATION_SEC);
          const effectiveElapsed = easeInCubic(t) * RAMP_384_DURATION_SEC;
          const frameIndex = 384 + Math.floor(effectiveElapsed * LOOP_FPS); // ease in from frame 385 (index 384)
          drawFrame(ctx, images, Math.min(frameIndex, playoutEndIndex));
        }
      } else if (phase === "B") {
        const phaseBElapsed = elapsedSec - phaseBStartSec - phaseBElapsedOffset;
        if (phaseBElapsed >= phaseBDurationSec) {
          phase = "C";
          drawFrame(ctx, images, playoutEndIndex);
          onAnimationCompleteRef.current?.();
        } else {
          const effectiveElapsed =
            phaseBElapsed < RAMP_192_DURATION_SEC
              ? easeInCubic(phaseBElapsed / RAMP_192_DURATION_SEC) * RAMP_192_DURATION_SEC
              : phaseBElapsed;
          const idealFrame = phaseBStartIndex + effectiveElapsed * LOOP_FPS;
          const frameIndex = Math.floor(idealFrame);
          if (frameIndex === 384 && !ramp384Done) {
            phase = "B_hold384";
            ramp384StartTime = now;
            ramp384Done = true;
            phaseBElapsedOffset += RAMP_384_DURATION_SEC;
            drawFrame(ctx, images, 383); // hold frame 384 (index 383)
          } else {
            drawFrame(ctx, images, Math.min(frameIndex, playoutEndIndex));
          }
        }
      } else {
        const phaseCElapsed =
          elapsedSec - phaseBStartSec - phaseBElapsedOffset - phaseBDurationSec;
        const loopFrames = (phaseCElapsed * LOOP_FPS) % secondLoopFrameCount;
        const frameIndex = secondLoopStartIndex + Math.floor(loopFrames);
        drawFrame(ctx, images, Math.min(frameIndex, secondLoopEndIndex));
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [animationStarted]);

  return (
    <section className="start-experience relative w-full h-screen overflow-hidden">
      <canvas
        ref={canvasRef}
        className="w-full h-full object-cover"
        aria-hidden
      />

      <div className="absolute bottom-0 left-0 right-0 flex justify-center pb-12 z-20 pointer-events-none">
        <div className="pointer-events-auto">
          <Button
            onClick={handleStartExperience}
            disabled={animationStarted || isLoading}
          />
        </div>
      </div>

      {isLoading && (
        <div className="absolute inset-0 bg-white z-10 flex items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <div
              className="w-10 h-10 border-2 border-neutral-300 border-t-neutral-600 rounded-full animate-spin"
              aria-hidden
            />
            <span className="text-sm text-neutral-600">Loading…</span>
          </div>
        </div>
      )}
    </section>
  );
}