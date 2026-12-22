"""The Knight of the Lily, after the Codex illustration.
Blender 5.2, run in a fresh background process with -P knight.py.
Working coordinates are right, towards the viewer, down. 350 units per metre.
The plate seams, embroidered heraldry and frayed hems are modeled in relief.
"""
import bpy, bmesh, sys, json, random, struct, zlib
from math import pi, tau, sin, cos, sqrt, radians, exp
from mathutils import Vector as V, Matrix
from mathutils.bvhtree import BVHTree
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent
args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
quick = 'draft' in args
bpy.ops.wm.read_factory_settings(use_empty=True)
verts, faces, paint, mats, styles = [], [], [], [], {}
rng = random.Random(472)
X,Y,Z = V((1,0,0)),V((0,1,0)),V((0,0,1))

def pigment(name, code, metal, rough, style='plate'):
    m=bpy.data.materials.new(name)
    bs=m.node_tree.nodes['Principled BSDF']
    color=tuple((v/255)**2.2 for v in bytes.fromhex(code))+(1,)
    m.diffuse_color=color
    bs.inputs['Base Color'].default_value=color
    bs.inputs['Metallic'].default_value=metal
    bs.inputs['Roughness'].default_value=rough
    m.use_backface_culling=True
    styles[name]=style
    mats.append(m)
    return len(mats)-1

steel=pigment("Tempered silver","b5b3b0",.78,.39)
edge=pigment("Polished roll","e7dbbd",.82,.29)
iron=pigment("Blued steel","6b6560",.76,.48)
blade=pigment("Blade","dad6d1",.85,.29)
brass=pigment("Antique brass","b18a53",.8,.39)
gold=pigment("Burnished gold","ebc787",.77,.33)
ink=pigment("Recess","1b1617",.16,.73,'plain')
mail=pigment("Riveted mail","766f63",.66,.61,'mail')
leather=pigment("Oiled hide","6c422b",.03,.62,'leather')
binding=pigment("Binding","ab7d51",.08,.6,'leather')
sole=pigment("Sole","35231b",0,.76,'leather')
blue=pigment("Woad","405067",.025,.9,'linen')
linen=pigment("Flax","ead4ad",0,.94,'linen')

def rot(a): return Matrix.Rotation(radians(a),3,'Z')
def lerp(a,b,t): return a+(b-a)*t
def samples(n): return [i/n for i in range(n+1)]
def mix(table,t):
    j=max(0,min(len(table)-2,int(t)))
    return tuple(lerp(a,b,t-j) for a,b in zip(table[j],table[j+1]))

def add(points,polys,mat,smooth=True):
    off=len(verts)
    verts.extend(points)
    for j,f in enumerate(polys):
        faces.append(tuple(off+k for k in f))
        paint.append((mat(j) if callable(mat) else mat,smooth))

def solid(rows,mat,smooth=True,loop=False):
    n=len(rows[0])
    end=n*(len(rows)-1)
    fs=[(i+j,i+(j+1)%n,(i+n+(j+1)%n)%(end+n),(i+n+j)%(end+n))
        for i in range(0,end+n*int(loop),n) for j in range(n)]
    if not loop: fs.extend([tuple(range(n)),tuple(range(end,end+n))])
    add([p for row in rows for p in row],fs,mat,smooth)

def cord(path,r,mat,n=7,loop=False):
    # Parallel transport keeps the rolls stable on tight bends.
    path=list(map(V,path))
    v=Z
    rows=[]
    for j,p in enumerate(path):
        axis=(path[(j+1)%len(path) if loop else min(j+1,len(path)-1)]-path[j-1 if loop or j else 0]).normalized()
        if abs(v.dot(axis))>.98: v=min((X,Y,Z),key=lambda d:abs(d.dot(axis)))
        u=v.cross(axis).normalized()
        v=axis.cross(u)
        radius=r[j] if isinstance(r,list) else r
        rows.append([p+(u*cos(k*tau/n)+v*sin(k*tau/n))*radius for k in range(n)])
    solid(rows,mat,loop=loop)

def bead(p,r,mat=brass,n=8,R=None):
    if isinstance(r,(float,int)): r=(r,r,r)
    R=R if R is not None else Matrix.Identity(3)
    def sphere(a,b):
        return V(p)+R@V((r[0]*cos(a)*cos(b),r[1]*sin(a)*cos(b),r[2]*sin(b)))
    solid([[sphere(i*tau/n,b) for i in range(n)] for b in [pi*(t-.5)*.91 for t in samples(max(3,n//2))]],mat)

def sheet(fn,m,n,mat,offset,flat=False):
    # Watertight two-sided panel with a perimeter wall.
    pts=[fn(i/m,j/n) for j in range(n+1) for i in range(m+1)]
    k=len(pts)
    pts+=[p+(offset(i%(m+1)/m,i//(m+1)/n) if callable(offset) else offset) for i,p in enumerate(pts)]
    fs=[(i,i+1,i+m+2,i+m+1) for i in range(k-m-1) if i%(m+1)!=m]
    rim=list(range(m))+list(range(m,k-m-1,m+1))+list(range(k-1,k-m-1,-1))+list(range(k-m-1,0,-m-1))
    fs+=[tuple(i+k for i in f) for f in fs]
    fs.extend((i,j,j+k,i+k) for i,j in zip(rim,rim[1:]+rim[:1]))
    add(pts,fs,mat,not flat)

def ellipse(x,d,h,w,b,a=0):
    center=V((x,d,h))
    R=rot(a)
    return lambda t:center+R@V((w*sin(t),b*cos(t),0))

def shell(profile,mat=steel,n=28,warp=None,angle=0,flat=False):
    def loc(j,t):
        p=ellipse(*profile[j],angle)(t)
        return warp(p,j,t) if warp else p
    solid([[loc(j,tau*i/n) for i in range(n)] for j in range(len(profile))],mat,not flat)
    return loc

def roll(fn,j,r=1.15,mat=brass,n=32):
    cord([fn(j,tau*i/n) for i in range(n)],r,mat,6,True)

def disk(p,normal,rad,depth,mat,n=16):
    axis=V(normal).normalized()
    v=axis.orthogonal().normalized()
    u=axis.cross(v)
    solid([[V(p)+axis*z*depth+(u*cos(i*tau/n)+v*sin(i*tau/n))*r*rad for i in range(n)]
           for z,r in [(-.6,.89),(-.4,1),(.35,1),(.56,.85)]],mat)

def cubic(a,b,c,d,t):
    return a*(1-t)**3+b*3*t*(1-t)**2+c*3*t*t*(1-t)+d*t**3

def lily(fn,mat,normal=Y):
    # Each petal tapers to an acute tip. fn wraps the appliqué onto a curved surface.
    def petal(left,right,n):
        l=list(map(V,left)); r=list(map(V,right))
        def pt(u,v):
            a=cubic(*l,v)
            b=cubic(*r,v)
            p=lerp(a,b,u)
            return fn(*p)+normal*(.315 if n==6 else 0)
        sheet(pt,3,n,mat,normal*-.88)
    petal([(-.012,-.99),(-.61,-.50),(-.05,-.47),(-.022,.32)],
          [(.012,-.99),(.61,-.50),(.05,-.47),(.022,.32)],13)
    for s in (-1,1):
        petal([(s*x,y) for x,y in [(.05,.33),(.19,-.65),(.91,-.30),(.48,.13)]],
              [(s*x,y) for x,y in [(.11,.34),(.16,-.03),(.45,-.06),(.46,.14)]],16)
        petal([(s*x,y) for x,y in [(.125,.36),(.142,.53),(.32,.68),(.345,.49)]],
              [(s*x,y) for x,y in [(.195,.36),(.205,.47),(.25,.52),(.33,.48)]],7)
    petal([(-.066,.36),(-.026,.56),(-.195,.70),(-.012,.86)],[(.066,.36),(.026,.56),(.195,.70),(.012,.86)],6)
    sheet(lambda u,v:fn(.58*(u-.5),.29+v*.098)+normal*.52,6,1,mat,-normal*1.215)

def seal(p,r,a=0):
    p=V(p); R=rot(a)
    for z,scale,mat in [(0,1,iron),(.115,.94,brass),(.247,.79,blue)]:
        disk(p+R@Y*z*r,R@Y,r*scale,r*.19,mat,24)
    cord([p+R@V((r*.86*sin(t*tau),r*.226,r*.86*cos(t*tau))) for t in samples(32)[:-1]],r*.055,gold,6,True)
    lily(lambda x,h:p+R@V((x*r*.73,r*.356+.44,h*r*.72)),gold,R@Y)


def helm():
    # Tall sallet with flared neck guard, a crested skull and a hinged bevor.
    R=rot(-38)
    def at(x,d,h):return V((390,7,0))+R@V((x,d,h))
    def skull(p,j,t):
        return at(*p)+Z*((max(0,j-5)*3.5)*(-cos(t)+.3)+2*cos(t))
    crown=shell([(0,-13,54,2,3),(0,-11,58,10,15),(0,-8,64,20,25),
                 (0,-5,76,30,33),(0,-2,92,35,38),(0,-1,101,35,40),
                 (0,-2,111,32,34),(0,-4,124,31,28),(0,-4,132,36,39)],
                 steel,40,skull)
    cord([crown(8,pi*(.5+u)) for u in samples(26)],1.56,brass,8)
    # Raised comb and scalloped brow, anchored by the two pivot discs.
    ridge=[crown(i,pi) for i in range(8,0,-1)]+[at(0,-15,53),at(0,-9,54)]+[crown(i,0) for i in range(1,6)]
    cord(ridge,[1.5,1.55,1.67,1.72,1.85,2,2.3,2.6,3,2.7,2.1,1.9,1.8,1.72,1.62],brass,9)
    shell([(390,9,95,32,39),(390,9,106,31,38),(390,9,134,26,26)],ink,32,angle=-38)
    for s in (-1,1):
        def cheek(u,v):
            # split across the centre to retain the sharp prow
            w=lerp(37,34,v)
            return at(s*(w*u+.2),lerp(55,50,v)*(1-u)+u*1.5+sin(pi*u)*12.8,
                    lerp(109-9*u,153-22*u,v)-sin(pi*u)*1.5)
        def upper(u,v):
            return at(s*(36*u+.18),lerp(32,55,v)*(1-u)+u+sin(pi*u)*lerp(14,12.1,v),
                      lerp(82+11*u,101-4*u,v)-sin(pi*u)*2.0)
        for fn in (cheek,upper):
            sheet(fn,14,5,steel,R@V((-s*.105,-3.2,0)))
            for v in (0,1):
                cord([fn(u,v) for u in samples(16)],1.13,brass)
        cord([cheek(1,v) for v in samples(9)],1.1,gold)

        for j in range(4):
            for i in range(5-j%2):
                u=.127+i*.158+.075*(j%2); v=.163+j*.209
                if u>.78 and j==0:continue
                c=cheek(u,v)
                normal=(cheek(u+.01,v)-c).cross(cheek(u,v+.01)-c).normalized()*-s
                disk(c,normal,1.74,.6,iron,10)
                disk(c+normal*.32,normal,1.3,.28,ink,10)
        for r,k,m in [(6,35,iron),(5.2,36,brass),(3.95,38,edge),(2.3,39,iron)]:
            disk(at(k*s,1,96),R@X*s,r,2.5,m)
        ribbon=[at(35*s,1,96)]
        for u in samples(14):
            j=4-1.7*u
            a=s*1.5*(1-u)
            ribbon.append(lerp(crown(int(j),a),crown(int(j)+1,a),j%1))
        cord(ribbon,1.44,brass)
        for t in [.15,.37,.6,.85]:
            bead(upper(t,.78),1.23,gold)
    for fn in (cheek,upper): cord([fn(0,v) for v in samples(7)],1.45,gold)
    shell([(390,3,111,25,26),(390,4,141,28,29),(390,2,166,37,35),(390,0,176,41,34)],mail)
    for j in range(3):
        w=36+10*j
        c=shell([(390,0,148+j*10,w,w+1),(390,0,154+j*10,w+1,w+2),
                 (390,0,160+j*10,w+9,w+12)],steel,32,lambda p,i,t:p+Y*1.6+Z*((.35+.65*cos(t))*(4+4*j)+sin(t)*3),22)
        roll(c,-1,1.38,brass)
        if j==0:roll(c,0,1,brass)
        for a in ([-1.22,0,1.22] if j!=1 else [-1.22,0]):bead(c(1,a),2,brass)

def body():
    # Tailor the chest about an oblique axis. The split follows the ribs.
    profile=[(390,0,148,31,28),(390,0,157,37,27),(390,0,171,49,33),
             (390,0,201,66,48),(390,0,228,69,54),(389,1,255,66,48),
             (389,1,275,60,44),(389,1,286,63,47),(389,1,297,59,45),
             (389,2,320,57,41),(389,2,346,67,44)]
    def chest(a,h):
        j=next((j for j in range(len(profile)-1) if h<=profile[j+1][2]),len(profile)-2)
        x,d,z,w,b=mix(profile,j+(h-profile[j][2])/(profile[j+1][2]-profile[j][2]))
        ripple=sin(7*a+h*.058)*1.5+sin(12*a-h*.063)*.9+sin(17*a+h*.16)*.64
        buckle=exp(-((h-278)/11)**2)*sin(2*a+h*.38)*3
        return ellipse(x,d,h,w+ripple,b+ripple+buckle,22)(a)
    count=64
    def heraldry(i):
        a=((i%count+.5)/count*tau+pi)%tau-pi
        return blue if (0<a<1.14 or -pi<a<-1.32) else linen
    solid([[chest(i*tau/count,h) for i in range(count)]
          for h in sorted(set([p[2] for p in profile]+list(range(153,347,5))))],heraldry)
    def emblem(u,h):
        return chest(u*.62,239+h*43)+rot(22)@Y*1.32
    first=len(verts)
    lily(emblem,linen)
    for j in range(len(faces)-1,-1,-1):
        if min(faces[j])<first: break
        centre=sum((verts[k] for k in faces[j]),V())/len(faces[j])
        if (rot(-22)@(centre-V((389,1,0)))).x < 0: paint[j]=(blue,True)
    # Separate panels of weighty cloth over a short chain hauberk.
    shell([(390,0,313,54,41),(391,3,369,68,62),(391,4,431,79,77)],mail,40,lambda p,j,t:p+Z*(sin(12*t)*2+sin(3*t)*4))
    for j,(a0,a1) in enumerate([(-1.78,-.115),(.065,1.7),(1.72,3.21),(3.24,4.47)]):
        lengths=[123,247,241,183]
        def hem(u):
            wave=sin(26*u+3*j)*7+cos(15*u)*6
            if j==1:wave+=25*sin(u*pi)-37*u**3
            if j==2:wave-=34*(1-u)
            return lengths[j]+wave+rng.uniform(-6,5)+(rng.uniform(6,18) if rng.random()<.14 else 0)
        m=64
        torn=[hem(i/m) for i in range(m+1)]
        def fold(u,v):
            a=lerp(a0,a1,u)

            swirl=sin(u*22+v*3+j)*7+sin(u*44-v*4)*3.5+cos(13*u+v)*6
            length=torn[round(u*m)]
            h=299+v*(lengths[j]+(length-lengths[j])*v**4)
            r=swirl*(.12+v*.99)
            w=54+min(1,(h-299)/82)*42+v*8+r
            b=48+min(1,(h-302)/74)*37+v*10+r
            p=ellipse(390,1,h,w,b,22)(a)
            if j==1:
                openout=min(1,v*3.1)
                left=380-9*sin(v*pi)+1*v
                right=454+13*sin(2*pi*v)-6*v
                seam=.09+.64*max(0,sin((v-.16)*tau*.79))+.06*v
                t=u*seam/.3125 if u<=.3125 else seam+(u-.3125)*(1-seam)/.6875
                front=V((lerp(left,right,t)+r*.3,83+27*v+sin(t*pi)*9+r,h))
                return lerp(p,front,openout)
            trail=([1,31,72,23][j])*v*v
            return p+X*trail-Y*(0 if j<2 else 68*v**2)
        def flag(k):
            u=(k%m+.5)/m;v=(k//m%24+.5)/24
            if j==1:return blue if u<.3125 else linen
            if j==0:return linen if u>.47 else blue
            return blue if u<.72 else linen
        sheet(fold,m,24,flag, -Y*1.4 if j==1 else lambda u,v:rot(22-lerp(a0,a1,u)*180/pi)@Y*-1.4)


def legs():
    for s in [-1,1]:
        x=399+57*s
        d=s*47
        # Thigh, knee, greave with a fluted central ridge
        shell([(390+s*35,s*18,328,27,23),(395+47*s,d*.77,391,25,28),
               (x,d,454,24,28),(x,d,491,24,27)],iron)
        for k in range(2):
            b=shell([(x,d,435+22*k,26,31),(x,d,447+22*k,27,32),(x,d,455+22*k,29,34)],steel,22,
                    lambda p,j,t:p+Z*(cos(t)*6+sin(t)*s*6))
            roll(b,-1,1.1,brass)
        foot=x+s*(26 if s==1 else -6)
        shin=shell([(x,d,495,24,29),(x+s*1,d-5,513,26,31),(x+s*4,d-9,546,25,31),
                    (lerp(x,foot,.8),d-12,598,17,19),(foot,d-14,623,16,19),(foot,d-12,647,22,26)],steel,24,
                   lambda p,j,t:p+Y*max(0,cos(t))**14*4+Z*(5*s*sin(t) if j==5 else 0),-s*21)
        roll(shin,-1,1.45,brass,24)
        cord([shin(j,0) for j in range(6)],1,edge)
        for t in [s*1.38,-s*1.38]:
            cord([shin(j,t) for j in range(6)],1.3,iron)
            for k in [2,4,5]:bead(shin(k,t),2.3,brass)
        for i in [1,0]:
            cuff=shell([(x,d,491+17*i,28,30),(x,d,504+17*i,30,34)],iron if i else steel,24,
                        lambda p,j,t:p+Z*(8*cos(t)+6*cos(2*t)))
            roll(cuff,-1,1,brass,24)
        knee=shell([(x,d,457,23,29),(x,d+1,467,28,35),(x,d+3,484,29,38),
                    (x,d,499,26,34),(x,d,508,23,28)],steel,22,
                   lambda p,j,t:p+Z*((j-2)*6*cos(t)+sin(t)*s*5)+Y*max(0,cos(t))**16*6,-s*21)
        for j in [0,-1]:roll(knee,j,1.45,brass,22)
        cord([knee(j,0) for j in range(5)],1,edge)
        # Set the small greave catches directly on the side seam.
        for h in [.29,.82]:
            bead(lerp(shin(2,s*1.38),shin(3,s*1.38),h),2.5,brass)
        for j in [-1,1]:
            c=V((x+j*27,d-4,481))
            disk(c,X*j,10,7,iron)
            disk(c+X*j*4,X*j,7,3,brass)
            bead(c+X*j*6,3.6,edge)
        # Leather sole and overlapping sabatons tapering over the toe.
        a=-s*(29 if s==1 else 57)
        R=rot(a)
        origin=V((foot,d-15,0))
        def boot(u,v,h):return origin+R@V((u,v,min(h,690)))
        def band(rows,mat):
            solid([[boot(w*sin(t*tau),v,h-b*cos(t*tau)) for t in samples(20)[:-1]] for v,h,w,b in rows],mat)
        band([(-25,675,14,12),(-18,666,21,24),(18,667,23,23),(47,672,24,18),(73,677,20,13),(90,678,5,8)],sole)
        shell([(foot,d-15,675,20,25),(foot,d-15,686,21,26),(foot,d-15,690,20,25)],sole,20,angle=a)
        band([(-24,657,16,27),(-11,651,21,30),(7,656,21,23),(24,666,22,17),(48,670,21,12),(72,676,17,8),(91,678,5,7)],iron)
        for k in range(6):
            t=k/5;v=0+k*13; w=23+sin(t*pi)*2.1-t*t*2
            top=624+39*t**.76
            bottom=683.3
            h=(top+bottom)/2;b=(bottom-top)/2
            band([(v-10,h-3,w-.85,b+2),(v+4,h,w+1,b+1),(v+10,h+2,w,b-1)],steel)
            cord([boot(w*sin(u),v+10,h+2-(b-1)*cos(u)) for u in [i*pi/16 for i in range(-9,10)]],1.05,brass)
            for j in (-1,1):bead(boot((w+.5)*j,v+5,h-1),1.42,brass)
        band([(68,675,20.55,11.25),(78,676,18,10.4),(91,678,9,8),(95,679,3,5)],steel)
        cord([boot(0,v,h) for v,h in [(71,663),(78,665),(91,670),(95,675)]],1.1,edge)

def arms():
    for s in [-1,1]:
        x,d=390+s*69,s*34
        ex,ed=(311,-19) if s<0 else (518,40)
        shell([(x,d,162,22,20),(x,d,197,30,35),(lerp(x,ex,.4),d,235,23,25),
               (ex,ed,278,24,27),(ex,ed,305,19,21)],mail)
        # Shoulder lames descend diagonally over a flexible mail sleeve.
        for j in range(4,-1,-1):
            h=172+j*19
            c=lerp(x,ex,.18+j*.161)
            width=37-j*3.7
            def shape(p,k,t):
                return p+Z*((s*sin(t)*(.34*width)+6*cos(t))*(1 if j else .15+.13*k))
            if j==0:
                rows=[(x,d,147,8,10),(x,d,150,19,21),(x+s*2,d,158,31,34),
                      (c,d,174,38,40),(c+s*2,d,192,40,43),(c+s*3,d,198,41,44)]
            else:
                rows=[(c-s*5,d,h-12,width-3,width+3),(c,d,h+5,width,width+6),
                      (c+s*4,d,h+20,width+2,width+7),(c+s*6,d,h+25,width+4,width+9)]
            b=shell(rows,steel,28,shape)
            roll(b,-1,1.43,brass,28)
            for t in [-.61*s,.48*s,1.64*s,2.6*s,3.6*s]:
                if j<4:bead(lerp(b(-2,t),b(-1,t),.23),1.83,brass)
        if s==1:
            cord([(456,48,190),(430,75,191)],11,iron,16)
            seal((430,75,191),17,25)
        # Winged couter
        bead((ex,ed,285),(26,28,29),iron,16)
        for j in [0,1]:
            e=shell([(ex,ed,257+19*j,22,23),(ex,ed,275+19*j,27,29),(ex,ed,288+19*j,29,32)],steel,24,
                    lambda p,k,t:p+Z*(sin(2*t)*s*7-cos(t)*8)+X*(s*max(0,s*sin(t))**6*(k*2.4)))
            roll(e,-1,1.38,brass,24)
        if s>0:
            # A swept fan protects the outside of the elbow, its ridge running to the point.
            def fan(u,v):
                x=lerp(487,548,u)
                h=lerp(276,300,v)-sin(pi*u)*11+u*10+sin(pi*2*u)*4
                d=43+sin(u*pi)*34+cos(pi*u)*3+sin(pi*v)*7
                return V((x,d,h))+Z*(2*v-1)*max(0,1-abs(u-.68)*2)*7
            sheet(fan,18,6,steel,-Y*5)
            for v in (0,1):
                cord([fan(t,v) for t in samples(21)],1.4,brass)
            for u in (0,1):
                cord([fan(u,t) for t in samples(8)],1.3,brass)
            for u in (.12,.9):bead(fan(u,.46),2.12,brass)
            fore=shell([(511,44,294,20,22),(507,49,310,26,28),(504,52,330,24,26),(500,56,369,16,19),(500,56,382,18,20)],steel,24,
                       lambda p,j,t:p+Y*max(0,cos(t))**8*4+Z*(sin(t)*-9))
            cord([fore(i,0) for i in range(5)],1,edge)
            roll(fore,1,1.6,brass)
            for j in [0,1]:
                cuff=shell([(500,56,359+j*15,24-j*3,26-j*3),(500,56,375+j*15,19,22),(500,56,386+j*15,20.5,23.2)],steel,24,
                            lambda p,k,t:p+Z*(-sin(t)*9+5*cos(t)))
                roll(cuff,0,1.6,brass,24)
            bead((496,60,405),(20,18,24),sole)
        else:
            cord([(310,-18,279),(303,7,286),(290,39,284),(273,74,283),(254,94,283)],[22,27,24,18,17],steel,24)
            for i in range(3):
                c=V((308-i*14,1+i*31,283))
                v=V((-.46,.89,0))
                disk(c,v,[29,26,23][i],9,iron,24)
                disk(c+v*3,v,[30,27,24][i],3,brass,24)
            bead((250,97,284),(21.3,18.8,21.2),sole)

def sword():
    R=Matrix.Rotation(radians(6.3),3,'Y')
    def point(x,d,h):return V((256,97,328))+R@V((x,d,h-328))
    def axis(p,j,t):return point(*p)
    grip=shell([(0,0,231,7.5,8),(0,0,276,8,8),(0,0,318,8,8),(0,0,333,11,11)],leather,16,axis)
    bead(point(0,0,228),13,brass,16)
    seal(point(0,10,228),11)
    for k in range(12):
        if k in (5,6,7):continue
        cord([point(8*sin(t*tau),8*cos(t*tau),240+k*7+7*t) for t in samples(15)],1.24,binding)
    for h in [242,316,323]:
        b=shell([(0,0,h-2,9,9),(0,0,h+2,9.6,9.6)],brass,18,axis)
        roll(b,-1,.95,gold,18)
    cross=[(-51,341,3),(-45,338,5),(-36,335,4),(-17,331,5),(0,331,9),(17,331,5),(36,335,4),(45,338,5),(51,341,3)]
    solid([[point(x,r*cos(t*tau),h+r*sin(t*tau)) for t in samples(12)[:-1]] for x,h,r in cross],brass)
    for s in [-1,1]:
        bead(point(s*46,0,337),(5,7,7),brass,12)
        bead(point(s*46,6,337),2.6,iron)
        cord([point(s*x,d,h) for x,d,h in [(50,0,343),(52,0,338),(50,0,332),(46,0,329)]],[2,2.8,2,1],gold)
    for sg in (-1,1):
        cord([point(x,r*.73,h+sg*r*.64) for x,h,r in cross],.9,gold)
    def fuller(i):return [blade,edge,blade,iron,blade,edge,blade,steel][i%8]
    solid([[point(w*x,b*y,h) for x,y in [(0,1),(.78,.42),(1,0),(.78,-.42),(0,-1),(-.78,-.42),(-1,0),(-.78,.42)]]
            for h,w,b in [(334,14,4),(350,14,4.3),(603,9.2,3.4),(656,7,3),(690,.32,.25)]],fuller,False)
    for s in (-1,1):
        cord([point(s*x,d,h) for x,d,h in [(0,8,345),(7,6,337),(14,5,335),(23,4,335)]],1.2,gold)
        cord([point(s*2.3,4.36,346),point(s*2,4.16,401),point(s*1.8,3.85,508)],[.88,.62,.18],iron)


def accessories():
    # A crossed double belt, stitched borders and the long loose strap ends.
    for k in range(2):
        def belt(t,j=0):
            a=t*tau
            return V((389+(63.9+k*3)*sin(a),1+(50+k*5)*cos(a),301+k*7+(6 if k==0 else -8)*sin(a+.31)+j))
        solid([[belt(t,j) for t in samples(60)[:-1]] for j in (-7,7)],leather)
        for j in [-6.5,6.5]:
            cord([belt(t,j) for t in samples(60)[:-1]],.94,sole,6,True)
        for i in range(20):
            if (k==0 and i in [0,1,5,6,7]) or (k==1 and i in [7,12]):continue
            a=(i+.3)/20
            v=V((sin(a*tau),cos(a*tau),0))
            disk(belt(a),v,1.58,2.2,brass,9)
    def hanging(ctrl,width):
        def path(t):
            return cubic(*map(V,ctrl),t)
        def belt(t,u):
            tangent=path(min(1,t+.01))-path(max(0,t-.01))
            return path(t)+tangent.cross(Y).normalized()*u*width*min(1,(1.028-t)*8)
        sheet(lambda u,v:belt(v,2*u-1),3,24,leather,-Y*3)
        for s in [-1,1]:
            cord([belt(t,s*.91) for t in samples(22)],.85,sole,5)
        for t in [.25,.41,.57,.73]:
            disk(path(t),Y,1.95,1.36,brass,9)
        for t in [.9,.93]:
            cord([belt(t,-.92),belt(t,.92)],1.4,brass)
    hanging([(373,55,309),(404,82,335),(467,103,369),(479,83,396)],7)
    hanging([(412,51,305),(424,98,331),(423,110,392),(435,116,432)],7.8)
    hanging([(407,52,292),(390,71,307),(355,78,333),(340,81,351)],8.3)
    hanging([(431,47,306),(443,72,341),(455,78,369),(461,96,394)],5)
    for p,r,a in [((371,64,315),11,12),((438,42,302),10,-43),((407,57,294),7,-10)]:
        p=V(p)
        cord([p-V((0,13,0)),p+Y*(13 if r==11 else 3)],r*.52,leather)
        seal(p+Y*(13 if r==11 else 3),r,a)
    # A ring of finger lames wrapped round the grip.
    for k in range(4):
        h=269+9.65*k
        x=249+(k-1)*.45+sin(k*1.35)*1.37
        for j in range(3):
            start=-1.44+j*.86
            def knuckle(u,v):
                theta=start+u*.91
                r=22.4+sin(pi*u)*1+sin(v*pi)*1.14-.45*k
                return V((x+r*sin(theta),96+r*cos(theta),h+8.6*v-3*u-2*j+1.6*cos(theta)))
            sheet(knuckle,6,3,steel,lambda u,v:V((-sin(start+u*.91)*5,-cos(start+u*.91)*5,0)))
            cord([knuckle(u,.94) for u in samples(6)],.86,iron,6)
            if j==2:bead(knuckle(.4,.45),1.28,brass)
    cord([(268,94,284),(266,106,273),(260,111,265),(252,115,267)],[10,9,8,6],iron,12)
    for j in range(2): bead((263-j*8,111+j*3,268-2*j),(8,6,7),steel,12)
    # Relaxed gauntlet on the other hand.
    for k in range(4):
        x=482+9*k
        for j in range(3):
            h=399+10.8*j+sin(pi*k/3)*5-k*.75
            d=68+5*sin(pi*k/3)+j*1.7+k*.66
            f=shell([(x-j*2,d,h-6,5,7),(x-j*2,d+1,h+1,5.3,8),
                     (x-j*3,d,h+6,4.45,7),(x-j*3,d-2,h+9,4,5)],steel,10)
            roll(f,2,.69,iron,10)
            if j==0 and k!=2:bead(f(1,0),1.43,brass)
    cord([(482,64,396),(473,68,403),(470,73,412),(468,74,419)],[9,8,7,4],iron,10)
    for i in [0,1]:bead((475-i*5,72+i*3,404+i*9),(6,7,7),steel,10)
    for j in range(2):
        p=shell([(500,59,380+j*10,19,22),(498,61,391+j*10,22,24),(497,62,397+j*10,21,24)],
            steel,24,lambda p,k,t:p+Z*(sin(t)*4+3*cos(2*t)))
        roll(p,-1,1.06,iron,24)
        for t in (-.82,0,.82):bead(p(1,t),1.42,brass)


# Tileable surface detail and vertex occlusion are baked into the portable GLB.
def finish(mesh):
    mesh.calc_loop_triangles()
    uv=mesh.uv_layers.new(name='Field textures')
    points=np.array([list(v.co) for v in mesh.vertices],dtype='f')
    normals=np.array([list(p.normal) for p in mesh.polygons],dtype='f')
    proj=np.abs(normals).argmax(axis=1)
    ix=np.empty(len(mesh.loops),np.int32)
    mesh.loops.foreach_get("vertex_index",ix)
    ids=np.empty(len(mesh.polygons),np.int32)
    mesh.polygons.foreach_get("material_index",ids)
    uvdata=np.empty((len(ix),2),dtype='f')
    for i in range(3):
        mask=np.repeat(proj==i,3)
        uvdata[mask]=points[ix[mask]][:,[(1 if i==0 else 0),(1 if i==2 else 2)]]
    # Hold the scale of the weave and the courses of mail in world units.
    scale=np.array([350/({'mail':27,'plate':91,'linen':87,'plain':100,'leather':73}[styles[m.name]]) for m in mats])
    uvdata*=np.repeat(scale[ids],3)[:,None]
    uv.data.foreach_set("uv",uvdata.flatten())
    # A short hemisphere visibility pass around the folds, joints and rivets.
    tree=BVHTree.FromPolygons([v.co for v in mesh.vertices],[tuple(p.vertices) for p in mesh.polygons],all_triangles=True)
    ao=mesh.color_attributes.new(name='Patina',type='BYTE_COLOR',domain='POINT')
    mesh.color_attributes.active_color=ao
    mesh.color_attributes.render_color_index=0
    rays=[V((sqrt(1-z*z)*cos(i*2.4),sqrt(1-z*z)*sin(i*2.4),z)) for i in range(32) for z in [(i+.5)/16-1]]
    shading=np.empty((len(mesh.vertices),4),dtype='f')
    directions=np.empty_like(points)
    mesh.vertices.foreach_get("normal",directions.ravel())
    for i,co in enumerate(points):
        n=V(directions[i])
        p=V(co)+n*.0012
        occl=0
        for ray in rays:
            weight=n.dot(ray)
            if weight<.025: continue
            dist=tree.ray_cast(p,ray,.105)[3]
            if dist is not None:occl+=weight*(1-dist/.105)
        value=max(.23,1.0-occl*.088)
        shading[i]=(value,value**1.06,value**1.14,1)
    ao.data.foreach_set("color",shading.ravel())
    mesh.update()

def tiles(kind):
    size={'mail':128,'plate':384,'leather':160,'linen':320}[kind]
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
    if kind=='plate':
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
    elif kind=='linen':
        weave=np.sin(tau*xx*110)*np.sin(tau*yy*94)
        val=.918-.09*rust-.14*pits+grain*.117+weave*.15
        warm=pits*.065
        rough=.97+grain*.05
        metal=xx*0
    elif kind=='leather':
        val=.817+grain*.084-rust*.17
        warm=.012
        rough=.94+rust*.13
        metal=xx*0
    else:
        val=np.full_like(xx,.22)
        for row in [0,1]:
            x=(xx*7+row*.5)%1-.5
            y=(yy*5+row*.5)%1-.5
            r=np.sqrt((x+.33*y*(-1)**row)**2+(y*1.34)**2)
            ridge=np.exp(-((r-.384)/.123)**2)
            val=np.maximum(val,.17+ridge*(.75+y*1.08-x*.32))
        warm=.012
        rough=1.05-.62*val
        metal=xx*0+1
    def png(data):
        def chunk(key,body):
            return struct.pack('>I',len(body))+key+body+struct.pack('>I',zlib.crc32(key+body))
        data=(np.clip(np.stack(data,axis=2),0,1)*255).astype('uint8')
        head=struct.pack('>IIBBBBB',size,size,8,2,0,0,0)
        scanlines=b''.join(bytes([0])+r.tobytes() for r in data)
        return bytes.fromhex('89504e470d0a1a0a')+chunk(b'IHDR',head)+chunk(b'IDAT',zlib.compress(scanlines,9))+chunk(b'IEND',b'')
    return png((val+warm,val,val-warm)),png((0*xx+1,rough,metal))

def enrich(path):
    # Embed shared procedural tiles without requiring a shader, external image or extension.
    raw=path.read_bytes()
    n=struct.unpack_from('<I',raw,12)[0]
    data=json.loads(raw[20:20+n])
    buf=bytearray(raw[28+n:])
    data['textures']=[];data['images']=[]
    indices={}
    for m in data['materials']:
        style=styles[m['name']]
        if style=='plain':continue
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


def build():
    mesh=bpy.data.meshes.new('Field armour')
    pts=[((x-390)/350,-d/350,(692-h)/350) for x,d,h in verts]
    mesh.from_pydata(pts,[],faces)
    for mat in mats:mesh.materials.append(mat)
    for face,(index,smooth) in zip(mesh.polygons,paint):
        face.material_index=index
        face.use_smooth=smooth
    assert not mesh.validate()
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    for e in bm.edges:
        if e.calc_face_angle(0)>1.12:e.smooth=False
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    bm.to_mesh(mesh);bm.free()
    mesh.update()
    ob=bpy.data.objects.new('Knight of the Lily',mesh)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.update()
    if not quick: finish(mesh)
    print('faces',len(mesh.polygons),'points',len(mesh.vertices),'dim',list(ob.dimensions),flush=True)
    path=ROOT/'knight.glb'
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_vertex_color='ACTIVE',
        export_cameras=False,export_lights=False,export_animations=False)
    if not quick: enrich(path)
    print(json.dumps(dict(file=str(path),size=path.stat().st_size)))

if __name__=='__main__':
    body()
    arms()
    legs()
    sword()
    accessories()
    helm()
    build()
