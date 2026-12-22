"""Build the wolf and knight. Run with Blender 5.2, e.g. -b -P miniatures.py -- wolf"""
import sys, random, runpy
import numpy as np
from pathlib import Path
from math import sin, cos, pi, tau, radians
import bpy, bmesh
from mathutils import Vector as V, Matrix as M, Euler

root = Path(__file__).resolve().parent
args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
sys.path.insert(0,str(root))
from finish import publish

def material(name, hexcode, metal=0, rough=.69):
    material = bpy.data.materials.new(name)
    col = tuple((k/255)**2.2 for k in bytes.fromhex(hexcode))+(1,)
    material.diffuse_color = col
    bsdf = material.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = col
    bsdf.inputs['Metallic'].default_value = metal
    bsdf.inputs['Roughness'].default_value = rough
    material.use_backface_culling=True
    return material

class Model:
    def __init__(self):
        self.v, self.f, self.surfaces = [], [], []
    def add(self, points, faces, mat, smooth=False):
        start = len(self.v)
        self.v.extend(points)
        for n,face in enumerate(faces):
            self.f.append(tuple(start+i for i in face))
            self.surfaces.append((mat, smooth))
    def finalize(self,name,scale):
        mesh=bpy.data.meshes.new(name)
        ground=V((0,0,0))
        mesh.from_pydata([(V(p)-ground)*scale for p in self.v],[],self.f)
        mats=list(dict(self.surfaces))
        for m in mats: mesh.materials.append(m)
        for p,(m,smooth) in zip(mesh.polygons,self.surfaces):
            p.material_index=mats.index(m)
            p.use_smooth=True
        assert not mesh.validate()
        bm=bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
        bmesh.ops.triangulate(bm,faces=bm.faces[:])
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        obj=bpy.data.objects.new(name.title(),mesh)
        bpy.context.collection.objects.link(obj)
        bpy.context.view_layer.update()
        print('Faces',len(mesh.polygons),'Verts',len(mesh.vertices),'Dims',list(obj.dimensions))
        return obj

def rings(rows, mat, smooth=False):
    n=len(rows[0])
    end=(len(rows)-1)*n
    faces=[(i+j,i+(j+1)%n,i+(j+1)%n+n,i+j+n) for i in range(0,end,n) for j in range(n)]
    faces += [tuple(reversed(range(n))), tuple(range(end,end+n))]
    model.add([p for row in rows for p in row],faces,mat,smooth)

def lathe(mat, rows, n=16, smooth=False, start=-pi/2, warp=None):
    # Profiles are center, horizontal and depth radii. Front faces the viewer at -Y.
    out=[]
    for i,(x,y,z,a,b) in enumerate(rows):
        pts=[]
        for j in range(n):
            t=start+j*tau/n
            p=(x+a*cos(t),y+b*sin(t),z)
            pts.append(warp(p,t,i) if warp else p)
        out.append(pts)
    rings(out,mat,smooth)

def oval(mat,c,r,rot=(0,0,0),n=12,smooth=False):
    if isinstance(r,(float,int)): r=(r,)*3
    R=Euler(rot).to_matrix()
    rows=[]
    for i in range(1,n//2+1):
        a=i*pi/(n//2+1)
        rows.append([V(c)+R@V((cos(j*tau/n)*sin(a)*r[0],sin(j*tau/n)*sin(a)*r[1],-cos(a)*r[2])) for j in range(n)])
    rings(rows,mat,smooth)

def sweep(mat,pts,n=10,smooth=False):
    cs=[V(p[:3]) for p in pts]
    rows=[]
    axis=V((1,0,0))
    for i, p in enumerate(pts):
        u=(cs[min(i+1,len(cs)-1)]-cs[max(i-1,0)]).normalized()
        if abs(axis.dot(u))>.98: axis=V((0,1,0))
        v=u.cross(axis).normalized()
        axis=v.cross(u)
        rows.append([cs[i]+axis*(cos(j*tau/n)*p[3])+v*(sin(j*tau/n)*p[-1]) for j in range(n)])
    rings(rows,mat,smooth)


pivot=V((0,-1.149,1.694))
turn=M.Rotation(radians(-63),3,'Z')
def rotate_head(first):
    for i in range(first,len(model.v)):
        model.v[i]=pivot+turn@(V(model.v[i])-pivot)

def foundation(coat):
    # The barrel, individual muscle groups and ruff will be fused in one remesh.
    def body(rows):
        rings([[(a*cos(i*tau/24),y,z+b*sin(i*tau/24)) for i in range(24)] for y,z,a,b in rows],coat)
    body([(-1.009,1.05,.138,.174),(-.871,1.07,.311,.41),(-.602,1.084,.399,.477),(-.28,1.04,.385,.413),(.078,1.073,.345,.341),(.41,1.147,.306,.286),(.738,1.126,.383,.344),(1.02,1.12,.307,.327),(1.147,1.10,.129,.15)])
    for s in (-1,1):
        def leg(mat,rows,n=12):
            lathe(mat,[(x*s,y,z,w,d) for x,y,z,w,d in rows],n)
        # foreleg, elbow folded behind the shoulder, toes set apart
        d=-s*.087
        fore=-.75+d
        leg(coat,[(.259,fore,.102,.092,.098),(.256,fore+.064,.286,.082,.088),(.255,fore+.065,.37,.098,.104),(.253,-.646+d,.583,.098,.122),(.245,-.598+d,.79,.121,.151),(.251,-.60+.63*d,.955,.146,.206),(.249,-.671+.17*d,1.16,.187,.238),(.216,-.51,1.455,.129,.134)])
        # hind legs, thigh and hock
        d2=s*.096
        rear=.868+d2
        leg(coat,[(.253,rear,.117,.082,.095),(.25,rear+.053,.295,.077,.084),(.252,rear+.112,.476,.097,.114),(.245,rear+.049,.571,.108,.15),(.24,.735+d2,.712,.114,.152),(.224,.639+.75*d2,.836,.159,.229),(.222,.686+.54*d2,1.04,.204,.306),(.215,.797+.25*d2,1.235,.197,.291),(.196,.824,1.372,.123,.164),(.187,.779,1.422,.072,.113)])
        for k,y in enumerate([fore,rear]):
            leg(coat,[(.255,y-.059,.021,.12,.118),(.255,y-.059,.065,.127,.143),(.255,y-.041,.165,.109,.132),(.253,y+.038,.195,.081,.072)])

    sweep(coat,[(0,.946,1.236,.126),(.013,1.189,1.102,.157),(.019,1.321,.928,.175),(.024,1.495,.751,.187),(.034,1.65,.57,.182),(.047,1.804,.408,.126),(.049,1.886,.301,.021)],18)
    sweep(coat,[(0,-.423,1.154,.358,.315),(0,-.704,1.319,.412,.422),(0,-.907,1.477,.387,.445),(0,-1.122,1.576,.323,.342),(0,-1.218,1.655,.228,.216)],24)
    sweep(coat,[(0,-.878,1.37,.291,.251),(0,-1.016,1.116,.224,.162),(0,-.881,.881,.151,.137),(0,-.761,.743,.08,.056)],20)
    first=len(model.v)
    lathe(coat,[(0,-1.262,1.331,.154,.146),(0,-1.274,1.413,.242,.258),(0,-1.273,1.493,.303,.296),(0,-1.245,1.655,.357,.353),(0,-1.246,1.794,.339,.334),(0,-1.211,1.943,.272,.266),(0,-1.181,1.985,.102,.133)],20)
    for s in (-1,1):
        def p(x,y,z):return (x*s,y,z)
        # Tall cupped ears, warm interiors
        leg(coat,[(.207,-1.171,1.785,.119,.108),(.224,-1.167,1.944,.147,.124),(.262,-1.148,2.082,.108,.089),(.309,-1.112,2.238,.048,.052),(.322,-1.114,2.259,.009,.011)],10)

        oval(coat,p(.238,-1.339,1.579),(.137,.219,.147),(0,.15*s,.37*s),n=16)
        oval(coat,p(.178,-1.458,1.545),(.159,.154,.135),n=16)
    body([(-1.431,1.461,.211,.142),(-1.643,1.409,.153,.086),(-1.829,1.409,.134,.061),(-1.902,1.424,.076,.038)])
    body([(-1.434,1.616,.203,.164),(-1.622,1.557,.147,.147),(-1.833,1.534,.143,.098),(-1.92,1.53,.108,.068)])
    for s in [-1,1]:
        oval(coat,(s*.067,-1.791,1.495),(.099,.147,.063),n=16)
    rotate_head(first)

def groom(base,coat):
    # Comb short tapered guard hairs tangent to the fused skin. Increase length at the
    # cheeks, throat, hindquarters and tail and keep the muzzle and paws clear.
    rand=random.Random(8)
    inv=turn.inverted()
    for v in base.data.vertices:
        p,n=v.co,v.normal
        x,y,z=p
        q=pivot+inv@(p-pivot)
        if z<.21 or z>2.012:continue
        size=.054; flow=V((0,.82,-.57))
        if y>1.14:
            size=.125;flow=V((0,.82,-.91))
        elif y<-.82 and z>1.266 and q.y<-.839:
            if q.y<-1.492 or z>1.988:continue
            size=.114 if z<1.75 else .029
            flow=turn@V((.59 if q.x>0 else -.59,.73,-.72))
        elif y<-.45 and z>1.04:
            size=.129;flow=V((.33 if x>0 else -.33,.8 if n.y>-.29 else .15,-.96))
        elif z<.72:
            size=.028;flow=V((.01,.062,-1))
        elif y>.6: size=.058
        if rand.random()>(.356 if size>.11 else .122):continue
        tangent=flow-n*n.dot(flow)
        if tangent.length<.08:continue
        tangent.normalize()
        b=n.cross(tangent)
        length=size*rand.uniform(.61,1.32)
        width=length*rand.uniform(.081,.17)
        direction=tangent+b*rand.uniform(-.22,.22)
        tip=p+(direction+n*rand.uniform(.188,.451))*length
        a=p-n*width*.75
        mid=p+direction*length*.43+n*width*.99
        model.add([a+b*width,a-b*width,a+n*width*1.39,mid+b*width*.8,mid-b*width*.8,mid+n*width,tip],
            [(0,1,2),(0,3,4,1),(1,4,5,2),(2,5,3,0),(3,6,4),(4,6,5),(5,6,3)],coat)

def detail():
    cream=material('Ivory','f1ddbc')
    brown=material('Ear velvet','97755a')
    dark=material('Eyelid','342822')
    ink=material('Night','141113',0,.46)
    amber=material('Honey','f8b657',.08,.22)
    light=material('Glint','fff3e1',.08,.12)
    nose=material('Nose','302728',.03,.36)
    claw=material('Claw','58443d')
    for s in (-1,1):
        for y in [-.75-s*.087,.868+s*.096]:
            for j in [-1.5,-.5,.5,1.5]:
                x=s*.255+j*.065
                yy=y-.206+.021*abs(j)
                oval(cream,(x,yy,.07),(.045,.093,.069),n=12)
                sweep(claw,[(x,yy-.061,.067,.019),(x,yy-.087,.05,.014),(x,yy-.107,.022,.003)],9)
    first=len(model.v)
    for s in [-1,1]:
        def p(x,y,z):return (x*s,y,z)
        lathe(dark,[(.182*s,-1.261,1.887,.065,.034),(.23*s,-1.261,1.963,.107,.042),(.273*s,-1.225,2.084,.077,.037),(.305*s,-1.151,2.216,.016,.021)],14)
        lathe(cream,[(.19*s,-1.292,1.92,.041,.026),(.224*s,-1.292,2.004,.072,.026),(.27*s,-1.248,2.096,.052,.024),(.303*s,-1.178,2.178,.006,.012)],15)
        sweep(brown,[(*p(.121,-1.265,1.957),.021),(*p(.193,-1.222,2.099),.021),(*p(.305,-1.149,2.223),.012)],10)
        # Eyebrows narrow toward the bridge of the nose.
        angle=(0,-.316*s,.454*s)
        oval(dark,p(.146,-1.548,1.689),(.072,.026,.04),angle,16)
        oval(ink,p(.143,-1.564,1.686),(.061,.022,.033),angle,16)
        oval(amber,p(.139,-1.58,1.687),(.033,.022,.027),angle,16)
        oval(ink,p(.136,-1.602,1.687),(.014,.008,.017),angle,14)
        oval(light,p(.129,-1.61,1.698),.006,n=10)
        sweep(dark,[(*p(.057,-1.601,1.636),.003),(*p(.101,-1.593,1.671),.009),(*p(.134,-1.586,1.71),.011),(*p(.18,-1.56,1.724),.012),(*p(.212,-1.522,1.711),.003)],9)
        sweep(cream,[(*p(.084,-1.574,1.721),.009),(*p(.113,-1.56,1.753),.024),(*p(.157,-1.53,1.744),.017),(*p(.182,-1.49,1.74),.004)],10)
        sweep(ink,[(*p(.004,-1.923,1.448),.009),(*p(.094,-1.876,1.424),.009),(*p(.145,-1.777,1.426),.009),(*p(.164,-1.644,1.435),.009),(*p(.185,-1.563,1.459),.007),(*p(.201,-1.499,1.464),.002)],9)
        for j in range(3):
            for k in range(3):
                oval(dark,p(.162-.005*j,-1.755-.032*j,1.483+.019*k-.007*j),.005,n=6)
    lathe(nose,[(0,-1.911,1.474,.032,.03),(0,-1.935,1.515,.079,.064),(0,-1.926,1.558,.097,.075),(0,-1.909,1.588,.087,.066),(0,-1.891,1.603,.047,.044)],22)
    for s in (-1,1):
        oval(ink,(.057*s,-1.982,1.537),(.029,.014,.016),(.17,.21*s,.386*s),n=14)
    rotate_head(first)

def paint(p,n,ids,c):
    # Agouti bands on the mantle, cream belly and stockings, mask, nose blaze and cheek patches.
    k=ids==0
    x,y,z=p[k].T
    local=(p[k]-np.array(pivot))@np.array(turn)+np.array(pivot)
    u,v,_=local.T
    u=abs(u)
    def ramp(a,b,t):return np.clip((t-a)/(b-a),0,1)
    def bell(a,b,w,h):return np.exp(-((u-a)/w)**2-((z-b)/h)**2)
    rgb=np.ones((len(z),3))*.85
    def layer(w,col):rgb[:]+=w[:,None]*(np.array(col)-rgb)
    rng=np.random.default_rng(43)
    noise=rng.normal(0,.039,len(z))
    q=z+noise+.053*np.sin(y*21+z*8)+n[k,2]*.074
    layer(ramp(.37,.82,q),(.64,.411,.224))
    layer(ramp(.91,1.37,q-.16*abs(x)),(.247,.187,.159))
    layer(ramp(1.14,1.58,q),(.079,.064,.061))
    layer(ramp(.42,.13,z),(.97,.811,.626))
    layer(ramp(.03,-.57,n[k,2])*ramp(.14,.34,z),(.91,.708,.48))
    mantle=ramp(-.48,-1.1,y)*ramp(.75,1.15,z)
    layer(mantle,(.325,.254,.209))
    layer(mantle*ramp(.8,.45,np.abs(z-1.2)+abs(x)*1.1+.32*(y+.7)+noise),(.916,.793,.629))
    layer(mantle*np.exp(-((q+.82*abs(x)-1.38)/.098)**2),(.132,.092,.075))
    layer(ramp(1.49,1.855,y+noise),(.062,.044,.038))
    face=ramp(-.894,-1.218,v)*ramp(1.23,1.46,z)*ramp(-.777,-.968,y)
    layer(face,(.291,.233,.193))
    layer(face*ramp(1.78,1.5,z+noise*.41),(.937,.855,.76))
    layer(face*ramp(1.71,1.92,q),(.135,.107,.087))
    layer(face*bell(.22,1.735,.156,.034),(.116,.081,.057))
    layer(face*bell(.14,1.747,.068,.046),(.938,.771,.519))
    layer(face*bell(.16,1.643,.082,.041),(.353,.237,.157))
    layer(face*bell(0,1.806,.065,.177),(.091,.068,.058))
    layer(face*bell(.326,1.626,.06,.099),(.158,.133,.123))
    layer(ramp(-1.53,-1.714,v)*face,(.989,.899,.782))
    layer(face*ramp(1.51,1.619,z+noise*.19)*ramp(-1.518,-1.668,v),(.492,.296,.149))
    layer(ramp(1.892,2.1,z)*ramp(.17,.274,u),(.194,.123,.069))
    layer(ramp(1.18,1.55,z+.065*n[k,2]+noise)*ramp(-1.02,-.75,y),(.076,.059,.056))
    layer(ramp(1.373,1.899,z)*ramp(-.838,-1.1,y)*bell(.246,1.779,.113,.082),(.138,.104,.086))
    layer(ramp(1.91,1.65,v*-1)*bell(0,1.601,.095,.075)*face,(.477,.273,.124))
    layer(ramp(1.24,1.45,y)*ramp(1.955,1.795,y)*ramp(.91,.58,z),(.31,.199,.112))
    layer(ramp(1.655,1.873,y+noise),(.054,.038,.031))
    layer(ramp(1.36,1.735,z)*bell(.259,1.789,.13,.105)*face,(.107,.082,.071))
    layer(ramp(1.32,1.77,z)*bell(.226,1.817,.27,.13)*face*.81,(.14,.119,.105))
    layer(ramp(1.41,1.71,z)*bell(.02,1.802,.053,.128)*face,(.073,.063,.053))
    layer(ramp(1.5,1.74,z)*bell(.128,1.746,.055,.034)*face,(.915,.806,.638))
    layer(ramp(.57,1.18,z)*ramp(-.128,-.56,y)*ramp(-1.35,-.91,y)*ramp(1.176,1.537,z+noise+.51*abs(x)),(.126,.098,.084))
    layer(face*bell(.025,1.686,.077,.132)*.822,(.194,.142,.078))
    layer(face*bell(.106,1.616,.041,.021)*.723,(.299,.236,.156))
    layer(face*bell(.174,1.686,.082,.048)*.716,(.126,.094,.079))
    layer(face*bell(.14,1.755,.098,.023)*.792,(.959,.82,.641))
    rgb*=rng.uniform(.68,1.28,len(z))[:,None]
    c[k,:3]*=np.clip(rgb,0,1)

def trim_tangencies(obj,start,count):
    # Drop individual locks whose sides lie flat against a neighbour or the skin.
    from mathutils.bvhtree import BVHTree
    bm=bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    bm.normal_update()
    bm.faces.ensure_lookup_table()
    tree=BVHTree.FromBMesh(bm)
    def lock(f):
        index=(f.verts[0].index-start)//7
        return index if 0<=index<count else -1
    trim=set()
    for f in bm.faces:
        center=f.calc_center_median()
        a=lock(f)
        for loc,no,index,_ in tree.find_nearest_range(center,.0008):
            b=lock(bm.faces[index])
            if a!=b and abs(f.normal.dot(no))>.997:
                trim.add(max(a,b))
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if (v.index-start)//7 in trim],context='VERTS')
    bm.to_mesh(obj.data)
    bm.free()

def wolf():
    global model
    bpy.ops.wm.read_factory_settings(use_empty=True)
    model=Model()
    coat=material('Coat','fff9f0',0,.86)
    foundation(coat)
    base=model.finalize('Wolf',1)
    base.select_set(True)
    bpy.context.view_layer.objects.active=base
    base.data.remesh_voxel_size=.023
    bpy.ops.object.voxel_remesh()
    bm=bmesh.new()
    bm.from_mesh(base.data)
    for _ in range(4):
        bmesh.ops.smooth_vert(bm,verts=list(bm.verts),factor=.72,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    bm.to_mesh(base.data)
    bm.free()
    for face in base.data.polygons:face.use_smooth=True
    base.data.update()
    model=Model()
    groom(base,coat)
    hair_count=len(model.v)//7
    detail()
    overlay=model.finalize('Guard hairs',1)
    overlay.select_set(True)
    bpy.ops.object.join()
    trim_tangencies(base,len(base.data.vertices)-len(model.v),hair_count)
    for v in base.data.vertices:
        v.co.z+=.2*min(1,v.co.z/.69)
        v.co*=.65
    styles={m.name:('fur' if m.name in ['Coat','Ivory','Ear velvet'] else 'plain') for m in base.data.materials}
    def pigment(p,n,i,c):
        coords=p/.65
        coords[:,2]-=.2*np.minimum(1,coords[:,2]/.89)
        paint(coords,n,i,c)
    publish(base,root/'wolf.glb',styles,paint=pigment)

if __name__=='__main__':
    if not args or 'knight' in args:
        runpy.run_path(str(root/'knight.py'),run_name='__main__')
    if not args or 'wolf' in args:
        wolf()
