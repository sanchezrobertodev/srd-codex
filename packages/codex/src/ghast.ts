import * as THREE from "three";

// Studio exported the Ghast and its vapor as two disconnected shells in one material.
// Split them only for drawing. UV seams use multiple vertices at the same position.
export function softenGhastVapor(mesh: THREE.Mesh) {
  const geometry = mesh.geometry;
  const { position, normal } = geometry.attributes;
  const index = geometry.index;
  if (!index || !position || !normal || index.count % 3 !== 0) return;

  const parent = new Uint32Array(position.count);
  const welded = new Map<string, number>();
  let top = 0;
  for (let i = 0; i < position.count; i++) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].join(",");
    const twin = welded.get(key);
    if (twin === undefined) welded.set(key, i);
    parent[i] = twin ?? i;
    if (position.getY(i) > position.getY(top)) top = i;
  }

  const root = (i: number) => {
    while (parent[i] !== i) {
      const next = parent[parent[i]!]!;
      parent[i] = next;
      i = next;
    }
    return i;
  };
  for (let i = 0; i < index.count; i += 3) {
    const a = root(index.getX(i));
    parent[root(index.getX(i + 1))] = a;
    parent[root(index.getX(i + 2))] = a;
  }

  // The plume rises above the skull. Leave a replacement sculpt alone if this
  // component is no longer a separate, smaller part of the model.
  const vapor = root(top);
  const body: number[] = [], cloud: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const part = root(index.getX(i)) === vapor ? cloud : body;
    part.push(index.getX(i), index.getX(i + 1), index.getX(i + 2));
  }
  if (!cloud.length || cloud.length >= body.length) return;

  const mist = new THREE.BufferGeometry();
  mist.setAttribute("position", position);
  mist.setAttribute("normal", normal);
  mist.setIndex(cloud);
  geometry.setIndex(body);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 eye;
      varying vec3 n;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        n = normalMatrix * normal;
        eye = isOrthographic ? vec3(0., 0., 1.) : -p.xyz;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 eye;
      varying vec3 n;
      void main() {
        float density = clamp(dot(normalize(n), normalize(eye)), 0., 1.);
        gl_FragColor = vec4(0.42, 0.64, 0.23, 0.36 * pow(density, 1.6));
        #include <colorspace_fragment>
      }`,
  });
  mesh.add(new THREE.Mesh(mist, material));
}
