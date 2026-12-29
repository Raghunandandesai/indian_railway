import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function createConfiguredRenderer(
  container: HTMLElement,
  isSoftwareGl: boolean,
): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const w = Math.max(container.clientWidth, 320);
  const h = Math.max(container.clientHeight, 240);
  renderer.setSize(w, h);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  container.appendChild(renderer.domElement);
  return renderer;
}

export function setupStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
): THREE.Texture {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmremGenerator.dispose();
  return envTex;
}

export function afterDraw(
  renderer: THREE.WebGLRenderer,
  cb: () => void,
  setTimer: (id: number) => void,
): void {
  const gl = renderer.getContext() as WebGL2RenderingContext | null;
  if (!gl || typeof gl.fenceSync !== 'function') {
    setTimer(window.setTimeout(cb, 80));
    return;
  }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
    if (state === gl.UNSIGNALED) {
      setTimer(window.setTimeout(poll, 5));
    } else {
      if (sync) gl.deleteSync(sync);
      setTimer(window.setTimeout(cb, 80));
    }
  };
  setTimer(window.setTimeout(poll, 5));
}

export function createBallastTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1600; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * 256;
    const py = Math.abs(y) * 256;
    const shade = 75 + (i % 65);
    ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
    ctx.fillRect(px, py, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(30, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createStationBoardTexture(
  title: string,
  subtitle: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f295c';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 148);

  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 34px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 64);

  ctx.fillStyle = '#e0f2fe';
  ctx.font = '600 24px JetBrains Mono, monospace';
  ctx.fillText(subtitle, 256, 114);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCoachNumberPlateTexture(
  label: string,
  accentHex = '#0ea5e9',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 224;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 224, 64);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 218, 58);
  ctx.fillStyle = '#ffffff';
  const fontSize = label.length > 7 ? 22 : label.length > 4 ? 26 : 30;
  ctx.font = `bold ${fontSize}px JetBrains Mono, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 112, 33, 200);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.52)');
  grad.addColorStop(0.6, 'rgba(15, 23, 42, 0.22)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function createBrushedMetalBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 128);

  for (let y = 0; y < 128; y += 2) {
    const shade = 118 + ((y * 37) % 24);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, 256, 1);
  }
  for (let i = 0; i < 420; i++) {
    const x = Math.abs((Math.sin(i * 19.31) * 43758.54) % 1) * 256;
    const y = Math.abs((Math.sin(i * 91.17) * 29183.11) % 1) * 128;
    const w = 16 + (i % 48);
    const v = 112 + (i % 34);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.fillRect(x, y, w, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTrainCarLiveryTexture(
  carCode: string,
  isLocomotive: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Pearl metallic body gradient
  const bodyGrad = ctx.createLinearGradient(0, 0, 0, 256);
  bodyGrad.addColorStop(0, '#e2e8f0');
  bodyGrad.addColorStop(0.18, '#f8fafc');
  bodyGrad.addColorStop(0.7, '#e2e8f0');
  bodyGrad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(0, 0, 1024, 256);

  // Subtle vertical body panel seams
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
  ctx.lineWidth = 2;
  for (let x = 64; x < 1024; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 12);
    ctx.lineTo(x, 232);
    ctx.stroke();
  }

  // Deep navy aerodynamic window band
  ctx.fillStyle = '#0f295c';
  ctx.fillRect(0, 52, 1024, 86);

  // Electric sky-blue & saffron speed stripes below window band
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, 142, 1024, 14);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, 160, 1024, 22);

  // Lower dark technical skirt
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 226, 1024, 30);

  if (isLocomotive) {
    // Technical intake louver grilles on locomotive flank
    for (let g = 0; g < 3; g++) {
      const gx = 120 + g * 190;
      ctx.fillStyle = '#334155';
      ctx.fillRect(gx, 66, 140, 58);
      ctx.fillStyle = '#0f172a';
      for (let s = 0; s < 10; s++) {
        ctx.fillRect(gx + 8 + s * 13, 72, 6, 46);
      }
    }
    // Cockpit side window
    ctx.fillStyle = '#091326';
    ctx.fillRect(790, 58, 128, 74);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.strokeRect(790, 58, 128, 74);

    // Bold branding & locomotive number
    ctx.fillStyle = '#0f295c';
    ctx.font = 'bold 26px Outfit, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('RAIL SAATHI EXPRESS', 120, 210);
    ctx.fillStyle = '#f97316';
    ctx.font = 'bold 24px JetBrains Mono, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(carCode, 940, 210);
  } else {
    // Flush plug passenger doors at both ends
    for (const dx of [34, 932]) {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(dx, 32, 58, 190);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(dx, 32, 58, 190);
      // Door oval window
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(dx + 14, 58, 30, 68);
      // Door stripe carry-over
      ctx.fillStyle = '#f97316';
      ctx.fillRect(dx + 2, 160, 54, 22);
    }

    // 7 Panoramic Passenger Windows with recessed frames & subtle interior sheen
    for (let w = 0; w < 7; w++) {
      const wx = 128 + w * 112;
      ctx.fillStyle = '#071122';
      ctx.fillRect(wx, 60, 92, 70);
      // Interior warm reflection gradient
      const winGrad = ctx.createLinearGradient(wx, 60, wx, 130);
      winGrad.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
      winGrad.addColorStop(0.55, 'rgba(251, 191, 36, 0.22)');
      winGrad.addColorStop(1, 'rgba(15, 23, 42, 0.7)');
      ctx.fillStyle = winGrad;
      ctx.fillRect(wx + 4, 64, 84, 62);
      // Aluminum window frame
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(wx, 60, 92, 70);
    }

    // Destination LED display + coach badge
    ctx.fillStyle = '#091326';
    ctx.fillRect(422, 190, 180, 28);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 16px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`12627 EXP · ${carCode}`, 512, 209);

    ctx.fillStyle = '#0f295c';
    ctx.font = 'bold 20px Outfit, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('RAIL SAATHI', 132, 211);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function disposeSceneResources(scene: THREE.Scene, envTex?: THREE.Texture): void {
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        for (const val of Object.values(m)) {
          if (val && typeof val === 'object' && 'isTexture' in val && typeof (val as THREE.Texture).dispose === 'function') {
            (val as THREE.Texture).dispose();
          }
        }
        m.dispose();
      }
    }
  });
  envTex?.dispose();
}
