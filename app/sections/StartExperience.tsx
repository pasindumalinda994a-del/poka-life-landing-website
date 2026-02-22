"use client";

import { useEffect, useRef, useState } from "react";

const FRAME_COUNT = 192;
const FRAMES_BASE_PATH = "/images/startexperienceframes/frame_";
const FRAME_EXT = ".webp";
const LOOP_FPS = 12;

const getFramePath = (index: number) =>
  `${FRAMES_BASE_PATH}${(index + 1).toString().padStart(4, "0")}${FRAME_EXT}`;

export default function StartExperience() {
  const [isLoading, setIsLoading] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const videoFrames = { frame: 0 };
    let images: HTMLImageElement[] = [];
    let currentFrame = 0;
    let rafId: number | null = null;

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

    const render = () => {
      const canvasWidth = window.innerWidth;
      const canvasHeight = window.innerHeight;
      ctx.clearRect(0, 0, canvasWidth, canvasHeight);

      const img = images[videoFrames.frame];
      if (img?.complete && img.naturalWidth > 0) {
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

        ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);
      }
    };

    let imagesToLoad = FRAME_COUNT;
    const onLoad = () => {
      imagesToLoad -= 1;
      if (imagesToLoad === 0) {
        setIsLoading(false);
        render();
        let lastTime = performance.now();
        const tick = () => {
          const now = performance.now();
          const deltaSec = (now - lastTime) / 1000;
          lastTime = now;
          currentFrame += deltaSec * LOOP_FPS;
          if (currentFrame >= FRAME_COUNT) currentFrame -= FRAME_COUNT;
          videoFrames.frame = Math.min(
            Math.floor(currentFrame),
            FRAME_COUNT - 1
          );
          render();
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      }
    };

    for (let i = 0; i < FRAME_COUNT; i++) {
      const img = new Image();
      img.onload = onLoad;
      img.onerror = onLoad;
      img.src = getFramePath(i);
      images.push(img);
    }

    const handleResize = () => {
      setCanvasSize();
      render();
    };

    window.addEventListener("resize", handleResize);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  return (
    <section className="start-experience relative w-full h-screen overflow-hidden">
      <canvas
        ref={canvasRef}
        className="w-full h-full object-cover"
        aria-hidden
      />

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
