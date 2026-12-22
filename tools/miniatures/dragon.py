"""Red dragon miniature • Blender 5.2 --background --factory-startup --python-exit-code 1 -P dragon.py
Surfaces are baked by finish.py."""
from pathlib import Path
import sys,math,bpy,bmesh,random
import numpy as np
from mathutils import Vector as V,Matrix,Euler
from math import sin,cos,pi
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT))
from finish import publish
random.seed(83)
assert bpy.app.background
assert bpy.app.version>=(5,2,0)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
M=[]
def mat(name, color, rough=.57,metal=0, glow=0):
    m=bpy.data.materials.new(name)
    col=tuple((int(color[i:i+2],16)/255)**2.2 for i in [0,2,4])+(1,)
    m.diffuse_color=col
    p=m.node_tree.nodes.get("Principled BSDF")
    p.inputs['Base Color'].default_value=col
    p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metal
    if glow:
        p.inputs['Emission Color'].default_value=col
        p.inputs['Emission Strength'].default_value=glow
    M.append(m)
    return len(M)-1
red=mat('Dragonhide','9c3024')
dark=mat('Oxide','69202a')
deep=mat('Claret','431323')
rust=mat('Cinder','812821')
scarlet=mat('Bloodstone','af3c2f',.44)
high=mat('Vermilion','eb5128',.47)
tan=mat('Antique brass','ddb78b',.53,.12)
gold=mat('Old gold','e2b993',.55,.13)
mid=mat('Chestnut','a57a58')
iv=mat('Ivory','d3b694',.4)
horn=mat('Ochre','936f52')
black=mat('Obsidian','291924',.39)
ink=mat('Ebony','1a0d14')
eye=mat('Flame','ff9500',.3,0,1.5)
tongue=mat('Tongue','cf3654')
mem=mat('Wing membrane','8d312b')
mem2=mat('Wing patina','c88d71')
vertices=[]; faces=[]; smooth=[]; face_mat=[]
T=V((0,0,0)); R=Matrix.Identity(3)
X,Y,Z=V((1,0,0)),V((0,1,0)),V((0,0,1))
def add(vs,fs,m,sm=True):
    j=len(vertices)
    vertices.extend([R@V(v)+T for v in vs])
    faces.extend([tuple(i+j for i in f) for f in fs])
    smooth.extend([sm]*len(fs))
    face_mat.extend(m if isinstance(m,list) else [m]*len(fs))
def loft(rings, m, sm=True):
    n=len(rings[0]); fs=[]; ms=[]
    for i in range(len(rings)-1):
        for j in range(n):
            a=i*n+j; b=i*n+(j+1)%n
            fs.append((a,b,b+n,a+n))
            ms.append(m(i,j) if callable(m) else m)
    fs.extend([tuple(reversed(range(n))),tuple(range(n*(len(rings)-1),n*len(rings)))])
    ms.extend([ms[0],ms[-1]])
    add([p for ring in rings for p in ring],fs,ms,sm)
def oval(p,s,m,rot=(0,0,0),n=12,k=7,sm=True):
    o=V(p); q=Euler(rot).to_matrix()
    rings=[]
    for i in range(k+1):
        a=(i/k-.5)*3.06
        rings.append([o+q@V((s[0]*cos(a)*cos(j*2*pi/n),s[1]*cos(a)*sin(j*2*pi/n),s[2]*sin(a))) for j in range(n)])
    loft(rings,m,sm)
def spline(arr,n):
    points=[V(row) for row in arr]
    result=[]
    for i in range(len(points)-1):
        a,b,c,d=points[max(i-1,0)],points[i],points[i+1],points[min(i+2,len(points)-1)]
        for j in range(n):
            t=j/n
            result.append(b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(-a+3*b-3*c+d))))
    result.append(points[-1])
    return result
def tube(data, m, n=10, sub=1, axis=None, sm=True, step=0):
    pts=spline([v[:3] for v in data],sub)
    radii=spline([(v[3],v[4] if len(v)>4 else v[3]) for v in data],sub)
    frames=[]; rings=[]
    u=V(axis or (1,0,0))
    for i,p in enumerate(pts):
        t=(pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized()
        if abs(t.dot(u))>.95: u=min([X,Y,Z],key=lambda a:abs(a.dot(t)))
        u=(u-t.dot(u)*t).normalized()
        v=t.cross(u)
        rx,ry=[max(.003,e) for e in radii[i]]
        frames.append((p,t,u,v,rx,ry))
        rings.append([p+u*(rx*cos(j*2*pi/n+step))+v*(ry*sin(j*2*pi/n+step)) for j in range(n)])
    loft(rings,m,sm)
    return frames
def thorn(a,b,c,r,m=horn,tip=iv,base=None,n=11):
    def band(i,j):return (base if base is not None and i==0 else m if i<4 else tip)
    tube([(*a,r),(*b,r*.56),(*c,r*.025)],band,n,3)
def plate(a,along,out,w,h,m):
    # A keeled scale bedded in the hide
    up=V(out).normalized(); f=V(along).normalized()
    u=up.cross(f).normalized(); f=u.cross(up)
    o=V(a)
    pts=[o+u*(w*x)+f*(h*y)+up*(w*z) for x,y,z in
        [(-.6,-.42,-.14),(.6,-.42,-.14),(1,.04,-.05),(.68,.53,.09),(0,1,.15),(-.68,.53,.09),(-1,.04,-.05),(0,.04,.28),(0,.34,-.406)]]
    add(pts,[(i,(i+1)%7,7) for i in range(7)]+[((i+1)%7,i,8) for i in range(7)],m,True)

def body():
    path=[(-.22,-1.79,4.57,.351,.358),(-.07,-1.27,4.402,.415,.396),(0,-1.06,3.94,.42,.44),
      (0,-1.08,3.39,.47,.51),(0,-1.23,2.82,.6,.59),(0,-1.19,2.23,.79,.79),(0,-.75,1.78,.93,.88),
      (0,.13,1.56,.85,.76),(0,.87,1.45,.71,.67),(0,1.58,1.4,.69,.64),(0,2.23,1.27,.50,.48),
      (.32,2.858,.956,.401),(.917,3.244,.625,.369),(1.798,3.378,.394,.306),(2.648,3.125,.335,.246),
      (3.579,2.925,.523,.206),(3.674,2.807,1.014,.163),(3.274,2.355,1.386,.132),
      (2.609,2.187,1.53,.094),(2.289,2.096,1.478,.071),(2.243,2.207,1.312,.042),(2.619,2.253,1.218,.008)]
    frames=tube(path,lambda i,j: mid if 5<=j<11 and i<56 else red,32,4)
    # The broad belly plates overlap toward the tail. Smaller, staggered rows
    # of raised scutes follow the transported frame along either flank.
    for i,(p,t,u,v,x,y) in enumerate(frames):
        if i%2 or i==0 or i>=len(frames)-2: continue
        d=(frames[i+2][0]-p).length
        if i<54:
            # Segmented belly armour
            ring=[]
            for r in [0,1,2]:
                line=[]
                f,g,l,b,w,h=frames[i+r]
                for j in range(-4,5):
                    a=j*.129
                    mult=[1.039,1.09,1.048][r]
                    line.append(f+(b*(h*cos(a))+l*(w*sin(a)))*mult+g*(d*(.31-.51*abs(j)/4+.019*r)))
                ring.append(line)
            for r,row in enumerate(ring):
                f,g,l,b,w,h=frames[i+r]
                row.extend([q-(q-f).normalized()*min(.084,h*.32) for q in reversed(row)])
            loft(ring,lambda r,j:(gold if i%6==0 else tan) if r==0 else mid)
        if i<=78:
            a=p-v*y*.876
            leng=(.532 if i<19 else .397 if i<38 else .319)*min(1,(86-i)/28)
            b=a-v*leng*.616+t*leng*.245
            c=a-v*leng+t*leng*.873
            thorn(a,b,c,min(.128,y*.268),rust,red,dark)
    for i,(p,t,u,v,x,y) in enumerate(frames[1:-6],1):
        count=max(6,round(16*(x/.68)**.52))
        angle0=.515 if i<58 else .02
        da=(pi-angle0)/count
        d=(frames[i+1][0]-p).length
        for s in [-1,1]:
            for k in range(count):
                a=(angle0+da*(k+.25+.49*(i%2)))*s
                normal=(u*sin(a)+v*cos(a)).normalized()
                q=p+(u*(x*sin(a))+v*(y*cos(a)))*.997+t*(.27*d*sin(a*3.5)+.11*d*sin(k*3.34+i))
                width=x*da*.649
                plate(q,t,normal,width,min(d*1.31,width*2.01),random.choice([scarlet,red,red,red,rust]))
    for side in [-1,1]:
        for i in range(67,81,3):
            p,t,u,v,x,y=frames[i]
            a=p+side*u*x*.7
            thorn(a,a+t*.11+side*u*.07,a+t*.216+side*u*.092,.043,red,rust)
    thorn((2.186,2.206,1.329),(2.433,2.249,1.215),(2.811,2.151,1.224),.068,red,rust)
def legs():
    for s in [-1,1]:
        for front in [True,False]:
            if front:
                z=1
                limb=tube([(.53*s,-.89,1.98,.35),(.81*s,-.99,1.87,.48),(1.0*s,-.89,1.48,.33),(1.08*s,-.59,1.22,.24),
                    (1.16*s,-.93,.92,.29),(1.19*s,-1.35,.51,.205),(1.15*s,-1.52,.26,.19)],red,24,5)
                x=s*1.15;y=-1.63
                for j in range(4):
                    x0=s*(1.38-.021*j)
                    a=(x0-.036*s,-1.051+.113*j,.887+.111*j)
                    thorn(a,(x0+.092*s,a[1]+.125,a[2]+.071),(x0+.14*s,a[1]+.247,a[2]+.225),.08,horn,iv,rust)
                thorn((1.08*s,-.70,1.24),(1.16*s,-.35,1.36),(1.24*s,-.15,1.66),.178,black,horn)
            else:
                limb=tube([(.45*s,1.22,1.43,.45),(.78*s,1.08,1.38,.555),(.95*s,.66,1.14,.45),(.99*s,.5,.93,.33),
                    (1.04*s,.92,.84,.32),(1.06*s,1.45,.65,.22),(1.11*s,1.23,.33,.20),(1.12*s,1.08,.26,.23)],red,24,5)
                x=1.12*s; y=.94
                for j in range(4):
                    plate((([1.276,1.321,1.366,1.287][j])*s,.8-j*.10,1.63-j*.16),(0,-.47,-1),(s,-.37,.3),.213,.21,[red,scarlet,rust,scarlet][j])
                thorn((1.06*s,1.41,.65),(1.12*s,1.68,.68),(1.2*s,1.94,.86),.135,black,horn)
            for i,(p,t,u,v,w,h) in enumerate(limb):
                if i<3 or i%2==1 or i>len(limb)-3:continue
                for j in range(11):
                    a=(j+.25*(i%4))*2*pi/11
                    out=u*cos(a)+v*sin(a)
                    if out.z<-.67 or out.x*s<-.44:continue
                    point=p+out*w*.968
                    plate(point,t,out,min(w*.319,.116),.149,random.choice([rust,red,scarlet,red]))
            oval((x,y,.209),(.36,.443,.204),rust,n=20)
            for j in [-1.5,-.5,.5,1.5]:
                dx=x+.223*j;dy=y-.32+abs(j)*.071
                tube([(x+.14*j,y-.05,.20,.17),(dx,dy,.166,.168,.16),(dx+.032*j,dy-.174,.143,.116,.106)],red,14,4)
                thorn((dx,dy-.097,.171),(dx+.061*j,dy-.308,.162),(dx+.115*j,dy-.555,.007),.136,horn,iv,black)
                plate((dx,dy+.018,.31),(.1*j,-1,-.32),(0,0,1),.108,.126,scarlet)
            thorn((x- .14*s,y,.275),(x-.38*s,y-.11,.23),(x-.441*s,y-.327,.11),.103,black,horn)

def wings():
    for s in [-1,1]:
        # bent arm terminating in the carpus
        def pose(x,y,z):
            # Fan the far wing out behind the shoulder and bend the near one toward the viewer.
            d=max(0,min(1,(z-2.23)*.57))
            if s<0:return (-x-.89*d,y-.49*d-.144,z-.212*d)
            return (x-.32*d,y-.12*d,z+.171*d)
        wrist=V(pose(2.74,.025,4.83))
        arm=[(s*.45,-.61,2.07,.39),(s*.89,-.39,2.50,.315),(s*1.16,.33,2.93,.225),(s*1.32,.79,3.08,.208),
            (s*1.80,.42,3.63,.177),(s*2.33,.09,4.26,.144),(*wrist,.187)]
        arm=[(*pose(abs(x),y,z),r) if i>0 and i<6 else (x,y,z,r) for i,(x,y,z,r) in enumerate(arm)]
        shoulder=tube(arm,red,18,3)
        for i in range(9,18):
            p,t,u,v,w,_=shoulder[i]
            out=V((.35*s,-1,.12)).normalized()
            plate(p+out*w*.88,t,out,w*.91,.165,[red,scarlet,rust][i%3])
        oval(wrist,(.2,.21,.2),rust)
        thorn(wrist,wrist+V((-.21*s,-.12,.096)),wrist+V((-.368*s,-.164,-.16)),.14,horn,iv,black)
        thorn(pose(1.30,.71,3.07),pose(1.40,1.13,3.15),pose(1.35,1.48,3.40),.16,black,horn)
        # Fingers stretched apart along the wing's trailing edge
        fingers=[
          [(2.74,.025,4.83),(3.04,.17,5.041),(3.39,.323,5.224),(3.846,.455,5.405),(4.206,.57,5.486)],
          [(2.74,.025,4.83),(3.42,.24,4.79),(4.083,.544,4.561),(4.659,.913,4.078),(5.01,1.09,3.579)],
          [(2.74,.025,4.83),(3.397,.24,4.406),(4.016,.535,3.841),(4.46,.88,3.095),(4.697,1.32,2.24)],
          [(2.74,.025,4.83),(3.088,.315,4.183),(3.452,.875,3.304),(3.61,1.283,2.271),(3.53,1.783,1.643)],
          [(2.74,.025,4.83),(2.845,.49,3.871),(2.671,1.135,3.018),(2.283,1.615,2.285),(1.92,2.04,1.973)],
          [(2.74,.025,4.83),(2.33,.09,4.26),(1.80,.42,3.63),(1.32,.79,3.08),(.56,-.48,2.06)]
        ]
        basis=[spline([pose(x,y-(.334 if s<0 and j<5 else 0)*k*.25,z-(.356 if s<0 and j<4 else 0)*k*.25) for k,(x,y,z) in enumerate(finger)],6) for j,finger in enumerate(fingers)]
        for j,row in enumerate(basis[:-1]):
            tube([(*p,(.108-j*.008)*(1-i/32)**.82+.019) for i,p in enumerate(row)],scarlet if j in [0,2] else red,12)
            if j<=4:
                tip=row[-1]
                tangent=(tip-row[-2]).normalized()
                r=.11 if not j else .071
                oval(tip,(r,r*.96,r*.95),rust)
                thorn(tip-tangent*r*.42,tip+tangent*.207-Z*.037,tip+tangent*(.42 if j==0 else .228)-Z*.218,r*.87,horn,iv,black)
                for k in range(1,4):
                    a=tip-tangent*(k*.078)
                    tube([(*(a-.039*tangent),r*.74),(*a,r*.856),(*(a+.023*tangent),r*.67)],red,11,axis=Y)
            other=basis[j+1]
            grid=[]
            for i in range(1,len(row)):
                t=i/(len(row)-1)
                band=[]
                for k in range(19):
                    f=k/18; arch=sin(pi*f)
                    p=row[i].lerp(other[i],f)
                    if k==0: p+=(other[i]-p).normalized()*.006
                    if k==18: p+=(row[i]-p).normalized()*.006
                    p+=(wrist-p).normalized()*arch*(.33+.06*j)*t**4
                    if j<4:
                        # Small slits and scallops break the windward edge of each sail.
                        cut=max(0,1-abs(k-(5+j*3))/1.48)*(.372+.131*(j%2))
                        p+=(wrist-p).normalized()*(cut+.029*sin(k*9+j))*t**14*arch
                    p.y+=(.346+.017*sin(k*1.6+t*3))*sin(t*pi*.94)*arch
                    band.append(p)
                grid.append(band)
            skin=[]
            for band in grid:
                skin.append([p+Y*.014 for p in band]+[p-Y*.014 for p in reversed(band)])
            loft(skin,lambda i,j:(dark if i>=22 else mem if min(j,36-j) in [0,17,18] or i<2 else mem2))
            tube([(*p,.018) for p in grid[-1]],dark,6)
            # Pigmented ribs on inner membrane
            for k in ([3,8,13,16] if j<4 else []):
                line=[r[k]-Y*.014 for r in grid[7:-3]]
                tube([(*p,.009*(1-i/19)) for i,p in enumerate(line)],mem,5)

def head():
    global T,R
    T=V((-.22,-1.85,4.61)); R=Euler((-.067,-.096,-.553)).to_matrix() @ Matrix.Diagonal((.824,.844,.824))
    # Squared skull, narrowing at the bridge and flaring over the nostrils
    def muzzle(rows,m,exp):
        rings=[]
        for y,w,z,h in rows:
            aa=[]
            for i in range(16):
                a=i*pi/8
                aa.append((math.copysign(w*abs(cos(a))**exp,cos(a)),y,z+math.copysign(h*abs(sin(a))**exp,sin(a))))
            rings.append(aa)
        loft(rings,m)
    muzzle([(.49,.35,.012,.27),(.23,.55,.055,.382),(-.12,.565,.055,.431),(-.38,.481,.08,.35),(-.66,.38,.075,.231),(-.91,.368,.052,.198),(-1.16,.402,.084,.236),(-1.32,.32,.054,.194),(-1.395,.22,.061,.139)],lambda i,j: rust if j in [10,11,12,13] else red,.72)
    # open dark mouth, tongue
    muzzle([(.15,.41,-.19,.105),(-.3,.375,-.245,.135),(-.62,.24,-.31,.16),(-1.18,.12,-.692,.041)],deep,1)
    muzzle([(.19,.29,-.157,.128),(-.01,.465,-.24,.174),(-.3,.44,-.361,.136),(-.72,.313,-.627,.114),(-1.10,.286,-.761,.102),(-1.27,.24,-.822,.10),(-1.342,.162,-.804,.074)],lambda i,j: tan if j in [10,11,12,13] else rust,.73)
    tube([(0,-.49,-.356,.26,.088),(0,-.89,-.574,.227,.07),(0,-1.147,-.698,.162,.054),(0,-1.22,-.754,.061,.023)],tongue,10,2)
    for s in [-1,1]:
        # Cheek, temple and spurs
        oval((s*.45,.01,-.068),(.158,.39,.244),scarlet,(0,0,s*.06),12,8)
        for j in range(3):
            thorn((s*.475,.106,-.157+j*.154),(s*(.66+j*.036),.36,-.256+j*.227),
                (s*(.78+j*.06),1.108,-.619+j*.416),.125,red,horn)
        for j in range(3):
            plate((s*.599,-.14+j*.153,-.097+j*.08),(.34*s,1,-.24),(s,0,0),.112,.21,[red,rust,scarlet][j])
        # deeply set golden eyes with a forward-slanting brow
        rot=(0,0,s*-.564)
        oval((s*.432,-.435,.185),(.085,.21,.114),black,rot)
        oval((s*.474,-.47,.189),(.052,.124,.052),eye,rot)
        oval((s*.507,-.517,.196),(.019,.025,.07),ink,rot,8,5)
        oval((s*.485,-.549,.226),(.016,.018,.017),iv,n=7,k=5)
        tube([(.244*s,-.681,.212,.043),(.401*s,-.527,.273,.088),(.528*s,-.236,.365,.121),(.59*s,.02,.497,.068),(.662*s,.25,.575,.006)],scarlet,10,3)
        tube([(.338*s,-.598,.098,.048),(.49*s,-.436,.083,.047),(.639*s,-.144,.196,.021)],rust,8,2)
        # Two recurved horns with a graded keratin base
        arc=tube([(.304*s,-.014,.276,.208),(.414*s,.251,.435,.179),(.621*s,.715,.572,.138),(.776*s,1.16,.593,.094),
            (.819*s,1.746,.412,.059),(.87*s,2.129,.41,.004)],lambda i,j: [black,mid,horn,horn,iv][i//5],16,5)
        for i in range(2,19,2):
            p,t,u,v,w,_=arc[i]
            tube([(*(p-.049*t),w*.979),(*p,w*1.12),(*(p+.043*t),w*.968)],mid if i<6 else horn,14,axis=u)
        for j in range(5):
            x=.296+j*.048; y=-1.147+j*.294; z=-.733+j*.118
            thorn((x*s,y,z),((x+.048)*s,y+.092,z-.214),((x+.079)*s,y+.181,z-.329-.104*cos(j)),.069,red,rust)
        for j in range(4):
            thorn((s*.37,.082+j*.23,.191),(s*.619,.527+j*.234,.19-j*.04),(s*.836,1.02+j*.262,.052-j*.105),.12,rust,red)
        # nostrils
        oval((s*.266,-1.204,.23),(.111,.172,.085),scarlet,(-.17,.5*s,.1*s))
        oval((s*.303,-1.271,.282),(.069,.092,.019),ink,(-.25,.58*s,.1*s),10,6)
        for j in range(8):
            y=-.411-.122*j; x=[.404,.366,.328,.315,.309,.329,.330,.277][j]
            length=[.144,.095,.124,.086,.11,.103,.203,.104][j]
            thorn((x*s,y,-.084),(x*s,y-.024,-.119-length*.55),((x-.017)*s,y-.016,-.133-length),.047,iv,iv,n=7)
            x=[.357,.34,.286,.267,.254,.245,.221,.181][j]
            y-=.046; z=-.329-j*.055; ln=.165 if j==6 else .094
            thorn((x*s,y,z-.04),(x*s,y-.017,z+ln*.42),((x+.011)*s,y-.041,z+ln),.039,iv,iv,n=7)
        thorn((.15*s,-1.14,-.753),(.16*s,-1.12,-.996),(.23*s,-.98,-1.222),.086,rust,mid)
    for j in range(3):
        plate((0,-.627+.223*j,.374+.054*j),(0,1,.33),(0,0,1),.179,.246,[scarlet,red,scarlet][j])
    thorn((0,-1.094,.204),(0,-1.085,.412),(0,-.994,.544),.088,red,horn)
    thorn((0,-.032,.373),(0,.13,.629),(0,.386,.83),.148,rust,horn)
    T=V((0,0,0));R=Matrix.Identity(3)

def separate_relief(bm):
    """Lift small patches of raised detail where the skin and relief are tangent."""
    from mathutils.bvhtree import BVHTree
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    island={}
    for f in bm.faces:
        if f in island:continue
        stack=[f]
        while stack:
            t=stack.pop()
            if t in island: continue
            island[t]=f
            stack.extend(g for e in t.edges for g in e.link_faces if g not in island)
    for _ in range(4):
        bm.normal_update()
        bm.faces.ensure_lookup_table()
        tree=BVHTree.FromBMesh(bm)
        offsets={}
        for f in bm.faces:
            p=f.calc_center_median()
            for loc,n,index,_ in tree.find_nearest_range(p,.00143):
                g=bm.faces[index]
                if island[f] is island[g] or f.normal.dot(n)<.9989:continue
                top=f if f.index>g.index else g
                for v in top.verts:
                    offsets.setdefault(v,top.normal.copy()*.0031)
        if not offsets: break
        for v,offset in offsets.items():v.co+=offset

def finish():
    mesh=bpy.data.meshes.new('The Cinder Sovereign')
    ob=bpy.data.objects.new(mesh.name,mesh)
    scene.collection.objects.link(ob)
    low=min(p.z for p in vertices)
    for p in vertices: p.z-=low
    mesh.from_pydata(vertices,[],faces)
    for m in M: mesh.materials.append(m)
    for f,slot,sm in zip(mesh.polygons,face_mat,smooth):
        f.use_smooth=sm;f.material_index=slot
    mesh.validate()
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    separate_relief(bm)
    bm.to_mesh(mesh);bm.free()
    mesh.update()
    bpy.context.view_layer.update()
    style={M[i].name:kind for kind,group in [
        ('scale',[rust,red,dark,scarlet,high]),('horn',[iv,horn,mid,black]),
        ('vellum',[mem,mem2,tan,gold]),('flesh',[deep,tongue]),('plain',[ink,eye])] for i in group}
    def pigment(p,n,ids,c):
        x,y,z=p.T
        # Translucent-looking sunlit edges without alpha sorting at steep view angles.
        k=ids==mem2
        h=np.clip((4.86-z[k])*.29+.051*np.sin(y[k]*26+x[k]*9),0,1)**1.25
        c[k,0]*=.443+.56*h
        c[k,1]*=.047+.782*h
        c[k,2]*=.065+.673*h
        c[np.isin(ids,[tan,gold]),:3]*=np.array([1,.918,.846])
    publish(ob,ROOT/'ancient-red-dragon.glb',style,paint=pigment)
body()
legs()
wings()
head()
finish()
