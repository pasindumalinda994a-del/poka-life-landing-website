"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { getCanvasConfigForSection, type CanvasConfig, type SectionId } from "@/config/sections.config";
import { WaterRipple, createRefractionMaterial, speedToRippleMultiplier } from "@/lib/waterShader";

function createHeadingTexture(
  width: number,
  height: number,
  config: CanvasConfig
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = config.headingTextColor;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const fontSize = Math.min(width, height) * config.headingFontSizeScale;
  ctx.font = `${config.headingFontWeight} ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(config.headingText, width / 2, height / 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createGradientTexture(
  width: number,
  height: number,
  config: CanvasConfig
): THREE.CanvasTexture {
  const [center, mid, outer] = config.fallbackGradientStops;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(
    width / 2, height / 2, 0,
    width / 2, height / 2, Math.max(width, height) * 0.7
  );
  gradient.addColorStop(0, center);
  gradient.addColorStop(0.5, mid);
  gradient.addColorStop(1, outer);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

interface WaterCanvasProps {
  /** Section id; canvas look is driven by SECTION_CANVAS_CONFIGS in @/config/sections.config */
  sectionId: SectionId;
  /** Override default background image for this section (optional). */
  backgroundImage?: string;
}

export default function WaterCanvas({ sectionId, backgroundImage }: WaterCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const config = getCanvasConfigForSection(sectionId);
    let paused = false;
    let renderer: THREE.WebGLRenderer | null = null;
    let ripple: WaterRipple | null = null;
    let headingTexture: THREE.CanvasTexture | null = null;
    let backgroundTexture: THREE.Texture | null = null;
    let rtBg: THREE.WebGLRenderTarget | null = null;
    let bgScene: THREE.Scene | null = null;
    let compositeScene: THREE.Scene | null = null;
    let camera: THREE.OrthographicCamera | null = null;
    let refractionMaterial: THREE.ShaderMaterial | null = null;
    let rafId: number = 0;

    const startEffect = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;
      if (renderer) return;

      const dpr = Math.min(window.devicePixelRatio, 2);
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      renderer.setSize(w, h);
      renderer.setPixelRatio(dpr);
      renderer.setClearColor(config.backgroundColor, 1);
      renderer.domElement.style.display = "block";
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.style.pointerEvents = "auto";
      container.appendChild(renderer.domElement);

      ripple = new WaterRipple(renderer, w, h);

      headingTexture = createHeadingTexture(w, h, config);
      backgroundTexture = createGradientTexture(w, h, config);
      rtBg = new THREE.WebGLRenderTarget(w, h, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
      });

      camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

      const bgMat = new THREE.MeshBasicMaterial({
        map: backgroundTexture,
        depthTest: false,
        depthWrite: false,
      });
      const bgQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat);
      const headingMat = new THREE.MeshBasicMaterial({
        map: headingTexture,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      });
      const headingQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), headingMat);
      bgScene = new THREE.Scene();
      bgScene.add(bgQuad);
      bgScene.add(headingQuad);

      refractionMaterial = createRefractionMaterial(
        ripple.getSimulationTexture(),
        rtBg.texture,
        new THREE.Vector2(w, h)
      );
      const compositeQuad = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        refractionMaterial
      );
      compositeScene = new THREE.Scene();
      compositeScene.add(compositeQuad);

      const bgImageUrl = backgroundImage ?? config.defaultBackgroundImage;
      if (bgImageUrl) {
        new THREE.TextureLoader().load(
          bgImageUrl,
          (tex: THREE.Texture) => {
            tex.minFilter = THREE.LinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.wrapS = THREE.ClampToEdgeWrapping;
            tex.wrapT = THREE.ClampToEdgeWrapping;
            if (backgroundTexture?.dispose) backgroundTexture.dispose();
            backgroundTexture = tex;
            const mat = bgScene?.children[0] as THREE.Mesh;
            if (mat?.material && "map" in mat.material) (mat.material as unknown as THREE.MeshBasicMaterial).map = tex;
          },
          undefined,
          () => {
            if (!bgImageUrl) return;
            backgroundTexture?.dispose();
            backgroundTexture = createGradientTexture(container.clientWidth, container.clientHeight, config);
            const mat = bgScene?.children[0] as THREE.Mesh;
            if (mat?.material && "map" in mat.material) (mat.material as unknown as THREE.MeshBasicMaterial).map = backgroundTexture;
          }
        );
      }
    };

    function animate() {
      rafId = requestAnimationFrame(animate);
      if (paused) return;
      if (!ripple || !renderer || !rtBg || !bgScene || !compositeScene || !camera || !refractionMaterial || !headingTexture || !backgroundTexture) return;

      renderer.setClearColor(config.backgroundColor, 1);

      renderer.setRenderTarget(rtBg);
      renderer.render(bgScene, camera);

      ripple.update(null);

      refractionMaterial.uniforms.uRipple.value = ripple.getSimulationTexture();
      refractionMaterial.uniforms.uBackground.value = rtBg.texture;

      renderer.setRenderTarget(null);
      renderer.render(compositeScene, camera);
    }
    animate();

    let lastX = 0;
    let lastY = 0;
    let lastT = 0;
    let hasLast = false;

    const onPointerMove = (e: PointerEvent) => {
      if (!ripple) return;
      const rect = container.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const inside = x >= 0 && x <= rect.width && y >= 0 && y <= rect.height;
      if (inside) {
        const now = performance.now();
        const dt = hasLast ? Math.min(now - lastT, 200) : 0;
        const speed = dt > 0 ? Math.sqrt((x - lastX) ** 2 + (y - lastY) ** 2) / dt : 0;
        const mult = speedToRippleMultiplier(speed);
        ripple.setMouse(x, y, true, mult);
        lastX = x;
        lastY = y;
        lastT = now;
        hasLast = true;
      } else {
        ripple.setMouse(0, 0, false);
      }
    };
    const onPointerDown = () => {
      // Ripples are hover-only; no ripple on click
    };
    const onPointerUp = () => ripple?.setMouse(0, 0, false);
    const onPointerLeave = () => ripple?.setMouse(0, 0, false);

    const onResize = () => {
      if (!containerRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      if (w <= 0 || h <= 0) return;
      if (!renderer || !ripple) {
        startEffect();
        return;
      }
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      ripple.setSize(w, h);
      headingTexture?.dispose();
      headingTexture = createHeadingTexture(w, h, config);
      const hasImageUrl = backgroundImage ?? config.defaultBackgroundImage;
      if (!hasImageUrl) {
        backgroundTexture?.dispose();
        backgroundTexture = createGradientTexture(w, h, config);
      }
      rtBg?.setSize(w, h);
      if (bgScene) {
        const bgMat = (bgScene.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
        bgMat.map = backgroundTexture;
        const headMat = (bgScene.children[1] as THREE.Mesh).material as THREE.MeshBasicMaterial;
        headMat.map = headingTexture;
      }
      if (refractionMaterial) {
        refractionMaterial.uniforms.uBackground.value = rtBg!.texture;
        refractionMaterial.uniforms.uResolution.value.set(w, h);
      }
    };

    startEffect();
    container.addEventListener("pointermove", onPointerMove);
    container.addEventListener("pointerdown", onPointerDown);
    container.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("resize", onResize);

    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) paused = entry.intersectionRatio < 0.01;
      },
      { threshold: [0, 0.01, 1] }
    );
    intersectionObserver.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerdown", onPointerDown);
      container.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("resize", onResize);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      ripple?.dispose();
      headingTexture?.dispose();
      backgroundTexture?.dispose();
      rtBg?.dispose();
      refractionMaterial?.dispose();
      renderer?.dispose();
      if (renderer && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [sectionId, backgroundImage]);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 w-full h-full min-h-full"
      aria-hidden
    />
  );
}
