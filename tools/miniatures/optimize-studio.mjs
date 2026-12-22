// Optimize a static, single-material H3.5 Studio GLB locally. Requires FFmpeg with libwebp.
// node tools/miniatures/optimize-studio.mjs full.glb pages.glb [triangle target] [colour edge] [normal edge]
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { MeshoptDecoder as decoder, MeshoptEncoder as encoder, MeshoptSimplifier as simplifier } from "meshoptimizer";

const [, , input, output, faceArg = "85000", colorArg = "1536", normalArg = "1024"] = process.argv;
assert(input && output && resolve(input) !== resolve(output), "Choose separate source and output files");
assert(!existsSync(output) || realpathSync(input) !== realpathSync(output), "Keep the master intact");
const [budget, colorSize, normalSize] = [faceArg, colorArg, normalArg].map(Number);
assert([budget, colorSize, normalSize].every(x => Number.isInteger(x) && x > 0));
const file = readFileSync(input);
const length = file.readUInt32LE(12);
const doc = JSON.parse(file.subarray(20, 20 + length));
const bin = file.subarray(28 + length);
const ext = "EXT_meshopt_compression";
assert(doc.extensionsRequired.includes(ext) && doc.buffers.length === 2 && doc.buffers[1].extensions[ext].fallback);
assert(!doc.animations && !doc.skins && doc.meshes.length === 1 && doc.meshes[0].primitives.length === 1);
const primitive = doc.meshes[0].primitives[0];
const { POSITION, NORMAL, TANGENT, TEXCOORD_0 } = primitive.attributes;
const indexId = primitive.indices;
assert.deepEqual([POSITION,NORMAL,TANGENT,TEXCOORD_0,indexId].map(i=>doc.accessors[i].componentType),[5126,5120,5120,5126,5125]);
assert(doc.accessors.length === 5 && !primitive.targets && doc.images.length === 3);
await Promise.all([decoder.ready, encoder.ready, simplifier.ready]);
const range = ({byteOffset = 0, byteLength}) => bin.subarray(byteOffset, byteOffset + byteLength);
const blocks = new Map();
const decoded = doc.accessors.map(a => {
  const view = doc.bufferViews[a.bufferView], m = view.extensions[ext];
  assert(m.buffer === 0 && view.buffer === 1 && !a.byteOffset && a.count === m.count);
  const data = new Uint8Array(view.byteLength);
  decoder.decodeGltfBuffer(data, m.count, m.byteStride, range(m), m.mode, m.filter);
  return data;
});
const pos = new Float32Array(decoded[POSITION].buffer);
const uv = new Float32Array(decoded[TEXCOORD_0].buffer);
const nrm = new Int8Array(decoded[NORMAL].buffer);
const indices = new Uint32Array(decoded[indexId].buffer);
assert(pos.length / 3 === nrm.length / 4 && uv.length / 2 === pos.length / 3);
const attrs = new Float32Array(pos.length / 3 * 5);
for (let i = 0; i < pos.length / 3; i++) {
  for (let c = 0; c < 3; c++) attrs[i*5+c] = nrm[i*4+c] / 127;
  attrs[i*5+3] = uv[i*2];
  attrs[i*5+4] = uv[i*2+1];
}
// Protect texture seams. Stop early when the error budget would be exceeded.
const [triangles, error] = simplifier.simplifyWithAttributes(indices, pos, 3, attrs, 5,
  [.012, .012, .012, .09, .09], null, Math.min(indices.length, budget*3), .009);
const [remap, vertices] = encoder.reorderMesh(triangles, true, true);
for (let i = 0; i < doc.accessors.length; i++) {
  const a = doc.accessors[i], v = doc.bufferViews[a.bufferView], m = v.extensions[ext];
  const stride = m.byteStride;
  a.count = m.count = i === indexId ? triangles.length : vertices;
  const raw = i === indexId ? new Uint8Array(triangles.buffer, triangles.byteOffset, triangles.byteLength) : new Uint8Array(vertices*stride);
  if (i !== indexId) {
    for (let j = 0; j < remap.length; j++) {
      if (remap[j] !== 0xffffffff) raw.set(decoded[i].subarray(j*stride, (j+1)*stride), remap[j]*stride);
    }
  }
  v.byteLength = raw.byteLength;
  let packed = raw;
  if (m.filter === "EXPONENTIAL") {
    packed = encoder.encodeFilterExp(new Float32Array(raw.buffer), vertices, stride, 18, "SharedComponent");
  } else assert(!m.filter || m.filter === "NONE");
  const encoded = encoder.encodeGltfBuffer(packed, a.count, stride, m.mode);
  const check = new Uint8Array(raw.byteLength);
  decoder.decodeGltfBuffer(check, a.count, stride, encoded, m.mode, m.filter);
  if (i === POSITION) {
    const p = new Float32Array(check.buffer);
    a.min = [Infinity,Infinity,Infinity];
    a.max = [-Infinity,-Infinity,-Infinity];
    for (let j = 0; j < p.length; j++) {
      const k = j%3;
      a.min[k] = Math.min(a.min[k],p[j]);
      a.max[k] = Math.max(a.max[k],p[j]);
    }
    assert(a.min.concat(a.max).every(Number.isFinite));
  }
  if (i === indexId) assert(new Uint32Array(check.buffer).every(x=>x<vertices));
  blocks.set(a.bufferView, encoded);
}
const mat = doc.materials[primitive.material], pbr = mat.pbrMetallicRoughness;
// WebP for colour. Full chroma JPEG for data maps avoids subsampling the normal vectors.
function texture(slot, edge, webp, quality) {
  const texture = doc.textures[slot.index], image = doc.images[texture.source];
  const args = ["-hide_banner","-loglevel","error","-i","pipe:0","-frames:v","1",
    "-vf", "scale="+edge+":"+edge+":flags=lanczos", "-threads","1",
    ...(webp ? ["-c:v","libwebp","-quality",String(quality),"-compression_level","5"] :
      ["-c:v","mjpeg","-pix_fmt","yuvj444p","-q:v",String(quality)]),
    "-f","image2pipe","pipe:1"];
  const run = spawnSync("ffmpeg",args,{input:range(doc.bufferViews[image.bufferView]),maxBuffer:32*1024*1024,windowsHide:true});
  if (run.error) throw run.error;
  assert(run.status === 0 && run.stdout?.length > 0, run.stderr.toString());
  blocks.set(image.bufferView,run.stdout);
  image.mimeType = webp ? "image/webp" : "image/jpeg";
  if (webp) {
    const key="EXT_texture_webp";
    doc.extensionsUsed.push(key);
    doc.extensionsRequired.push(key);
    texture.extensions = { [key]: { source:texture.source } };
    delete texture.source;
  }
}
texture(pbr.baseColorTexture,colorSize,true,86);
texture(pbr.metallicRoughnessTexture,768,false,6);
texture(mat.normalTexture,normalSize,false,5);
const pad = n => (n+3)&~3;
let stored=0, fallback=0;
for (const [i,v] of doc.bufferViews.entries()) {
  const m = v.extensions?.[ext];
  if (m) {
    v.byteOffset = fallback;
    fallback += pad(v.byteLength);
  }
  const dst = m ?? v;
  dst.byteOffset = stored;
  dst.byteLength = blocks.get(i).length;
  stored += pad(dst.byteLength);
}
doc.buffers[0].byteLength = stored;
doc.buffers[1].byteLength = fallback;
doc.asset.generator = "SRD Codex · meshoptimizer and FFmpeg";
const json = Buffer.from(JSON.stringify(doc)), size = pad(json.length);
const out = Buffer.alloc(28+size+stored);
file.copy(out,0,0,20);
out.writeUInt32LE(out.length,8);
out.writeUInt32LE(size,12);
out.fill(32,20,20+size);
json.copy(out,20);
out.writeUInt32LE(stored,20+size);
out.write("BIN\0",24+size);
for (const [i,v] of doc.bufferViews.entries()) out.set(blocks.get(i),28+size+(v.extensions?.[ext]??v).byteOffset);
writeFileSync(output,out);
console.log(JSON.stringify({output,full:file.length,web:out.length,originalTriangles:indices.length/3,triangles:triangles.length/3,
  colorSize,normalSize,error,images:doc.images.map(im=>blocks.get(im.bufferView).length)}));
