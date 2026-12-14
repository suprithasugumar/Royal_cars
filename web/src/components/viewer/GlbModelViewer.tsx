import React from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Maximize2, Minimize2, RotateCcw } from 'lucide-react';
import { resolveAssetUrl } from '../../lib/api';

export interface GlbModelViewerProps {
  modelUrl: string;
  title: string;
  onWebGLFallback: () => void;
  onFirstInteract?: () => void;
  reducedMotion?: boolean;
}

export const GlbModelViewer: React.FC<GlbModelViewerProps> = ({
  modelUrl,
  title,
  onWebGLFallback,
  onFirstInteract,
  reducedMotion = false,
}) => {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const canvasMountRef = React.useRef<HTMLDivElement>(null);
  const controlsRef = React.useRef<OrbitControls | null>(null);
  const cameraRef = React.useRef<THREE.PerspectiveCamera | null>(null);
  const [progress, setProgress] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  const resetView = React.useCallback(() => {
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.set(2.8, 1.5, 3.2);
    controlsRef.current.target.set(0, 0.45, 0);
    controlsRef.current.update();
  }, []);

  React.useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    // Check WebGL availability cleanly
    const testCanvas = document.createElement('canvas');
    const gl =
      testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    if (!gl) {
      onWebGLFallback();
      return;
    }

    let disposed = false;
    let rafId = 0;

    const width = mount.clientWidth || 640;
    const height = mount.clientHeight || 420;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(2.8, 1.5, 3.2);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    // Offline soft studio HDRI environment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const hemi = new THREE.HemisphereLight(0xffffff, 0x334155, 1.1);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff6e5, 2.2);
    keyLight.position.set(4, 7, 5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.ShadowMaterial({ opacity: 0.24 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.5;
    controls.maxDistance = 8.5;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.autoRotate = !reducedMotion;
    controls.autoRotateSpeed = 1.4;
    controls.target.set(0, 0.45, 0);
    controlsRef.current = controls;

    const onControlStart = () => {
      controls.autoRotate = false;
      onFirstInteract?.();
    };
    controls.addEventListener('start', onControlStart);

    const loader = new GLTFLoader();
    const resolvedUrl = resolveAssetUrl(modelUrl);
    setLoading(true);
    setErrorMsg(null);
    setProgress(0);

    loader.load(
      resolvedUrl,
      (gltf) => {
        if (disposed) return;
        const root = gltf.scene;
        // Center & fit model cleanly onto y=0 studio floor
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const scale = 2.8 / maxDim;
        root.scale.setScalar(scale);
        root.position.set(
          -center.x * scale,
          -box.min.y * scale,
          -center.z * scale
        );

        root.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });

        scene.add(root);
        controls.target.set(0, (size.y * scale) * 0.42, 0);
        controls.update();
        setLoading(false);
        setProgress(100);
      },
      (xhr) => {
        if (disposed) return;
        if (xhr.total > 0) {
          setProgress(Math.min(99, Math.round((xhr.loaded / xhr.total) * 100)));
        }
      },
      () => {
        if (disposed) return;
        setLoading(false);
        setErrorMsg('Could not load 3D model');
      }
    );

    const ro = new ResizeObserver(() => {
      if (disposed || !mount) return;
      const w = mount.clientWidth || 640;
      const h = mount.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(mount);

    const animate = () => {
      if (disposed) return;
      controls.update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      mount.innerHTML = '';
    };
  }, [modelUrl, reducedMotion, onWebGLFallback, onFirstInteract]);

  React.useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    if (!hostRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await hostRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  };

  return (
    <div
      ref={hostRef}
      role="region"
      aria-label={`Interactive 3D GLB model viewer for ${title}`}
      className="relative h-full w-full overflow-hidden"
    >
      <div ref={canvasMountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {loading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface/60 backdrop-blur-sm z-20">
          <div className="w-44 h-2 rounded-pill bg-surface-container overflow-hidden border border-outline-variant">
            <div
              className="h-full bg-[#FFC83F] transition-all duration-150"
              style={{ width: `${Math.max(10, progress)}%` }}
            />
          </div>
          <span className="font-mono text-xs font-semibold text-on-surface">
            Loading 3D Model {progress}%
          </span>
        </div>
      )}

      {errorMsg && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface/80 p-4 text-center z-20">
          <p className="text-sm font-bold text-error">{errorMsg}</p>
          <button
            type="button"
            onClick={onWebGLFallback}
            className="rounded-btn bg-primary text-on-primary px-3 py-1.5 text-xs font-semibold"
          >
            Switch to 360° / Photos
          </button>
        </div>
      )}

      <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
        <button
          type="button"
          onClick={resetView}
          aria-label="Reset view"
          title="Reset view"
          className="inline-flex h-9 items-center gap-1.5 rounded-pill bg-surface-card/90 border border-outline-variant px-3 text-xs font-semibold text-on-surface hover:bg-surface-container shadow-card"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset view</span>
        </button>

        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen 3D model'}
          className="inline-flex h-9 w-9 items-center justify-center rounded-pill bg-surface-card/90 border border-outline-variant text-on-surface hover:bg-surface-container shadow-card"
        >
          {isFullscreen ? (
            <Minimize2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
};

export default GlbModelViewer;
