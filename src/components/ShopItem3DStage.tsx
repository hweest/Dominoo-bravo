import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  buildPreviewCharacterModel,
  buildStandaloneItemMesh,
  isCharacterWearableItem,
} from '../game/itemPreview3d';
import { TextureLibrary } from '../game/textures';
import { CharacterConfig } from '../game/types';

interface ShopItem3DStageProps {
  itemId: string;
  character: CharacterConfig;
  viewMode: 'character' | 'object';
}

export const ShopItem3DStage: React.FC<ShopItem3DStageProps> = ({
  itemId,
  character,
  viewMode,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const yawRef = useRef<number>(0.35);
  const draggingRef = useRef<boolean>(false);
  const lastXRef = useRef<number>(0);

  const showOnCharacter =
    viewMode === 'character' && isCharacterWearableItem(itemId);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 280;
    const height = container.clientHeight || 260;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);

    const hemi = new THREE.HemisphereLight(0xfff1d6, 0x2d180e, 1.35);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffe0b0, 2.2);
    key.position.set(3, 5, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xf59e0b, 1.5);
    rim.position.set(-4, 3, -3);
    scene.add(rim);

    const textures = new TextureLibrary();

    // Brass-trimmed pedestal disk
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: 0x2b170e,
      roughness: 0.45,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd9a441,
      metalness: 0.9,
      roughness: 0.2,
    });
    const pedBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.45, 0.18, 32),
      pedestalMat
    );
    const pedRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.32, 0.04, 10, 36),
      brassMat
    );
    pedRim.rotation.x = Math.PI / 2;
    pedRim.position.y = 0.08;

    const stageGroup = new THREE.Group();
    if (showOnCharacter) {
      pedBase.position.y = -2.54;
      pedRim.position.y = -2.45;
      stageGroup.add(pedBase, pedRim);
      const charModel = buildPreviewCharacterModel(character, itemId, textures);
      stageGroup.add(charModel);
      camera.position.set(0, 0.55, 8.6);
      camera.lookAt(0, 0.05, 0);
    } else {
      pedBase.position.y = -0.95;
      pedRim.position.y = -0.86;
      stageGroup.add(pedBase, pedRim);
      const objModel = buildStandaloneItemMesh(itemId, textures);
      stageGroup.add(objModel);
      camera.position.set(0, 0.85, 3.6);
      camera.lookAt(0, -0.08, 0);
    }
    scene.add(stageGroup);

    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      if (!draggingRef.current) {
        yawRef.current += 0.008;
      }
      stageGroup.rotation.y = yawRef.current;
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 280;
      const h = container.clientHeight || 260;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      textures.dispose();
      scene.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => mat.dispose());
        }
      });
      renderer.dispose();
      renderer.getContext().getExtension('WEBGL_lose_context')?.loseContext();
      if (renderer.domElement.parentElement) {
        renderer.domElement.parentElement.removeChild(renderer.domElement);
      }
    };
  }, [character, itemId, showOnCharacter]);

  return (
    <div
      ref={mountRef}
      onPointerDown={(e) => {
        draggingRef.current = true;
        lastXRef.current = e.clientX;
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        const dx = e.clientX - lastXRef.current;
        lastXRef.current = e.clientX;
        yawRef.current += dx * 0.015;
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      onPointerLeave={() => {
        draggingRef.current = false;
      }}
      className="w-full h-[250px] md:h-[290px] cursor-grab active:cursor-grabbing select-none"
    />
  );
};
