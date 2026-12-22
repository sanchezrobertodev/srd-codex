"""Build the original SRD Codex models with Blender 5.2.
blender -b --factory-startup --python-exit-code 1 -P treasures.py -- [mimic shield ...]
Coordinates face -Y in Blender (+Z after glTF conversion). Surface maps are generated locally by finish.py.
"""
import bpy, bmesh, random, sys
from math import sin,cos,pi,sqrt,radians
from pathlib import Path
from mathutils import Vector as V, Matrix as M
OUT=Path(__file__).resolve().parent
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
sys.path.insert(0,str(OUT))
from finish import publish
bpy.ops.wm.read_factory_settings(use_empty=True)
materials={}
def material(name,hexcode,metal=0,rough=.45,glow=0,opacity=1):
    rgb=[(int(hexcode[n:n+2],16)/255)**2.2 for n in (0,2,4)]
    m=bpy.data.materials.new(name)
    m.use_backface_culling=True
    p=m.node_tree.nodes.get('Principled BSDF').inputs
    p['Base Color'].default_value=(*rgb,1)
    p['Metallic'].default_value=metal
    p['Roughness'].default_value=rough
    if glow:
        p['Emission Color'].default_value=(*rgb,1)
        p['Emission Strength'].default_value=glow
    if opacity<1:
        m.surface_render_method='BLENDED'
        m.use_backface_culling=True
        p['Alpha'].default_value=opacity
    materials[name]=m
styles={}
palettes={
'plate': [('brass','b28c52',.72,.49),('gold','d9b476',.76,.36),('edge','eee3c9',.82,.33),
    ('bronze','8f6949',.69,.47),('steel','97928e',.8,.49),('iron','645c58',.78,.46),
    ('cool','adadaf',.79,.39),('silver','e1ddce',.84,.33)],
'plain':[('black','1f1411',.12,.76),('grain','442717',0,.86),('nick','bb8052',0,.76),
    ('sparkle','fff4dc',.05,.15,.78,.85),('glint','ffe1c8',.2,.19,.15,.34),
    ('ruby','de1708',.1,.18,.4),('ember','ff6d35',.1,.27,.52,.52),
    ('wick','59402f',.1,.9),('drop','fff4ce',.21,.16,.09,.6)],
'glass':[('glass','f8c49e',.52,.13,.04,.185),('rim','ffe5ca',.66,.14,.06,.54),
    ('bubble','ffc697',.53,.11,.13,.35),('pane','ecd6a9',.13,.47,.11,.46)],
'tonic':[('elixir','ed320d',.06,.23,.045),('surface','f4210c',.16,.16,.09)],
'leather':[('hide','503326',0,.57),('leather','905333',0,.49),('plum','401518',.06,.43)],
'oak':[('oak','945630'),('cedar','bd8050'),('honey','dfa767'),('chestnut','926542')],
'cork':[('cork','db9454',0,.84)],
'flesh':[('mouth','481723',0,.44),('gum','a85045',0,.38),('muscle','b6634a',0,.37),
    ('tongue','d37460',0,.27),('ridge','ed9881',0,.31),('tendon','893f38',0,.4)],
'horn':[('bone','ffdfac',.08,.38),('horn','d7aa71',.11,.42)]}
for style,rows in palettes.items():
    for data in rows:
        material(*data)
        styles[data[0]]=style
xf=M.Identity(4)
def translate(p): return M.Translation(V(p))
def rot(a,axis): return M.Rotation(a,4,axis)

def mesh(mat,vs,fs,smooth=False,bevel=0):
    """Each watertight part is merged into its material's single draw call."""
    bm=parts.setdefault(mat,bmesh.new()) if mat not in parts else parts[mat]
    verts=[bm.verts.new(xf @ V(pt)) for pt in vs]
    faces=[bm.faces.new([verts[i] for i in f]) for f in fs]
    bmesh.ops.recalc_face_normals(bm,faces=faces)
    if smooth:
        for f in faces: f.smooth=True
    if bevel:
        edges=set(e for f in faces for e in f.edges if e.calc_face_angle()>.55)
        bmesh.ops.bevel(bm,geom=list(edges),offset=bevel,segments=2,profile=.5,affect='EDGES',clamp_overlap=True)


def strip(mat,loops,closed=False,smooth=False,bevel=0):
    n=len(loops[0])
    vs=sum(loops,[])
    fs=[]
    for i in range(len(loops) if closed else len(loops)-1):
        u=i*n; v=(i+1)%len(loops)*n
        for j in range(n):
            k=(j+1)%n
            fs.append((u+j,u+k,v+k,v+j))
    if not closed: fs.extend([list(range(n))[::-1],list(range(len(vs)-n,len(vs)))])
    mesh(mat,vs,fs,smooth,bevel)

def poly(mat,xz,y,thick,bev=0):
    strip(mat,[[(x,y+d,z) for x,z in xz] for d in [-thick/2,thick/2]],bevel=bev)
def box(mat,p,dim,bev=.01):
    x,y,z=p;a,b,c=[v/2 for v in dim]
    poly(mat,[(x-a,z-c),(x+a,z-c),(x+a,z+c),(x-a,z+c)],y,b*2,bev)

def lathe(mat,profile,n=24,origin=(0,0,0),axis=(0,0,1),closed=False,smooth=False,bev=0):
    global xf
    saved=xf; xf=xf @ translate(origin) @ V(axis).to_track_quat('Z','Y').to_matrix().to_4x4()
    strip(mat,[[(r*cos(i*2*pi/n),r*sin(i*2*pi/n),z) for i in range(n)] for r,z in profile],closed,smooth,bev)
    xf=saved
def bar(mat,a,b,r,r2=None,n=20,bev=0):
    f=V(b)-V(a)
    lathe(mat,[(r,0),(r2 if r2 is not None else r,f.length)],n,a,f,bev=bev,smooth=True)
def ring(mat,p,r,w,n=26,axis=(0,0,1),m=8):
    lathe(mat,[(r+w*cos(i*2*pi/m),w*sin(i*2*pi/m)) for i in range(m)],n,p,axis,True,True)
def orb(mat,p,r,n=12,smooth=True):
    if isinstance(r,(float,int)):r=(r,r,r)
    x,y,z=p
    strip(mat,[[(x+r[0]*sin(a)*cos(i*2*pi/n),y+r[1]*sin(a)*sin(i*2*pi/n),z+r[2]*cos(a)) for i in range(n)]
               for a in [.08+j*(pi-.16)/(n//2) for j in range(n//2+1)]],smooth=smooth)

def snake(mat,pts,n=9,steps=3,flat=1):
    """Variable-radius cubic path with transported cross sections."""
    keys=[V(p) for p in pts]; arr=[keys[0]]
    for j in range(len(keys)-1):
        a,b,c,d=keys[max(0,j-1)],keys[j],keys[j+1],keys[min(len(keys)-1,j+2)]
        for i in range(1,steps+1):
            t=i/steps
            arr.append(b+.5*t*((c-a)+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a))))
    loops=[]
    for j,p in enumerate(arr):
        tang=(arr[min(len(arr)-1,j+1)]-arr[max(0,j-1)]).to_3d().normalized()
        if not j:
            u=V((1,0,0)) if abs(tang.x)<.9 else V((0,1,0))
        u=(u-u.dot(tang)*tang).normalized(); v=tang.cross(u)
        loops.append([p.to_3d()+max(.0002,p.w)*(u*cos(k*2*pi/n)+v*sin(k*2*pi/n)*flat) for k in range(n)])
    strip(mat,loops,smooth=True)



def sword():
    global xf
    # A broad double-edged blade, a narrow central rib and lapped leather grip.
    xf=rot(-radians(43.6),'Y')
    base=xf.copy()
    levels=[(.002,.0013),(.18,.043),(.45,.067),(1.45,.089),(2.61,.108),(2.69,.11)]
    half=[(-1,.005),(-.76,.087),(-.124,.145),(-.071,.24),(.071,.24),(.124,.145),(.76,.087),(1,.005)]
    section=half+[(x,-v) for x,v in half[::-1]]
    strip('cool',[[(x*w,v*w,z) for x,v in section] for z,w in levels])
    for i,f in enumerate(list(parts['cool'].faces)[:-2]):
        if i%16 in (0,3,6,7,8,11,14,15):f.material_index=1
        if i%16 in (2,4,10,12):f.material_index=2
    q=[(0,2.746),(.19,2.729),(.375,2.713),(.465,2.721),(.466,2.628),(.398,2.647),(.174,2.66),(.091,2.65),(0,2.592)]
    poly('steel',q+[(-x,z) for x,z in q[1:-1][::-1]],0,.131,.011)
    for s in [1,-1]:
        xf=base@rot(pi if s==-1 else 0,'Z')
        poly('iron',[(-.091,2.719),(0,2.737),(.091,2.719),(0,2.587)],-.064,.018,.005)
        poly('silver',[(-.081,2.709),(.081,2.709),(0,2.597)],-.074,.007,.002)
        for sign in (1,-1):
            bar('edge',(0,-.068,2.733),(.39*sign,-.067,2.701),.0045,n=10)
            bar('iron',(.1*sign,-.065,2.663),(.394*sign,-.065,2.655),.004,n=9)
    xf=base
    lathe('hide',[(.078,2.727),(.079,2.79),(.065,3.31),(.074,3.35)],36,smooth=True)
    def grip(t,ang,h):
        r=.079-.009*t+.003*sin(5*t)
        return r*cos(ang),r*sin(ang),2.77+.543*t+h
    # One helical edge, with the raised centre of every overlapping leather lap.
    wrap=[]
    for i in range(225):
        t=i/224;a=t*14*pi
        r=.076-.009*t+.002*sin(t*5)
        wrap.append([((r+dr)*cos(a),(r+dr)*sin(a),2.78+.54*t+h) for dr,h in
                      [(-.014,-.039),(.001,-.036),(.006,-.029),(.007,.02),(.004,.033),(-.01,.04)]])
    strip('leather',wrap,smooth=True)
    snake('hide',[(*grip(t,14*pi*t,-.028),.0046) for t in [i/225 for i in range(226)]],6,2)
    for z,r in [(2.755,.093),(3.337,.082)]:
        bar('iron',(0,0,z-.026),(0,0,z+.026),r,n=36,bev=.004)
        for h in [-.017,.016]:ring('edge',(0,0,z+h),r,.006,40)
        ring('brass',(0,0,z),r,.011,48)
    # Wheel pommel with a riveted inner dome on both sides.
    lathe('steel',[(.087,-.061),(.109,-.056),(.119,-.038),(.12,.038),(.109,.056),(.087,.061)],56,(0,0,3.45),(0,-1,0),smooth=True)
    for s in [-1,1]:
        orb('silver',(0,s*.058,3.45),(.074,.04,.074),28)
        ring('iron',(0,s*.06,3.45),.077,.006,48,(0,-1,0))
        ring('edge',(0,s*.054,3.45),.103,.0036,48,(0,-1,0))
        ring('bronze',(0,s*.037,3.45),.117,.005,48,(0,-1,0))
    xf=M.Identity(4)

def shield():
    # Six edge-joined boards, sunken seams and mismatched knots.
    face=(0,-1,0)
    cuts=[-.961,-.606,-.318,.007,.324,.617,.961]
    for i,(left,right) in enumerate(zip(cuts,cuts[1:])):
        a=left+.003;b=right-.003
        arc=[(k,sqrt(.973**2-k*k)) for k in [a+(b-a)*n/24 for n in range(25)]]
        board=['oak','cedar','honey','chestnut','cedar','oak'][i]
        poly(board,arc+[(k,-z) for k,z in reversed(arc)],0,.116,.006)
    for x,z in [(.52,.08),(-.456,-.42),(-.743,.05)]:
        orb('grain',(x,-.058,z),(.024,.0038,.037),14)
        for j in range(2):
            r=.032+.016*j
            snake('grain' if j!=1 else 'nick',[(x+r*sin(a),-.058,z+1.5*r*cos(a),.0028) for a in [i*pi/10 for i in range(20)]],6,2)
    for i,(x,z,h,w) in enumerate([(-.6,.04,.136,.084),(.33,-.34,.17,.11),(.59,-.68,.12,.084),(-.81,.2,.11,.098),(-.31,.51,.094,.076),(.41,.26,.136,.061)]):
        poly('grain',[(x,z),(x+w*.45,z+h*.61),(x+w,z+h),(x+w*.5,z+h*.72),(x+w*.39,z+h*.33)],-.058,.005)
        bar('honey',(x,-.058,z),(x+w*.43,-.059,z+h*.63),.004,.001,n=6)
    lathe('iron',[(.884,-.079),(.995,-.079),(1.009,-.059),(1.009,.059),(.995,.079),(.884,.079)],112,axis=face,closed=True,smooth=True,bev=.006)
    for s in [-1,1]:
        lathe('steel',[(.896,.072),(.986,.072),(.989,.08),(.981,.087),(.907,.087),(.896,.083)],112,axis=(0,s,0),closed=True,smooth=True)
        for r in [.897,.992]:ring('silver',(0,s*.081,0),r,.005,104,face)
        for i in range(10):
            a=i*pi/5; x,z=.943*sin(a),.943*cos(a)
            ring('iron',(x,s*.088,z),.035,.0056,20,face)
            orb('steel',(x,s*.088,z),(.032,.024,.032),16)
    lathe('iron',[(.312,.055),(.316,.08),(.305,.099),(.202,.099),(.19,.113),(.006,.116)],80,axis=face,smooth=True)
    lathe('steel',[(.296,.09),(.305,.095),(.303,.102),(.212,.102),(.208,.09)],80,axis=face,smooth=True,closed=True)
    ring('silver',(0,-.1,0),.307,.0048,80,face)
    ring('iron',(0,-.112,0),.209,.009,80,face)
    orb('cool',(0,-.096,0),(.208,.172,.208),52)
    for i in range(6):
        a=i*pi/3
        p=(.263*sin(a),-.106,.263*cos(a))
        ring('iron',p,.03,.005,20,face)
        orb('steel',p,(.028,.021,.028),16)
    for s in [-1,1]:
        x=.296*s
        box('hide',(x,.074,0),(.153,.044,1.16),.014)
        for z in [-.48,.48]:
            bar('steel',(x,.075,z),(x,.105,z),.044,n=26,bev=.005)
            orb('iron',(x,.105,z),.022)
        snake('leather',[(x,.075,-.37,.068),(x,.21,-.29,.07),(x,.24,0,.073),(x,.21,.29,.07),(x,.075,.37,.068)],14,6,.32)
        for k in [-1,1]:
            snake('hide',[(x+k*.06,.08,-.37,.006),(x+k*.06,.22,-.29,.006),(x+k*.06,.251,0,.006),(x+k*.06,.22,.29,.006),(x+k*.06,.08,.37,.006)],6,5)

def potion():
    # A single blown-glass shell, with a thick heel and a rolled mouth.
    outer=[(.196,0),(.283,0),(.331,.014),(.379,.045),(.422,.092)]
    outer += [(.74*cos(a),.70+.74*sin(a)) for a in [-.956+i*.044 for i in range(49)]]
    outer += [(.302,1.395),(.283,1.424),(.279,1.461),(.279,1.56),(.288,1.592),(.321,1.598),
              (.353,1.609),(.365,1.63),(.366,1.696),(.355,1.719),(.328,1.73),(.255,1.73),
              (.229,1.716),(.221,1.697)]
    inner=[(.223,1.51),(.23,1.451),(.238,1.404),(.257,1.374)]
    inner += [(.708*cos(a),.70+.708*sin(a)) for a in [1.191-i*.045 for i in range(52)]]
    lathe('glass',outer+inner+[(.246,.047),(.15,.045)],112,smooth=True)
    lathe('cork',[(.209,1.465),(.222,1.478),(.23,1.699),(.239,1.761),(.29,1.969),
                  (.287,1.989),(.267,2)],64,smooth=True,bev=.004)
    # The liquid is one closed volume. A narrow meniscus climbs the wall.
    # Concentric rings provide vertices for the gallery's moving free surface.
    profile=[(.18,.063),(.242,.066),(.281,.069)]
    profile += [(.692*cos(a),.70+.692*sin(a)) for a in [-1.121+i*.0317 for i in range(55)]]
    profile += [(.566,1.094),(.563,1.091),(.558,1.077),(.543,1.068),(.525,1.065)]
    profile += [(.515-i*.011,1.065) for i in range(47)]
    lathe('elixir',profile,112,smooth=True)

def pierced(mat,w,h,holes,depth,curve=lambda x,z:(x,0,z)):
    """Triangulate around negative space. Wrap the same pattern onto flat and conical sheets."""
    from mathutils.geometry import tessellate_polygon
    loops=[[(-w,-h),(w,-h),(w,h),(-w,h)]]+[p[::-1] for p in holes]
    xy=sum(loops,[])
    n=len(xy)
    verts=[(x,b+y,z) for b in (-depth,depth) for u,v in xy for x,y,z in [curve(u,v)]]
    fs=list(tessellate_polygon([[V((u,v,0)) for u,v in row] for row in loops]))
    fs+=[(c+n,b+n,a+n) for a,b,c in fs]
    k=0
    for row in loops:
        for i in range(len(row)):
            a=k+i;b=k+(i+1)%len(row)
            fs.append((a,a+n,b+n,b))
        k+=len(row)
    mesh(mat,verts,fs)

def lantern():
    global xf
    # Circular reservoir, rolled beads, riveted bands, and tiny folded feet.
    lathe('iron',[(.526,0),(.615,.032),(.632,.067),(.643,.216),(.61,.247),(.521,.263),(.507,.33)],56,smooth=True)
    for z,r,w,mat in [(.034,.611,.019,'steel'),(.217,.635,.015,'gold'),(.248,.604,.011,'bronze'),
            (.321,.513,.021,'brass'),(1.531,.551,.02,'iron'),(1.562,.65,.016,'iron'),
            (1.692,.642,.021,'gold'),(1.772,.461,.012,'bronze'),(2.015,.387,.014,'steel')]:
        ring(mat,(0,0,z),r,w,56)
    for j in range(16):
        xf=rot((j+.5)*pi/8,'Z')
        for z,r in [(1.626,.653),(.132,.639)]:
            bar('iron',(0,-r+.019,z),(0,-r-.016,z),.045,n=12,bev=.006)
            orb('brass',(0,-r-.022,z),(.035,.027,.035))
        if j%4==1:
            snake('iron',[(0,-.616,.113,.028),(0,-.65,.02,.032),(0,-.635,-.025,.031),(0,-.579,-.023,.025),(0,-.551,.05,.022)],10,4)
    xf=M.Identity(4)
    # Unlit lamp with a perforated wick adjuster.
    lathe('brass',[(.278,.311),(.284,.35),(.242,.398),(.216,.494),(.204,.557),(.182,.593),(.104,.593)],48,smooth=True)
    for h,r,w in [(.368,.266,.014),(.495,.222,.016),(.589,.194,.014),(.609,.037,.01),(.72,.034,.008)]:
        ring('gold',(0,0,h),r,w,40)
    bar('bronze',(0,0,.582),(0,0,.725),.03)
    orb('wick',(0,0,.725),(.029,.029,.007))
    for j in range(20):
        xf=rot(j*pi/10,'Z')
        poly('black',[(-.019,.548),(0,.521),(.019,.548),(0,.572)],-.213,.017)
    # Faceted glass chimney with iron mullions and diagonal braces.
    for j in range(10):
        xf=rot(j*pi/5,'Z')
        bar('iron',(0,-.538,.256),(0,-.538,1.59),.034,n=10)
        bar('steel',(0,-.561,.305),(0,-.561,1.538),.012,n=8)
        for z in [.307,1.5]:box('steel',(0,-.543,z),(.083,.081,.098),.005)
        xf=xf @ rot(pi/10,'Z')
        box('pane',(0,-.493,.928),(.322,.016,1.249),.003)
        if j not in [0,9]:
            for s in [-1,1]:
                bar('iron',(-s*.155,-.512,.319),(s*.155,-.512,1.517),.013,n=8)
    xf=M.Identity(4)
    lathe('brass',[(.513,1.515),(.651,1.56),(.657,1.68),(.621,1.706),(.459,1.785)],56,smooth=True)
    lathe('black',[(.391,1.769),(.322,2.04)],48,smooth=True)
    # Curved slots in the tapered rain hood.
    slot=[(.036*cos(i*pi/9),s*.052+.036*sin(i*pi/9)) for s,start in [(1,0),(-1,9)] for i in range(start,start+10)]
    for j in range(16):
        xf=rot(j*pi/8,'Z')
        def frustum(x,z):
            r=.429-.287*z
            return (x*r/.429,-r,z+1.897)
        pierced('steel',.0853,.123,[slot],.009,frustum)
    xf=M.Identity(4)
    lathe('steel',[(.405,2.012),(.389,2.035),(.241,2.115),(.092,2.214),(.06,2.252)],52,smooth=True)
    lathe('bronze',[(.097,2.215),(.119,2.225),(.118,2.246),(.062,2.279),(.032,2.283)],36,smooth=True)
    orb('gold',(0,0,2.279),(.042,.042,.026))
    for s in [-1,1]:
        xf=translate((s*.486,0,1.714))
        snake('iron',[(.092*s,0,.001,.028),(.012*s,0,.071,.028),(0,0,.212,.03)])
        ring('bronze',(0,0,.281),.079,.028,32,(0,1,0))
        ring('steel',(0,0,.331),.069,.021,32,(1,0,0))
    xf=M.Identity(4)
    snake('iron',[(s*.49,0,2.083+.617*sqrt(max(0,1-s*s)),.036) for s in [cos(i*pi/32) for i in range(33)]],12,2)
    # Pierced swinging shutters. Each has two strap hinges, studs and a rolled edge.
    foil=[(.129*cos(a)*r,.187*sin(a)*r) for a in [i*pi/40 for i in range(80)] for r in [.706+.294*cos(4*a)]]
    holes=[foil]+[[(-.039,z),(0,z-.059),(.039,z),(0,z+.059)] for z in (-.252,.252)]
    for s in [-1,1]:
        xf=M.Identity(4)
        for h in [.54,1.316]:
            bar('iron',(.303*s,-.421,h),(.377*s,-.454,h),.041,n=12,bev=.005)
        xf=translate((.356*s,-.438,.925)) @ rot(-s*(.41 if s==1 else .62),'Z') @ translate((s*.232,0,0))
        pierced('brass',.228,.564,holes,.016)
        for x in [-.218,.218]:
            bar('gold',(x,0,-.561),(x,0,.561),.014,n=10)
            for z in [-.546,.546]:orb('bronze',(x*.938,-.014,z),.017)
        for z in [-.557,.557]:
            bar('gold',(-.22,0,z),(.22,0,z),.013,n=10)
        for z in [-.386,.386]:
            bar('iron',(-.236*s,0,z-.106),(-.236*s,0,z+.106),.026,n=14,bev=.004)
            for d in [-.061,.061]:
                bar('steel',(-.236*s,0,z+d-.037),(-.236*s,0,z+d+.037),.03,n=16,bev=.005)
            poly('iron',[(s*x,z+y) for x,y in [(-.22,-.053),(-.014,-.029),(.024,0),(-.014,.029),(-.22,.053)]],-.023,.021,.004)
            orb('bronze',(-.015*s,-.034,z),.019)
        if s==1:
            bar('steel',(.233,0,-.087),(.233,0,.087),.034,bev=.006)
            snake('iron',[(.224,0,0,.019),(.305,0,.017,.018),(.367,.015,.067,.016),(.423,.012,.03,.014),(.4,0,0,.012),(.386,0,.015,.009)],10,5)
    xf=M.Identity(4)

def mimic():
    global xf
    # Chest boards framed in hammered metal, two sculpted jaws, hinged lid.
    box('grain',(0,0,.57),(2.36,1.51,1.05),.055)
    for j in range(3):
        z=.239+j*.322
        box(['cedar','chestnut','cedar'][j],(0,0,z),(2.43,1.605,.312),.018)
    for z in (.114,1.062):
        box('iron',(0,0,z),(2.534,1.711,.153),.014)
        for s in [-1,1]:
            for x in [-.81,-.41,0,.41,.81]:
                orb('bronze',(x,.858*s,z),.032,12)
            for y in [-.471,-.15,.15,.471]:
                orb('brass',(1.27*s,y,z),.031,12)
    for s in [-1,1]:
        for t in [-1,1]:
            box('steel',(1.153*s,.751*t,.568),(.213,.226,1.136),.02)
            for z in (.122,.414,.77,1.031):
                orb('brass',(1.152*s,.861*t,z),.043,8)
            for z in (.153,.968):orb('brass',(1.26*s,.747*t,z),.041,8)
        for h in [-.196,.196]:
            bar('iron',(1.186*s,h,.727),(1.268*s,h,.727),.086,n=16,bev=.012)
            ring('steel',(1.307*s,h,.725),.062,.027,20,(0,1,0))
        snake('iron',[(1.313*s,y,z,r) for y,z,r in [(-.197,.716,.039),(-.248,.641,.04),(-.216,.452,.041),(-.136,.372,.046),(0,.357,.053),(.136,.372,.046),(.216,.452,.041),(.248,.641,.04),(.197,.716,.039)]],12,4)
        bar('steel',(1.321*s,-.227,.723),(1.321*s,.227,.723),.037,bev=.009)
        for k in [-1,1]:ring('bronze',(1.313*s,.111*k,.368),.048,.009,18,(0,1,.19*k))
        # Splayed tentacular legs, each tapering to a curved claw.
        for t in (-1,1):
            base=[(1.054*s,.58*t,.581,.122),(1.297*s,.594*t,.453,.206),(1.541*s,.724*t,.421,.169),(1.736*s,.926*t,.268,.146),(1.771*s,1.115*t,.146,.127),(1.668*s,1.261*t,.105,.101)]
            snake('muscle',base,16,5)
            for a in [.23,.88,1.47,2.07,2.65,3.17,-.38]:
                snake(random.choice(['gum','ridge','tendon']),[(x+.57*s*cos(a+j*.23)*r,y-.65*t*cos(a+j*.23)*r,z+sin(a+j*.23)*r*.91,.158*r) for j,(x,y,z,r) in enumerate(base)],7,4)
            snake('horn',[(1.69*s,1.242*t,.111,.1),(1.604*s,1.365*t,.093,.078),(1.571*s,1.494*t,.074,.043),(1.628*s,1.649*t,.078,.004)],14,5)
    # Gaping throat and membranes.
    box('mouth',(0,0,1.131),(2.316,1.473,.098),.04)
    box('mouth',(0,.639,1.366),(2.277,.226,.521),.07)
    for s in (-1,1):
        for j in range(4):
            y=.49-j*.241
            snake('gum' if j%2 else 'muscle',[(s*1.073,y,1.137,.117),(s*1.022,y+.117,1.345,.083),(s*1.027,y+.281,1.631+j*.117,.09),(s*1.016,y+.204,1.553+j*.221,.096)],9,3)
    for j in range(3):
        r=.83-j*.17
        snake('tendon',[(r*cos(a),.446+j*.043,1.37+.313*sin(a),.052) for a in [k*pi/16 for k in range(17)]],10,3)
    orb('mouth',(0,.471,1.435),(1.03,.338,.374),26)
    for jaw in [0,1]:
        if jaw:xf=translate((0,.749,1.364)) @ rot(-.77,'X') @ translate((0,-.749,0))
        else:xf=translate((0,0,1.136))
        if jaw:
            box('mouth',(0,0,.01),(2.398,1.501,.13),.039)
            box('iron',(0,0,.139),(2.548,1.693,.191),.019)
            for j in range(10):
                a=pi*j/10;b=pi*(j+1)/10
                yz=[(.797*cos(t),.209+.59*sin(t)) for t in [a+.005,(a+b)*.5,b-.005]]
                strip(['cedar','oak','honey','cedar'][j%4],[[(x,y,z) for y,z in yz]+[(x,y*.84,z*.84+.026) for y,z in yz[::-1]] for x in [-1.206,1.206]],bevel=.01)
            # Cap the barrel vault on both sides, including the hidden hinge side.
            for side in [-1,1]:
                edge=[(.787*cos(a),.209+.584*sin(a)) for a in [i*pi/36 for i in range(37)]]
                strip('chestnut',[[(side*x,y,z) for y,z in edge] for x in [1.102,1.214]],bevel=.009)
                for z in [.348,.506,.662]:
                    w=.748*sqrt(1-((z-.209)/.586)**2)
                    bar('grain',(1.215*side,-w,z),(1.215*side,w,z),.007,n=7)
                for t in [-1,0,1]:
                    orb('bronze',(side*1.273,t*.572,.143),.035)
                bar('iron',(.77*side,.804,.054),(1.114*side,.804,.054),.081,n=20,bev=.009)
            for x in [-1.148,0,1.148]:
                strip('iron',[[(x+u,r*cos(a),.198+.754*r*sin(a)) for u,r in ((-.082,.767),(.082,.767),(.082,.851),(-.082,.851))] for a in [i*pi/24 for i in range(25)]],bevel=.008)
                for a in (.2,.93,1.57,2.2,2.953):
                    orb('brass',(x,.839*cos(a),.197+.635*sin(a)),.041,12)
            for x in [-1.157,-.86,-.56,-.29,.29,.56,.86,1.157]:
                orb('gold',(x,-.856,.136),.039,8)
            poly('brass',[(-.163,.277),(.163,.277),(.162,.06),(0,-.059),(-.162,.06)],-.885,.094,.012)
            orb('black',(0,-.936,.168),(.052,.011,.055),12)
            poly('black',[(-.018,.146),(.018,.146),(.059,.038),(-.059,.038)],-.94,.009)
        direction=1 if not jaw else -1
        for i in range(15):
            x=(i-7)*.156+.026*direction
            y=-.664+.024*sin(i*2)
            r=random.uniform(.067,.091)
            length=random.uniform(.191,.316)+(i in [1,4,10,13])*.201
            if not jaw and 5<=i<=10:length=.201+.06*sin(i*3.13+.72)
            orb('gum',(x,y,.032*direction),(.11,.122,.097),14)
            snake('bone',[(x,y,.052*direction,r),(x+.013,y-.039,(.053+length*.28)*direction,r*.827),(x+.02,y-.052,length*.777*direction,r*.409),(x+.027,y-.027,length*direction,.003)],13,5)
        for s in [-1,1]:
            for k in range(5):
                y=-.436+k*.2
                orb('gum',(1.083*s,y,0),(.108,.129,.109),10)
                snake('horn',[(1.086*s,y,.05*direction,.081),(s*1.117,y-.012,.166*direction,.048),(s*1.071,y-.045,(.214+.074*(k%2))*direction,.002)],9,3)
    xf=M.Identity(4)
    tongue=[(0,.621,1.295,.374),(-.093,.135,1.461,.384),(-.036,-.491,1.717,.394),(.164,-1.018,1.719,.322),(.433,-1.372,1.516,.279),(.766,-1.63,1.59,.221),(1.089,-1.808,1.83,.174),(1.427,-1.979,1.91,.114),(1.672,-2.103,1.751,.074),(1.716,-2.154,1.502,.04),(1.629,-2.107,1.361,.003)]
    snake('tongue',tongue,32,8,.562)
    for s in [-1,1]:
        for i in range(3):
            d=s*(.08+.18*i)
            snake('ridge' if i==0 else 'muscle',[(x+d*r*.86,y+d*r*.58,z+(.568-d*d*.38)*r,.043*r) for x,y,z,r in tongue[:8]],8,6)
    for x,y,z,h in [(.448,-1.524,1.506,.241),(.256,-1.46,1.523,.376),(1.705,-2.139,1.474,.224),(-.71,-.407,2.331,.705),(-.816,-.429,2.326,.31),(.015,-.73,1.238,.266)]:
        snake('drop',[(x,y,z,.044),(x+.016,y-.011,z-.072,.016),(x+.009,y-.026,z-.78*h,.007),(x+.007,y-.024,z-h,.012)],8)
        orb('drop',(x+.007,y-.024,z-h),(.018,.018,.032),10)


def build(name,model,scale):
    global xf,parts
    xf=M.Identity(4);parts={};random.seed(9)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    model()
    coords=[v.co for bm in parts.values() for v in bm.verts]
    lo=V([min(v[i] for v in coords) for i in range(3)])
    hi=V([max(v[i] for v in coords) for i in range(3)])
    origin=V(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z))
    for key,bm in parts.items():
        for v in bm.verts:v.co=(v.co-origin)*scale
        assert all(e.is_manifold for e in bm.edges),key
        me=bpy.data.meshes.new(key)
        bm.to_mesh(me);bm.free()
        ob=bpy.data.objects.new(key,me)
        bpy.context.scene.collection.objects.link(ob)
        me.materials.append(materials[key])
        if key=='cool':
            me.materials.append(materials['silver'])
            me.materials.append(materials['steel'])
        ob.select_set(True)
        bpy.context.view_layer.objects.active=ob
    bpy.ops.object.join()
    ob=bpy.context.object
    ob.name=name
    def paint(pts,n,ids,colors):
        import numpy as np
        keys=np.array([m.name for m in ob.data.materials])[ids]
        if name=='potion-of-healing':
            x,y,z=pts.T/scale
            k=keys=='elixir'
            # Fallback pigment for external GLB readers without the real-time shader.
            glow=np.exp(-((z[k]-.52)/.36)**2)
            colors[k,:3]=np.stack([.38+.57*glow,.03+.1*glow,.09+.05*glow],axis=1)
        if name=='mimic':
            colors[keys=='tongue',:3]*=np.clip((.96-np.abs(n[keys=='tongue',0])*.25),.42,1)[:,None]
    publish(ob,OUT/(name+'.glb'),styles,3.9 if name=='longsword' else 2.75,paint)

for name,func,scale in [('longsword',sword,.34),('shield',shield,.39),('potion-of-healing',potion,.093),('lantern-hooded',lantern,.155),('mimic',mimic,.5)]:
    if not [s for s in args if not s.startswith('--')] or name in args:
        build(name,func,scale)
