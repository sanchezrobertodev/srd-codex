"""Portable glTF finish shared by the seven Codex studies. Blender 5.2, no add-ons."""
import bpy, bmesh, json, struct, zlib
from math import pi, tau, sqrt, sin, cos
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
import numpy as np

def lerp(a,b,t):return a+(b-a)*t

def publish(ob,path,styles,repeat=3,paint=None):
    mesh=ob.data
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    for e in bm.edges:
        if e.calc_face_angle(0)>1.04:e.smooth=False
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    # Resolve the winding of small closed islands independently.
    seen=set()
    for face in bm.faces:
        if face in seen:continue
        active=[face]; patch=[]; vol=0
        origin=face.verts[0].co.copy()
        while active:
            f=active.pop()
            if f in seen: continue
            seen.add(f);patch.append(f)
            a,b,c=[v.co-origin for v in f.verts]
            vol+=a.dot(b.cross(c))
            active.extend(g for e in f.edges for g in e.link_faces if g not in seen)
        if vol<0:bmesh.ops.reverse_faces(bm,faces=patch)
    bm.to_mesh(mesh);bm.free()
    mesh.update()
    bpy.context.view_layer.update()
    assert not mesh.validate(), 'Invalid mesh'
    span=max(ob.dimensions)
    mesh.calc_loop_triangles()
    uv=mesh.uv_layers.new(name='Surface')
    points=np.array([list(v.co) for v in mesh.vertices],dtype='f')
    normals=np.array([list(p.normal) for p in mesh.polygons],dtype='f')
    proj=np.abs(normals).argmax(axis=1)
    ix=np.empty(len(mesh.loops),np.int32)
    mesh.loops.foreach_get("vertex_index",ix)
    ids=np.empty(len(mesh.polygons),np.int32)
    mesh.polygons.foreach_get("material_index",ids)
    kinds=np.array([styles[m.name] for m in mesh.materials])
    uvdata=np.empty((len(ix),2),dtype='f')
    for i in range(3):
        mask=np.repeat(proj==i,3)
        uvdata[mask]=points[ix[mask]][:,[(1 if i==0 else 0),(1 if i==2 else 2)]]
    label=path.stem
    if label=='mimic':
        mask=np.repeat((kinds[ids]=='oak')&(proj!=2),3)
        uvdata[mask]=uvdata[mask][:,::-1]
    if label=='wolf':
        mask=np.repeat((kinds[ids]=='fur'),3)&(points[ix,2]>.85)&(points[ix,1]>-.43)
        uvdata[mask]=uvdata[mask][:,::-1]
    scale=np.array([{'scale':8.2,'fur':8.6,'oak':1.55,'vellum':4.4,'horn':4.0,'flesh':4.2}.get(k,repeat)/span for k in kinds])
    uvdata*=np.repeat(scale[ids],3)[:,None]
    uv.data.foreach_set("uv",uvdata.flatten())
    ao=mesh.color_attributes.new(name='Wash',type='BYTE_COLOR',domain='POINT')
    mesh.color_attributes.active_color=ao
    mesh.color_attributes.render_color_index=0
    directions=np.empty_like(points)
    mesh.vertices.foreach_get("normal",directions.ravel())
    shading=np.ones((len(points),4),dtype='f')
    vertex_mats=np.zeros(len(points),np.int32)
    vertex_mats[ix]=np.repeat(ids,3)
    # The flask is translucent. Ignore it in visibility rays cast from inside.
    opaque=[tuple(p.vertices) for p in mesh.polygons if kinds[p.material_index]!='glass']
    tree=BVHTree.FromPolygons([v.co for v in mesh.vertices],opaque,all_triangles=True)
    rays=[V((sqrt(1-z*z)*cos(i*2.4),sqrt(1-z*z)*sin(i*2.4),z)) for i in range(24) for z in [(i+.5)/12-1]]
    radius=span*.064
    for i,co in enumerate(points):
        n=V(directions[i]);p=V(co)+n*(span*.00062)
        kind=kinds[vertex_mats[i]]
        if kind in ('glass','plain','tonic'):continue
        occl=0
        for ray in rays:
            weight=n.dot(ray)
            if weight<.022:continue
            dist=tree.ray_cast(p,ray,radius)[3]
            if dist is not None:occl+=weight*(1-dist/radius)
        val=max(.23,1-occl*(.083 if kind=='fur' else .126))
        shading[i,:3]=(val,val**1.05,val**1.1)
    if paint:paint(points,directions,vertex_mats,shading)
    ao.data.foreach_set("color",shading.ravel())
    mesh.update()
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_vertex_color='ACTIVE',
        export_cameras=False,export_lights=False,export_animations=False)
    enrich(path,styles)
    print('RESULT',json.dumps(dict(asset=label,triangles=len(mesh.polygons),size=path.stat().st_size,dimensions=list(ob.dimensions))),flush=True)

def tiles(kind):
    size=256
    random=np.random.default_rng(1219)
    yy,xx=np.indices((size,size),dtype='f')/size
    def noise(n):
        lattice=random.normal(size=(n,n))
        i=(xx*n).astype(int)
        j=(yy*n).astype(int)
        u=xx*n-i; v=yy*n-j
        return lerp(lerp(lattice[i,j],lattice[(i+1)%n,j],u),
                    lerp(lattice[i,(j+1)%n],lattice[(i+1)%n,(j+1)%n],u),v)
    grain=noise(size)
    rust=noise(6)*.49+noise(21)*.33+noise(65)*.28+grain*.24
    pits=np.clip((rust-.8)*2.2,0,1)
    if kind=='oak':
        # Runout and knots bend the earlywood/latewood bands.
        u=xx+.006*noise(4)+.0018*noise(14)
        for a,b,r in [(.275,.31,.082),(.67,.81,.053)]:
            dx=xx-a;dy=(yy-b)*.57;dist=dx**2+dy**2
            u-=.85*dx*np.exp(-dist/(r*r))
        def fiber(n,f):
            wav=random.normal(size=n)
            k=u*n+f*np.sin(tau*(yy*2+xx*5))
            return lerp(wav[k.astype(int)%n],wav[(k.astype(int)+1)%n],k%1)
        grainline=np.sin(tau*(37*u+.13*noise(5)))
        val=.85+fiber(105,.65)*.103+fiber(30,.24)*.076+grain*.052-grainline**8*.118-.069*rust
        for a,b,r in [(.275,.31,.082),(.67,.81,.053)]:
            d=np.sqrt((xx-a)**2+((yy-b)*.65)**2)/r
            val-=np.exp(-d*d*2)*(.3+.2*np.sin(d*23))
        warm=.045*rust
        rough=.95+.08*grain-.04*rust
        metal=0*xx
    elif kind in ('fur','horn'):
        fiber=0
        for count,k in [(60,4),(130,8),(80,20),(200,17)]:
            a=random.normal(size=(count,k))
            u=(xx+.006*noise(6)+.012*np.sin(tau*(yy+xx*2)))*count
            v=yy*k+xx*2.5
            i=np.floor(u).astype(int);j=np.floor(v).astype(int)
            fiber+=lerp(lerp(a[i%count,j%k],a[(i+1)%count,j%k],u%1),
                        lerp(a[i%count,(j+1)%k],a[(i+1)%count,(j+1)%k],u%1),v%1)
        val=.87+fiber*(.083 if kind=='fur' else .043)+.066*grain-.081*rust
        warm=.018*rust
        rough=.95+grain*.085
        metal=0*xx
    elif kind=='scale':
        a=xx*9+.06*noise(9)
        b=yy*8+.065*noise(9)
        h=np.zeros_like(xx)
        for shift in [0,.5]:
            u=(a+shift)%1-.5
            v=(b+shift)%1-.5
            r=(np.abs(u*2.01)**1.45+np.abs(v*2.08)**1.45)**.68
            h=np.maximum(h,np.where(r<1,.74+.31*(1-r)+.31*v,.4))
        val=h+.061*grain-.102*rust
        rough=.99-.22*h+.21*rust
        warm=.03*rust
        metal=.3*xx
    elif kind in ('flesh','vellum','cork','tonic'):
        val=.875+.065*grain-.129*rust-.138*pits
        warm=.052*rust
        if kind=='flesh':val+=.082*np.sin(yy*137+xx*53+noise(19)*1.5)
        if kind=='cork':val-=.39*(noise(90)>.96)
        if kind=='vellum':val+=.036*np.sin(yy*156+noise(9)*2)
        if kind=='tonic':val=.85-.27*rust+.045*grain
        rough=.87+grain*.088+rust*.22
        metal=xx*0
    elif kind=='plate':
        scratches=np.zeros_like(xx)
        for i in range(170):
            a,b=random.integers(0,size,2)
            angle=random.normal()*.36+(pi/2 if i%2 else 0)
            t=np.arange(1+int(random.exponential(12)))
            scratches[(b+t*sin(angle)).astype(int)%size,(a+t*cos(angle)).astype(int)%size]=random.uniform(-.36,.25)
        val=.958+.069*grain-.067*rust-.17*pits+scratches
        warm=pits*.08
        rough=.78+.24*rust+.27*pits+grain*.12-scratches
        metal=.98-.37*pits
    elif kind=='leather':
        val=.817+grain*.084-rust*.17
        warm=.012
        rough=.94+rust*.13
        metal=xx*0
    def png(data):
        def chunk(key,body):
            return struct.pack('>I',len(body))+key+body+struct.pack('>I',zlib.crc32(key+body))
        data=(np.clip(np.stack(data,axis=2),0,1)*255).astype('uint8')
        head=struct.pack('>IIBBBBB',size,size,8,2,0,0,0)
        scanlines=b''.join(bytes([0])+r.tobytes() for r in data)
        return bytes.fromhex('89504e470d0a1a0a')+chunk(b'IHDR',head)+chunk(b'IDAT',zlib.compress(scanlines,9))+chunk(b'IEND',b'')
    return png((val+warm,val,val-warm)),png((0*xx+1,rough,metal))

def enrich(path,styles):
    # Embed shared procedural tiles without requiring a shader, external image or extension.
    raw=path.read_bytes()
    n=struct.unpack_from('<I',raw,12)[0]
    data=json.loads(raw[20:20+n])
    buf=bytearray(raw[28+n:])
    data['textures']=[];data['images']=[]
    indices={}
    for m in data['materials']:
        style=styles[m['name']]
        if style in ('plain','glass'):continue
        if style not in indices:
            indices[style]=len(data['textures'])
            for img in tiles(style):
                buf.extend(bytes(-len(buf)%4))
                data['bufferViews'].append(dict(buffer=0,byteLength=len(img),byteOffset=len(buf)))
                buf.extend(img)
                data['textures'].append(dict(source=len(data['images'])))
                data['images'].append(dict(mimeType='image/png',bufferView=len(data['bufferViews'])-1))
        mat=m['pbrMetallicRoughness']
        mat['baseColorTexture']=dict(index=indices[style])
        mat['metallicRoughnessTexture']=dict(index=indices[style]+1)
    data['buffers'][0]['byteLength']=len(buf)
    buf.extend(bytes(-len(buf)%4))
    meta=json.dumps(data,separators=(',',':')).encode()
    meta+=b' '*(-len(meta)%4)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(meta)+len(buf),len(meta),b'JSON')+meta+
                     struct.pack('<I4s',len(buf),b'BIN\0')+buf)
