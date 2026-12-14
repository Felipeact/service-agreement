"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type * as Three from "three";

/** What the assistant is doing, as the halo shows it. */
export type HaloState = "idle" | "listening" | "thinking" | "speaking";

type Props = {
  state: HaloState;
  /** The technician's live microphone level, 0 to 1, while listening; `null` plays a believable level for the state. */
  level?: RefObject<number | null>;
  /** For the screen reader: what the picture shows. */
  label: string;
  className?: string;
};

/** How loud each state looks when no microphone drives it: a talking rhythm, never a flat loop. */
export function simulatedLevel(state: HaloState, t: number): number {
  const talk = Math.abs(Math.sin(t * 3.1) * Math.sin(t * 1.27 + 0.6)) * (0.6 + 0.4 * Math.sin(t * 0.43));
  if (state === "listening") return 0.18 + 0.55 * talk;
  if (state === "speaking") return 0.35 + 0.6 * Math.abs(Math.sin(t * 5.3) * Math.sin(t * 2.1 + 1.1));
  if (state === "thinking") return 0.12;
  return 0.04;
}

/** Ashima Arts 3D simplex noise (MIT). */
const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

/** Points on a sphere, spread evenly (a Fibonacci sphere), with a random seed each for size and wobble. Fewer for a small halo. */
function haloGeometry(THREE: typeof Three, count: number) {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let index = 0; index < count; index += 1) {
    const y = 1 - (index / (count - 1)) * 2;
    const radius = Math.sqrt(1 - y * y);
    const theta = golden * index;
    positions.set([Math.cos(theta) * radius, y, Math.sin(theta) * radius], index * 3);
    seeds[index] = Math.random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  return geometry;
}

/**
 * Pacts' live picture (concept C, chosen 2026-12-14): a halo of glowing points, drawn with three.js, that breathes with the voice and
 * draws in tight, turning, while Pacts thinks. It eases toward the state and level every frame so nothing jumps; it stops drawing off
 * screen and in a hidden tab, slows right down for reduced motion, and falls back to a still gradient orb without WebGL. three.js is
 * loaded only when this mounts.
 */
export function AssistantHalo({ state, level, label, className = "" }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const stateRef = useRef(state);
  const [isFallback, setIsFallback] = useState(false);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let isCancelled = false;
    let cleanup = () => {};

    void import("three")
      .then((THREE) => {
        if (isCancelled || !host.current) return;
        let renderer: Three.WebGLRenderer;
        try {
          renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
        } catch {
          setIsFallback(true);
          return;
        }
        renderer.setClearColor(0x000000, 0);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.domElement.className = "block size-full";
        renderer.domElement.setAttribute("aria-hidden", "true");
        element.appendChild(renderer.domElement);

        const box = element.getBoundingClientRect();
        const geometry = haloGeometry(THREE, Math.min(box.width, box.height) < 96 ? 700 : 2600);
        const uniforms = { uTime: { value: 0 }, uLevel: { value: 0 }, uThink: { value: 0 }, uScale: { value: 1 } };
        const material = new THREE.ShaderMaterial({
          uniforms,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          vertexShader: /* glsl */ `
            uniform float uTime; uniform float uLevel; uniform float uThink; uniform float uScale;
            attribute float aSeed; varying float vGlow; varying float vSide;
            ${NOISE}
            void main(){
              float n = snoise(position * 1.6 + vec3(uTime * 0.35));
              float radius = mix(1.0, 0.62, uThink) + n * (0.06 + uLevel * 0.32) + aSeed * 0.04;
              vec3 p = normalize(position) * radius;
              vec4 view = modelViewMatrix * vec4(p, 1.0);
              vGlow = 0.45 + 0.55 * smoothstep(-0.2, 0.6, n) + uLevel * 0.3;
              vSide = position.x * 0.5 + 0.5;
              gl_PointSize = (2.2 + aSeed * 2.4 + uLevel * 2.0) * uScale * (3.2 / -view.z);
              gl_Position = projectionMatrix * view;
            }`,
          fragmentShader: /* glsl */ `
            varying float vGlow; varying float vSide;
            void main(){
              float d = length(gl_PointCoord - 0.5);
              if (d > 0.5) discard;
              vec3 color = mix(vec3(0.15, 0.39, 0.92), vec3(0.13, 0.83, 0.93), vSide);
              color = mix(color, vec3(0.55, 0.36, 0.97), 0.25 * (1.0 - vSide));
              gl_FragColor = vec4(color * vGlow, smoothstep(0.5, 0.0, d) * 0.85);
            }`,
        });
        const points = new THREE.Points(geometry, material);
        const scene = new THREE.Scene();
        scene.add(points);
        const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 20);
        camera.position.z = 4.4;
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        const resize = () => {
          const { width, height } = element.getBoundingClientRect();
          if (width === 0 || height === 0) return;
          renderer.setSize(width, height, false);
          camera.aspect = width / height;
          camera.updateProjectionMatrix();
          uniforms.uScale.value = Math.max(0.45, Math.min(width, height) / 260);
        };
        const resized = new ResizeObserver(resize);
        resized.observe(element);
        resize();

        let isVisible = true;
        const seen = new IntersectionObserver(([entry]) => { isVisible = Boolean(entry?.isIntersecting); });
        seen.observe(element);

        let frame = 0;
        let last = performance.now();
        let clock = 0;
        let shown = 0;
        let think = 0;
        const draw = (now: number) => {
          frame = requestAnimationFrame(draw);
          if (!isVisible || document.hidden) {
            last = now;
            return;
          }
          const delta = Math.min((now - last) / 1000, 0.05);
          last = now;
          const current = stateRef.current;
          clock += delta * (reduceMotion ? 0.2 : 1) * (current === "thinking" ? 1.8 : 1);
          const heard = level?.current;
          const target = heard === null || heard === undefined ? simulatedLevel(current, clock) : Math.min(1, heard);
          shown += (target * (reduceMotion ? 0.4 : 1) - shown) * Math.min(1, delta * 9);
          think += ((current === "thinking" ? 1 : 0) - think) * Math.min(1, delta * 4);
          uniforms.uTime.value = clock;
          uniforms.uLevel.value = shown;
          uniforms.uThink.value = think;
          points.rotation.y += delta * (0.15 + think * 1.4) * (reduceMotion ? 0.2 : 1);
          points.rotation.x = Math.sin(clock * 0.3) * 0.2;
          renderer.render(scene, camera);
        };
        frame = requestAnimationFrame(draw);

        cleanup = () => {
          cancelAnimationFrame(frame);
          resized.disconnect();
          seen.disconnect();
          geometry.dispose();
          material.dispose();
          renderer.dispose();
          renderer.domElement.remove();
        };
      })
      .catch(() => setIsFallback(true));

    return () => {
      isCancelled = true;
      cleanup();
    };
  }, [level]);

  return (
    <div ref={host} role="img" aria-label={label} className={`relative shrink-0 ${className}`}>
      {isFallback && <div className="absolute inset-[18%] rounded-full bg-[radial-gradient(circle_at_34%_26%,var(--color-action-glow),var(--color-action)_55%,var(--color-action-press))] shadow-[0_0_40px_rgba(37,99,235,.35)]" />}
    </div>
  );
}
