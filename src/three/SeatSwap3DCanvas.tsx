import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  afterDraw,
  createCoachNumberPlateTexture,
  createConfiguredRenderer,
  detectSoftwareGl,
  disposeSceneResources,
  setupStudioEnvironment,
} from './glHelpers';

interface SeatSwap3DCanvasProps {
  passengerAName: string;
  berthALabel: string;
  passengerBName: string;
  berthBLabel: string;
  swapApproved: boolean;
}

export function SeatSwap3DCanvas({
  passengerAName,
  berthALabel,
  passengerBName,
  berthBLabel,
  swapApproved,
}: SeatSwap3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const approvedRef = useRef(swapApproved);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    approvedRef.current = swapApproved;
  }, [swapApproved]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      const isSoftwareGl = detectSoftwareGl();
      renderer = createConfiguredRenderer(container, isSoftwareGl);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#0f295c');
      scene.fog = new THREE.Fog('#0f295c', 16, 40);
      const envTex = setupStudioEnvironment(renderer, scene);

      const camera = new THREE.PerspectiveCamera(
        42,
        Math.max(container.clientWidth, 300) / Math.max(container.clientHeight, 220),
        0.1,
        100,
      );
      camera.position.set(0, 4.4, 8.6);
      camera.lookAt(0, 1.0, 0);

      const hemi = new THREE.HemisphereLight('#bae6fd', '#1e293b', 0.95);
      scene.add(hemi);
      const key = new THREE.DirectionalLight('#fff7ed', 2.0);
      key.position.set(6, 10, 8);
      scene.add(key);

      // Cabin floor
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(10, 0.2, 5),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.75 }),
      );
      floor.position.y = -0.1;
      scene.add(floor);

      // Two highlighted berths (Left = A, Right = B)
      const createBerthUnit = (x: number, label: string, colorHex: string) => {
        const g = new THREE.Group();
        g.position.set(x, 0, 0);
        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(2.6, 0.22, 1.6),
          new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.4, metalness: 0.65 }),
        );
        frame.position.y = 0.55;
        const cushion = new THREE.Mesh(
          new THREE.BoxGeometry(2.45, 0.2, 1.48),
          new THREE.MeshStandardMaterial({
            color: colorHex,
            emissive: colorHex,
            emissiveIntensity: 0.25,
            roughness: 0.35,
          }),
        );
        cushion.position.y = 0.76;

        const plate = new THREE.Mesh(
          new THREE.PlaneGeometry(1.8, 0.6),
          new THREE.MeshBasicMaterial({ map: createCoachNumberPlateTexture(label, colorHex), side: THREE.DoubleSide }),
        );
        plate.position.set(0, 0.35, 0.85);
        g.add(frame, cushion, plate);
        return g;
      };

      scene.add(createBerthUnit(-2.7, berthALabel, '#0ea5e9'));
      scene.add(createBerthUnit(2.7, berthBLabel, '#10b981'));

      // Stylized 3D Passenger Indicators (Composite 3-part figures)
      const createPassengerToken = (colorHex: string) => {
        const g = new THREE.Group();
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.48, 0.18, 16),
          new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.25, metalness: 0.7 }),
        );
        base.position.y = 0.95;
        const torso = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.36, 0.72, 16),
          new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.2 }),
        );
        torso.position.y = 1.4;
        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 16, 16),
          new THREE.MeshStandardMaterial({ color: '#fed7aa', roughness: 0.5 }),
        );
        head.position.y = 1.98;
        g.add(base, torso, head);
        return g;
      };

      const tokenA = createPassengerToken('#f97316');
      tokenA.position.set(-2.7, 0, 0);
      const tokenB = createPassengerToken('#10b981');
      tokenB.position.set(2.7, 0, 0);
      scene.add(tokenA, tokenB);

      // Exchange Arc Curve + Moving Arrow Beads
      const arcTop = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-2.7, 2.35, 0),
        new THREE.Vector3(0, 3.45, -0.7),
        new THREE.Vector3(2.7, 2.35, 0),
      ]);
      const arcBot = new THREE.CatmullRomCurve3([
        new THREE.Vector3(2.7, 2.35, 0),
        new THREE.Vector3(0, 3.45, 0.7),
        new THREE.Vector3(-2.7, 2.35, 0),
      ]);

      const tubeMatA = new THREE.MeshStandardMaterial({ color: '#f97316', emissive: '#f97316', emissiveIntensity: 0.8 });
      const tubeMatB = new THREE.MeshStandardMaterial({ color: '#10b981', emissive: '#10b981', emissiveIntensity: 0.8 });
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(arcTop, 28, 0.045, 8, false), tubeMatA));
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(arcBot, 28, 0.045, 8, false), tubeMatB));

      const arrowBeadA = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), tubeMatA);
      const arrowBeadB = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), tubeMatB);
      scene.add(arrowBeadA, arrowBeadB);

      let frameId = 0;
      let timerId = 0;
      let disposed = false;
      let swapProgress = approvedRef.current ? 1 : 0;
      let elapsed = 0;
      let lastT = performance.now();

      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min((now - lastT) / 1000, 0.1);
        lastT = now;
        elapsed += dt;

        const targetProg = approvedRef.current ? 1 : 0;
        swapProgress += (targetProg - swapProgress) * (1 - Math.exp(-3.2 * dt));

        // Smooth curved swap trajectory
        const ax = THREE.MathUtils.lerp(-2.7, 2.7, swapProgress);
        const bx = THREE.MathUtils.lerp(2.7, -2.7, swapProgress);
        const arcLift = Math.sin(swapProgress * Math.PI) * 1.1;

        tokenA.position.set(ax, arcLift, -Math.sin(swapProgress * Math.PI) * 0.85);
        tokenB.position.set(bx, arcLift, Math.sin(swapProgress * Math.PI) * 0.85);
        tokenA.rotation.y = elapsed * 0.6;
        tokenB.rotation.y = -elapsed * 0.6;

        const u = (elapsed * 0.45) % 1;
        arcTop.getPointAt(u, arrowBeadA.position);
        arcBot.getPointAt(u, arrowBeadB.position);

        renderer.render(scene, camera);

        if (isSoftwareGl) {
          afterDraw(renderer, tick, (id) => {
            timerId = id;
          });
        } else {
          frameId = requestAnimationFrame(tick);
        }
      };

      const onResize = () => {
        if (!container) return;
        const w = Math.max(container.clientWidth, 300);
        const h = Math.max(container.clientHeight, 220);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', onResize);

      if (!isSoftwareGl) renderer.compile(scene, camera);
      tick();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(timerId);
        window.removeEventListener('resize', onResize);
        disposeSceneResources(scene, envTex);
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    } catch {
      setWebglError(true);
    }
  }, [berthALabel, berthBLabel]);

  if (webglError) {
    return (
      <div className="w-full h-64 bg-slate-900 text-white rounded-xl flex items-center justify-center">
        <span>3D Seat Swap Preview ({passengerAName} ↔ {passengerBName})</span>
      </div>
    );
  }

  return (
    <div className="relative w-full h-72 rounded-xl overflow-hidden border border-blue-900/40 bg-[#0f295c]">
      <div ref={mountRef} className="w-full h-full" data-testid="seat-swap-3d-canvas" />
      <div className="absolute top-3 left-3 px-3 py-1.5 rounded-lg bg-slate-900/90 text-xs text-white font-medium">
        <span className="text-orange-400">{passengerAName}</span> ({berthALabel}) ↔{' '}
        <span className="text-emerald-400">{passengerBName}</span> ({berthBLabel})
      </div>
      <div className="absolute bottom-3 right-3 px-3 py-1 rounded-lg bg-slate-900/90 text-xs font-semibold text-white">
        {swapApproved ? 'Mutual Swap Completed' : 'Awaiting Mutual Consent'}
      </div>
    </div>
  );
}
