import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  afterDraw,
  createBallastTexture,
  createBrushedMetalBumpTexture,
  createConfiguredRenderer,
  createContactShadowTexture,
  createStationBoardTexture,
  createTrainCarLiveryTexture,
  detectSoftwareGl,
  disposeSceneResources,
  setupStudioEnvironment,
} from './glHelpers';

type CameraMode = 'follow' | 'nose' | 'station' | 'aerial';
type SpeedTier = 1 | 2 | 3;

interface RailwayHeroCanvasProps {
  reducedMotion: boolean;
}

const _camTarget = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _treeColor = new THREE.Color();

function createCoachHullGeometry(length: number, width: number, height: number): THREE.ExtrudeGeometry {
  const hw = width / 2;
  const skirtW = hw - 0.14;
  const shoulderY = height - 0.42;
  const shape = new THREE.Shape();
  shape.moveTo(-skirtW, 0);
  shape.lineTo(skirtW, 0);
  shape.lineTo(hw, 0.36);
  shape.lineTo(hw, shoulderY);
  shape.quadraticCurveTo(hw, height, hw - 0.55, height + 0.12);
  shape.lineTo(-(hw - 0.55), height + 0.12);
  shape.quadraticCurveTo(-hw, height, -hw, shoulderY);
  shape.lineTo(-hw, 0.36);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.04,
    bevelSegments: 2,
    steps: 1,
  });
  geo.rotateY(Math.PI / 2);
  geo.translate(-length / 2, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

function createBulletNoseGeometry(width: number, height: number): THREE.ExtrudeGeometry {
  // Side profile (X = forward length, Y = height) extruded along Z
  const profile = new THREE.Shape();
  profile.moveTo(0, 0.08);
  profile.lineTo(3.45, 0.06);
  profile.quadraticCurveTo(4.05, 0.25, 3.85, 0.72);
  profile.bezierCurveTo(3.35, 1.48, 2.05, height - 0.12, 0.0, height + 0.06);
  profile.closePath();

  const innerW = width - 0.44;
  const geo = new THREE.ExtrudeGeometry(profile, {
    depth: innerW,
    bevelEnabled: true,
    bevelThickness: 0.22,
    bevelSize: 0.18,
    bevelSegments: 4,
    curveSegments: 16,
  });
  geo.translate(0, 0, -innerW / 2);
  geo.computeVertexNormals();
  return geo;
}

export function RailwayHeroCanvas({ reducedMotion }: RailwayHeroCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>('follow');
  const [speedTier, setSpeedTier] = useState<SpeedTier>(2);
  const [isPaused, setIsPaused] = useState(false);
  const [signalState, setSignalState] = useState<'GREEN' | 'AMBER' | 'RED'>('GREEN');
  const [speedKmh, setSpeedKmh] = useState<number>(160);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [webglError, setWebglError] = useState(false);

  const cameraModeRef = useRef<CameraMode>('follow');
  const speedTierRef = useRef<SpeedTier>(2);
  const pausedRef = useRef<boolean>(false);
  const reducedMotionRef = useRef<boolean>(reducedMotion);

  useEffect(() => {
    cameraModeRef.current = cameraMode;
  }, [cameraMode]);

  useEffect(() => {
    speedTierRef.current = speedTier;
  }, [speedTier]);

  useEffect(() => {
    pausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      const isSoftwareGl = detectSoftwareGl();
      renderer = createConfiguredRenderer(container, isSoftwareGl);
      const maxAniso = renderer.capabilities.getMaxAnisotropy();

      const scene = new THREE.Scene();
      const skyColor = new THREE.Color('#cfe5ff');
      scene.background = skyColor;
      scene.fog = new THREE.Fog('#cfe5ff', 58, 195);

      const envTex = setupStudioEnvironment(renderer, scene);

      const camera = new THREE.PerspectiveCamera(
        45,
        Math.max(container.clientWidth, 320) / Math.max(container.clientHeight, 240),
        0.2,
        320,
      );
      camera.position.set(16, 6.2, 16.5);

      // Balanced 3-Point Warm/Cool Studio + Daylight Lighting Rig
      const hemi = new THREE.HemisphereLight('#bae6fd', '#475569', 0.92);
      scene.add(hemi);

      const sunKey = new THREE.DirectionalLight('#fff7ed', 2.2);
      sunKey.position.set(32, 40, 26);
      if (!isSoftwareGl) {
        sunKey.castShadow = true;
        sunKey.shadow.mapSize.set(1024, 1024);
        sunKey.shadow.camera.left = -40;
        sunKey.shadow.camera.right = 40;
        sunKey.shadow.camera.top = 24;
        sunKey.shadow.camera.bottom = -24;
        sunKey.shadow.camera.near = 2;
        sunKey.shadow.camera.far = 110;
        sunKey.shadow.bias = -0.0005;
        sunKey.shadow.normalBias = 0.02;
      }
      scene.add(sunKey);

      const rimLight = new THREE.DirectionalLight('#7dd3fc', 0.72);
      rimLight.position.set(-28, 16, -24);
      scene.add(rimLight);

      // Natural Terrain Corridor
      const terrain = new THREE.Mesh(
        new THREE.PlaneGeometry(380, 240),
        new THREE.MeshStandardMaterial({
          color: '#6b9e71',
          roughness: 0.94,
          metalness: 0.0,
        }),
      );
      terrain.rotation.x = -Math.PI / 2;
      terrain.position.y = -0.04;
      terrain.receiveShadow = !isSoftwareGl;
      scene.add(terrain);

      // Layered Distant Mountain Ridges (Atmospheric Depth)
      const ridgeMatNear = new THREE.MeshStandardMaterial({ color: '#6b8f7b', roughness: 0.92 });
      const ridgeMatFar = new THREE.MeshStandardMaterial({ color: '#8da99e', roughness: 0.95 });
      for (let i = 0; i < 8; i++) {
        const ridge = new THREE.Mesh(
          new THREE.ConeGeometry(24 + (i % 3) * 8, 15 + (i % 2) * 7, 7),
          i % 2 === 0 ? ridgeMatNear : ridgeMatFar,
        );
        ridge.position.set(-140 + i * 42, 6.2, -55 - (i % 2) * 22);
        ridge.scale.set(2.1, 1, 0.85);
        scene.add(ridge);
      }

      // Crushed Granite Ballast Track Bed
      const ballastTex = createBallastTexture(maxAniso);
      const ballast = new THREE.Mesh(
        new THREE.BoxGeometry(300, 0.24, 4.8),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: ballastTex,
          roughness: 0.95,
          metalness: 0.04,
        }),
      );
      ballast.position.y = 0.1;
      ballast.receiveShadow = !isSoftwareGl;
      scene.add(ballast);

      // Concrete Sleepers (InstancedMesh)
      const sleeperCount = 200;
      const sleepers = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.3, 0.14, 2.75),
        new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.86, metalness: 0.08 }),
        sleeperCount,
      );
      sleepers.receiveShadow = !isSoftwareGl;
      for (let i = 0; i < sleeperCount; i++) {
        _dummy.position.set(-148 + i * 1.5, 0.22, 0);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        sleepers.setMatrixAt(i, _dummy.matrix);
      }
      sleepers.computeBoundingSphere();
      scene.add(sleepers);

      // Steel Rails + Polished Rail Tops
      const railGeo = new THREE.BoxGeometry(300, 0.14, 0.11);
      const railMat = new THREE.MeshStandardMaterial({
        color: '#cbd5e1',
        roughness: 0.22,
        metalness: 0.92,
      });
      const railNorth = new THREE.Mesh(railGeo, railMat);
      railNorth.position.set(0, 0.34, -0.84);
      const railSouth = new THREE.Mesh(railGeo, railMat);
      railSouth.position.set(0, 0.34, 0.84);
      scene.add(railNorth, railSouth);

      // Overhead Electrification (OHE) Catenary Masts & Overhead Wires (Conveys Real Speed!)
      const oheCount = 22;
      const oheMastGeo = new THREE.BoxGeometry(0.18, 6.2, 0.22);
      const oheArmGeo = new THREE.BoxGeometry(0.12, 0.12, 2.55);
      const oheMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.38, metalness: 0.82 });
      const oheMasts = new THREE.InstancedMesh(oheMastGeo, oheMat, oheCount);
      const oheArms = new THREE.InstancedMesh(oheArmGeo, oheMat, oheCount);
      for (let i = 0; i < oheCount; i++) {
        const mx = -135 + i * 13.5;
        _dummy.position.set(mx, 3.1, -2.35);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        oheMasts.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(mx, 5.2, -1.12);
        _dummy.updateMatrix();
        oheArms.setMatrixAt(i, _dummy.matrix);
      }
      oheMasts.computeBoundingSphere();
      oheArms.computeBoundingSphere();
      scene.add(oheMasts, oheArms);

      // Continuous OHE Contact & Messenger Cables
      const wireMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.7 });
      const contactWire = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 300, 6), wireMat);
      contactWire.rotation.z = Math.PI / 2;
      contactWire.position.set(0, 4.92, 0);
      const messengerWire = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 300, 6), wireMat);
      messengerWire.rotation.z = Math.PI / 2;
      messengerWire.position.set(0, 5.55, 0);
      scene.add(contactWire, messengerWire);

      // Station Platform Group (Modern Concrete + Steel Canopy)
      const stationGroup = new THREE.Group();
      stationGroup.position.set(0, 0, -5.95);

      const platformDeck = new THREE.Mesh(
        new THREE.BoxGeometry(46, 0.9, 6.4),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.82, metalness: 0.04 }),
      );
      platformDeck.position.set(0, 0.45, 0);
      platformDeck.receiveShadow = !isSoftwareGl;
      stationGroup.add(platformDeck);

      const platformCoping = new THREE.Mesh(
        new THREE.BoxGeometry(46, 0.14, 0.45),
        new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.7, metalness: 0.1 }),
      );
      platformCoping.position.set(0, 0.88, 3.0);
      stationGroup.add(platformCoping);

      const tactileStrip = new THREE.Mesh(
        new THREE.BoxGeometry(46, 0.04, 0.34),
        new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.48, metalness: 0.08 }),
      );
      tactileStrip.position.set(0, 0.94, 2.65);
      stationGroup.add(tactileStrip);

      const canopyRoof = new THREE.Mesh(
        new THREE.BoxGeometry(38, 0.22, 5.0),
        new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.34, metalness: 0.65 }),
      );
      canopyRoof.position.set(0, 4.55, -0.35);
      canopyRoof.castShadow = !isSoftwareGl;
      stationGroup.add(canopyRoof);

      const canopyTrim = new THREE.Mesh(
        new THREE.BoxGeometry(38.2, 0.16, 5.15),
        new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.34, metalness: 0.35 }),
      );
      canopyTrim.position.set(0, 4.7, -0.35);
      stationGroup.add(canopyTrim);

      const pillarGeo = new THREE.CylinderGeometry(0.14, 0.16, 3.7, 12);
      const pillarMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.28, metalness: 0.82 });
      for (const px of [-15, -7.5, 0, 7.5, 15]) {
        const p = new THREE.Mesh(pillarGeo, pillarMat);
        p.position.set(px, 2.7, -0.35);
        p.castShadow = !isSoftwareGl;
        stationGroup.add(p);
      }

      const boardTex = createStationBoardTexture('RAIL SAATHI JUNCTION', '12627 EXPRESS · PLAT 3', maxAniso);
      const signBoard = new THREE.Mesh(
        new THREE.BoxGeometry(7.6, 2.1, 0.28),
        new THREE.MeshStandardMaterial({ map: boardTex, color: 0xffffff, roughness: 0.32, metalness: 0.25 }),
      );
      signBoard.position.set(0, 3.15, 1.9);
      stationGroup.add(signBoard);
      scene.add(stationGroup);

      // Animated Railway Signal Mast
      const signalGroup = new THREE.Group();
      signalGroup.position.set(27, 0, -2.55);
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.15, 5.3, 12),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.35, metalness: 0.78 }),
      );
      mast.position.y = 2.65;
      const signalHousing = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 1.95, 0.62),
        new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45, metalness: 0.5 }),
      );
      signalHousing.position.y = 4.65;
      signalGroup.add(mast, signalHousing);

      const redBulbMat = new THREE.MeshStandardMaterial({ color: '#7f1d1d', emissive: '#ef4444', emissiveIntensity: 0.15, roughness: 0.2 });
      const amberBulbMat = new THREE.MeshStandardMaterial({ color: '#78350f', emissive: '#f59e0b', emissiveIntensity: 0.15, roughness: 0.2 });
      const greenBulbMat = new THREE.MeshStandardMaterial({ color: '#064e3b', emissive: '#10b981', emissiveIntensity: 2.4, roughness: 0.2 });

      const bulbGeo = new THREE.SphereGeometry(0.19, 14, 14);
      const redBulb = new THREE.Mesh(bulbGeo, redBulbMat);
      redBulb.position.set(0, 5.22, 0.29);
      const amberBulb = new THREE.Mesh(bulbGeo, amberBulbMat);
      amberBulb.position.set(0, 4.65, 0.29);
      const greenBulb = new THREE.Mesh(bulbGeo, greenBulbMat);
      greenBulb.position.set(0, 4.08, 0.29);
      signalGroup.add(redBulb, amberBulb, greenBulb);
      scene.add(signalGroup);

      // Trees InstancedMesh (Realistic muted olive/pine tones)
      const treeCount = 38;
      const trunks = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.16, 0.24, 1.8, 8),
        new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.92 }),
        treeCount,
      );
      const crowns = new THREE.InstancedMesh(
        new THREE.ConeGeometry(1.35, 3.6, 8),
        new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88 }),
        treeCount,
      );
      for (let i = 0; i < treeCount; i++) {
        const tx = -105 + i * 5.8;
        const tz = i % 2 === 0 ? -16 - (i % 4) * 3.5 : 9 + (i % 4) * 3.5;
        const s = 0.85 + ((i * 17) % 30) / 100;
        _dummy.position.set(tx, 0.9 * s, tz);
        _dummy.scale.set(s, s, s);
        _dummy.updateMatrix();
        trunks.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(tx, 2.9 * s, tz);
        _dummy.updateMatrix();
        crowns.setMatrixAt(i, _dummy.matrix);
        _treeColor.setHSL(0.32 + (i % 5) * 0.015, 0.42, 0.34 + (i % 3) * 0.05);
        crowns.setColorAt(i, _treeColor);
      }
      trunks.computeBoundingSphere();
      crowns.computeBoundingSphere();
      if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
      scene.add(trunks, crowns);

      // Moving Clouds
      const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.96, metalness: 0.0 });
      const clouds: THREE.Group[] = [];
      for (let c = 0; c < 8; c++) {
        const cg = new THREE.Group();
        for (let p = 0; p < 3; p++) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(2.3 - p * 0.35, 12, 10), cloudMat);
          puff.position.set((p - 1) * 2.2, p === 1 ? 0.65 : 0, 0);
          puff.scale.set(1.5, 0.72, 1.0);
          cg.add(puff);
        }
        cg.position.set(-75 + c * 23, 20 + (c % 3) * 3.2, -26 - (c % 2) * 15);
        scene.add(cg);
        clouds.push(cg);
      }

      // =========================================================================
      // REALISTIC AERODYNAMIC EXPRESS TRAIN (VANDE-STYLE STREAMLINED CONSIST)
      // =========================================================================
      const trainGroup = new THREE.Group();
      const trainBodyGroup = new THREE.Group(); // Suspends & gently rolls independently of ground shadow
      trainGroup.add(trainBodyGroup);

      const wheels: THREE.Group[] = [];
      const interiorGlowMats: THREE.MeshStandardMaterial[] = [];

      const brushedBump = createBrushedMetalBumpTexture(maxAniso);

      const metallicShellMat = new THREE.MeshPhysicalMaterial({
        color: '#e2e8f0',
        roughness: 0.24,
        metalness: 0.72,
        clearcoat: 0.85,
        clearcoatRoughness: 0.14,
        bumpMap: brushedBump,
        bumpScale: 0.012,
      });
      const navyRoofMat = new THREE.MeshPhysicalMaterial({
        color: '#1e3a8a',
        roughness: 0.3,
        metalness: 0.65,
        clearcoat: 0.6,
      });
      const orangeAccentMat = new THREE.MeshPhysicalMaterial({
        color: '#ea580c',
        roughness: 0.28,
        metalness: 0.35,
        clearcoat: 0.75,
      });
      const forgedSteelMat = new THREE.MeshStandardMaterial({
        color: '#1e293b',
        roughness: 0.52,
        metalness: 0.78,
      });
      const wheelSteelMat = new THREE.MeshStandardMaterial({
        color: '#94a3b8',
        roughness: 0.2,
        metalness: 0.92,
      });
      const wheelHubMat = new THREE.MeshStandardMaterial({
        color: '#334155',
        roughness: 0.4,
        metalness: 0.75,
      });
      const smokedGlassMat = new THREE.MeshPhysicalMaterial({
        color: '#071124',
        roughness: 0.06,
        metalness: 0.22,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
      });
      const hvacMat = new THREE.MeshStandardMaterial({
        color: '#cbd5e1',
        roughness: 0.45,
        metalness: 0.55,
      });

      // Contact Shadow directly beneath entire 4-car consist
      const contactTex = createContactShadowTexture();
      const shadowPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(54, 4.1),
        new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: 0.58 }),
      );
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.set(-16.5, 0.25, 0);
      trainGroup.add(shadowPlane);

      // Detailed 2-Axle Bogie Factory (Wheel flanges + brake hubs + bogie frame + coil springs)
      const wheelRadius = 0.36;
      const wheelTreadGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.13, 18);
      wheelTreadGeo.rotateX(Math.PI / 2);
      const wheelFlangeGeo = new THREE.CylinderGeometry(wheelRadius + 0.045, wheelRadius + 0.045, 0.03, 18);
      wheelFlangeGeo.rotateX(Math.PI / 2);
      const wheelSpokeGeo = new THREE.BoxGeometry(0.46, 0.07, 0.16);
      const bogieSideGeo = new THREE.BoxGeometry(2.35, 0.22, 0.14);
      const springGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.24, 10);

      const addBogie = (parent: THREE.Group, centerX: number) => {
        const bogie = new THREE.Group();
        bogie.position.set(centerX, 0, 0);

        for (const wz of [-0.95, 0.95]) {
          const frame = new THREE.Mesh(bogieSideGeo, forgedSteelMat);
          frame.position.set(0, 0.72, wz);
          bogie.add(frame);

          for (const sx of [-0.32, 0.32]) {
            const spring = new THREE.Mesh(springGeo, orangeAccentMat);
            spring.position.set(sx, 0.88, wz);
            bogie.add(spring);
          }
        }

        for (const ax of [-0.75, 0.75]) {
          const axleBar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.06, 0.06, 1.72, 10),
            forgedSteelMat,
          );
          axleBar.rotation.x = Math.PI / 2;
          axleBar.position.set(ax, 0.69, 0);
          bogie.add(axleBar);

          for (const wz of [-0.84, 0.84]) {
            const wheelUnit = new THREE.Group();
            wheelUnit.position.set(ax, 0.69, wz);

            const tread = new THREE.Mesh(wheelTreadGeo, wheelSteelMat);
            const flange = new THREE.Mesh(wheelFlangeGeo, wheelSteelMat);
            flange.position.z = wz > 0 ? -0.06 : 0.06;
            const spoke = new THREE.Mesh(wheelSpokeGeo, wheelHubMat);
            wheelUnit.add(tread, flange, spoke);

            bogie.add(wheelUnit);
            wheels.push(wheelUnit);
          }
        }

        parent.add(bogie);
      };

      // -------------------------------------------------------------------------
      // 1. LEAD STREAMLINED MOTOR LOCOMOTIVE
      // -------------------------------------------------------------------------
      const loco = new THREE.Group();
      loco.position.set(5.2, 0, 0);

      const locoBodyLength = 9.2;
      const locoHullGeo = createCoachHullGeometry(locoBodyLength, 2.52, 2.38);
      const locoHull = new THREE.Mesh(locoHullGeo, metallicShellMat);
      locoHull.position.set(-0.6, 0.94, 0);
      locoHull.castShadow = !isSoftwareGl;
      loco.add(locoHull);

      // Sleek Sculpted Aerodynamic Bullet Nose
      const noseGeo = createBulletNoseGeometry(2.5, 2.34);
      const noseMesh = new THREE.Mesh(noseGeo, metallicShellMat);
      noseMesh.position.set(3.92, 0.94, 0);
      noseMesh.castShadow = !isSoftwareGl;
      loco.add(noseMesh);

      // Nose Navy Visor Mask & Orange Speed Chevron (wraps around nose sides & front)
      const noseSideStripeGeo = new THREE.BoxGeometry(3.35, 0.24, 2.48);
      const noseSideStripe = new THREE.Mesh(noseSideStripeGeo, orangeAccentMat);
      noseSideStripe.position.set(5.55, 1.38, 0);
      noseSideStripe.rotation.z = -0.06;
      loco.add(noseSideStripe);

      const noseNavyBand = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.56, 2.48), navyRoofMat);
      noseNavyBand.position.set(5.22, 1.88, 0);
      noseNavyBand.rotation.z = -0.1;
      loco.add(noseNavyBand);

      // Nose Orange Lower Splitter & Scharfenberg Coupler
      const noseApron = new THREE.Mesh(
        new THREE.BoxGeometry(1.35, 0.34, 2.34),
        orangeAccentMat,
      );
      noseApron.position.set(7.28, 1.12, 0);
      noseApron.rotation.z = -0.14;
      loco.add(noseApron);

      const coupler = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.24, 0.38),
        forgedSteelMat,
      );
      coupler.position.set(7.98, 1.0, 0);
      loco.add(coupler);

      // Wraparound Smoked Cockpit Windshield seated proudly on the upper nose slope
      // Nose Bezier curve at t=0.52 is at world (6.36, 2.88) with slope angle ~0.58 rad
      const windshieldBezel = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 1.38, 2.26),
        forgedSteelMat,
      );
      windshieldBezel.position.set(6.32, 2.86, 0);
      windshieldBezel.rotation.z = 1.02;
      loco.add(windshieldBezel);

      const windshield = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 1.22, 2.08),
        smokedGlassMat,
      );
      windshield.position.set(6.36, 2.89, 0);
      windshield.rotation.z = 1.02;
      loco.add(windshield);

      // Cockpit Destination LED Strip above windshield
      const ledMat = new THREE.MeshStandardMaterial({
        color: '#fbbf24',
        emissive: '#f59e0b',
        emissiveIntensity: 1.9,
      });
      const frontLedBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 1.15), ledMat);
      frontLedBar.position.set(5.52, 3.26, 0);
      frontLedBar.rotation.z = 1.16;
      loco.add(frontLedBar);

      // Front Air Intake Grille & Dual Projector Headlights + Volumetric Light Cones
      const frontGrille = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.28, 1.05),
        forgedSteelMat,
      );
      frontGrille.position.set(7.84, 1.34, 0);
      frontGrille.rotation.z = -0.25;
      loco.add(frontGrille);

      const headLampMat = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#fef08a',
        emissiveIntensity: 3.4,
      });
      const beamConeGeo = new THREE.ConeGeometry(1.15, 9.5, 16, 1, true);
      beamConeGeo.rotateZ(Math.PI / 2);
      const beamConeMat = new THREE.MeshBasicMaterial({
        color: '#fef9c3',
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      for (const lz of [-0.66, 0.66]) {
        const housing = new THREE.Mesh(
          new THREE.BoxGeometry(0.26, 0.28, 0.38),
          forgedSteelMat,
        );
        housing.position.set(7.72, 1.62, lz);
        housing.rotation.z = 0.45;
        loco.add(housing);

        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 14), headLampMat);
        lamp.rotation.z = Math.PI / 2;
        lamp.position.set(7.84, 1.64, lz);
        loco.add(lamp);

        const beam = new THREE.Mesh(beamConeGeo, beamConeMat);
        beam.position.set(12.5, 1.42, lz);
        loco.add(beam);
      }

      // High-Detail Livery Side Panels (North & South flanks)
      const locoLiveryTex = createTrainCarLiveryTexture('RS-EMU 01', true, maxAniso);
      const locoLiveryMat = new THREE.MeshStandardMaterial({
        map: locoLiveryTex,
        color: 0xffffff,
        roughness: 0.32,
        metalness: 0.35,
        bumpMap: brushedBump,
        bumpScale: 0.008,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const locoSideGeo = new THREE.PlaneGeometry(8.9, 1.92);
      const locoSideSouth = new THREE.Mesh(locoSideGeo, locoLiveryMat);
      locoSideSouth.position.set(-0.6, 2.22, 1.305);
      const locoSideNorth = new THREE.Mesh(locoSideGeo, locoLiveryMat);
      locoSideNorth.rotation.y = Math.PI;
      locoSideNorth.position.set(-0.6, 2.22, -1.305);
      loco.add(locoSideSouth, locoSideNorth);

      // Roof HVAC Fairing + Articulated Diamond Pantograph
      const locoRoofPod = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.24, 1.55), navyRoofMat);
      locoRoofPod.position.set(1.2, 3.5, 0);
      loco.add(locoRoofPod);

      const pantoGroup = new THREE.Group();
      pantoGroup.position.set(-2.5, 3.45, 0);
      const pantoBase = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 1.25), forgedSteelMat);
      const pantoLower = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.85), railMat);
      pantoLower.position.set(-0.25, 0.45, 0);
      pantoLower.rotation.z = -0.45;
      const pantoUpper = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.92, 0.85), railMat);
      pantoUpper.position.set(-0.25, 1.15, 0);
      pantoUpper.rotation.z = 0.45;
      const pantoBow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 1.55), railMat);
      pantoBow.position.set(0.02, 1.48, 0);
      pantoGroup.add(pantoBase, pantoLower, pantoUpper, pantoBow);
      loco.add(pantoGroup);

      addBogie(loco, -3.1);
      addBogie(loco, 2.4);
      trainBodyGroup.add(loco);

      // -------------------------------------------------------------------------
      // 2. THREE AERODYNAMIC PASSENGER COACHES (C1, C2, C3)
      // -------------------------------------------------------------------------
      const coachLength = 11.4;
      const coachHullGeo = createCoachHullGeometry(coachLength, 2.52, 2.38);
      const coachSideGeo = new THREE.PlaneGeometry(11.1, 1.92);
      const coachCodes = ['C1 · EXEC', 'C2 · SLPR', 'C3 · SLPR'];

      for (let c = 0; c < 3; c++) {
        const coach = new THREE.Group();
        coach.position.set(-6.75 - c * 12.15, 0, 0);

        const hull = new THREE.Mesh(coachHullGeo, metallicShellMat);
        hull.position.set(0, 0.94, 0);
        hull.castShadow = !isSoftwareGl;
        coach.add(hull);

        // Roof Spine + Twin HVAC Pods
        const roofCrown = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.16, 1.55), navyRoofMat);
        roofCrown.position.set(0, 3.46, 0);
        coach.add(roofCrown);

        for (const hx of [-3.3, 3.3]) {
          const hvac = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, 1.48), hvacMat);
          hvac.position.set(hx, 3.55, 0);
          coach.add(hvac);
        }

        // Livery Flanks
        const liveryTex = createTrainCarLiveryTexture(coachCodes[c], false, maxAniso);
        const liveryMat = new THREE.MeshStandardMaterial({
          map: liveryTex,
          color: 0xffffff,
          roughness: 0.3,
          metalness: 0.35,
          bumpMap: brushedBump,
          bumpScale: 0.008,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        const sideSouth = new THREE.Mesh(coachSideGeo, liveryMat);
        sideSouth.position.set(0, 2.22, 1.305);
        const sideNorth = new THREE.Mesh(coachSideGeo, liveryMat);
        sideNorth.rotation.y = Math.PI;
        sideNorth.position.set(0, 2.22, -1.305);
        coach.add(sideSouth, sideNorth);

        // Warm Interior Window Glow Strips (recessed behind glazing sheen)
        const winGlowMat = new THREE.MeshStandardMaterial({
          color: '#fef3c7',
          emissive: '#fbbf24',
          emissiveIntensity: 0.72,
          roughness: 0.25,
          metalness: 0.1,
        });
        interiorGlowMats.push(winGlowMat);
        for (let w = 0; w < 7; w++) {
          const wx = -3.72 + w * 1.24;
          const glowWin = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.44, 2.63), winGlowMat);
          glowWin.position.set(wx, 2.42, 0);
          coach.add(glowWin);
        }

        // Ribbed Accordion Gangway Bellows linking to car ahead
        for (let r = 0; r < 4; r++) {
          const rib = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, 2.02, 1.68),
            forgedSteelMat,
          );
          rib.position.set(5.82 + r * 0.18, 2.12, 0);
          coach.add(rib);
        }

        addBogie(coach, -3.75);
        addBogie(coach, 3.75);
        trainBodyGroup.add(coach);
      }

      // =========================================================================
      // MOTION GRAPHICS: AERODYNAMIC SLIPSTREAM RIBBONS & GROUND SPEED STREAKS
      // =========================================================================
      const slipstreamMatBlue = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0ea5e9',
        emissiveIntensity: 1.8,
        transparent: true,
        opacity: 0.55,
      });
      const slipstreamMatOrange = new THREE.MeshStandardMaterial({
        color: '#fb923c',
        emissive: '#f97316',
        emissiveIntensity: 1.6,
        transparent: true,
        opacity: 0.48,
      });

      const ribbonCurveS = new THREE.CatmullRomCurve3([
        new THREE.Vector3(13.1, 1.45, 0.75),
        new THREE.Vector3(10.8, 2.25, 1.55),
        new THREE.Vector3(-4.0, 2.55, 1.68),
        new THREE.Vector3(-28.0, 2.35, 1.78),
      ]);
      const ribbonCurveN = new THREE.CatmullRomCurve3([
        new THREE.Vector3(13.1, 1.45, -0.75),
        new THREE.Vector3(10.8, 2.25, -1.55),
        new THREE.Vector3(-4.0, 2.55, -1.68),
        new THREE.Vector3(-28.0, 2.35, -1.78),
      ]);
      const ribbonS = new THREE.Mesh(new THREE.TubeGeometry(ribbonCurveS, 44, 0.032, 6, false), slipstreamMatBlue);
      const ribbonN = new THREE.Mesh(new THREE.TubeGeometry(ribbonCurveN, 44, 0.032, 6, false), slipstreamMatOrange);
      trainBodyGroup.add(ribbonS, ribbonN);

      // Instanced Trackside Motion-Graphic Speed Streaks
      const streakCount = 24;
      const streakGeo = new THREE.BoxGeometry(2.8, 0.04, 0.06);
      const streakMat = new THREE.MeshBasicMaterial({
        color: '#7dd3fc',
        transparent: true,
        opacity: 0.6,
      });
      const speedStreaks = new THREE.InstancedMesh(streakGeo, streakMat, streakCount);
      const streakOffsets: Array<{ x: number; y: number; z: number; len: number; speedMult: number }> = [];
      for (let i = 0; i < streakCount; i++) {
        streakOffsets.push({
          x: -28 + (i % 8) * 6.5,
          y: 0.48 + (i % 4) * 0.68,
          z: i % 2 === 0 ? 1.85 + (i % 3) * 0.35 : -1.85 - (i % 3) * 0.35,
          len: 0.8 + (i % 4) * 0.45,
          speedMult: 1.0 + (i % 3) * 0.35,
        });
      }
      speedStreaks.frustumCulled = false;
      trainGroup.add(speedStreaks);

      trainGroup.position.x = -16;
      scene.add(trainGroup);

      // =========================================================================
      // ANIMATION LOOP (KINEMATICS + DAMPED CAMERA + MOTION GRAPHICS)
      // =========================================================================
      let frameId = 0;
      let timerId = 0;
      let disposed = false;
      let lastTime = performance.now();
      let trainX = -16;
      let currentSpeed = 14.5;
      let elapsed = 0;
      let lastSignalPhase = -1;
      let lastUiKmh = -1;

      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min((now - lastTime) / 1000, 0.1);
        lastTime = now;

        const activeMotion = !pausedRef.current && !reducedMotionRef.current;
        const tier = speedTierRef.current;
        const targetSpeed = activeMotion ? (tier === 1 ? 9.5 : tier === 2 ? 15.0 : 21.5) : 0;

        // Smooth acceleration & braking inertia
        const accelAlpha = reducedMotionRef.current ? 1 : 1 - Math.exp(-3.2 * dt);
        currentSpeed += (targetSpeed - currentSpeed) * accelAlpha;

        if (currentSpeed > 0.05) {
          elapsed += dt;
          trainX += currentSpeed * dt;
          if (trainX > 88) trainX = -75;
          trainGroup.position.x = trainX;

          // True-to-radius wheel rotation
          const wheelRot = (currentSpeed * dt) / wheelRadius;
          for (const w of wheels) {
            w.rotation.z -= wheelRot;
          }

          // Subtle suspension harmonic sway & track-joint bounce
          const speedRatio = Math.min(currentSpeed / 21.5, 1);
          trainBodyGroup.position.y = Math.sin(elapsed * 9.5) * 0.012 * speedRatio;
          trainBodyGroup.rotation.x = Math.sin(elapsed * 4.2) * 0.005 * speedRatio;

          // Slipstream & motion-streak intensity scaled by velocity
          slipstreamMatBlue.opacity = 0.15 + speedRatio * 0.55;
          slipstreamMatOrange.opacity = 0.12 + speedRatio * 0.45;
          streakMat.opacity = speedRatio * 0.65;

          for (let i = 0; i < streakCount; i++) {
            const st = streakOffsets[i];
            st.x -= (14 + currentSpeed * st.speedMult) * dt;
            if (st.x < -38) st.x = 14;
            _dummy.position.set(st.x, st.y, st.z);
            _dummy.scale.set(st.len * (0.4 + speedRatio * 1.1), 1, 1);
            _dummy.rotation.set(0, 0, 0);
            _dummy.updateMatrix();
            speedStreaks.setMatrixAt(i, _dummy.matrix);
          }
          speedStreaks.instanceMatrix.needsUpdate = true;

          // Drift clouds smoothly
          for (let i = 0; i < clouds.length; i++) {
            clouds[i].position.x += (0.85 + (i % 3) * 0.35) * dt;
            if (clouds[i].position.x > 105) clouds[i].position.x = -105;
          }

          // Gentle warm cabin light breathing
          const glow = 0.62 + Math.sin(elapsed * 1.8) * 0.18;
          for (const m of interiorGlowMats) {
            m.emissiveIntensity = glow;
          }

          // Cycle signal mast (Green -> Amber -> Red)
          const phase = Math.floor(elapsed / 3.8) % 3;
          if (phase !== lastSignalPhase) {
            lastSignalPhase = phase;
            if (phase === 0) {
              greenBulbMat.emissiveIntensity = 2.6;
              amberBulbMat.emissiveIntensity = 0.1;
              redBulbMat.emissiveIntensity = 0.1;
              setSignalState('GREEN');
            } else if (phase === 1) {
              greenBulbMat.emissiveIntensity = 0.1;
              amberBulbMat.emissiveIntensity = 2.6;
              redBulbMat.emissiveIntensity = 0.1;
              setSignalState('AMBER');
            } else {
              greenBulbMat.emissiveIntensity = 0.1;
              amberBulbMat.emissiveIntensity = 0.1;
              redBulbMat.emissiveIntensity = 2.6;
              setSignalState('RED');
            }
          }
        } else {
          slipstreamMatBlue.opacity = 0;
          slipstreamMatOrange.opacity = 0;
          streakMat.opacity = 0;
        }

        const displayKmh = Math.round((currentSpeed / 21.5) * 220);
        if (Math.abs(displayKmh - lastUiKmh) >= 2 || (displayKmh === 0 && lastUiKmh !== 0)) {
          lastUiKmh = displayKmh;
          setSpeedKmh(displayKmh);
        }

        // Smooth camera tracking with exponential damping
        const mode = cameraModeRef.current;
        if (mode === 'follow') {
          _camGoal.set(trainGroup.position.x + 17.5, 5.6, 15.8);
          _camTarget.set(trainGroup.position.x - 3.5, 2.0, 0);
        } else if (mode === 'nose') {
          _camGoal.set(trainGroup.position.x + 19.5, 3.2, 6.2);
          _camTarget.set(trainGroup.position.x + 4.5, 1.9, 0);
        } else if (mode === 'station') {
          _camGoal.set(17.5, 5.1, 13.8);
          _camTarget.set(Math.max(-12, Math.min(22, trainGroup.position.x + 2)), 2.2, -1.4);
        } else {
          _camGoal.set(trainGroup.position.x + 4, 18.5, 28);
          _camTarget.set(trainGroup.position.x - 6, 1.5, 0);
        }

        const camAlpha = reducedMotionRef.current ? 1 : 1 - Math.exp(-3.6 * dt);
        camera.position.lerp(_camGoal, camAlpha);
        camera.lookAt(_camTarget);

        renderer.render(scene, camera);

        if (isSoftwareGl) {
          afterDraw(renderer, tick, (id) => {
            timerId = id;
          });
        } else {
          frameId = requestAnimationFrame(tick);
        }
      };

      const handleResize = () => {
        if (!container) return;
        const w = Math.max(container.clientWidth, 320);
        const h = Math.max(container.clientHeight, 240);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', handleResize);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
      tick();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(timerId);
        window.removeEventListener('resize', handleResize);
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
      <div className="w-full h-full bg-gradient-to-br from-sky-100 via-blue-50 to-emerald-50 flex items-center justify-center p-8 text-center">
        <div>
          <p className="font-display text-xl font-bold text-slate-800">3D Railway Preview Unavailable</p>
          <p className="text-sm text-slate-600 mt-1">WebGL could not be initialized in this browser context.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden">
      <div ref={mountRef} className="w-full h-full" data-testid="landing-3d-canvas" />

      {/* Unified Collapsible Bottom Control & Motion Telemetry Dock */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[96vw]">
        <button
          type="button"
          onClick={() => setControlsCollapsed((v) => !v)}
          className="px-3 py-1 text-xs font-medium text-slate-800 bg-white/95 border border-slate-200 rounded-t-lg shadow-sm hover:bg-slate-50 transition-colors whitespace-nowrap"
        >
          {controlsCollapsed ? '▴ Show 3D Controls' : '▾ Hide 3D Controls'}
        </button>

        {!controlsCollapsed && (
          <div className="flex flex-wrap lg:flex-nowrap items-center justify-center gap-2 px-3.5 py-2 bg-white/95 border border-slate-200 rounded-xl shadow-lg">
            <span className="text-xs font-mono-tabular font-semibold text-slate-700 px-1 whitespace-nowrap">
              {speedKmh} km/h
            </span>
            <span className="text-slate-300" aria-hidden="true">|</span>
            <span className="text-xs font-medium text-slate-600 px-1 whitespace-nowrap">
              Signal:{' '}
              <strong
                className={
                  signalState === 'GREEN'
                    ? 'text-emerald-600'
                    : signalState === 'AMBER'
                      ? 'text-amber-600'
                      : 'text-red-600'
                }
              >
                {signalState}
              </strong>
            </span>
            <span className="text-slate-300" aria-hidden="true">|</span>
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
              {(['follow', 'nose', 'station', 'aerial'] as CameraMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setCameraMode(mode)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    cameraMode === mode
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  {mode === 'follow'
                    ? 'Follow Train'
                    : mode === 'nose'
                      ? 'Nose Chase'
                      : mode === 'station'
                        ? 'Station View'
                        : 'Aerial'}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
              {([1, 2, 3] as SpeedTier[]).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setSpeedTier(tier)}
                  aria-label={`Speed ${tier}x`}
                  className={`px-2 py-1 text-xs font-mono-tabular font-semibold rounded-md transition-colors whitespace-nowrap ${
                    speedTier === tier
                      ? 'bg-orange-500 text-white'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  {tier}x
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              className="px-3 py-1 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap"
            >
              {isPaused ? 'Resume Train' : 'Pause Train'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
