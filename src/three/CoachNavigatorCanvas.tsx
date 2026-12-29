import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { CoachBerthLayoutItem } from '../shared/types';
import { computeAisleWaypointsToBerth } from '../shared/seatSwapEngine';
import {
  afterDraw,
  createCoachNumberPlateTexture,
  createConfiguredRenderer,
  detectSoftwareGl,
  disposeSceneResources,
  setupStudioEnvironment,
} from './glHelpers';

interface CoachNavigatorCanvasProps {
  coachNumber: string;
  berths: CoachBerthLayoutItem[];
  selectedBerthNumber: number;
  onSelectBerth: (berth: CoachBerthLayoutItem) => void;
  cameraPreset: 'overview' | 'entrance' | 'focus';
}

export function CoachNavigatorCanvas({
  coachNumber,
  berths,
  selectedBerthNumber,
  onSelectBerth,
  cameraPreset,
}: CoachNavigatorCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onSelectBerthRef = useRef(onSelectBerth);
  const berthsRef = useRef(berths);
  const selectedRef = useRef(selectedBerthNumber);
  const presetRef = useRef(cameraPreset);

  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    onSelectBerthRef.current = onSelectBerth;
  }, [onSelectBerth]);

  useEffect(() => {
    berthsRef.current = berths;
  }, [berths]);

  useEffect(() => {
    selectedRef.current = selectedBerthNumber;
  }, [selectedBerthNumber]);

  useEffect(() => {
    presetRef.current = cameraPreset;
  }, [cameraPreset]);

  // Trigger scene visual sync via custom event on container
  const syncTriggerRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    syncTriggerRef.current?.();
  }, [coachNumber, berths, selectedBerthNumber, cameraPreset]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      const isSoftwareGl = detectSoftwareGl();
      renderer = createConfiguredRenderer(container, isSoftwareGl);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#0f172a');
      scene.fog = new THREE.Fog('#0f172a', 32, 72);

      const envTex = setupStudioEnvironment(renderer, scene);

      const camera = new THREE.PerspectiveCamera(
        46,
        Math.max(container.clientWidth, 320) / Math.max(container.clientHeight, 240),
        0.1,
        150,
      );
      camera.position.set(13, 10, 14);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.08;
      controls.minDistance = 4.5;
      controls.maxDistance = 36;
      controls.maxPolarAngle = Math.PI / 2 - 0.04;
      controls.target.set(0, 1.2, 0);

      // Lighting
      const hemi = new THREE.HemisphereLight('#bae6fd', '#334155', 0.9);
      scene.add(hemi);
      const key = new THREE.DirectionalLight('#fff7ed', 1.85);
      key.position.set(14, 20, 12);
      scene.add(key);
      const rim = new THREE.DirectionalLight('#38bdf8', 0.65);
      rim.position.set(-14, 10, -14);
      scene.add(rim);

      // Coach Shell Group (Cutaway Sleeper Coach)
      const coachGroup = new THREE.Group();
      scene.add(coachGroup);

      // Floor
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(4.4, 0.2, 32.8),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.78, metalness: 0.1 }),
      );
      floor.position.y = -0.1;
      coachGroup.add(floor);

      // Aisle Runner Strip
      const aisleStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.03, 31.6),
        new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.5, metalness: 0.2 }),
      );
      aisleStrip.position.set(0.5, 0.02, 0);
      coachGroup.add(aisleStrip);

      // Far Back Wall + Windows
      const backWall = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 3.0, 32.4),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.45, metalness: 0.3 }),
      );
      backWall.position.set(-2.12, 1.5, 0);
      coachGroup.add(backWall);

      const winGlassMat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        roughness: 0.15,
        metalness: 0.6,
        emissive: '#0284c7',
        emissiveIntensity: 0.25,
      });
      for (let bay = 0; bay < 9; bay++) {
        const bz = -12 + bay * 3.0;
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.88, 1.65), winGlassMat);
        win.position.set(-2.12, 1.72, bz);
        coachGroup.add(win);

        // Overhead luggage rack bar
        const rack = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 0.06, 2.5),
          new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.3, metalness: 0.8 }),
        );
        rack.position.set(-1.7, 2.42, bz);
        coachGroup.add(rack);
      }

      // Entrance & Exit Vestibule Doors
      const doorMat = new THREE.MeshStandardMaterial({
        color: '#10b981',
        emissive: '#059669',
        emissiveIntensity: 0.45,
        roughness: 0.3,
      });
      const exitMat = new THREE.MeshStandardMaterial({
        color: '#f97316',
        emissive: '#ea580c',
        emissiveIntensity: 0.35,
        roughness: 0.3,
      });
      const entryDoor = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.35, 0.18), doorMat);
      entryDoor.position.set(0.5, 1.18, -16.15);
      const exitDoor = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.35, 0.18), exitMat);
      exitDoor.position.set(0.5, 1.18, 16.15);
      coachGroup.add(entryDoor, exitDoor);

      // Entrance & Exit labels
      const entryPlate = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 0.55),
        new THREE.MeshBasicMaterial({ map: createCoachNumberPlateTexture('ENTRY', '#10b981'), side: THREE.DoubleSide }),
      );
      entryPlate.position.set(0.5, 2.65, -16.0);
      const exitPlate = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 0.55),
        new THREE.MeshBasicMaterial({ map: createCoachNumberPlateTexture('EXIT', '#f97316'), side: THREE.DoubleSide }),
      );
      exitPlate.position.set(0.5, 2.65, 16.0);
      coachGroup.add(entryPlate, exitPlate);

      // Build clickable berth meshes
      const berthMatDefault = new THREE.MeshStandardMaterial({ color: '#3b82f6', roughness: 0.45, metalness: 0.25 });
      const berthMatSide = new THREE.MeshStandardMaterial({ color: '#6366f1', roughness: 0.45, metalness: 0.25 });
      const berthMatSelected = new THREE.MeshStandardMaterial({
        color: '#10b981',
        emissive: '#10b981',
        emissiveIntensity: 0.7,
        roughness: 0.25,
        metalness: 0.3,
      });

      const berthMeshMap = new Map<number, THREE.Mesh>();
      const clickableMeshes: THREE.Mesh[] = [];

      const mainGeo = new THREE.BoxGeometry(1.55, 0.14, 0.72);
      const sideGeo = new THREE.BoxGeometry(0.68, 0.14, 1.85);

      for (const b of berthsRef.current) {
        const geo = b.side === 'SIDE' ? sideGeo : mainGeo;
        const mesh = new THREE.Mesh(geo, b.side === 'SIDE' ? berthMatSide : berthMatDefault);
        mesh.position.set(b.x, b.y, b.z);
        mesh.userData.berthNumber = b.berthNumber;
        coachGroup.add(mesh);
        berthMeshMap.set(b.berthNumber, mesh);
        clickableMeshes.push(mesh);
      }

      // Dynamic Route Tube & Target Beacon
      let routeMesh: THREE.Mesh | null = null;
      const beacon = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.26, 0),
        new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#f59e0b', emissiveIntensity: 1.4 }),
      );
      scene.add(beacon);

      const beadGeo = new THREE.SphereGeometry(0.11, 10, 10);
      const beadMat = new THREE.MeshStandardMaterial({
        color: '#fef08a',
        emissive: '#facc15',
        emissiveIntensity: 1.8,
      });
      const beads: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i++) {
        const bead = new THREE.Mesh(beadGeo, beadMat);
        scene.add(bead);
        beads.push(bead);
      }

      let activeCurve: THREE.CatmullRomCurve3 | null = null;
      const camGoalPos = new THREE.Vector3(13, 10, 14);
      const camGoalTarget = new THREE.Vector3(0, 1.2, 0);
      let isTransitioning = false;

      const updateHighlightAndPath = () => {
        const selectedNum = selectedRef.current;
        for (const b of berthsRef.current) {
          const mesh = berthMeshMap.get(b.berthNumber);
          if (!mesh) continue;
          mesh.material =
            b.berthNumber === selectedNum
              ? berthMatSelected
              : b.side === 'SIDE'
                ? berthMatSide
                : berthMatDefault;
        }

        const targetBerth = berthsRef.current.find((b) => b.berthNumber === selectedNum);
        if (routeMesh) {
          scene.remove(routeMesh);
          routeMesh.geometry.dispose();
          (routeMesh.material as THREE.Material).dispose();
          routeMesh = null;
        }

        if (targetBerth) {
          beacon.visible = true;
          beacon.position.set(targetBerth.x, targetBerth.y + 0.45, targetBerth.z);

          const pts = computeAisleWaypointsToBerth(targetBerth).map(
            ([x, y, z]) => new THREE.Vector3(x, y, z),
          );
          activeCurve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.15);
          const tubeGeo = new THREE.TubeGeometry(activeCurve, 36, 0.055, 8, false);
          const tubeMat = new THREE.MeshStandardMaterial({
            color: '#10b981',
            emissive: '#10b981',
            emissiveIntensity: 1.2,
            roughness: 0.25,
          });
          routeMesh = new THREE.Mesh(tubeGeo, tubeMat);
          scene.add(routeMesh);

          if (presetRef.current === 'focus') {
            camGoalPos.set(targetBerth.x + 5.8, targetBerth.y + 4.4, targetBerth.z + 5.8);
            camGoalTarget.set(targetBerth.x, targetBerth.y, targetBerth.z);
          } else if (presetRef.current === 'entrance') {
            camGoalPos.set(4.5, 5.2, -20);
            camGoalTarget.set(0.5, 1.0, -5);
          } else {
            camGoalPos.set(13, 10, 14);
            camGoalTarget.set(0, 1.2, 0);
          }
          isTransitioning = true;
        } else {
          beacon.visible = false;
          activeCurve = null;
        }
      };

      updateHighlightAndPath();
      syncTriggerRef.current = () => {
        updateHighlightAndPath();
        requestRender();
      };

      // Raycasting on click
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let pointerDownPos = { x: 0, y: 0 };

      const onPointerDown = (e: PointerEvent) => {
        pointerDownPos = { x: e.clientX, y: e.clientY };
        isTransitioning = false;
      };

      const onPointerUp = (e: PointerEvent) => {
        const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
        if (dist > 6) return;
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(clickableMeshes, false);
        if (hits.length > 0) {
          const num = hits[0].object.userData.berthNumber as number;
          const found = berthsRef.current.find((b) => b.berthNumber === num);
          if (found) onSelectBerthRef.current(found);
        }
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      let frameId = 0;
      let timerId = 0;
      let disposed = false;
      let animT = 0;
      let lastT = performance.now();

      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min((now - lastT) / 1000, 0.1);
        lastT = now;
        animT += dt;

        if (isTransitioning) {
          const alpha = isSoftwareGl ? 1 : 1 - Math.exp(-5 * dt);
          camera.position.lerp(camGoalPos, alpha);
          controls.target.lerp(camGoalTarget, alpha);
          if (camera.position.distanceTo(camGoalPos) < 0.08) {
            isTransitioning = false;
          }
        }

        if (beacon.visible) {
          beacon.rotation.y += dt * 2.0;
        }
        if (activeCurve) {
          for (let i = 0; i < beads.length; i++) {
            beads[i].visible = true;
            const u = ((animT * 0.28 + i / beads.length) % 1 + 1) % 1;
            activeCurve.getPointAt(u, beads[i].position);
          }
        } else {
          for (const b of beads) b.visible = false;
        }

        controls.update();
        renderer.render(scene, camera);

        if (isSoftwareGl) {
          afterDraw(renderer, tick, (id) => {
            timerId = id;
          });
        } else {
          frameId = requestAnimationFrame(tick);
        }
      };

      function requestRender() {
        if (!disposed && !isSoftwareGl) {
          // Continuous loop already updates
        }
      }

      controls.addEventListener('start', () => {
        isTransitioning = false;
      });

      const onResize = () => {
        if (!container) return;
        const w = Math.max(container.clientWidth, 320);
        const h = Math.max(container.clientHeight, 240);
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
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        controls.dispose();
        disposeSceneResources(scene, envTex);
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    } catch {
      setWebglError(true);
    }
  }, []);

  if (webglError) {
    return (
      <div className="w-full h-full bg-slate-900 text-white flex items-center justify-center p-6 text-center rounded-xl">
        <div>
          <p className="font-display font-semibold text-lg">Coach {coachNumber} 3D Preview Unavailable</p>
          <p className="text-sm text-slate-300 mt-1">WebGL context could not initialize.</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className="w-full h-full rounded-xl overflow-hidden"
      data-testid="coach-navigator-3d-canvas"
    />
  );
}
