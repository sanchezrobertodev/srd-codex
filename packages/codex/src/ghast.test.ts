import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { softenGhastVapor } from "./ghast";

function sculpt(indices: number[]) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([
    0, 0, 0,   1, 0, 0,   0, 1, 0,   1, 1, 0,   0, 2, 0,
    0, 3, 0,   1, 3, 0,   1, 4, 0,
    0, 3, 0,   1, 4, 0,   0, 4, 0,
  ], 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial());
}

describe("Ghast vapor", () => {
  it("keeps the vapor together across duplicate vertices and leaves the body opaque", () => {
    const mesh = sculpt([0, 1, 2, 5, 6, 7, 2, 1, 3, 8, 9, 10, 2, 3, 4]);
    softenGhastVapor(mesh);
    expect(Array.from(mesh.geometry.index!.array)).toEqual([0, 1, 2, 2, 1, 3, 2, 3, 4]);
    expect(mesh.material.transparent).toBe(false);
    expect(mesh.children).toHaveLength(1);
    const cloud = mesh.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
    expect(Array.from(cloud.geometry.index!.array)).toEqual([5, 6, 7, 8, 9, 10]);
    expect(cloud.material.transparent).toBe(true);
    expect(cloud.material.depthWrite).toBe(false);
  });

  it("leaves a connected replacement model intact", () => {
    const mesh = sculpt([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 5, 6, 5, 6, 7, 8, 9, 10]);
    const index = mesh.geometry.index;
    softenGhastVapor(mesh);
    expect(mesh.children).toHaveLength(0);
    expect(mesh.geometry.index).toBe(index);
  });
});
