import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Slider } from '../components/ui';
import { Intro } from './engines';
import type { Board3DSpec } from './specs';

/**
 * Procedural, schematic 3D board model: rotate by dragging, zoom with wheel/pinch,
 * explode layers with the slider, tap a part to identify it. Not CAD-accurate.
 */
export default function Board3D({ spec }: { spec: Board3DSpec }) {
  const host = useRef<HTMLDivElement>(null);
  const [explode, setExplode] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const explodeRef = useRef(0);
  explodeRef.current = explode;

  useEffect(() => {
    const el = host.current!;
    const width = el.clientWidth || 600;
    const height = Math.min(380, Math.round(width * 0.65));
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    el.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = 'none';

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 1, 2000);
    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const dl = new THREE.DirectionalLight(0xffffff, 0.9);
    dl.position.set(60, 120, 80);
    scene.add(dl);

    const group = new THREE.Group();
    scene.add(group);
    const { w, h, t = 1.6, color } = spec.board;
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(w, t, h), new THREE.MeshStandardMaterial({ color, roughness: 0.6 }));
    group.add(pcb);
    const meshes: { mesh: THREE.Mesh; baseY: number; layer: number; name: string }[] = [];
    for (const p of spec.parts) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.d, p.h), new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.5, metalness: 0.2 }));
      const baseY = (p.layer ?? 0) < 0 ? -t / 2 - p.d / 2 : t / 2 + p.d / 2;
      m.position.set(p.x - w / 2 + p.w / 2, baseY, p.y - h / 2 + p.h / 2);
      m.userData.name = p.desc ? `${p.name}: ${p.desc}` : p.name;
      group.add(m);
      meshes.push({ mesh: m, baseY, layer: p.layer ?? 0, name: p.name });
    }

    let theta = -0.6,
      phi = 0.9,
      radius = Math.max(w, h) * 1.7;
    const place = () => {
      camera.position.set(radius * Math.sin(phi) * Math.sin(theta), radius * Math.cos(phi), radius * Math.sin(phi) * Math.cos(theta));
      camera.lookAt(0, 0, 0);
    };
    place();

    const pointers = new Map<number, { x: number; y: number }>();
    let moved = 0;
    let pinch = 0;
    const onDown = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      renderer.domElement.setPointerCapture(e.pointerId);
      moved = 0;
    };
    const onMove = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const cur = { x: e.clientX, y: e.clientY };
      if (pointers.size === 1) {
        theta -= (cur.x - prev.x) * 0.01;
        phi = Math.min(Math.PI - 0.1, Math.max(0.1, phi - (cur.y - prev.y) * 0.01));
        moved += Math.abs(cur.x - prev.x) + Math.abs(cur.y - prev.y);
      }
      pointers.set(e.pointerId, cur);
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) radius = Math.min(800, Math.max(30, radius * (pinch / d)));
        pinch = d;
        moved = 99;
      }
      place();
    };
    const ray = new THREE.Raycaster();
    const onUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = 0;
      if (moved < 6) {
        const r = renderer.domElement.getBoundingClientRect();
        ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
        const hit = ray.intersectObjects(meshes.map((m) => m.mesh))[0];
        meshes.forEach((m) => ((m.mesh.material as THREE.MeshStandardMaterial).emissive = new THREE.Color(0x000000)));
        if (hit) {
          (hit.object as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material.emissive = new THREE.Color(0x1d4ed8);
          setPicked(hit.object.userData.name);
        } else setPicked(null);
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      radius = Math.min(800, Math.max(30, radius * (1 + Math.sign(e.deltaY) * 0.08)));
      place();
    };
    const c = renderer.domElement;
    c.addEventListener('pointerdown', onDown);
    c.addEventListener('pointermove', onMove);
    c.addEventListener('pointerup', onUp);
    c.addEventListener('pointercancel', onUp);
    c.addEventListener('wheel', onWheel, { passive: false });

    let raf = 0;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const loop = () => {
      const ex = explodeRef.current;
      for (const m of meshes) {
        const dir = m.layer < 0 ? -1 : 1;
        const target = m.baseY + dir * ex * (8 + Math.abs(m.layer) * 10);
        m.mesh.position.y += reduce ? target - m.mesh.position.y : (target - m.mesh.position.y) * 0.15;
      }
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => {
      cancelAnimationFrame(raf);
      c.removeEventListener('wheel', onWheel);
      renderer.dispose();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
      el.removeChild(c);
    };
  }, [spec]);

  return (
    <div>
      <Intro text={spec.intro} />
      <div ref={host} className="w-full overflow-hidden rounded-lg bg-gradient-to-b from-neutral-100 to-neutral-200 dark:from-neutral-800 dark:to-neutral-900" aria-label={`3D model of ${spec.board.label}. Drag to rotate.`} role="img" />
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <Slider label="Explode layers" min={0} max={1} step={0.05} value={explode} onChange={setExplode} />
        <div className="text-sm" aria-live="polite">
          {picked ? <span className="font-medium">{picked}</span> : <span className="text-neutral-500">Tap a component to identify it. Drag to rotate, pinch or scroll to zoom.</span>}
        </div>
      </div>
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer">Component list</summary>
        <ul className="ml-4 list-disc">
          {spec.parts.map((p) => (
            <li key={p.name}>
              <strong>{p.name}</strong>
              {p.desc ? `: ${p.desc}` : ''}
            </li>
          ))}
        </ul>
      </details>
      <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">{spec.note ?? 'Schematic model for orientation; positions and sizes are approximate, not CAD data.'}</p>
    </div>
  );
}
