import * as THREE from "three";

// Use the same bottle coordinates as treasures.py. The glTF root only translates
// and scales the flask, so eye rays and normals have the same axes in both spaces.
const vertex = /* glsl */ `
  varying vec3 point, eye, norm;
  uniform float seconds;
  uniform vec2 tilt;
  void main() {
    vec3 p = position / 0.093 - vec3(0., .7, 0.);
    norm = normal;
    #ifdef ELIXIR
      // Let the contact line slide on the inside of the spherical vessel.
      float weight = smoothstep(.11, .365, p.y);
      float phase = dot(p.xz, vec2(9., 6.)) + seconds * 2.;
      float displacement = weight * (dot(tilt, p.xz) + .003 * sin(phase));
      float ratio = (.692 * .692 - pow(max(0.,p.y + displacement), 2.))
                   / (.692 * .692 - pow(max(0.,p.y), 2.));
      p.xz *= sqrt(max(ratio, .01));
      p.y += displacement;
      norm.xz -= norm.y * weight * (tilt + .003 * cos(phase) * vec2(9., 6.));
    #endif
    point = p;
    vec4 world = modelMatrix * vec4((p + vec3(0.,.7,0.)) * .093, 1.);
    eye = cameraPosition - world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const lighting = /* glsl */ `
  varying vec3 point, eye, norm;
  uniform float seconds;
  uniform vec2 tilt;
  float square(float x) { return x*x; }
  float fifth(float x) { return x * square(square(x)); }
  float panel(vec3 r, vec3 center, vec2 size) {
    vec3 axis = normalize(center);
    vec3 right = normalize(cross(vec3(0.,1.,0.),axis));
    vec2 delta = vec2(dot(r,right), dot(r,cross(axis,right)));
    vec2 d = abs(delta) - size;
    return smoothstep(.65,.8,dot(axis,r)) * (1. - smoothstep(-.012,.025,max(d.x,d.y)));
  }
  // A broad window and narrow strips. Reflections stay in the room during orbit.
  vec3 studio(vec3 r) {
    float window = panel(r,vec3(-.79,.68,.53),vec2(.14,.273));
    float strip = panel(r,vec3(.86,.34,-.42),vec2(.042,.53));
    float top = panel(r,vec3(-.1,.83,-.65),vec2(.63,.067));
    float bottom = panel(r,vec3(-.33,-.36,-.95),vec2(.45,.087));
    return vec3(1.,.86,.65) * (window*2.1 + top*1.26 + bottom*.54)
         + vec3(.79,.9,1.) * strip*1.56;
  }
`;

const glass = lighting + /* glsl */ `
  void main() {
    vec3 n = normalize(norm), v = normalize(eye);
    float cosI = clamp(dot(v,n), 0.,1.);
    vec3 reflection = reflect(-v,n);
    vec3 bent = refract(-v,n,1./1.51);
    float edge = fifth(1. - cosI);
    float neck = smoothstep(.63,.74,point.y);
    float collar = smoothstep(.876,.93,point.y);
    float heel = 1. - smoothstep(-.682,-.57,point.y);
    float thick = max(collar,heel);
    vec3 glint = studio(reflection);
    float strength = max(glint.r,glint.b);
    float band = .5 + .5*cos(cosI*42. + 12.*bent.y + .08*sin(36.*point.x));
    float rim = 1. - smoothstep(.0,.034,abs(cosI - .295));
    vec3 tint = mix(vec3(.086,.041,.026),vec3(1.,.736,.442),band);
    float opacity = .023 + neck*.148 + thick*.44 + .67*edge + .39*rim + .72*strength;
    vec3 color = mix(vec3(.51,.415,.292),tint,clamp(.6*neck + thick + rim + edge,0.,1.));
    color += glint * (1.1 + 1.3*edge) + vec3(1.,.77,.46) * (.43*rim + edge);
    gl_FragColor = vec4(color,clamp(opacity,0.,.984));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const liquid = lighting + /* glsl */ `
  uniform highp sampler3D noiseField;
  uniform vec4 bubbles[BUBBLES];
  float noiseAt(vec3 p) { return texture(noiseField, p/32.).r; }
  // Advect thin bands of luminous sediment through the volume. Evaluate them at
  // several depths along the bent ray so they shift against each other in close-up.
  float silk(vec3 p) {
    float angle = 2.7*p.y + 2.3*sin(3.2*p.x + seconds*.17) + seconds*.12;
    p.xz = mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.xz;
    p.y += .125*sin(7.*p.x + seconds*.26) + .046*cos(9.*p.z - seconds*.31);
    float f = noiseAt(p*3.3) + .23*noiseAt(p*9.4) + .057*noiseAt(p*24.);
    return .012 + .164*f + .97*exp(-square((f-.645)*30.));
  }
  void main() {
    vec3 v = normalize(eye), n = normalize(norm);
    vec3 ray = refract(-v,n,1./1.335);
    vec3 r = reflect(-v,n);
    float grazing = fifth(1. - clamp(dot(v,n),0.,1.));
    // Distance to the far wall, bottom or free surface, whichever comes first.
    float projection = dot(point,ray);
    float path = -projection + sqrt(max(0., square(projection)+square(.692)-dot(point,point)));
    float dy = ray.y - dot(ray.xz,tilt);
    if (dy > .001) path = min(path,max(.0, (.365 + dot(point.xz,tilt) - point.y)/dy));
    if (ray.y < -.001) path = min(path,(-.637 - point.y)/ray.y);
    path = max(path,.001);
    vec3 exitPoint = point + path * ray;
    vec3 midpoint = point + ray * (.5*path);
    float surface = smoothstep(.58,.91,n.y) * smoothstep(.28,.34,point.y);
    float meniscus = smoothstep(.54,.562,length(point.xz))*smoothstep(.368,.393,point.y-dot(tilt,point.xz));
    // Beer-Lambert transmission and scattering of a warm light from behind.
    vec3 transmission = exp(-path * vec3(2.57,8.2,12.8));
    float current = .0;
    for (int i=0; i<5; i++) {
      vec3 q = point + ray*(path*((float(i)+.5)*.2));
      float focus = exp(-8.2*dot(q+vec3(.05,.097,0.),q+vec3(.05,.097,0.)));
      current += silk(q) * focus;
    }
    float light = exp(-5.9*dot(midpoint,midpoint));
    float caustic = pow(max(0.,1.-abs(dot(normalize(exitPoint),ray))),3.);
    vec3 color = transmission*vec3(.56,.005,.007) + vec3(.019,.00026,.0008);
    color += vec3(.206,.0012,.0005)*light + vec3(.673,.011,.001)*current;
    color += vec3(.78,.26,.072)*square(max(0.,current-.61));
    float wisps = noiseAt(midpoint*9. + vec3(0., -seconds*.22, .0)) + .41*noiseAt(point*29.);
    color *= .41 + .86*wisps;
    color += vec3(.66,.041,.014) * (caustic + .3*grazing);
    // Intersect rising pockets of air in the same optical space as the liquid.
    float pixelWidth = .58 * (length(dFdx(point)) + length(dFdy(point)));
    for (int i=0;i<BUBBLES;i++) {
      vec4 sphere = bubbles[i];
      vec3 offset = sphere.xyz - point;
      float depth = dot(offset,ray);
      vec3 lateral = ray * depth - offset;
      float d2 = dot(lateral,lateral)/square(sphere.w);
      if (d2 < 1. && depth > 0. && depth < path) {
        vec3 normalB = lateral/sphere.w - ray*sqrt(1.-d2);
        float highlight = pow(max(.0,dot(normalB,normalize(v+vec3(-.77,.96,.34)))),26.);
        float ring = smoothstep(.52,.97,d2);
        float shade = clamp(1. - .8*normalB.y,.0,1.7);
        float aa = min(.92,pixelWidth/sphere.w);
        float fade = exp(-2.7*depth) * (1. - smoothstep(1.-aa,1.,d2));
        color = mix(color,color*.36 + vec3(2.35,.54,.16)*ring*shade + vec3(10.,7.,4.)*highlight,fade);
      }
    }
    color += studio(r)*(.008 + .084*grazing + .126*surface);
    color += vec3(1.47,.108,.015)*meniscus + vec3(.091,.003,.001)*surface;
    gl_FragColor = vec4(color,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Seed the noise once. Hardware trilinear filtering keeps the field continuous
// when the camera moves through the volume.
function noiseVolume() {
  const pixels = new Uint8Array(32 ** 3);
  let seed = 719;
  for (let i = 0; i < pixels.length; ++i) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    pixels[i] = seed >>> 24;
  }
  const texture = new THREE.Data3DTexture(pixels, 32, 32, 32);
  texture.format = THREE.RedFormat;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function createPotion(figure: THREE.Object3D, canvas: HTMLCanvasElement, draw: () => void) {
  const field = noiseVolume();
  const bubbles = Array.from({ length: 30 }, () => new THREE.Vector4());
  const tilt = new THREE.Vector2();
  const velocity = new THREE.Vector2();
  const seconds = { value: 0 };
  const uniforms = { seconds, tilt: { value: tilt }, noiseField: { value: field }, bubbles: { value: bubbles } };
  const replaced: THREE.MeshStandardMaterial[] = [];
  figure.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const material = node.material;
    const juice = material.name === "elixir";
    if (!juice && material.name !== "glass") return;
    replaced.push(material);
    node.material = new THREE.ShaderMaterial({
      name: material.name,
      uniforms,
      defines: juice ? { ELIXIR: 1, BUBBLES: bubbles.length } : {},
      vertexShader: vertex,
      fragmentShader: juice ? liquid : glass,
      transparent: !juice,
      depthWrite: juice,
    });
    node.castShadow = juice;
    node.receiveShadow = false;
    if (!juice) node.renderOrder = 2;
  });

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  function disturb(event: PointerEvent) {
    if (!event.buttons || reducedMotion.matches) return;
    velocity.x = THREE.MathUtils.clamp(velocity.x + event.movementX * .017, -.85, .85);
    velocity.y = THREE.MathUtils.clamp(velocity.y + event.movementY * .017, -.85, .85);
  }
  function move(dt: number) {
    // A damped rocking mode responds to a drag and settles after release.
    velocity.addScaledVector(tilt, -68 * dt).multiplyScalar(Math.exp(-3.8 * dt));
    tilt.addScaledVector(velocity, dt).clampLength(0, .094);
    seconds.value += dt;
    bubbles.forEach((bubble, i) => {
      const radius = .29 + .264 * ((i * .347) % 1);
      const level = (i * .611 + seconds.value * (.061 + .003 * (i % 9))) % 1;
      const a = i * 2.4 + .095 * Math.sin(6 * level + i);
      const x = radius * Math.sin(a);
      const z = radius * Math.cos(a);
      const bottom = -Math.sqrt(.67 ** 2 - radius ** 2);
      const top = .345 + tilt.x * x + tilt.y * z;
      const size = (i % 7 === 0 ? .041 : .009 + .003 * (i % 5)) * Math.min(1, level * 8, (1 - level) * 11);
      bubble.set(x, THREE.MathUtils.lerp(bottom, top, level), z, Math.max(.0001, size));
    });
  }

  let frame = 0;
  let previous = performance.now();
  function animate(now: number) {
    if (reducedMotion.matches || document.hidden) return;
    if (now - previous >= 1000 / 30 - 1) {
      move(Math.min(.05, (now - previous) / 1000));
      previous = now;
      draw();
    }
    frame = requestAnimationFrame(animate);
  }
  function restart() {
    cancelAnimationFrame(frame);
    previous = performance.now();
    if (reducedMotion.matches) {
      tilt.set(0, 0);
      velocity.set(0, 0);
      move(0);
      draw();
    } else if (!document.hidden) frame = requestAnimationFrame(animate);
  }
  move(0);
  canvas.addEventListener("pointermove", disturb);
  reducedMotion.addEventListener("change", restart);
  document.addEventListener("visibilitychange", restart);
  restart();
  return () => {
    cancelAnimationFrame(frame);
    canvas.removeEventListener("pointermove", disturb);
    reducedMotion.removeEventListener("change", restart);
    document.removeEventListener("visibilitychange", restart);
    field.dispose();
    for (const mat of replaced) {
      for (const texture of new Set([mat.map, mat.roughnessMap, mat.metalnessMap])) {
        texture?.dispose();
        if (typeof ImageBitmap !== "undefined" && texture?.image instanceof ImageBitmap) texture.image.close();
      }
      mat.dispose();
    }
  };
}
