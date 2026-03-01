"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import { Button } from "@/app/components/ui/Button";
import { Model as BottleModel } from "@/app/components/model/Bottle";
import { Container } from "@/app/components/layout/Container";
import { Grid } from "@/app/components/layout/Grid";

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
const IDLE_AUDIO_FADE_DURATION_SEC = 1.5; // fade out when Start Experience is clicked

const HEADING_FRAME_START = 1; // 1-based
const HEADING_FRAME_END = 225; // 1-based; show heading for frame 1..225
const BOTTLE_REVEAL_START_FRAME = 350;
const BOTTLE_REVEAL_WINDOW_FRAMES = 20;
const ROTATION_SENSITIVITY = 0.004; // radians per pixel of drag (slower, smoother)
const ROTATION_X_MAX = Math.PI / 6; // max tilt for bottle X rotation (radians)

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Ease-in for speed ramp: first RAMP_SEC counts less toward frame advancement. */
function easeInCubic(t: number): number {
  return t * t * t;
}

const getFramePath = (index: number) =>
  `${FRAMES_BASE_PATH}${index + 1}${FRAME_EXT}`;

interface AnimatedBottleProps {
  rotationY?: number;
  freezeY?: boolean;
}

function AnimatedBottle({ rotationY = 0, freezeY = false }: AnimatedBottleProps) {
  const groupRef = useRef<any>(null);
  const baseX = -0.02;
  const baseY = 0.25; // moved a bit higher on screen
  const bobSpeed = 1.2;
  const bobAmplitude = 0.08;
  const smoothedYRef = useRef(rotationY);
  const ROTATION_SMOOTHING = 6; // larger = smoother / more eased
  const AUTO_ROTATION_SPEED = 0.3; // radians per second, clockwise
  const autoYRef = useRef(0);

  useFrame((state, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const t = state.clock.getElapsedTime();
    const floatOffset = freezeY ? 0 : Math.sin(t * bobSpeed) * bobAmplitude;

    // Continuous clockwise auto-rotation
    autoYRef.current += AUTO_ROTATION_SPEED * delta;

    // Smoothly interpolate toward combined Y rotation (drag + auto)
    const lerpFactor = 1 - Math.exp(-ROTATION_SMOOTHING * delta);
    const targetY = rotationY + autoYRef.current;
    smoothedYRef.current += (targetY - smoothedYRef.current) * lerpFactor;

    group.position.set(baseX, baseY + floatOffset, 0);
    group.rotation.x = 0;
    group.rotation.y = smoothedYRef.current;
    group.rotation.z = 0;
  });

  return (
    <group ref={groupRef}>
      <BottleModel scale={[0.17, 0.17, 0.17]} />
    </group>
  );
}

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
  const [bottleOpacity, setBottleOpacity] = useState(0);
  const [bottleRotationY, setBottleRotationY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const isDraggingRef = useRef(false);
  const lastPointerXRef = useRef(0);
  const lastPointerYRef = useRef(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imagesRef = useRef<HTMLImageElement[]>([]);
  const currentLoopFrameRef = useRef(0);
  const playoutStartFrameRef = useRef(0);
  const currentFrameGlobalRef = useRef(0);
  const bottleOpacityRef = useRef(0);
  const onAnimationCompleteRef = useRef(onAnimationComplete);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const audioGainNodeRef = useRef<GainNode | null>(null);
  const audioSourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const isMutedRef = useRef(false);
  const [showHeadingRealGold, setShowHeadingRealGold] = useState(true); // frame 1 = index 0, in range
  const lastShowHeadingRef = useRef(true);
  onAnimationCompleteRef.current = onAnimationComplete;

  const updateHeadingVisibility = (frameIndex: number) => {
    const frame1Based = frameIndex + 1;
    const inRange =
      frame1Based >= HEADING_FRAME_START && frame1Based <= HEADING_FRAME_END;
    if (inRange !== lastShowHeadingRef.current) {
      lastShowHeadingRef.current = inRange;
      setShowHeadingRealGold(inRange);
    }
  };

  const marqueeRevealStyle: CSSProperties = {
    opacity: bottleOpacity,
    transform: `translateY(${(1 - bottleOpacity) * -200}px)`,
    transition: "transform 0.15s linear, opacity 0.15s linear",
  };

  const updateBottleOpacityFromFrame = (frameIndex: number) => {
    currentFrameGlobalRef.current = frameIndex;
    updateHeadingVisibility(frameIndex);

    if (frameIndex + 1 < BOTTLE_REVEAL_START_FRAME) {
      if (bottleOpacityRef.current !== 0) {
        bottleOpacityRef.current = 0;
        setBottleOpacity(0);
      }
      return;
    }

    const startIndex = BOTTLE_REVEAL_START_FRAME - 1; // zero-based
    const progress =
      (frameIndex - startIndex) / BOTTLE_REVEAL_WINDOW_FRAMES;
    const nextOpacity = clamp01(progress);

    if (Math.abs(nextOpacity - bottleOpacityRef.current) > 0.01) {
      bottleOpacityRef.current = nextOpacity;
      setBottleOpacity(nextOpacity);
    }
  };

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  const startGaplessLoop = () => {
    const ctx = audioContextRef.current;
    const buffer = audioBufferRef.current;
    const gainNode = audioGainNodeRef.current;
    if (!ctx || !buffer || !gainNode || isMutedRef.current) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gainNode);
    source.start(0);
    audioSourceNodeRef.current = source;
    if (ctx.state === "suspended") ctx.resume();
  };

  const handleSoundToggle = () => {
    isMutedRef.current = !isMutedRef.current;
    if (isMutedRef.current) {
      audioSourceNodeRef.current?.stop();
      audioSourceNodeRef.current = null;
      setIsMuted(true);
    } else {
      startGaplessLoop();
      setIsMuted(false);
    }
  };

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

    const audioContext = new AudioContext();
    audioContextRef.current = audioContext;
    const gainNode = audioContext.createGain();
    gainNode.gain.value = 1;
    gainNode.connect(audioContext.destination);
    audioGainNodeRef.current = gainNode;

    let rafId: number | null = null;
    const videoFrames = { frame: 0 };
    let currentFrame = 0;
    let lastTime = performance.now();

    const render = () => drawFrame(ctx, images, videoFrames.frame);

    const tick = () => {
      const now = performance.now();
      const deltaSec = (now - lastTime) / 1000;
      lastTime = now;
      currentFrame += deltaSec * LOOP_FPS;
      if (currentFrame >= IDLE_LOOP_END) {
        currentFrame -= IDLE_LOOP_END;
      }
      videoFrames.frame = Math.min(
        Math.floor(currentFrame),
        IDLE_LOOP_END - 1
      );
      currentLoopFrameRef.current = videoFrames.frame;
      currentFrameGlobalRef.current = videoFrames.frame;
      updateHeadingVisibility(videoFrames.frame);
      render();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    void (async () => {
      try {
        const res = await fetch("/sounds/startexperienceloop.wav");
        const arrayBuffer = await res.arrayBuffer();
        const buffer = await audioContext.decodeAudioData(arrayBuffer);
        audioBufferRef.current = buffer;
        startGaplessLoop();
      } catch {
        // ignore decode/network errors
      }
    })();

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      const source = audioSourceNodeRef.current;
      const ctx = audioContextRef.current;
      const gain = audioGainNodeRef.current;
      if (source && ctx && gain) {
        const now = ctx.currentTime;
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(0, now + IDLE_AUDIO_FADE_DURATION_SEC);
        const fadeMs = IDLE_AUDIO_FADE_DURATION_SEC * 1000;
        setTimeout(() => {
          source.stop();
          audioSourceNodeRef.current = null;
          ctx.close();
          audioContextRef.current = null;
          audioBufferRef.current = null;
          audioGainNodeRef.current = null;
        }, fadeMs);
      } else {
        audioSourceNodeRef.current = null;
        audioContextRef.current?.close();
        audioContextRef.current = null;
        audioBufferRef.current = null;
        audioGainNodeRef.current = null;
      }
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
    updateBottleOpacityFromFrame(startFrame);

    const tick = () => {
      const now = performance.now();
      const elapsedSec = (now - startTime) / 1000;

      if (phase === "A") {
        if (elapsedSec >= phaseADurationSec) {
          phase = "B";
          drawFrame(ctx, images, phaseBStartIndex);
          updateBottleOpacityFromFrame(phaseBStartIndex);
        } else if (elapsedSec >= timeToReach192) {
          drawFrame(ctx, images, speedToIndex); // hold frame 192 (index 191)
          updateBottleOpacityFromFrame(speedToIndex);
        } else {
          const elapsedFrames = elapsedSec * PLAYOUT_FPS;
          const frameIndex = Math.min(
            startFrame + Math.floor(elapsedFrames),
            speedToIndex
          );
          drawFrame(ctx, images, frameIndex);
          updateBottleOpacityFromFrame(frameIndex);
        }
      } else if (phase === "B_hold384") {
        if ((now - ramp384StartTime) / 1000 >= RAMP_384_DURATION_SEC) {
          phase = "B_ease385";
          ramp384EaseStartTime = now;
          drawFrame(ctx, images, 384); // frame 385 (index 384)
          updateBottleOpacityFromFrame(384);
        } else {
          drawFrame(ctx, images, 383); // hold frame 384 (index 383)
          updateBottleOpacityFromFrame(383);
        }
      } else if (phase === "B_ease385") {
        const easeElapsed = (now - ramp384EaseStartTime) / 1000;
        if (easeElapsed >= RAMP_384_DURATION_SEC) {
          phase = "B";
          phaseBElapsedOffset += RAMP_384_DURATION_SEC;
          const frameIndex = 384 + Math.floor(RAMP_384_DURATION_SEC * LOOP_FPS);
          const clampedIndex = Math.min(frameIndex, playoutEndIndex);
          drawFrame(ctx, images, clampedIndex);
          updateBottleOpacityFromFrame(clampedIndex);
        } else {
          const t = Math.min(1, easeElapsed / RAMP_384_DURATION_SEC);
          const effectiveElapsed = easeInCubic(t) * RAMP_384_DURATION_SEC;
          const frameIndex = 384 + Math.floor(effectiveElapsed * LOOP_FPS); // ease in from frame 385 (index 384)
          const clampedIndex = Math.min(frameIndex, playoutEndIndex);
          drawFrame(ctx, images, clampedIndex);
          updateBottleOpacityFromFrame(clampedIndex);
        }
      } else if (phase === "B") {
        const phaseBElapsed = elapsedSec - phaseBStartSec - phaseBElapsedOffset;
        if (phaseBElapsed >= phaseBDurationSec) {
          phase = "C";
          drawFrame(ctx, images, playoutEndIndex);
          updateBottleOpacityFromFrame(playoutEndIndex);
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
            updateBottleOpacityFromFrame(383);
          } else {
            const clampedIndex = Math.min(frameIndex, playoutEndIndex);
            drawFrame(ctx, images, clampedIndex);
            updateBottleOpacityFromFrame(clampedIndex);
          }
        }
      } else {
        const phaseCElapsed =
          elapsedSec - phaseBStartSec - phaseBElapsedOffset - phaseBDurationSec;
        const loopFrames = (phaseCElapsed * LOOP_FPS) % secondLoopFrameCount;
        const frameIndex = secondLoopStartIndex + Math.floor(loopFrames);
        const clampedIndex = Math.min(frameIndex, secondLoopEndIndex);
        drawFrame(ctx, images, clampedIndex);
        updateBottleOpacityFromFrame(clampedIndex);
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

      {!isLoading && showHeadingRealGold && (
        <div
          className="absolute inset-0 z-10 flex items-start justify-center pt-52 pointer-events-none px-4"
          style={{ fontFamily: "var(--font-satoshi)" }}
        >
          <h2 className="text-center text-white text-[76px] uppercase font-bold tracking-tight">
            Real Gold Grows on Trees.
          </h2>
        </div>
      )}

      {!isLoading && animationStarted && (
        <div
          className="absolute inset-0 z-10 pointer-events-none"
          style={{
            opacity: bottleOpacity,
            transition: "opacity 0.1s linear",
          }}
        >
          <div className="relative w-full h-full">
            <Container className="h-full">
              <Grid variant="responsive" className="h-full items-center">
                <div
                  className="col-span-4 xl:col-span-8 relative -z-10 overflow-hidden pointer-events-none select-none"
                  style={marqueeRevealStyle}
                />
              </Grid>
            </Container>
            <div
              className="absolute inset-0 pointer-events-auto"
              onPointerDown={(e) => {
                e.preventDefault();
                isDraggingRef.current = true;
                setIsDragging(true);
                lastPointerXRef.current = e.clientX;
                lastPointerYRef.current = e.clientY;
                (e.target as HTMLElement).setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (!isDraggingRef.current) return;
                const dx = e.clientX - lastPointerXRef.current;
                lastPointerXRef.current = e.clientX;
                lastPointerYRef.current = e.clientY;

                setBottleRotationY(
                  (prev) => prev + dx * ROTATION_SENSITIVITY
                );
              }}
              onPointerUp={(e) => {
                (e.target as HTMLElement).releasePointerCapture(e.pointerId);
                isDraggingRef.current = false;
                setIsDragging(false);
              }}
              onPointerCancel={(e) => {
                (e.target as HTMLElement).releasePointerCapture(e.pointerId);
                isDraggingRef.current = false;
                setIsDragging(false);
              }}
            >
              <Canvas
                className="w-full h-full"
                camera={{ position: [0, 0, 5], fov: 35 }}
              >
                <ambientLight intensity={0.7} />
                <directionalLight
                  position={[5, 10, 5]}
                  intensity={1.4}
                  castShadow
                />
                <Environment preset="city" />
                <AnimatedBottle
                  rotationY={bottleRotationY}
                  freezeY={isDragging}
                />
              </Canvas>
            </div>
          </div>
        </div>
      )}

      {!isLoading && !animationStarted && (
        <div className="absolute top-4 left-0 right-0 z-20 pointer-events-none">
          <Container>
            <div className="flex justify-end pointer-events-auto">
              <button
                type="button"
                onClick={handleSoundToggle}
                className="p-2 rounded-full text-neutral-700 hover:bg-neutral-200/80 focus:outline-none focus:ring-2 focus:ring-neutral-400 transition-colors"
                aria-label={isMuted ? "Unmute sound" : "Mute sound"}
              >
                {isMuted ? (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                  >
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <line x1="23" y1="9" x2="17" y2="15" />
                    <line x1="17" y1="9" x2="23" y2="15" />
                  </svg>
                ) : (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                  >
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
                  </svg>
                )}
              </button>
            </div>
          </Container>
        </div>
      )}

      <div className="absolute bottom-0 left-25 right-0 pb-50 z-20 pointer-events-none">
        <Container>
          <div className="flex w-full justify-center items-center pointer-events-auto">
            <Button
              onClick={handleStartExperience}
              disabled={animationStarted || isLoading}
            />
          </div>
        </Container>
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