// Prepare one textured, static Tripo GLB for the Codex. No API calls.
// node tools/miniatures/prepare-tripo.mjs <original.glb> <gallery.glb> <triangle-budget>
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { MeshoptSimplifier as simplify } from "meshoptimizer";

const [, , source, output, count] = process.argv;
assert(source && output && source !== output && Number(count) > 0);
const raw = readFileSync(source);
const length = raw.readUInt32LE(12);
const gltf = JSON.parse(raw.subarray(20, 20 + length));
const data = raw.subarray(28 + length);
assert(gltf.meshes.length === 1 && gltf.meshes[0].primitives.length === 1);
const primitive = gltf.meshes[0].primitives[0];
const attrs = primitive.attributes;
const streams = gltf.bufferViews.map(({ byteOffset = 0, byteLength, byteStride }) => {
  assert(!byteStride, "Expected separate Tripo attribute streams");
  return data.subarray(byteOffset, byteOffset + byteLength);
});
const arrays = { 5120: Int8Array, 5125: Uint32Array, 5126: Float32Array };
function unpack(i) {
  const { componentType: type, bufferView, byteOffset } = gltf.accessors[i];
  assert(!byteOffset && arrays[type]);
  const block = streams[bufferView];
  const Type = arrays[type];
  return new Type(block.buffer, block.byteOffset, block.byteLength / Type.BYTES_PER_ELEMENT);
}
function replace(i, values, width) {
  const a = gltf.accessors[i];
  streams[a.bufferView] = Buffer.from(values.buffer, values.byteOffset, values.byteLength);
  a.count = values.length / width;
  a.min = Array(width).fill(Infinity);
  a.max = Array(width).fill(-Infinity);
  for (let k = 0; k < values.length; ++k) {
    const j = k % width;
    a.min[j] = Math.min(a.min[j], values[k]);
    a.max[j] = Math.max(a.max[j], values[k]);
  }
}

await simplify.ready;
const positions = unpack(attrs.POSITION);
const indices = unpack(primitive.indices);
const uv = unpack(attrs.TEXCOORD_0);
const normals = unpack(attrs.NORMAL);
const attributes = new Float32Array((positions.length / 3) * 5);
for (let i = 0; i < positions.length / 3; ++i) {
  attributes.set(normals.subarray(3*i, 3*i+3), 5*i);
  attributes.set(uv.subarray(2*i, 2*i+2), 5*i+3);
}
// Preserve the original UV seams and penalize collapses across normal discontinuities.
const [triangles, error] = simplify.simplifyWithAttributes(
  indices, positions, 3, attributes, 5, [.015, .015, .015, .12, .12],
  null, Number(count) * 3, .008
);
const [remap, vertices] = simplify.compactMesh(triangles);
replace(primitive.indices, triangles, 1);
for (const i of Object.values(attrs)) {
  const original = unpack(i);
  const width = original.length / (positions.length / 3);
  const compact = new original.constructor(vertices * width);
  for (let old = 0; old < remap.length; ++old) {
    if (remap[old] === 0xffffffff) continue;
    compact.set(original.subarray(old * width, (old + 1) * width), remap[old] * width);
  }
  replace(i, compact, width);
}

// The dragon's detached plume is a second connected surface. Give it a
// translucent material while retaining the source geometry and UV mapping.
if (process.argv.includes("--smoke")) {
  const canonical = simplify.generatePositionRemap(unpack(attrs.POSITION), 3);
  function root(index) {
    while (canonical[index] !== index) {
      canonical[index] = canonical[canonical[index]];
      index = canonical[index];
    }
    return index;
  }
  for (let i = 0; i < triangles.length; i += 3) {
    const a = root(triangles[i]), b = root(triangles[i+1]), c = root(triangles[i+2]);
    canonical[a] = canonical[b] = c;
  }
  const sizes = new Map();
  for (const v of triangles) sizes.set(root(v), (sizes.get(root(v)) ?? 0) + 1);
  assert.equal(sizes.size, 2, "Expected the dragon and a separate smoke plume");
  const plume = [...sizes.keys()].sort((a, b) => sizes.get(a) - sizes.get(b))[0];
  const material = structuredClone(gltf.materials[primitive.material]);
  material.alphaMode = "BLEND";
  material.name = "Smoke";
  material.pbrMetallicRoughness.baseColorFactor = [1, 1, 1, .39];
  const smoke = { ...primitive, material: gltf.materials.push(material) - 1, indices: gltf.accessors.length };
  gltf.meshes[0].primitives.push(smoke);
  gltf.accessors.push({ ...gltf.accessors[primitive.indices], bufferView: streams.length });
  gltf.bufferViews.push({ buffer: 0 });
  replace(primitive.indices, triangles.filter(v => root(v) !== plume), 1);
  replace(smoke.indices, triangles.filter(v => root(v) === plume), 1);
}

// Preserve the embedded textures byte-for-byte. Only the vertex and index streams change.
let size = 0;
for (let i = 0; i < streams.length; ++i) {
  gltf.bufferViews[i].byteOffset = size;
  gltf.bufferViews[i].byteLength = streams[i].length;
  size += (streams[i].length + 3) & ~3;
}
gltf.buffers[0].byteLength = size;
const json = Buffer.from(JSON.stringify(gltf));
const padded = (json.length + 3) & ~3;
const result = Buffer.alloc(28 + padded + size);
result.write("glTF");
result.writeUInt32LE(2, 4);
result.writeUInt32LE(result.length, 8);
result.writeUInt32LE(padded, 12);
result.write("JSON", 16);
result.fill(32, 20, 20+padded);
json.copy(result, 20);
result.writeUInt32LE(size, 20+padded);
result.write("BIN\0", 24+padded);
streams.forEach((block, i) => block.copy(result, 28+padded+gltf.bufferViews[i].byteOffset));
writeFileSync(output, result);
console.log(output, {triangles:triangles.length/3, vertices, error, bytes:result.length});
