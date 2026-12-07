import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Camera, ChevronDown, ChevronUp, Download, Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react';

type ModelPresetId = 'drone' | 'car' | 'turbine' | 'robot' | 'satellite';
type RenderStyle = 'solid' | 'wireframe' | 'xray';

interface PartMetadata {
  id: string;
  name: string;
  material: string;
  spec: string;
  step: number;
  basePos: [number, number, number];
  explodeVec: [number, number, number];
}

interface PresetSpec {
  id: ModelPresetId;
  label: string;
  parts: PartMetadata[];
}

const PRESETS: Record<ModelPresetId, PresetSpec> = {
  drone: {
    id: 'drone',
    label: 'Quad-Rotor Recon Drone',
    parts: [
      { id: 'chassis', name: 'Carbon Airframe Core', material: 'Carbon Composite', spec: 'Monocoque structural hub', step: 1, basePos: [0, 0, 0], explodeVec: [0, 0, 0] },
      { id: 'battery', name: 'Solid-State Cell Pack', material: 'Li-Silicon Alloy', spec: '48V 6400mAh high-density cell', step: 2, basePos: [0, 0.38, 0], explodeVec: [0, 1.4, 0] },
      { id: 'arm_fl', name: 'Front-Left Rotor Boom', material: 'Titanium 6Al-4V', spec: 'Hollow damped arm', step: 3, basePos: [-1.1, 0.05, 1.0], explodeVec: [-1.4, 0.25, 1.4] },
      { id: 'arm_fr', name: 'Front-Right Rotor Boom', material: 'Titanium 6Al-4V', spec: 'Hollow damped arm', step: 4, basePos: [1.1, 0.05, 1.0], explodeVec: [1.4, 0.25, 1.4] },
      { id: 'arm_rl', name: 'Rear-Left Rotor Boom', material: 'Titanium 6Al-4V', spec: 'Hollow damped arm', step: 5, basePos: [-1.1, 0.05, -1.0], explodeVec: [-1.4, 0.25, -1.4] },
      { id: 'arm_rr', name: 'Rear-Right Rotor Boom', material: 'Titanium 6Al-4V', spec: 'Hollow damped arm', step: 6, basePos: [1.1, 0.05, -1.0], explodeVec: [1.4, 0.25, -1.4] },
      { id: 'gimbal', name: 'Optical Sensor Gimbal', material: 'Anodized Aluminum & Glass', spec: '3-axis stabilized optic dome', step: 7, basePos: [0, -0.45, 0.55], explodeVec: [0, -1.2, 1.1] },
    ],
  },
  car: {
    id: 'car',
    label: 'Electric GT Chassis',
    parts: [
      { id: 'floor', name: 'Skateboard Battery Tray', material: '7075 Aluminum', spec: 'Structural floor cell array', step: 1, basePos: [0, -0.25, 0], explodeVec: [0, -1.1, 0] },
      { id: 'body', name: 'Aero Monocoque Shell', material: 'Forged Carbon', spec: 'Low-drag coupe body', step: 2, basePos: [0, 0.35, 0], explodeVec: [0, 1.25, 0] },
      { id: 'canopy', name: 'Panoramic Glass Canopy', material: 'Laminated Sapphire', spec: 'UV-tinted acoustic dome', step: 3, basePos: [0, 0.82, -0.1], explodeVec: [0, 2.2, 0] },
      { id: 'wheel_fl', name: 'Front-Left Wheel Hub', material: 'Magnesium Alloy', spec: 'Ceramic rotor assembly', step: 4, basePos: [-1.1, -0.28, 1.2], explodeVec: [-1.2, -0.2, 0.8] },
      { id: 'wheel_fr', name: 'Front-Right Wheel Hub', material: 'Magnesium Alloy', spec: 'Ceramic rotor assembly', step: 5, basePos: [1.1, -0.28, 1.2], explodeVec: [1.2, -0.2, 0.8] },
      { id: 'wheel_rl', name: 'Rear-Left Wheel Hub', material: 'Magnesium Alloy', spec: 'Dual-motor drive hub', step: 6, basePos: [-1.1, -0.28, -1.2], explodeVec: [-1.2, -0.2, -0.8] },
      { id: 'wheel_rr', name: 'Rear-Right Wheel Hub', material: 'Magnesium Alloy', spec: 'Dual-motor drive hub', step: 7, basePos: [1.1, -0.28, -1.2], explodeVec: [1.2, -0.2, -0.8] },
    ],
  },
  turbine: {
    id: 'turbine',
    label: 'High-Bypass Jet Turbine',
    parts: [
      { id: 'shaft', name: 'Main Titanium Spool Shaft', material: 'Inconel 718', spec: 'High-torque dual-spool core', step: 1, basePos: [0, 0, 0], explodeVec: [0, 0, 0] },
      { id: 'intake', name: 'Front Fan Shroud', material: 'CFRP Composite', spec: 'Acoustic intake cowling', step: 2, basePos: [0, 0, 1.25], explodeVec: [0, 0, 1.8] },
      { id: 'blades', name: 'Swept Titanium Fan Stage', material: 'Ti-6Al-4V', spec: '22-blade wide-chord rotor', step: 3, basePos: [0, 0, 0.65], explodeVec: [0, 0, 1.0] },
      { id: 'combustor', name: 'Annular Combustor Ring', material: 'Ceramic Matrix', spec: 'Thermal barrier chamber', step: 4, basePos: [0, 0, -0.2], explodeVec: [0, 1.1, -0.3] },
      { id: 'nozzle', name: 'Variable Exhaust Nozzle', material: 'Titanium Alloy', spec: 'Thrust vectoring petals', step: 5, basePos: [0, 0, -1.25], explodeVec: [0, 0, -1.7] },
    ],
  },
  robot: {
    id: 'robot',
    label: 'Bipedal Actuator Unit',
    parts: [
      { id: 'torso', name: 'Central Core Chassis', material: 'Magnesium Cast', spec: 'Compute & IMU housing', step: 1, basePos: [0, 0.2, 0], explodeVec: [0, 0.3, 0] },
      { id: 'head', name: 'Stereo Vision Head', material: 'Matte Polycarbonate', spec: 'Depth camera & LiDAR array', step: 2, basePos: [0, 1.25, 0], explodeVec: [0, 1.6, 0] },
      { id: 'arm_l', name: 'Left Manipulator Arm', material: 'Aluminum 6061', spec: '6-DOF harmonic actuator', step: 3, basePos: [-0.95, 0.3, 0], explodeVec: [-1.4, 0.3, 0] },
      { id: 'arm_r', name: 'Right Manipulator Arm', material: 'Aluminum 6061', spec: '6-DOF harmonic actuator', step: 4, basePos: [0.95, 0.3, 0], explodeVec: [1.4, 0.3, 0] },
      { id: 'leg_l', name: 'Left Locomotion Leg', material: 'Carbon & Steel', spec: 'Quasi-direct drive knee', step: 5, basePos: [-0.42, -0.95, 0], explodeVec: [-0.7, -1.2, 0] },
      { id: 'leg_r', name: 'Right Locomotion Leg', material: 'Carbon & Steel', spec: 'Quasi-direct drive knee', step: 6, basePos: [0.42, -0.95, 0], explodeVec: [0.7, -1.2, 0] },
    ],
  },
  satellite: {
    id: 'satellite',
    label: 'Orbital Relay Satellite',
    parts: [
      { id: 'bus', name: 'Hexagonal Avionics Bus', material: 'Gold MLI & Aluminum', spec: 'Radiation-hardened core', step: 1, basePos: [0, 0, 0], explodeVec: [0, 0, 0] },
      { id: 'dish', name: 'Ka-Band Parabolic Dish', material: 'Carbon Mesh', spec: 'High-gain steerable antenna', step: 2, basePos: [0, 0.85, 0], explodeVec: [0, 1.5, 0] },
      { id: 'wing_l', name: 'Port Solar Wing Array', material: 'Gallium Arsenide', spec: 'Deployable photovoltaic panel', step: 3, basePos: [-1.55, 0, 0], explodeVec: [-1.8, 0, 0] },
      { id: 'wing_r', name: 'Starboard Solar Wing Array', material: 'Gallium Arsenide', spec: 'Deployable photovoltaic panel', step: 4, basePos: [1.55, 0, 0], explodeVec: [1.8, 0, 0] },
      { id: 'thruster', name: 'Hall-Effect Ion Thruster', material: 'Boron Nitride', spec: 'Xenon station-keeping drive', step: 5, basePos: [0, -0.82, 0], explodeVec: [0, -1.4, 0] },
    ],
  },
};

function buildPartMesh(preset: ModelPresetId, part: PartMetadata): THREE.Mesh {
  let geometry: THREE.BufferGeometry;
  let color = 0x38bdf8;
  let metalness = 0.72;
  let roughness = 0.28;

  if (preset === 'drone') {
    if (part.id === 'chassis') {
      geometry = new THREE.BoxGeometry(1.1, 0.36, 1.3);
      color = 0x1e293b;
      metalness = 0.45;
      roughness = 0.52;
    } else if (part.id === 'battery') {
      geometry = new THREE.BoxGeometry(0.65, 0.28, 0.85);
      color = 0x0ea5e9;
      metalness = 0.35;
      roughness = 0.4;
    } else if (part.id === 'gimbal') {
      geometry = new THREE.SphereGeometry(0.28, 24, 24);
      color = 0x0284c7;
      metalness = 0.85;
      roughness = 0.15;
    } else {
      geometry = new THREE.CylinderGeometry(0.45, 0.14, 0.16, 20);
      color = 0x94a3b8;
      metalness = 0.82;
      roughness = 0.24;
    }
  } else if (preset === 'car') {
    if (part.id === 'floor') {
      geometry = new THREE.BoxGeometry(1.75, 0.22, 3.2);
      color = 0x334155;
      metalness = 0.7;
      roughness = 0.35;
    } else if (part.id === 'body') {
      geometry = new THREE.BoxGeometry(1.85, 0.55, 3.4);
      color = 0x0ea5e9;
      metalness = 0.85;
      roughness = 0.18;
    } else if (part.id === 'canopy') {
      geometry = new THREE.BoxGeometry(1.35, 0.42, 1.65);
      color = 0x0f172a;
      metalness = 0.2;
      roughness = 0.1;
    } else {
      geometry = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 24);
      geometry.rotateZ(Math.PI / 2);
      color = 0x1e293b;
      metalness = 0.4;
      roughness = 0.7;
    }
  } else if (preset === 'turbine') {
    if (part.id === 'shaft') {
      geometry = new THREE.CylinderGeometry(0.24, 0.24, 2.8, 24);
      geometry.rotateX(Math.PI / 2);
      color = 0xe2e8f0;
      metalness = 0.92;
      roughness = 0.18;
    } else if (part.id === 'intake') {
      geometry = new THREE.TorusGeometry(0.88, 0.18, 16, 36);
      color = 0x334155;
      metalness = 0.65;
      roughness = 0.35;
    } else if (part.id === 'blades') {
      geometry = new THREE.CylinderGeometry(0.76, 0.76, 0.25, 24);
      geometry.rotateX(Math.PI / 2);
      color = 0x38bdf8;
      metalness = 0.88;
      roughness = 0.2;
    } else if (part.id === 'combustor') {
      geometry = new THREE.CylinderGeometry(0.62, 0.55, 0.95, 24);
      geometry.rotateX(Math.PI / 2);
      color = 0xf59e0b;
      metalness = 0.7;
      roughness = 0.32;
    } else {
      geometry = new THREE.CylinderGeometry(0.55, 0.38, 0.85, 24);
      geometry.rotateX(Math.PI / 2);
      color = 0x64748b;
      metalness = 0.85;
      roughness = 0.28;
    }
  } else if (preset === 'robot') {
    if (part.id === 'torso') {
      geometry = new THREE.BoxGeometry(1.1, 1.25, 0.65);
      color = 0x334155;
      metalness = 0.72;
      roughness = 0.3;
    } else if (part.id === 'head') {
      geometry = new THREE.BoxGeometry(0.58, 0.48, 0.52);
      color = 0x06b6d4;
      metalness = 0.4;
      roughness = 0.22;
    } else if (part.id.startsWith('arm')) {
      geometry = new THREE.CapsuleGeometry(0.18, 0.85, 8, 16);
      color = 0x94a3b8;
      metalness = 0.82;
      roughness = 0.24;
    } else {
      geometry = new THREE.CapsuleGeometry(0.22, 0.95, 8, 16);
      color = 0x475569;
      metalness = 0.76;
      roughness = 0.35;
    }
  } else {
    if (part.id === 'bus') {
      geometry = new THREE.CylinderGeometry(0.68, 0.68, 1.1, 6);
      color = 0xf59e0b;
      metalness = 0.9;
      roughness = 0.22;
    } else if (part.id === 'dish') {
      geometry = new THREE.ConeGeometry(0.75, 0.42, 24, 1, true);
      geometry.rotateX(Math.PI);
      color = 0xe2e8f0;
      metalness = 0.55;
      roughness = 0.35;
    } else if (part.id.startsWith('wing')) {
      geometry = new THREE.BoxGeometry(1.65, 0.06, 0.72);
      color = 0x1d4ed8;
      metalness = 0.6;
      roughness = 0.18;
    } else {
      geometry = new THREE.CylinderGeometry(0.32, 0.45, 0.42, 20);
      color = 0x06b6d4;
      metalness = 0.85;
      roughness = 0.22;
    }
  }

  const material = new THREE.MeshStandardMaterial({
    color,
    metalness,
    roughness,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...part.basePos);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = { part, baseColor: color };
  return mesh;
}

export const Studio3DView: React.FC<{
  onNotify: (msg: string, type?: 'info' | 'success' | 'error') => void;
}> = ({ onNotify }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [presetId, setPresetId] = useState<ModelPresetId>('drone');
  const [renderStyle, setRenderStyle] = useState<RenderStyle>('solid');
  const [explosion, setExplosion] = useState<number>(0.25);
  const [assemblyMode, setAssemblyMode] = useState<'explode' | 'step'>('explode');
  const [activeStep, setActiveStep] = useState<number>(1);
  const [autoAssemble, setAutoAssemble] = useState<boolean>(false);
  const [selectedPart, setSelectedPart] = useState<PartMetadata | null>(PRESETS.drone.parts[0]);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [contextLost, setContextLost] = useState<boolean>(false);

  const stateRef = useRef({
    presetId,
    renderStyle,
    explosion,
    assemblyMode,
    activeStep,
  });
  stateRef.current = { presetId, renderStyle, explosion, assemblyMode, activeStep };

  const sceneRefs = useRef<{
    renderer?: THREE.WebGLRenderer;
    scene?: THREE.Scene;
    camera?: THREE.PerspectiveCamera;
    controls?: OrbitControls;
    group?: THREE.Group;
    meshes: THREE.Mesh[];
    rebuildModel?: (id: ModelPresetId) => void;
    requestRender?: () => void;
  }>({ meshes: [] });

  useEffect(() => {
    if (!autoAssemble) return;
    const total = PRESETS[presetId].parts.length;
    const timer = window.setInterval(() => {
      setActiveStep((prev) => {
        if (prev >= total) {
          setAutoAssemble(false);
          return total;
        }
        return prev + 1;
      });
    }, 1100);
    return () => window.clearInterval(timer);
  }, [autoAssemble, presetId]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Software WebGL guard
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 520);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b101b);
    scene.fog = new THREE.Fog(0x0b101b, 9, 24);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      45,
      (container.clientWidth || 800) / Math.max(container.clientHeight || 520, 1),
      0.1,
      100
    );
    camera.position.set(4.2, 2.8, 5.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.2;
    controls.maxDistance = 14;

    // 3-Point studio lighting
    const hemi = new THREE.HemisphereLight(0xbae6fd, 0x1e293b, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.8);
    keyLight.position.set(5, 8, 5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rimLight.position.set(-5, 3, -5);
    scene.add(rimLight);

    // Subtle ground grid
    const grid = new THREE.GridHelper(12, 24, 0x334155, 0x1e293b);
    grid.position.y = -1.65;
    scene.add(grid);

    const group = new THREE.Group();
    scene.add(group);

    const rebuildModel = (id: ModelPresetId) => {
      for (const m of sceneRefs.current.meshes) {
        group.remove(m);
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
      sceneRefs.current.meshes = [];
      const spec = PRESETS[id];
      for (const part of spec.parts) {
        const mesh = buildPartMesh(id, part);
        group.add(mesh);
        sceneRefs.current.meshes.push(mesh);
      }
    };

    rebuildModel(stateRef.current.presetId);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      if (dist > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(sceneRefs.current.meshes, false);
      if (hits.length > 0) {
        const part = hits[0].object.userData.part as PartMetadata | undefined;
        if (part) setSelectedPart(part);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    sceneRefs.current.renderer = renderer;
    sceneRefs.current.scene = scene;
    sceneRefs.current.camera = camera;
    sceneRefs.current.controls = controls;
    sceneRefs.current.group = group;
    sceneRefs.current.rebuildModel = rebuildModel;

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const targetVec = new THREE.Vector3();

    const updateMeshes = (delta: number) => {
      const st = stateRef.current;
      for (const mesh of sceneRefs.current.meshes) {
        const part = mesh.userData.part as PartMetadata;
        const mat = mesh.material as THREE.MeshStandardMaterial;

        const factor =
          st.assemblyMode === 'explode'
            ? st.explosion
            : part.step <= st.activeStep
            ? 0
            : 1;

        targetVec.set(
          part.basePos[0] + part.explodeVec[0] * factor,
          part.basePos[1] + part.explodeVec[1] * factor,
          part.basePos[2] + part.explodeVec[2] * factor
        );

        mesh.position.x = THREE.MathUtils.damp(mesh.position.x, targetVec.x, 8, delta);
        mesh.position.y = THREE.MathUtils.damp(mesh.position.y, targetVec.y, 8, delta);
        mesh.position.z = THREE.MathUtils.damp(mesh.position.z, targetVec.z, 8, delta);

        mat.wireframe = st.renderStyle === 'wireframe';
        if (st.renderStyle === 'xray') {
          mat.transparent = true;
          mat.opacity = 0.35;
          mat.depthWrite = false;
        } else {
          mat.transparent = false;
          mat.opacity = 1;
          mat.depthWrite = true;
        }
      }
    };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      controls.update();
      updateMeshes(delta);
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 520;
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      for (const m of sceneRefs.current.meshes) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handlePresetChange = (id: ModelPresetId) => {
    setPresetId(id);
    setActiveStep(1);
    setAutoAssemble(false);
    setSelectedPart(PRESETS[id].parts[0]);
    sceneRefs.current.rebuildModel?.(id);
  };

  const handleExportPng = () => {
    const { renderer, scene, camera } = sceneRefs.current;
    if (!renderer || !scene || !camera) return;
    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `om-3d-${presetId}.png`;
    a.click();
    onNotify('Exported 3D blueprint PNG.', 'success');
  };

  const handleExportObj = () => {
    let obj = `# OM 3D Studio Export - ${PRESETS[presetId].label}\n`;
    let vertexOffset = 1;
    for (const mesh of sceneRefs.current.meshes) {
      const part = mesh.userData.part as PartMetadata;
      obj += `o ${part.id}\n`;
      const posAttr = mesh.geometry.getAttribute('position');
      if (!posAttr) continue;
      mesh.updateMatrixWorld();
      const v = new THREE.Vector3();
      for (let i = 0; i < posAttr.count; i++) {
        v.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
        obj += `v ${v.x.toFixed(4)} ${v.y.toFixed(4)} ${v.z.toFixed(4)}\n`;
      }
      const indexAttr = mesh.geometry.getIndex();
      if (indexAttr) {
        for (let i = 0; i < indexAttr.count; i += 3) {
          const a = indexAttr.getX(i) + vertexOffset;
          const b = indexAttr.getX(i + 1) + vertexOffset;
          const c = indexAttr.getX(i + 2) + vertexOffset;
          obj += `f ${a} ${b} ${c}\n`;
        }
      }
      vertexOffset += posAttr.count;
    }
    const blob = new Blob([obj], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `om-3d-${presetId}.obj`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Exported Wavefront OBJ mesh.', 'success');
  };

  const totalSteps = PRESETS[presetId].parts.length;

  return (
    <div className="relative flex-1 min-h-[480px] overflow-hidden bg-[#0b101b]">
      {/* Dedicated WebGL Mount */}
      <div ref={mountRef} className="w-full h-full" />

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 text-slate-200 text-sm">
          WebGL context suspended. Restoring renderer...
        </div>
      )}

      {/* Top Minimal Spec Bar */}
      <div className="absolute top-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto px-3.5 py-2 rounded-xl bg-slate-900/90 border border-white/10 text-slate-100">
          <div className="text-xs font-semibold">{PRESETS[presetId].label}</div>
          <div className="text-[11px] text-slate-400">
            {selectedPart
              ? `${selectedPart.name} · ${selectedPart.material} · ${selectedPart.spec}`
              : 'Click any component to inspect'}
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <select
            value={presetId}
            onChange={(e) => handlePresetChange(e.target.value as ModelPresetId)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900/90 border border-white/15 text-slate-100"
          >
            <option value="drone">Recon Drone</option>
            <option value="car">Electric GT Chassis</option>
            <option value="turbine">Jet Turbine</option>
            <option value="robot">Bipedal Robot</option>
            <option value="satellite">Orbital Satellite</option>
          </select>
          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900/90 border border-white/15 text-slate-100 hover:border-cyan-400 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            PNG
          </button>
          <button
            type="button"
            onClick={handleExportObj}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900/90 border border-white/15 text-slate-100 hover:border-cyan-400 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            OBJ
          </button>
        </div>
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-[min(780px,94%)] flex flex-col items-center pointer-events-none">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1 px-3 py-1 rounded-t-lg text-[11px] font-medium bg-slate-900/95 border border-white/15 text-slate-300 hover:text-white cursor-pointer"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          {dockCollapsed ? 'Show Controls' : 'Hide Controls'}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full rounded-2xl bg-slate-900/95 border border-white/15 p-3.5 text-slate-100 shadow-2xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setAssemblyMode('explode');
                    setAutoAssemble(false);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                    assemblyMode === 'explode' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  Exploded View
                </button>
                <button
                  type="button"
                  onClick={() => setAssemblyMode('step')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                    assemblyMode === 'step' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  Step Assembly
                </button>
              </div>

              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-800">
                {(['solid', 'wireframe', 'xray'] as const).map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => setRenderStyle(style)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize cursor-pointer ${
                      renderStyle === style ? 'bg-slate-700 text-white' : 'text-slate-400'
                    }`}
                  >
                    {style}
                  </button>
                ))}
              </div>
            </div>

            {assemblyMode === 'explode' ? (
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-400 whitespace-nowrap">Separation</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={explosion}
                  onChange={(e) => setExplosion(Number(e.target.value))}
                  className="flex-1 accent-cyan-400 cursor-pointer"
                />
                <span className="text-xs font-mono tabular-nums text-cyan-400 w-10 text-right">
                  {Math.round(explosion * 100)}%
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAutoAssemble(false);
                      setActiveStep(1);
                    }}
                    className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 cursor-pointer"
                    title="Reset"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveStep((s) => Math.max(1, s - 1))}
                    className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 cursor-pointer"
                    title="Previous step"
                  >
                    <SkipBack className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveStep((s) => Math.min(totalSteps, s + 1))}
                    className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 cursor-pointer"
                    title="Next step"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoAssemble((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-cyan-500 text-slate-950 cursor-pointer"
                  >
                    {autoAssemble ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {autoAssemble ? 'Pause' : 'Auto-Assemble'}
                  </button>
                </div>
                <span className="text-xs font-mono tabular-nums text-cyan-400">
                  Step {activeStep} / {totalSteps}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
