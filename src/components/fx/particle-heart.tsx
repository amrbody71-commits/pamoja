"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { beatPhase, pulse } from "@/lib/beat";
import { cn } from "@/lib/utils";

// An anatomical heart drawn as glowing particles. Arteries red, veins blue, and light
// pulses travel along the vessels like blood. Beats at `bpm`; grey and still when `alive` is false.

type Kind = 0 | 1 | 2; // 0 muscle, 1 artery, 2 vein

const RED = new THREE.Color("#d9243f");
const RED_HOT = new THREE.Color("#ff6f80");
const ARTERY = new THREE.Color("#ff3d55");
const VEIN = new THREE.Color("#6f7dff");

function rand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildHeart(scale: number) {
  const r = rand(7);
  const pos: number[] = [];
  const col: number[] = [];
  const flow: number[] = [];
  const kind: number[] = [];
  const seed: number[] = [];

  const push = (p: THREE.Vector3, c: THREE.Color, k: Kind, f: number) => {
    pos.push(p.x, p.y, p.z);
    col.push(c.r, c.g, c.b);
    kind.push(k);
    flow.push(f);
    seed.push(r());
  };

  // Ventricles: an egg-cone from the base (top) to the apex, pointing down, left and forward.
  const base = new THREE.Vector3(0.05, 0.55, 0);
  const apex = new THREE.Vector3(-0.38, -1.05, 0.28);
  const axis = apex.clone().sub(base);
  const len = axis.length();
  axis.normalize();
  const e1 = new THREE.Vector3().crossVectors(axis, new THREE.Vector3(0, 0, 1)).normalize();
  const e2 = new THREE.Vector3().crossVectors(axis, e1).normalize();
  const radius = (u: number, th: number) => {
    let rr = 0.8 * Math.pow(Math.sin(Math.PI * (0.15 + 0.85 * u)), 0.55) * (1 - 0.42 * Math.pow(u, 1.6));
    rr *= 1 + 0.06 * Math.sin(2 * th + 1.3) + 0.04 * Math.sin(5 * th + u * 6);
    const d = Math.atan2(Math.sin(th - 0.6), Math.cos(th - 0.6));
    rr *= 1 - 0.11 * Math.exp(-(d * d) / 0.03) * Math.pow(1 - u, 0.3);
    return rr;
  };
  const bodyPoint = (u: number, th: number, depth = 1) =>
    base
      .clone()
      .addScaledVector(axis, u * len)
      .addScaledVector(e1, Math.cos(th) * radius(u, th) * depth)
      .addScaledVector(e2, Math.sin(th) * radius(u, th) * depth);

  const nBody = Math.round(9000 * scale);
  for (let i = 0; i < nBody; i++) {
    const u = Math.pow(r(), 0.9);
    const th = r() * Math.PI * 2;
    const shell = r() < 0.8;
    const depth = shell ? 0.97 + r() * 0.05 : Math.cbrt(r()) * 0.9;
    const c = RED.clone().lerp(RED_HOT, r() * 0.5 + (shell ? 0.1 : 0));
    push(bodyPoint(u, th, depth), c, 0, 0);
  }

  // Atria: two softer lobes above the ventricles.
  const lobes: [THREE.Vector3, number, THREE.Color][] = [
    [new THREE.Vector3(0.58, 0.66, 0.05), 0.36, RED.clone().lerp(VEIN, 0.35)],
    [new THREE.Vector3(-0.28, 0.72, -0.32), 0.32, RED.clone()],
  ];
  for (const [c0, rad, colr] of lobes) {
    const n = Math.round(1100 * scale);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize();
      const d = r() < 0.8 ? 1 : Math.cbrt(r());
      push(c0.clone().addScaledVector(v, rad * d * (1 + 0.08 * Math.sin(v.x * 7))), colr.clone().lerp(RED_HOT, r() * 0.3), 0, 0);
    }
  }

  // Great vessels as tubes. `flow` runs 0..1 away from the heart so pulses travel outwards.
  const tube = (pts: number[][], rad: number, k: Kind, count: number) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const n = Math.round(count * scale);
    for (let i = 0; i < n; i++) {
      const t = r();
      const c0 = curve.getPoint(t);
      const tan = curve.getTangent(t);
      const nrm = new THREE.Vector3().crossVectors(tan, Math.abs(tan.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize();
      const bin = new THREE.Vector3().crossVectors(tan, nrm).normalize();
      const phi = r() * Math.PI * 2;
      const rr = rad * (r() < 0.85 ? 0.92 + r() * 0.1 : r());
      const p = c0.addScaledVector(nrm, Math.cos(phi) * rr).addScaledVector(bin, Math.sin(phi) * rr);
      push(p, (k === 2 ? VEIN : ARTERY).clone().lerp(new THREE.Color("#ffffff"), r() * 0.12), k, t);
    }
  };
  tube([[0, 0.6, 0.05], [0.08, 1.15, 0.08], [0.05, 1.55, 0], [-0.3, 1.7, -0.12], [-0.56, 1.46, -0.3], [-0.62, 0.85, -0.42]], 0.17, 1, 2200);
  tube([[0.02, 1.6, 0], [0.12, 2.0, 0]], 0.07, 1, 260);
  tube([[-0.16, 1.68, -0.05], [-0.16, 2.05, -0.05]], 0.055, 1, 200);
  tube([[-0.36, 1.64, -0.15], [-0.47, 2.0, -0.15]], 0.055, 1, 200);
  tube([[0.26, 0.55, 0.36], [0.16, 1.0, 0.46], [-0.15, 1.26, 0.36], [-0.48, 1.3, 0.2]], 0.13, 2, 1000);
  tube([[0.16, 1.0, 0.46], [0.46, 1.2, 0.3], [0.78, 1.25, 0.1]], 0.1, 2, 420);
  tube([[0.62, 0.86, 0], [0.63, 1.3, -0.02], [0.6, 1.78, -0.05]], 0.11, 2, 560);

  // Coronary arteries on the surface: down the front groove, and round the base.
  const lad: number[][] = [];
  for (let u = 0.05; u <= 0.95; u += 0.1) {
    const p = bodyPoint(u, 0.6, 1.04);
    lad.push([p.x, p.y, p.z]);
  }
  tube(lad, 0.028, 1, 420);
  const rca: number[][] = [];
  for (let th = 0.6; th <= 3.6; th += 0.4) {
    const p = bodyPoint(0.1, th, 1.05);
    rca.push([p.x, p.y, p.z]);
  }
  tube(rca, 0.026, 1, 300);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("aColor", new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute("aFlow", new THREE.Float32BufferAttribute(flow, 1));
  geo.setAttribute("aKind", new THREE.Float32BufferAttribute(kind, 1));
  geo.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 1));
  geo.computeBoundingSphere();
  return geo;
}

const vertex = /* glsl */ `
uniform float uTime;
uniform float uBeat;
uniform float uSize;
uniform float uAlive;
attribute vec3 aColor;
attribute float aFlow;
attribute float aKind;
attribute float aSeed;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec3 p = position;
  float isMuscle = 1.0 - step(0.5, aKind);
  // the muscle swells on each beat; vessels swell less
  p *= 1.0 + uBeat * uAlive * mix(0.035, 0.075, isMuscle);
  // a slow shimmer so the cloud feels alive
  float a = uTime * 0.4 + aSeed * 6.2831;
  p += 0.012 * vec3(sin(a * 1.3), cos(a * 1.1), sin(a * 0.9));

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;

  // blood: bright bands that travel outwards along the vessels
  float band = 0.0;
  if (aKind > 0.5) {
    float f = fract(aFlow * 2.2 - uTime * 0.75);
    band = smoothstep(0.0, 0.12, f) * (1.0 - smoothstep(0.12, 0.32, f));
  }
  float hot = band * uAlive + uBeat * uAlive * isMuscle * 0.35;
  vec3 grey = vec3(0.55, 0.66, 0.62) * (0.6 + 0.4 * aSeed);
  vColor = mix(grey, mix(aColor, vec3(1.0, 0.93, 0.95), hot * 0.75), uAlive);
  vAlpha = mix(0.28, 0.62, isMuscle * 0.4 + 0.6) * (0.75 + 0.25 * uAlive) + band * 0.55 * uAlive;

  gl_PointSize = uSize * (0.55 + aSeed * 0.9) * (1.0 + hot * 0.9) / -mv.z;
}
`;

const fragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float soft = smoothstep(0.5, 0.05, d);
  gl_FragColor = vec4(vColor, soft * vAlpha);
}
`;

export function ParticleHeart({ bpm = 72, alive = true, density = 1, className, onBeat }: { bpm?: number; alive?: boolean; density?: number; className?: string; onBeat?: (v: number) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const state = useRef({ bpm, alive, onBeat });
  useEffect(() => {
    state.current = { bpm, alive, onBeat };
  });

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    el.appendChild(renderer.domElement);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.setAttribute("aria-hidden", "true");

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 0.2, 7.2);
    camera.lookAt(0, 0.2, 0);

    const geo = buildHeart(density);
    const material = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: { uTime: { value: 0 }, uBeat: { value: 0 }, uSize: { value: 20 }, uAlive: { value: state.current.alive ? 1 : 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, material);
    const group = new THREE.Group();
    group.add(points);
    group.position.y = -0.3;
    group.rotation.z = -0.12;
    scene.add(group);

    const resize = () => {
      const w = el.clientWidth || 1;
      const h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const fit = Math.max(1, 0.82 / camera.aspect);
      camera.position.z = 7.2 * fit;
      camera.updateProjectionMatrix();
      material.uniforms.uSize.value = Math.min(h, w * 1.1) * 0.062 * renderer.getPixelRatio() * fit;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);

    let raf = 0;
    let aliveMix = state.current.alive ? 1 : 0;
    const start = performance.now();
    let last = start;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!visible) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = (now - start) / 1000;
      const s = state.current;
      aliveMix += ((s.alive ? 1 : 0) - aliveMix) * Math.min(1, dt * 2.5);
      const b = reduced ? 0 : pulse(beatPhase(s.bpm, t));
      material.uniforms.uTime.value = reduced ? 0 : t;
      material.uniforms.uBeat.value = b;
      material.uniforms.uAlive.value = aliveMix;
      group.rotation.y = reduced ? 0.35 : 0.35 + Math.sin(t * 0.25) * 0.55;
      s.onBeat?.(b * aliveMix);
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      geo.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [density]);

  return <div ref={host} className={cn("relative", className)} />;
}
