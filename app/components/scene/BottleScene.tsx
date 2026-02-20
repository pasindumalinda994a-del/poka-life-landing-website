"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  BOTTLE_MODEL_PATH,
  BOTTLE_SCALE,
  BOTTLE_CAMERA_Z,
  BOTTLE_Y_START,
  BOTTLE_Y_END,
} from "@/config/constants";
import { WaterRipple, createRefractionMaterial, speedToRippleMultiplier } from "@/lib/waterShader";

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export interface BottleSceneProps {
  scrollProgressRef: React.MutableRefObject<number>;
}

export default function BottleScene({ scrollProgressRef }: BottleSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rotationYRef = useRef(0);
  const rotationXRef = useRef(0);
  const targetRotationYRef = useRef(0);
  const targetRotationXRef = useRef(0);
  const dragRef = useRef({
    isDragging: false,
    startX: 0,
    startY: 0,
    startRotationY: 0,
    startRotationX: 0,
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w <= 0 || h <= 0) return;

    const dpr = Math.min(window.devicePixelRatio, 2);
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      premultipliedAlpha: false,
    });
    renderer.setSize(w, h);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.pointerEvents = "auto";
    container.appendChild(renderer.domElement);

    const bottleRT = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
    });

    const bottleScene = new THREE.Scene();
    bottleScene.background = null;
    const camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 10);
    camera.position.set(0, 0, BOTTLE_CAMERA_Z);
    camera.lookAt(0, 0, 0);

    const ambient = new THREE.AmbientLight(0xffffff, 0.4);
    bottleScene.add(ambient);
    const dir1 = new THREE.DirectionalLight(0xffffff, 1.2);
    dir1.position.set(3, 2, 5);
    bottleScene.add(dir1);
    const dir2 = new THREE.DirectionalLight(0xffffff, 0.6);
    dir2.position.set(-2, 1, 3);
    bottleScene.add(dir2);
    const point = new THREE.PointLight(0xfff8e7, 0.5);
    point.position.set(0, -1, -2);
    bottleScene.add(point);

    const bottleGroup = new THREE.Group();
    bottleGroup.scale.setScalar(BOTTLE_SCALE);
    bottleScene.add(bottleGroup);

    const loader = new GLTFLoader();
    let bottleLoaded = false;
    loader.load(
      BOTTLE_MODEL_PATH,
      (gltf) => {
        bottleGroup.add(gltf.scene);
        bottleLoaded = true;
      },
      undefined,
      () => {}
    );

    const ripple = new WaterRipple(renderer, w, h);
    const resolution = new THREE.Vector2(w, h);
    const refractionMaterial = createRefractionMaterial(
      ripple.getSimulationTexture(),
      bottleRT.texture,
      resolution
    );
    const compositeScene = new THREE.Scene();
    const orthoCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), refractionMaterial);
    compositeScene.add(quad);

    let rafId = 0;
    let lastTime = performance.now();
    const ROTATION_SMOOTH_FACTOR = 8;

    function animate() {
      rafId = requestAnimationFrame(animate);

      if (!bottleLoaded || !bottleGroup.children.length) {
        renderer.setRenderTarget(null);
        renderer.setClearColor(0x000000, 0);
        renderer.clear(true, true, false);
        return;
      }

      const now = performance.now();
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      const smoothT = 1 - Math.exp(-ROTATION_SMOOTH_FACTOR * dt);
      rotationXRef.current = lerp(
        rotationXRef.current,
        targetRotationXRef.current,
        smoothT
      );
      rotationYRef.current = lerp(
        rotationYRef.current,
        targetRotationYRef.current,
        smoothT
      );

      const progress = scrollProgressRef.current;
      bottleGroup.position.y = lerp(BOTTLE_Y_START, BOTTLE_Y_END, progress);
      bottleGroup.rotation.x = rotationXRef.current;
      bottleGroup.rotation.y = rotationYRef.current;

      renderer.setRenderTarget(bottleRT);
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, true, false);
      renderer.render(bottleScene, camera);

      ripple.update(null);
      refractionMaterial.uniforms.uRipple.value = ripple.getSimulationTexture();
      refractionMaterial.uniforms.uBackground.value = bottleRT.texture;

      renderer.setRenderTarget(null);
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, true, false);
      renderer.render(compositeScene, orthoCamera);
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

      if (dragRef.current.isDragging) {
        const deltaX = (e.clientX - dragRef.current.startX) * 0.010;
        targetRotationYRef.current = dragRef.current.startRotationY + deltaX;
        const deltaY = (e.clientY - dragRef.current.startY) * 0.0015;
        const rawX = dragRef.current.startRotationX + deltaY;
        targetRotationXRef.current = Math.max(-0.35, Math.min(0.35, rawX));
        ripple.setMouse(x, y, false);
      } else {
        if (inside) {
          const now = performance.now();
          const dt = hasLast ? Math.min(now - lastT, 200) : 0;
          const speed =
            dt > 0
              ? Math.sqrt((x - lastX) ** 2 + (y - lastY) ** 2) / dt
              : 0;
          const mult = speedToRippleMultiplier(speed);
          ripple.setMouse(x, y, true, mult);
          lastX = x;
          lastY = y;
          lastT = now;
          hasLast = true;
        } else {
          ripple.setMouse(x, y, false);
        }
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      dragRef.current = {
        isDragging: true,
        startX: e.clientX,
        startY: e.clientY,
        startRotationY: targetRotationYRef.current,
        startRotationX: targetRotationXRef.current,
      };
    };
    const onPointerUp = () => {
      dragRef.current.isDragging = false;
      ripple?.setMouse(0, 0, false);
    };
    const onPointerLeave = () => {
      dragRef.current.isDragging = false;
      ripple?.setMouse(0, 0, false);
    };

    const onResize = () => {
      if (!containerRef.current) return;
      const nw = containerRef.current.clientWidth;
      const nh = containerRef.current.clientHeight;
      if (nw <= 0 || nh <= 0) return;
      renderer.setSize(nw, nh);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      bottleRT.setSize(nw, nh);
      ripple.setSize(nw, nh);
      resolution.set(nw, nh);
      refractionMaterial.uniforms.uResolution.value.copy(resolution);
    };

    container.addEventListener("pointermove", onPointerMove);
    container.addEventListener("pointerdown", onPointerDown);
    container.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("resize", onResize);
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerdown", onPointerDown);
      container.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("resize", onResize);
      resizeObserver.disconnect();
      ripple.dispose();
      bottleRT.dispose();
      refractionMaterial.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 w-full h-full bg-transparent pointer-events-auto"
      aria-hidden
    />
  );
}
