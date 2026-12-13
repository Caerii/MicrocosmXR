import { useMemo, useEffect, useRef } from "react";
import type { WorldState } from "@web-visualizer/shared";
import * as THREE from "three";
import { buildSectionMesh } from "./sectionMesher";

interface ChunksProps {
  worldState: WorldState;
  atlasTexture: THREE.Texture;
}

/** Merge all section geometry into one solid and one foliage mesh for minimal draw calls. */
function useMergedGeometry(worldState: WorldState) {
  const { originX, originY, originZ, sections } = worldState;
  const prevRef = useRef<{ solid: THREE.BufferGeometry | null; foliage: THREE.BufferGeometry | null }>({
    solid: null,
    foliage: null,
  });

  const result = useMemo(() => {
    const solidPos: number[] = [];
    const solidNorm: number[] = [];
    const solidUv: number[] = [];
    const foliagePos: number[] = [];
    const foliageNorm: number[] = [];
    const foliageUv: number[] = [];

    for (const [key, section] of sections) {
      const [cx, cz, sy] = key.split(",").map(Number);
      const { solid, foliage } = buildSectionMesh(
        section.palette,
        section.indices,
        cx,
        cz,
        sy,
        originX,
        originY,
        originZ
      );
      for (let i = 0; i < solid.position.length; i++) solidPos.push(solid.position[i]);
      for (let i = 0; i < solid.normal.length; i++) solidNorm.push(solid.normal[i]);
      for (let i = 0; i < solid.uv.length; i++) solidUv.push(solid.uv[i]);
      for (let i = 0; i < foliage.position.length; i++) foliagePos.push(foliage.position[i]);
      for (let i = 0; i < foliage.normal.length; i++) foliageNorm.push(foliage.normal[i]);
      for (let i = 0; i < foliage.uv.length; i++) foliageUv.push(foliage.uv[i]);
    }

    const solidGeom =
      solidPos.length > 0
        ? (() => {
            const g = new THREE.BufferGeometry();
            g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(solidPos), 3));
            g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(solidNorm), 3));
            g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(solidUv), 2));
            g.computeBoundingSphere();
            return g;
          })()
        : null;
    const foliageGeom =
      foliagePos.length > 0
        ? (() => {
            const g = new THREE.BufferGeometry();
            g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(foliagePos), 3));
            g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(foliageNorm), 3));
            g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(foliageUv), 2));
            g.computeBoundingSphere();
            return g;
          })()
        : null;

    return { solid: solidGeom, foliage: foliageGeom };
  }, [originX, originY, originZ, sections]);

  useEffect(() => {
    const prev = prevRef.current;
    if (prev.solid !== result.solid) prev.solid?.dispose();
    if (prev.foliage !== result.foliage) prev.foliage?.dispose();
    prevRef.current = { solid: result.solid, foliage: result.foliage };
    return () => {
      prevRef.current.solid?.dispose();
      prevRef.current.foliage?.dispose();
      prevRef.current = { solid: null, foliage: null };
    };
  }, [result]);

  return result;
}

export function Chunks({ worldState, atlasTexture }: ChunksProps) {
  const { solid, foliage } = useMergedGeometry(worldState);

  return (
    <group>
      {solid && (
        <mesh geometry={solid}>
          <meshLambertMaterial map={atlasTexture} side={THREE.FrontSide} />
        </mesh>
      )}
      {foliage && (
        <mesh geometry={foliage}>
          <meshLambertMaterial
            map={atlasTexture}
            side={THREE.DoubleSide}
            transparent
            alphaTest={0.1}
            depthWrite={true}
          />
        </mesh>
      )}
    </group>
  );
}
