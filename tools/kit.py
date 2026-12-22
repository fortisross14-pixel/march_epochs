"""Models the character and animal kit in Blender and writes src/render/models/kit.gen.ts.
Run:  python3.11 with the `bpy` package:  python tools/kit.py
Space is the game's: x sideways, y up, z forward. Every face has a material slot; the game picks the colours."""
import bpy, bmesh, math, base64, struct, sys, random
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
MATS = ['skin','body','pants','armor','hcol','team','gold','leather','dark','white','hair','steel','wood','glow','cream','c1','c2','c3']
PARTS = {}; OCC = {}
random.seed(4)
class P:
    """A part under construction."""
    def __init__(s, name, occ=(), angle=42): s.name=name; s.bm=bmesh.new(); s.occ=occ; s.angle=angle; PARTS[name]=s
    def _m(s, faces, mat):
        for f in faces: f.material_index=MATS.index(mat)
    def _add(s, bm2, mat, M=None):
        if M is not None: bm2.transform(M)
        me=bpy.data.meshes.new('t'); bmesh.ops.recalc_face_normals(bm2, faces=bm2.faces); bm2.to_mesh(me); bm2.free(); n=len(s.bm.faces); s.bm.from_mesh(me); s.bm.faces.ensure_lookup_table(); s._m(s.bm.faces[n:], mat); bpy.data.meshes.remove(me); return s
    def ell(s, c, r, mat, seg=10, rings=7, pw=1.0, top=1.0, bot=1.0, rot=None, half=None):
        """Superellipsoid. pw<1 is boxier; top/bot scale the width at the ends; half keeps only y above that fraction."""
        b=bmesh.new(); f=lambda v,p: math.copysign(abs(v)**p, v); rows=[]
        for i in range(rings+1):
            t=-math.pi/2+math.pi*i/rings; y=f(math.sin(t),pw); q=f(math.cos(t),pw)
            if half is not None and y<half: y=half; q=math.sqrt(max(0,1-half*half))
            k=1+(top-1)*max(0,y)+(bot-1)*max(0,-y); rows.append([b.verts.new((f(math.cos(a),pw)*q*k*r[0], y*r[1], f(math.sin(a),pw)*q*k*r[2])) for a in [2*math.pi*(j+.5)/seg for j in range(seg)]])
        for i in range(rings):
            for j in range(seg):
                a,c1,d,e=rows[i][j],rows[i][(j+1)%seg],rows[i+1][(j+1)%seg],rows[i+1][j]
                try: b.faces.new((a,e,d,c1))
                except ValueError: pass
        bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5); bmesh.ops.dissolve_degenerate(b, edges=b.edges, dist=1e-6)
        M=Matrix.Translation(c); M=M@rot if rot else M
        return s._add(b, mat, M)
    def lathe(s, prof, mat, seg=10, sx=1, sz=1, c=(0,0,0), rot=None, cap=True, pw=1.0):
        b=bmesh.new(); rows=[]; f=lambda v: math.copysign(abs(v)**pw, v)
        for r,y in prof: rows.append([b.verts.new((f(math.cos(a))*r*sx, y, f(math.sin(a))*r*sz)) for a in [2*math.pi*(j+.5)/seg for j in range(seg)]])
        for i in range(len(rows)-1):
            for j in range(seg): b.faces.new((rows[i][j],rows[i+1][j],rows[i+1][(j+1)%seg],rows[i][(j+1)%seg]))
        if cap: b.faces.new(rows[0]); b.faces.new(rows[-1])
        bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5); M=Matrix.Translation(c); M=M@rot if rot else M
        return s._add(b, mat, M)
    def box(s, size, c, mat, bev=0.006, taper=(1,1), rot=None, seg=1):
        b=bmesh.new(); bmesh.ops.create_cube(b,size=1)
        for v in b.verts:
            k=v.co.y+.5; v.co=Vector((v.co.x*size[0]*(1+(taper[0]-1)*k), v.co.y*size[1], v.co.z*size[2]*(1+(taper[1]-1)*k)))
        if bev: bmesh.ops.bevel(b, geom=b.edges[:], offset=min(bev,min(size)*.45), segments=seg, affect='EDGES', profile=.5)
        M=Matrix.Translation(c); M=M@rot if rot else M
        return s._add(b, mat, M)
    def tube(s, pts, rad, mat, seg=6, flat=1.0):
        b=bmesh.new(); rows=[]; pts=[Vector(p) for p in pts]; rad=rad if isinstance(rad,(list,tuple)) else [rad]*len(pts); up=Vector((0,0,1)) if abs((pts[-1]-pts[0]).normalized().z)<.9 else Vector((1,0,0))
        for i,p in enumerate(pts):
            d=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized(); u=d.cross(up).normalized(); v=u.cross(d); rows.append([b.verts.new(p+u*math.cos(a)*rad[i]+v*math.sin(a)*rad[i]*flat) for a in [2*math.pi*(j+.5)/seg for j in range(seg)]])
        for i in range(len(rows)-1):
            for j in range(seg): b.faces.new((rows[i][j],rows[i][(j+1)%seg],rows[i+1][(j+1)%seg],rows[i+1][j]))
        b.faces.new(rows[0]); b.faces.new(rows[-1]); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5)
        return s._add(b, mat)
    def sheet(s, grid, mat, th=0.008):
        """A curved cloth from a grid of points, given thickness."""
        b=bmesh.new(); V=[[b.verts.new(p) for p in r] for r in grid]
        for i in range(len(V)-1):
            for j in range(len(V[0])-1): b.faces.new((V[i][j],V[i+1][j],V[i+1][j+1],V[i][j+1]))
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
        if th: bmesh.ops.solidify(b, geom=b.faces[:], thickness=th)
        return s._add(b, mat)
    def meta(s, balls, mat, tris=260, res=0.02, paint=None):
        """Blobby sculpt: balls are (x,y,z,r) or (x,y,z,r,sx,sy,sz)."""
        mb=bpy.data.metaballs.new('m'); mb.resolution=res; mb.render_resolution=res; mb.threshold=.12; o=bpy.data.objects.new('m',mb); bpy.context.collection.objects.link(o)
        for q in balls:
            e=mb.elements.new(type='ELLIPSOID' if len(q)>4 else 'BALL'); e.co=q[:3]; e.radius=q[3]*1.55
            if len(q)>4: e.size_x,e.size_y,e.size_z=q[4:7]
        bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o2=bpy.data.objects.new('d',me); bpy.context.collection.objects.link(o2)
        t=sum(len(p.vertices)-2 for p in me.polygons); d=o2.modifiers.new('d','DECIMATE'); d.ratio=min(1,tris/max(1,t)); d.use_symmetry=True; d.symmetry_axis='X'; bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); me2=bpy.data.meshes.new_from_object(o2.evaluated_get(dg))
        b=bmesh.new(); b.from_mesh(me2); n=len(s.bm.faces); s._add(b, mat); s.bm.faces.ensure_lookup_table()
        if paint:
            for f in s.bm.faces[n:]:
                k=paint(f.calc_center_median(), f.normal)
                if k: f.material_index=MATS.index(k)
        for x in (o,o2): bpy.data.objects.remove(x)
        return s
    def mirror(s):
        b=s.bm.copy(); 
        for v in b.verts: v.co.x*=-1
        bmesh.ops.reverse_faces(b, faces=b.faces); me=bpy.data.meshes.new('q'); b.to_mesh(me); b.free(); s.bm.from_mesh(me); return s
R=lambda x=0,y=0,z=0: Matrix.Rotation(y,4,'Y')@Matrix.Rotation(x,4,'X')@Matrix.Rotation(z,4,'Z')

# ───────────────────────────── people. Feet at 0, hip .13, shoulders .275, head centre .385
HY=.386
h=P('head',occ=('hair_short',)); h.ell((0,HY,0),(.099,.096,.093),'skin',seg=14,rings=9,pw=.88,bot=.86)
h.ell((0,HY-.018,.094),(.013,.012,.012),'skin',seg=6,rings=4)
for s in (1,-1):
    h.ell((s*.099,HY-.012,-.004),(.014,.02,.013),'skin',seg=6,rings=4)
    h.ell((s*.037,HY+.004,.083),(.0185,.0235,.0105),'white',seg=8,rings=5)
    h.ell((s*.034,HY+.002,.0915),(.0098,.0155,.006),'dark',seg=7,rings=4)
    h.ell((s*.031,HY+.0085,.0965),(.0036,.0042,.002),'white',seg=5,rings=3)
    h.box((.036,.0085,.012),(s*.038,HY+.035,.086),'hair',.003,rot=R(z=s*-.12))
h.box((.026,.005,.006),(0,HY-.046,.083),'dark',.002)
P('beard').ell((0,HY-.052,.052),(.066,.052,.046),'hair',seg=9,rings=6,bot=.7).box((.05,.014,.018),(0,HY-.034,.09),'hair',.005)
P('mustache').tube([(-.05,HY-.03,.078),(-.02,HY-.034,.098),(0,HY-.028,.1),(.02,HY-.034,.098),(.05,HY-.03,.078)],[.003,.009,.007,.009,.003],'hair',5)
P('hair_short').ell((0,HY+.018,-.012),(.107,.094,.1),'hair',seg=12,rings=8,pw=.9,half=.02).ell((0,HY-.01,-.055),(.098,.07,.055),'hair',seg=10,rings=6)
P('hair_long').ell((0,HY+.018,-.012),(.109,.096,.102),'hair',seg=12,rings=8,pw=.9,half=.02).ell((0,HY-.045,-.05),(.106,.11,.06),'hair',seg=10,rings=7,pw=.7)
P('hair_bun').ell((0,HY+.018,-.012),(.107,.094,.1),'hair',seg=12,rings=8,pw=.9,half=.02).ell((0,HY-.01,-.055),(.098,.07,.055),'hair',seg=10,rings=6).ell((0,HY+.11,-.035),(.032,.03,.032),'hair',seg=8,rings=5).lathe([(.02,-.004),(.026,0),(.02,.008)],'gold',8,c=(0,HY+.09,-.03))
# torsos
BODY=[(.066,.118),(.082,.128),(.083,.16),(.077,.19),(.09,.235),(.088,.268),(.055,.292),(.034,.3)]
def base(n, mat='body', skirt='body', sl=.0, hem='gold'):
    p=P(n,occ=('head','arm')); p.lathe(BODY,mat,12,1,.76,pw=.85)
    if skirt: p.lathe([(.074,.18),(.086,.165),(.108,.105),(.112,.092),(.1,.092),(.06,.15)],skirt,12,1,.84,cap=False,pw=.88)
    if skirt and hem: p.lathe([(.1095,.103),(.1155,.1),(.1165,.088),(.108,.088)],hem,12,1,.84,cap=False,pw=.88)
    p.lathe([(.081,.166),(.089,.17),(.089,.188),(.08,.192)],'leather',12,1,.8,cap=False,pw=.85); p.box((.034,.026,.012),(0,.179,.074),'gold',.004)
    return p
t=base('t_tunic'); t.lathe([(.05,.283),(.088,.276),(.092,.262),(.06,.292),(.05,.298)],'team',12,1,.8,cap=False,pw=.85); t.sheet([[(-.02,.172,.079),(.02,.172,.079)],[(-.024,.12,.094),(.024,.12,.094)],[(-.02,.082,.1),(.02,.082,.1)]],'team',.006); t.box((.046,.01,.008),(0,.088,.103),'gold',.002)
t=base('t_robe',skirt=None); t.lathe([(.074,.185),(.092,.16),(.112,.07),(.118,.03),(.1,.03),(.06,.12)],'body',12,1,.84,cap=False,pw=.88); t.lathe([(.1165,.04),(.122,.036),(.122,.026),(.11,.026)],'team',12,1,.84,cap=False,pw=.88); t.sheet([[(-.07,.285,.045),(-.045,.288,.055)],[(-.012,.24,.074),(.018,.232,.076)],[(.045,.19,.074),(.075,.182,.064)]],'team',.007); t.lathe([(.05,.283),(.07,.284),(.06,.296),(.04,.3)],'gold',12,1,.8,cap=False)
t=P('t_fur',occ=('head','arm')); t.lathe(BODY,'skin',12,1,.76,pw=.85); t.lathe([(.078,.19),(.09,.175),(.105,.115),(.098,.09),(.06,.14)],'body',9,1,.86,cap=False)
for i in range(9): a=i/9*6.283; t.ell((math.cos(a)*.1,.094,math.sin(a)*.086),(.022,.024,.018),'body',5,4)
t.tube([(-.085,.27,.03),(-.03,.24,.078),(.03,.205,.08),(.085,.18,.05)],[.02,.026,.026,.02],'c1',6,.6); t.tube([(-.085,.27,.0),(-.05,.26,-.06),(.03,.215,-.075),(.085,.18,-.03)],[.02,.026,.026,.02],'c1',6,.6); t.lathe([(.052,.281),(.066,.282),(.056,.295),(.044,.297)],'cream',10,1,.8,cap=False); t.ell((0,.262,.074),(.009,.014,.008),'cream',5,4)
t=P('t_bare',occ=('head','arm')); t.lathe(BODY,'skin',12,1,.76,pw=.85)
for s in (1,-1): t.ell((s*.034,.245,.055),(.034,.024,.018),'skin',7,5)
t.lathe([(.078,.186),(.09,.17),(.108,.1),(.098,.092),(.06,.14)],'body',12,1,.84,cap=False,pw=.88); t.lathe([(.107,.103),(.113,.1),(.114,.09),(.104,.088)],'team',12,1,.84,cap=False,pw=.88); t.lathe([(.081,.168),(.09,.172),(.09,.19),(.08,.194)],'team',12,1,.8,cap=False,pw=.85); t.lathe([(.05,.281),(.082,.275),(.078,.262),(.05,.29),(.042,.297)],'gold',12,1,.82,cap=False,pw=.85); t.ell((0,.262,.068),(.013,.013,.008),'team',6,4); t.sheet([[(-.022,.172,.079),(.022,.172,.079)],[(-.026,.12,.096),(.026,.12,.096)],[(-.02,.07,.1),(.02,.07,.1)]],'team',.006)
t=base('t_plate',mat='armor',skirt='team',hem='gold')
for s in (1,-1): t.ell((s*.036,.243,.056),(.038,.028,.02),'armor',7,5); t.ell((s*.105,.272,0),(.044,.034,.05),'armor',8,6,half=-.3); t.lathe([(.04,-.006),(.047,0),(.045,.008)],'gold',8,1,1.1,c=(s*.106,.262,0),cap=False)
t.lathe([(.05,.283),(.066,.284),(.058,.298),(.044,.3)],'gold',12,1,.8,cap=False)
for i in range(7): a=math.pi*(i+.5)/7*2; t.box((.03,.052,.008),(math.cos(a)*.113,.108,math.sin(a)*.096),'leather',.003,rot=R(y=-a+math.pi/2,x=-.12)); t.ell((math.cos(a)*.119,.092,math.sin(a)*.102),(.006,.006,.006),'gold',5,3)
t=base('t_lamellar',mat='armor',skirt='armor',hem='team')
for k in range(4):
    y=.2+k*.021; t.lathe([(.083+k*.001,y),(.091+k*.001,y+.002),(.086+k*.001,y+.014)],'armor' if k%2 else 'team',12,1,.8,cap=False,pw=.85)
for s in (1,-1): t.box((.055,.075,.085),(s*.122,.25,0),'armor',.012,rot=R(z=s*.2)); t.box((.058,.01,.088),(s*.13,.222,0),'gold',.003,rot=R(z=s*.2)); t.box((.058,.01,.088),(s*.119,.262,0),'team',.003,rot=R(z=s*.2))
t=P('t_coat',occ=('head','arm')); t.lathe(BODY,'body',12,1,.76,pw=.85); t.lathe([(.078,.185),(.09,.165),(.108,.095),(.111,.08),(.1,.08),(.06,.15)],'body',12,1,.84,cap=False,pw=.88); t.lathe([(.081,.166),(.088,.169),(.088,.184),(.08,.188)],'white',12,1,.8,cap=False,pw=.85); t.box((.03,.022,.01),(0,.176,.073),'gold',.003)
for s in (1,-1): t.sheet([[(s*.07,.285,.035),(s*.045,.29,.045)],[(0,.225,.078),(s*-.022,.225,.077)],[(s*-.06,.175,.065),(s*-.08,.175,.055)]],'white',.006); t.box((.05,.016,.062),(s*.09,.284,0),'gold',.006); t.ell((s*.112,.279,0),(.017,.014,.032),'gold',7,4); t.box((.045,.07,.008),(s*.04,.112,.092),'team',.003,rot=R(x=-.15))
for k in range(4): t.ell((0,.205+k*.02,.078-.0*k),(.0055,.0055,.004),'gold',5,3)
t.lathe([(.046,.286),(.056,.286),(.052,.31),(.042,.31)],'team',12,1,.85,cap=False); t.box((.09,.075,.05),(0,.235,-.085),'leather',.012); t.tube([(-.05,.283,-.085),(.05,.283,-.085)],.02,'cream',7)
t=P('t_modern',occ=('head','arm')); t.lathe(BODY,'body',12,1,.78,pw=.8); t.lathe([(.08,.13),(.087,.14),(.086,.165),(.08,.17)],'body',12,1,.8,cap=False,pw=.85); t.lathe([(.084,.19),(.096,.196),(.099,.262),(.075,.283),(.06,.28)],'c1',12,1,.82,cap=False,pw=.75); t.lathe([(.081,.162),(.09,.165),(.09,.182),(.08,.186)],'leather',12,1,.8,cap=False,pw=.85)
for x in (-.048,0,.048): t.box((.036,.042,.024),(x,.212,.084-abs(x)*.2),'c2',.006); t.box((.037,.012,.026),(x,.228,.085-abs(x)*.2),'c1',.004)
for s in (1,-1): t.box((.03,.036,.022),(s*.086,.155,.03),'c2',.006); t.lathe([(.03,0),(.035,.004),(.035,.02),(.03,.024)],'team',9,c=(s*.112,.236,0),cap=False)
t.box((.12,.12,.065),(0,.235,-.094),'c2',.016); t.box((.05,.05,.03),(0,.215,-.13),'c1',.01); t.tube([(-.07,.305,-.09),(.07,.305,-.09)],.022,'c1',8)
t=P('t_exo',occ=('head','arm')); t.lathe(BODY,'dark',12,1,.8,pw=.8); t.ell((0,.24,.012),(.098,.056,.082),'armor',12,8,pw=.7); t.box((.075,.03,.03),(0,.175,.055),'armor',.01); t.box((.044,.022,.012),(0,.25,.087),'glow',.005); t.lathe([(.07,.125),(.095,.13),(.1,.158),(.078,.17)],'armor',10,1,.8,cap=False,pw=.8); t.box((.12,.012,.02),(0,.158,.06),'team',.004)
for s in (1,-1): t.ell((s*.122,.272,0),(.05,.045,.056),'armor',10,7,pw=.85); t.ell((s*.128,.284,0),(.046,.036,.05),'team',10,6,pw=.85); t.box((.036,.11,.05),(s*.04,.24,-.09),'armor',.012); t.lathe([(.014,-.05),(.017,-.045),(.013,0)],'glow',7,c=(s*.04,.19,-.095))
P('cape').sheet([[(math.sin(a)*.085*(1+k*.13)+0, .285-k*.05, -math.cos(a)*(.062+k*.016)-.006*(k%2)*(1 if j%2 else -1)) for j,a in enumerate([(-1.05+q*.35) for q in range(7)])] for k in range(5)],'team',.009).tube([(-.075,.284,.03),(-.03,.28,.066),(.03,.28,.066),(.075,.284,.03)],.009,'gold',5)
P('pack').box((.13,.13,.075),(0,.235,-.105),'c1',.022).box((.1,.06,.03),(0,.215,-.15),'c2',.012).tube([(-.085,.32,-.1),(.085,.32,-.1)],.028,'team',8).lathe([(.029,-.006),(.031,0),(.029,.006)],'gold',8,c=(.045,.32,-.1),rot=R(z=math.pi/2)).lathe([(.029,-.006),(.031,0),(.029,.006)],'gold',8,c=(-.045,.32,-.1),rot=R(z=math.pi/2))
P('quiver').lathe([(.02,-.07),(.026,-.066),(.03,.06),(.024,.062)],'leather',8,c=(.045,.24,-.09),rot=R(z=-.35)).lathe([(.0295,.04),(.033,.043),(.033,.056),(.029,.06)],'gold',8,c=(.045,.24,-.09),rot=R(z=-.35),cap=False).box((.007,.05,.022),(.072,.325,-.09),'team',.002,rot=R(z=-.35)).box((.007,.05,.022),(.062,.33,-.1),'white',.002,rot=R(z=-.3)).box((.007,.045,.022),(.08,.318,-.082),'white',.002,rot=R(z=-.4))
# legs: pivot at hip (.045,.14)
l=P('leg',occ=('t_tunic',)); l.lathe([(.024,.03),(.036,.045),(.034,.075),(.04,.105),(.043,.145)],'pants',8,c=(.046,0,0)); l.box((.058,.04,.092),(.046,.02,.014),'leather',.014); l.lathe([(.037,.036),(.041,.04),(.04,.056),(.035,.06)],'gold',8,c=(.046,0,-.002),cap=False)
l=P('leg_boot',occ=('t_coat',)); l.lathe([(.034,.07),(.039,.105),(.043,.145)],'pants',8,c=(.046,0,0)); l.lathe([(.033,.03),(.037,.05),(.041,.078),(.036,.084)],'leather',8,c=(.046,0,0)); l.box((.06,.042,.1),(.046,.021,.016),'leather',.014)
l=P('leg_exo',occ=('t_exo',)); l.lathe([(.034,.07),(.036,.105),(.042,.145)],'dark',8,c=(.046,0,0)); l.lathe([(.038,.03),(.046,.045),(.045,.085),(.036,.092)],'armor',8,c=(.047,0,0)); l.box((.068,.045,.112),(.047,.0225,.016),'armor',.014); l.box((.03,.012,.012),(.047,.066,.042),'glow',.003); l.ell((.047,.1,.03),(.022,.02,.016),'team',6,4)
P('leg_ride').tube([(.05,.135,0),(.092,.105,.035),(.1,.05,.03)],[.042,.038,.03],'pants',8).box((.05,.036,.088),(.103,.018,.045),'leather',.012)
# arms: pivot at shoulder (.105,.27)
def arm(n, sleeve, fore, band='gold'):
    a=P(n,occ=('t_tunic',)); a.ell((.107,.262,0),(.034,.034,.036),sleeve,8,6); a.tube([(.112,.262,0),(.124,.222,.004),(.122,.2,.022)],[.031,.031,.026],sleeve,8); a.tube([(.123,.205,.016),(.118,.188,.05),(.11,.186,.085)],[.023,.025,.021],fore,8); a.ell((.107,.187,.1),(.0265,.026,.027),'skin' if fore!='armor' else 'dark',7,5)
    if band: a.tube([(.115,.187,.062),(.111,.186,.078)],[.0285,.0275],band,8)
    return a
arm('arm','body','skin'); arm('arm_bare','skin','skin').tube([(.116,.25,0),(.12,.236,.002)],[.0355,.0345],'gold',8); arm('arm_coat','body','body','white'); a=arm('arm_exo','dark','armor','glow'); 
# ───────────────────────────── headgear (sits on the same head)
T=HY+.02
def hat(n): return P(n)
hat('h_band').lathe([(.101,-.012),(.107,-.008),(.106,.012),(.1,.015)],'team',14,1,.96,c=(0,T+.022,-.004),cap=False).ell((0,T+.025,.099),(.011,.012,.006),'gold',6,4)
q=hat('h_feather'); q.lathe([(.101,-.012),(.107,-.008),(.106,.012),(.1,.015)],'gold',14,1,.96,c=(0,T+.022,-.004),cap=False)
for i,x in enumerate((-.05,-.025,0,.025,.05)): q.sheet([[(x*1.0-.008,T+.03,-.075),(x*1.0+.008,T+.03,-.075)],[(x*1.6-.016,T+.09,-.085),(x*1.6+.016,T+.09,-.085)],[(x*2.1-.014,T+.15-abs(x)*.5,-.095),(x*2.1+.014,T+.15-abs(x)*.5,-.095)],[(x*2.3-.002,T+.18-abs(x)*.5,-.1),(x*2.3+.002,T+.18-abs(x)*.5,-.1)]],'team' if i%2==0 else 'white',.005)
DOME=lambda k=1,h=.1: [(.112*k,0),(.113*k,.02*h/.1),(.104*k,.05*h/.1),(.08*k,.078*h/.1),(.045*k,.096*h/.1),(.008,.102*h/.1)]
hat('h_leather').lathe(DOME(),'hcol',12,1,.96,c=(0,T+.002,-.004)).lathe([(.111,-.008),(.118,-.004),(.117,.012),(.11,.016)],'leather',12,1,.96,c=(0,T+.002,-.004),cap=False).box((.02,.012,.2),(0,T+.096,-.004),'leather',.005,rot=R())
for s in (1,-1): PARTS['h_leather'].box((.018,.07,.045),(s*.106,T-.03,-.005),'hcol',.007)
q=hat('h_crest'); q.lathe(DOME(),'hcol',12,1,.96,c=(0,T+.004,-.004)).lathe([(.111,-.006),(.118,-.002),(.117,.01),(.11,.014)],'gold',12,1,.96,c=(0,T+.004,-.004),cap=False)
def crest(q,mat='team',h=.055,w=.026):
    pts=[(math.sin(a),math.cos(a)) for a in [-1.75+i*.44 for i in range(8)]]; q.sheet([[(0,T+.004+.1*max(-.3,c),.112*s-.006),(0,T+.004+(.1+h)*max(-.25,c)+.0,(.112+h*.75)*s-.006)] for s,c in pts],mat,w); 
    v=q.bm.verts
crest(q)
for s in (1,-1): q.box((.016,.075,.05),(s*.106,T-.036,.012),'hcol',.007); q.ell((s*.114,T+.004,.0),(.008,.014,.014),'gold',6,4)
q=hat('h_corinth'); q.lathe([(.1,-.085),(.11,-.08),(.114,-.02)]+DOME()[1:],'hcol',14,1,.98,c=(0,T+.004,-.004),cap=False); q.box((.075,.03,.03),(0,T-.004,.094),'dark',.006); q.box((.024,.06,.03),(0,T-.055,.094),'dark',.004); q.box((.014,.04,.02),(0,T-.012,.106),'hcol',.004); crest(q,h=.07)
q=hat('h_roman'); q.lathe(DOME(),'hcol',12,1,.96,c=(0,T+.004,-.004)).lathe([(.11,-.006),(.119,-.002),(.118,.012),(.11,.016)],'gold',12,1,.96,c=(0,T+.004,-.004),cap=False); q.box((.15,.008,.05),(0,T-.03,-.1),'hcol',.003,rot=R(x=.5))
for s in (1,-1): q.box((.016,.078,.052),(s*.106,T-.038,.014),'hcol',.008); q.box((.018,.01,.054),(s*.107,T-.068,.014),'gold',.003)
q.sheet([[(math.sin(a)*.115,T+.006+math.cos(a)*.1,0),(math.sin(a)*.165,T+.02+math.cos(a)*.15,0)] for a in [-1.2+i*.3 for i in range(9)]],'team',.03); q.box((.03,.02,.03),(0,T+.105,0),'gold',.006)
hat('h_kettle').lathe([(.155,-.012),(.158,-.006),(.112,.022),(.108,.06),(.08,.092),(.03,.108),(.004,.11)],'hcol',14,1,.98,c=(0,T+.006,0)).lathe([(.111,.02),(.117,.024),(.115,.036),(.108,.038)],'leather',14,1,.98,c=(0,T+.006,0),cap=False)
q=hat('h_great'); q.lathe([(.098,-.092),(.108,-.086),(.114,-.01),(.112,.05),(.09,.08),(.004,.092)],'hcol',10,1,.98,c=(0,T,0)); q.box((.15,.016,.016),(0,T-.012,.098),'dark',.003); q.box((.02,.15,.012),(0,T-.012,.108),'gold',.003); q.box((.17,.014,.012),(0,T+.004,.106),'gold',.003)
for x in (-.045,.045):
    for y in (-.045,-.065): q.ell((x,T+y,.1),(.006,.006,.006),'dark',5,3)
q.ell((0,T+.125,-.01),(.024,.045,.045),'team',7,6)
q=hat('h_nasal'); q.lathe([(.112,0),(.113,.02),(.098,.06),(.062,.1),(.02,.13),(.004,.138)],'hcol',12,1,.98,c=(0,T+.002,-.004)).lathe([(.11,-.006),(.118,-.002),(.117,.012),(.11,.016)],'gold',12,1,.98,c=(0,T+.002,-.004),cap=False); q.box((.018,.062,.014),(0,T-.03,.112),'hcol',.004); q.lathe([(.09,-.075),(.112,-.06),(.112,0),(.108,0)],'steel',12,1,.98,c=(0,T,-.012),cap=False)
q=hat('h_samurai'); q.lathe(DOME(1,.095),'hcol',12,1,.98,c=(0,T+.008,-.004))
for k in range(3): q.lathe([(.118+k*.02,-.004-k*.024),(.124+k*.02,-.002-k*.024),(.108+k*.02,.024-k*.024)],'hcol' if k%2==0 else 'team',12,1,.92,c=(0,T,-.02),cap=False)
q.box((.13,.012,.05),(0,T+.012,.108),'hcol',.004,rot=R(x=.25))
for s in (1,-1): q.tube([(s*.012,T+.04,.105),(s*.05,T+.085,.11),(s*.062,T+.145,.1),(s*.05,T+.18,.095)],[.009,.013,.01,.003],'gold',5,.5)
q.ell((0,T+.04,.108),(.018,.018,.008),'gold',8,4); q.ell((0,T+.108,-.004),(.014,.01,.014),'gold',6,4); q.box((.07,.03,.02),(0,HY-.052,.082),'dark',.008)
q=hat('h_turban'); q.ell((0,T+.05,-.004),(.112,.062,.11),'cream',12,7,pw=.95)
for k,(z,y) in enumerate(((.35,.028),(-.3,.05),(.2,.072))): q.lathe([(.108-k*.012,-.016),(.12-k*.013,-.008),(.12-k*.013,.008),(.106-k*.012,.016)],'cream',12,1,.98,c=(0,T+y,-.004),rot=R(z=z*.6),cap=False)
q.ell((0,T+.05,.112),(.015,.018,.01),'team',7,5); q.sheet([[(-.008,T+.06,.112),(.008,T+.06,.112)],[(-.013,T+.1,.108),(.013,T+.1,.108)],[(-.003,T+.14,.095),(.003,T+.14,.095)]],'team',.005); q.lathe([(.017,0),(.02,.002),(.017,.004)],'gold',8,c=(0,T+.05,.106),rot=R(x=math.pi/2))
q=hat('h_turks'); q.lathe([(.104,-.012),(.11,-.008),(.109,.028),(.1,.032)],'gold',12,1,.98,c=(0,T+.014,-.004),cap=False); q.lathe([(.1,.02),(.098,.09),(.088,.16),(.07,.2),(.02,.21)],'cream',10,1,.8,c=(0,T,-.01),rot=R(x=-.18)); q.sheet([[(-.06,T+.19,-.05),(.06,T+.19,-.05)],[(-.066,T+.1,-.125),(.066,T+.1,-.125)],[(-.06,T-.04,-.13),(.06,T-.04,-.13)]],'cream',.012); q.box((.02,.07,.01),(0,T+.07,.092),'team',.004,rot=R(x=-.18))
q=hat('h_fez'); q.lathe([(.098,0),(.1,.01),(.084,.1),(.076,.108),(.004,.11)],'team',12,1,.98,c=(0,T+.012,-.004)); q.tube([(0,T+.122,0),(-.05,T+.118,-.03),(-.082,T+.06,-.045)],[.004,.004,.009],'dark',5)
q=hat('h_morion'); q.lathe([(.108,0),(.11,.02),(.1,.06),(.07,.098),(.03,.118),(.004,.12)],'hcol',12,.94,1,c=(0,T+.012,0)); q.sheet([[(math.sin(a)*.105,T+.008+abs(math.cos(a))**2*.055,math.cos(a)*.108),(math.sin(a)*.135,T+.0+abs(math.cos(a))**3*.095,math.cos(a)*.185)] for a in [i*math.pi/8 for i in range(17)]],'hcol',.007); q.sheet([[(0,T+.03+math.cos(a)*.1,math.sin(a)*.11),(0,T+.05+math.cos(a)*.122,math.sin(a)*.125)] for a in [-1.3+i*.37 for i in range(8)]],'hcol',.012); q.lathe([(.108,.0),(.114,.004),(.113,.016),(.106,.018)],'gold',12,.95,1,c=(0,T+.014,0),cap=False); q.tube([(.02,T+.05,-.105),(.03,T+.12,-.14),(.02,T+.13,-.2),(.01,T+.08,-.23)],[.012,.026,.024,.006],'team',6)
q=hat('h_tricorn'); q.lathe([(.098,0),(.1,.03),(.088,.07),(.004,.08)],'dark',12,1,.98,c=(0,T+.016,-.002)); q.sheet([[(math.sin(a)*.09,T+.018,math.cos(a)*.09),(math.sin(a)*(.15+.03*math.cos(3*a)),T+.05-.045*math.cos(3*a),math.cos(a)*(.15+.03*math.cos(3*a)))] for a in [i*math.pi/12 for i in range(25)]],'dark',.008); q.tube([(math.sin(a)*(.152+.03*math.cos(3*a)),T+.052-.045*math.cos(3*a),math.cos(a)*(.152+.03*math.cos(3*a))) for a in [i*math.pi/12 for i in range(25)]],.005,'gold',4); q.ell((.085,T+.05,.06),(.016,.018,.012),'team',7,4)
q=hat('h_bicorne'); q.lathe([(.098,0),(.1,.03),(.088,.07),(.004,.08)],'dark',12,1,.98,c=(0,T+.014,-.002)); 
for z in (.05,-.05): q.sheet([[(x,T+.012-abs(x)*.05,z*1.6),(x,T+.02+.115*math.cos(x*8.2),z*.55)] for x in [-.19+i*.0475 for i in range(9)]],'dark',.01)
q.ell((.045,T+.075,.075),(.017,.019,.01),'team',7,4); q.box((.012,.05,.008),(.045,T+.05,.082),'gold',.002)
q=hat('h_bearskin'); q.ell((0,T+.105,-.008),(.108,.135,.1),'dark',12,9,pw=.8,half=-.72); q.sheet([[(-.112,T+.09,.01),(-.112,T+.11,.02)],[(-.122,T+.15,.01),(-.122,T+.17,.02)],[(-.112,T+.2,.01),(-.112,T+.21,.012)]],'team',.012); q.box((.05,.03,.012),(0,T+.045,.094),'gold',.005)
q=hat('h_kepi'); q.lathe([(.1,0),(.104,.004),(.102,.03),(.092,.082),(.084,.09),(.004,.09)],'team',12,1,.98,c=(0,T+.012,-.006),rot=R(x=.08)); q.lathe([(.1,0),(.107,.004),(.106,.02),(.1,.024)],'dark',12,1,.98,c=(0,T+.01,-.006),cap=False); q.sheet([[(math.sin(a)*.1,T+.012,math.cos(a)*.094),(math.sin(a)*.125,T-.004,math.cos(a)*.15)] for a in [-.85+i*.285 for i in range(7)]],'dark',.007); q.ell((0,T+.058,.092),(.015,.017,.008),'gold',7,4); q.tube([(0,T+.075,.09),(0,T+.125,.075)],[.007,.013],'team',6)
q=hat('h_brodie'); q.lathe([(.16,-.004),(.163,.002),(.11,.024),(.1,.045),(.07,.068),(.004,.076)],'hcol',14,1,.96,c=(0,T+.018,0)); q.tube([(-.1,T+.01,.0),(-.075,T-.09,.035),(0,T-.115,.06),(.075,T-.09,.035),(.1,T+.01,0)],.005,'leather',4)
q=hat('h_steel'); q.ell((0,T+.018,-.006),(.118,.105,.116),'hcol',14,9,pw=.92,half=-.15); q.lathe([(.116,-.004),(.128,-.002),(.119,.02)],'hcol',14,1,.98,c=(0,T+.004,-.004),cap=False); q.lathe([(.114,.024),(.1215,.028),(.1185,.044),(.112,.046)],'c2',14,1,.98,c=(0,T+.004,-.006),cap=False); q.tube([(-.1,T+.0,.0),(-.075,T-.09,.035),(0,T-.115,.06),(.075,T-.09,.035),(.1,T+.0,0)],.005,'leather',4)
q=hat('h_exo'); q.ell((0,HY+.012,-.004),(.119,.116,.112),'armor',14,10,pw=.86); q.sheet([[(math.sin(a)*.121,HY+.038,math.cos(a)*.114),(math.sin(a)*.117,HY-.022,math.cos(a)*.118)] for a in [-1.05+i*.3 for i in range(8)]],'glow',.008); q.box((.024,.03,.16),(0,HY+.122,-.01),'team',.009); 
for s in (1,-1): q.lathe([(.034,-.01),(.038,0),(.03,.012)],'team',9,c=(s*.114,HY,-.006),rot=R(z=-s*math.pi/2))
q.box((.062,.024,.03),(0,HY-.062,.09),'hcol',.008)
q=hat('h_fur'); q.lathe([(.108,0),(.126,.008),(.13,.036),(.118,.056),(.1,.056)],'c1',11,1,.98,c=(0,T-.004,-.004),cap=False); q.lathe([(.108,.04),(.1,.08),(.07,.105),(.004,.112)],'team',11,1,.98,c=(0,T-.004,-.004)); 
for i in range(11): a=i/11*6.283; q.ell((math.cos(a)*.122,T+.022,math.sin(a)*.118),(.022,.026,.022),'c1',5,4)
q=hat('h_eagle'); q.ell((0,HY+.034,-.012),(.118,.112,.112),'white',12,8,pw=.95,half=-.12); q.tube([(0,T+.045,.09),(0,T+.05,.145),(0,T+.012,.17)],[.034,.024,.004],'gold',6); 
for s in (1,-1): q.ell((s*.05,T+.06,.085),(.013,.013,.01),'dark',6,4)
for i in range(7): x=(i-3)/3; q.sheet([[(x*.06-.012,T+.06,-.08),(x*.06+.012,T+.06,-.08)],[(x*.12-.02,T+.14-abs(x)*.03,-.11),(x*.12+.02,T+.14-abs(x)*.03,-.11)],[(x*.15-.003,T+.2-abs(x)*.06,-.13),(x*.15+.003,T+.2-abs(x)*.06,-.13)]],'team' if i%2 else 'gold',.006)
q=hat('h_jaguar'); q.ell((0,HY+.034,-.012),(.118,.112,.112),'c1',12,8,pw=.95,half=-.12); q.box((.075,.04,.06),(0,T+.05,.105),'cream',.014); q.ell((0,T+.068,.136),(.014,.01,.008),'dark',6,4)
for s in (1,-1): q.lathe([(.026,0),(.022,.02),(.004,.034)],'c1',7,c=(s*.068,T+.098,-.01)); q.ell((s*.046,T+.075,.09),(.012,.012,.01),'dark',6,4); q.lathe([(.007,-.022),(.001,0)][::-1],'white',5,c=(s*.026,T+.026,.128))
for x,y,z in ((.07,.1,.02),(-.07,.1,.02),(.03,.115,-.03),(-.03,.115,-.03),(.1,.05,-.04),(-.1,.05,-.04),(.05,.09,-.09),(-.05,.09,-.09)): q.ell((x,HY+.02+y*.9,z-.01),(.014,.012,.014),'dark',6,4)
q=hat('h_cone'); q.lathe([(.112,0),(.108,.03),(.07,.075),(.028,.112),(.01,.13),(.004,.16)],'hcol',12,1,.98,c=(0,T+.004,-.004)); q.lathe([(.109,-.01),(.122,-.004),(.122,.018),(.109,.022)],'c1',12,1,.98,c=(0,T+.004,-.004),cap=False); q.tube([(0,T+.155,-.004),(.0,T+.2,-.02),(0,T+.17,-.06)],[.005,.013,.004],'team',6); q.lathe([(.098,-.08),(.114,-.074),(.114,0),(.108,0)],'leather',12,1,.94,c=(0,T,-.022),cap=False)
hat('h_straw').lathe([(.212,-.022),(.215,-.016),(.12,.034),(.05,.078),(.004,.09)],'c1',14,c=(0,T+.03,0)).lathe([(.11,.03),(.125,.032),(.105,.045)],'team',14,c=(0,T+.032,0),cap=False).tube([(-.1,T+.02,.0),(-.075,T-.085,.03),(0,T-.112,.05),(.075,T-.085,.03),(.1,T+.02,0)],.005,'leather',4)
hat('h_gat').lathe([(.2,0),(.203,.005),(.09,.012),(.078,.1),(.07,.106),(.004,.106)],'dark',14,c=(0,T+.024,0)).lathe([(.088,.012),(.093,.015),(.09,.03)],'team',14,c=(0,T+.024,0),cap=False)
q=hat('h_plume'); q.lathe(DOME(),'hcol',12,1,.98,c=(0,T+.004,-.004)); q.lathe([(.111,-.006),(.12,-.002),(.119,.012),(.11,.016)],'gold',12,1,.98,c=(0,T+.004,-.004),cap=False); q.box((.2,.014,.03),(0,T+.02,.108),'hcol',.005); q.tube([(0,T+.1,-.02),(0,T+.165,-.05),(0,T+.16,-.13),(0,T+.07,-.18)],[.012,.034,.034,.008],'team',7)
for s in (1,-1): q.box((.014,.07,.05),(s*.108,T-.034,.01),'hcol',.006)
q=hat('h_nemes'); q.ell((0,HY+.03,-.01),(.118,.1,.112),'gold',12,8,pw=.9,half=-.02)
for s in (1,-1):
    q.sheet([[(s*.1,T+.03,.03),(s*.125,T+.0,-.03)],[(s*.105,T-.05,.045),(s*.142,T-.05,-.015)],[(s*.07,T-.12,.072),(s*.115,T-.125,.03)]],'team',.012)
for k in range(3): q.lathe([(.1175-k*.012,.01+k*.026),(.1225-k*.013,.015+k*.026),(.117-k*.014,.026+k*.026)],'team',12,1,.96,c=(0,HY+.02,-.01),cap=False)
q.tube([(0,T+.05,.1),(0,T+.08,.118),(0,T+.1,.108)],[.009,.012,.007],'gold',6); q.tube([(0,T-.02,-.1),(0,T-.1,-.115)],[.03,.018],'gold',7)
hat('h_beret').ell((.02,T+.048,-.004),(.124,.036,.118),'team',12,6,rot=R(z=-.16)).lathe([(.099,0),(.106,.003),(.105,.022),(.1,.026)],'dark',12,1,.98,c=(0,T+.012,-.004),cap=False).ell((-.055,T+.05,.09),(.013,.014,.007),'gold',6,4)
# ───────────────────────────── shields: centred on the origin, facing +z, held at the left hand
sh=P('s_round'); sh.lathe([(.12,0),(.124,.008),(.11,.018),(.06,.028),(.004,.032)],'team',14,rot=R(x=math.pi/2)); sh.lathe([(.112,.004),(.129,.006),(.127,.018),(.112,.021)],'steel',14,rot=R(x=math.pi/2),cap=False); sh.ell((0,0,.034),(.03,.03,.02),'gold',9,5)
for i in range(6): a=i*math.pi/3; sh.ell((math.cos(a)*.092,math.sin(a)*.092,.022),(.007,.007,.006),'gold',5,3)
sh=P('s_hoplon'); sh.lathe([(.15,0),(.155,.008),(.142,.016),(.13,.016),(.1,.034),(.004,.046)],'gold',16,rot=R(x=math.pi/2)); sh.lathe([(.075,.041),(.095,.038),(.004,.05)],'team',14,rot=R(x=math.pi/2),cap=False); sh.ell((0,0,.05),(.02,.02,.01),'gold',8,4)
sh=P('s_scutum'); sh.sheet([[(math.sin(a)*.12,y,math.cos(a)*.12-.09) for a in [-.85+i*.34 for i in range(6)]] for y in (-.165,-.05,.05,.165)],'team',.014); 
for y in (-.165,.165): sh.sheet([[(math.sin(a)*.121,y+q,math.cos(a)*.123-.09) for a in [-.88+i*.352 for i in range(6)]] for q in (-.01,.01)],'gold',.018)
sh.ell((0,0,.036),(.034,.034,.024),'gold',9,5); sh.box((.016,.28,.012),(0,0,.036),'gold',.004)
for s in (1,-1): sh.box((.05,.012,.01),(s*.045,s*.0,.03),'gold',.003,rot=R(z=.6*s)); 
sh=P('s_kite'); sh.sheet([[(x*w,y,.03-abs(x)**2*.035) for x in (-1,-.5,0,.5,1)] for y,w in ((.13,.075),(.095,.112),(.02,.116),(-.07,.082),(-.14,.04),(-.19,.006))],'team',.014); sh.box((.02,.27,.012),(0,-.02,.036),'cream',.004); sh.box((.17,.02,.012),(0,.05,.026),'cream',.004); sh.ell((0,.05,.044),(.02,.02,.012),'gold',8,4)
sh=P('s_oval'); sh.lathe([(.1,0),(.104,.008),(.092,.018),(.05,.03),(.004,.036)],'team',14,1,1.55,rot=R(x=math.pi/2)); sh.lathe([(.093,.004),(.108,.006),(.106,.018),(.093,.02)],'gold',14,1,1.5,rot=R(x=math.pi/2),cap=False); sh.ell((0,0,.036),(.024,.05,.016),'gold',8,5)
sh=P('s_hide'); sh.lathe([(.11,0),(.114,.008),(.1,.016),(.004,.024)],'c1',9,.95,1.15,rot=R(x=math.pi/2)); sh.tube([(-.08,-.08,.02),(0,0,.03),(.08,.08,.02)],.007,'cream',5); sh.tube([(-.08,.08,.02),(0,0,.03),(.08,-.08,.02)],.007,'cream',5)
P('s_tower').box((.17,.34,.02),(0,0,.01),'team',.01).box((.02,.34,.012),(0,0,.024),'gold',.004)
# ───────────────────────────── weapons: grip at the origin, blade up (+y), barrel forward (+z)
P('w_sword').box((.03,.21,.011),(0,.155,0),'steel',.005,taper=(.75,1)).lathe([(.0145,0),(.001,.035)],'steel',4,1,.4,c=(0,.258,0)).box((.082,.014,.02),(0,.046,0),'gold',.005).lathe([(.01,-.03),(.011,.04)],'leather',7).ell((0,-.038,0),(.014,.014,.014),'gold',7,5)
P('w_great').box((.036,.4,.012),(0,.27,0),'steel',.005,taper=(.7,1)).lathe([(.0145,0),(.001,.04)],'steel',4,1,.4,c=(0,.468,0)).box((.13,.016,.022),(0,.062,0),'gold',.005).lathe([(.011,-.05),(.012,.055)],'leather',7).ell((0,-.058,0),(.017,.017,.017),'gold',7,5)
q=P('w_scimitar'); q.sheet([[(0,y,z-w),(0,y,z+w*.6)] for y,z,w in ((.045,0,.012),(.1,.004,.016),(.16,.018,.021),(.21,.045,.022),(.245,.085,.012),(.26,.115,.001))],'gold',.009); q.box((.016,.012,.06),(0,.04,0),'gold',.004); q.lathe([(.01,-.03),(.011,.036)],'leather',7); q.ell((0,-.036,.004),(.013,.014,.016),'gold',6,4)
q=P('w_katana'); q.sheet([[(0,y,z-w),(0,y,z+w)] for y,z,w in ((.05,0,.011),(.14,-.004,.011),(.24,-.016,.01),(.31,-.032,.007),(.34,-.042,.001))],'steel',.007); q.lathe([(.024,0),(.026,.003),(.024,.007)],'gold',10,c=(0,.042,0)); q.lathe([(.01,-.05),(.0105,.042)],'dark',7)
P('w_axe').tube([(0,-.1,0),(0,.1,.004),(0,.25,0)],[.01,.011,.012],'wood',7).sheet([[(0,.17,.008),(0,.245,.008)],[(0,.16,.05),(0,.25,.05)],[(0,.125,.09),(0,.275,.085)],[(0,.13,.1),(0,.27,.096)]],'steel',.011).box((.02,.05,.03),(0,.21,0),'steel',.005)
P('w_club').lathe([(.012,-.06),(.014,.05),(.026,.12),(.037,.19),(.03,.235),(.004,.25)],'wood',8).lathe([(.013,-.03),(.017,-.025),(.017,.02),(.013,.024)],'leather',8,cap=False)
q=P('w_macana'); q.box((.042,.25,.018),(0,.17,0),'wood',.007,taper=(1.35,1)); q.lathe([(.011,-.05),(.012,.05)],'leather',7)
for i in range(4):
    for s in (1,-1): q.box((.022,.04,.007),(s*(.027+i*.0018),.09+i*.055,0),'dark',.003)
q=P('w_spear'); q.tube([(0,-.21,0),(0,.36,0)],.0095,'wood',7); q.sheet([[(-.004,.35,0),(.004,.35,0)],[(-.022,.385,0),(.022,.385,0)],[(-.013,.43,0),(.013,.43,0)],[(-.001,.47,0),(.001,.47,0)]],'steel',.01); q.lathe([(.013,.32),(.016,.325),(.013,.355)],'gold',7); q.ell((0,.315,0),(.018,.022,.018),'team',7,4)
P('w_javelin').tube([(0,-.12,0),(0,.28,0)],.0085,'wood',6).lathe([(.018,.27),(.013,.31),(.001,.35)],'c1',5).lathe([(.0095,.255),(.014,.258),(.013,.28)],'leather',6)
q=P('w_pike'); q.tube([(0,-.22,0),(0,.62,0)],.0095,'wood',7); q.lathe([(.013,.6),(.018,.63),(.001,.7)],'steel',5); q.sheet([[(.009,.56,0),(.009,.6,0)],[(.05,.555,.012),(.05,.602,.012)],[(.095,.575,0),(.095,.582,0)]],'team',.004)
q=P('w_lance'); q.tube([(0,.02,-.16),(0,.05,.5)],[.012,.01],'wood',7); q.lathe([(.016,0),(.018,.02),(.001,.09)],'steel',6,c=(0,.05,.49),rot=R(x=math.pi/2)); q.sheet([[(0,.05,.45),(0,-.005,.445)],[(0,.047,.37),(0,.0,.365)],[(0,.043,.29),(0,.018,.29)]],'team',.004); q.lathe([(.012,-.01),(.036,0),(.014,.03)],'steel',8,c=(0,.03,.05),rot=R(x=math.pi/2))
q=P('w_bow'); q.tube([(0,math.sin(a)*.17,.05*math.cos(a*1.0)+.012-.05*(1-abs(math.sin(a)))*0-(.03 if abs(a)>1.25 else 0)*-1) for a in [-1.45+i*.2417 for i in range(13)]],[.005,.007,.009,.01,.011,.012,.013,.012,.011,.01,.009,.007,.005],'wood',6); q.lathe([(.0145,-.022),(.016,-.018),(.016,.018),(.0145,.022)],'team',7,c=(0,0,.062)); q.tube([(0,-.168,.045),(0,0,.018),(0,.168,.045)],.0022,'white',4)
for y in (-.1,.1): q.lathe([(.0115,-.008),(.014,0),(.0115,.008)],'gold',7,c=(0,y,.052))
q=P('w_longbow'); q.tube([(0,math.sin(a)*.24,.05*math.cos(a)+.012) for a in [-1.45+i*.2417 for i in range(13)]],[.004,.007,.009,.01,.011,.012,.013,.012,.011,.01,.009,.007,.004],'wood',6); q.lathe([(.0145,-.024),(.016,-.02),(.016,.02),(.0145,.024)],'leather',7,c=(0,0,.062)); q.tube([(0,-.237,.018),(0,.237,.018)],.0022,'white',4)
q=P('w_crossbow'); q.box((.03,.034,.27),(0,.0,.07),'wood',.008); q.tube([(-.13,.018,.13),(-.07,.018,.175),(0,.018,.188),(.07,.018,.175),(.13,.018,.13)],[.006,.01,.013,.01,.006],'steel',6); q.tube([(-.128,.02,.13),(0,.02,.09),(.128,.02,.13)],.0025,'white',4); q.box((.02,.03,.016),(0,-.024,.03),'gold',.004); q.tube([(0,.024,.06),(0,.024,.2)],.005,'wood',5)
q=P('w_musket'); q.box((.03,.05,.1),(0,-.018,-.03),'wood',.01,rot=R(x=.25)); q.box((.027,.03,.3),(0,.002,.15),'wood',.008); q.tube([(0,.02,.02),(0,.02,.38)],.0085,'steel',7); q.box((.012,.026,.03),(.016,.022,.03),'gold',.004); q.sheet([[(0,.014,.375),(0,.024,.375)],[(0,.012,.43),(0,.024,.43)],[(0,.017,.48),(0,.019,.48)]],'steel',.005)
for z in (.13,.23): q.lathe([(.016,-.006),(.018,0),(.016,.006)],'gold',7,c=(0,.008,z),rot=R(x=math.pi/2))
q=P('w_rifle'); q.box((.03,.05,.1),(0,-.018,-.03),'wood',.01,rot=R(x=.25)); q.box((.03,.036,.16),(0,.002,.09),'wood',.008); q.box((.026,.03,.07),(0,.016,.05),'dark',.006); q.tube([(0,.016,.08),(0,.016,.33)],.0085,'dark',7); q.box((.022,.042,.026),(0,-.026,.07),'dark',.005); q.tube([(0,.042,.03),(0,.042,.085)],.009,'dark',7); q.box((.006,.016,.006),(0,.032,.31),'dark',.001)
q=P('w_mg'); q.box((.042,.055,.17),(0,.0,.05),'dark',.01); q.tube([(0,.008,.12),(0,.008,.32)],.021,'steel',9); q.tube([(0,.008,.3),(0,.008,.39)],.01,'dark',7); q.box((.062,.062,.055),(.045,-.024,.07),'c2',.009); q.box((.026,.06,.03),(0,-.045,.0),'wood',.007); q.tube([(-.012,-.0,.3),(-.045,-.085,.33)],.006,'dark',5); q.tube([(.012,0,.3),(.045,-.085,.33)],.006,'dark',5)
q=P('w_plasma'); q.box((.05,.066,.21),(0,.0,.06),'armor',.016); q.box((.03,.016,.15),(0,.038,.06),'glow',.006); q.tube([(0,.004,.15),(0,.004,.29)],[.021,.016],'dark',9); q.lathe([(.016,0),(.024,.006),(.02,.022)],'glow',9,c=(0,.004,.27),rot=R(x=math.pi/2)); q.box((.03,.055,.03),(0,-.05,.02),'dark',.008); q.box((.052,.02,.05),(0,-.004,.0),'team',.005)
q=P('w_rail'); q.box((.046,.066,.19),(0,0,.03),'armor',.014); 
for s in (1,-1): q.box((.014,.032,.4),(s*.017,.006,.3),'dark',.004)
q.box((.012,.012,.36),(0,.008,.29),'c3',.003); q.box((.05,.028,.028),(0,.006,.2),'team',.006); q.box((.03,.055,.03),(0,-.05,.02),'dark',.008); q.tube([(0,.055,-.02),(0,.055,.07)],.012,'dark',8); q.ell((0,.055,.072),(.01,.01,.004),'glow',7,4)
P('w_pistol').box((.018,.024,.1),(0,.014,.04),'dark',.005).box((.018,.044,.022),(0,-.012,0),'wood',.005)
P('w_sling').tube([(0,0,0),(.03,.09,-.03),(.035,.18,-.05)],.0055,'cream',5).ell((.036,.19,-.052),(.022,.02,.022),'c1',7,5)
P('w_horn').tube([(0,-.02,0),(0,.02,.05),(0,.09,.09)],[.007,.014,.03],'gold',7)
# ───────────────────────────── animals: sculpted from blobs, legs apart so they can walk
def face(p, pts, r=.009):
    for x,y,z in pts:
        for s in (1,-1): p.ell((s*x,y,z),(r,r*1.25,r*.7),'dark',6,4); p.ell((s*x*.98,y+r*.5,z+r*.6),(r*.35,r*.4,r*.3),'white',5,3)
def leg4(n, x, z, top, r, foot, mat='c1', fm='dark', knee=.0):
    P(n,occ=()).lathe([(foot*.9,0),(foot,.012),(foot*.95,.035),(r*.8,.045),(r*.85,top*.45),(r*1.15,top*.8),(r*1.35,top*1.12)],mat,7,c=(0,0,0)); s=PARTS[n]
    for f in s.bm.faces:
        if f.calc_center_median().y<.036: f.material_index=MATS.index(fm)
b=P('horse',angle=60); b.meta([(0,.27,.1,.078),(0,.275,.02,.074),(0,.275,-.07,.076),(0,.28,-.13,.07),(0,.33,.165,.055),(0,.38,.2,.047),(0,.425,.225,.043),(0,.435,.27,.035),(0,.415,.31,.03),(0,.4,.34,.027)],'c1',420,.018)
face(b,[(.034,.442,.265)]); 
for s in (1,-1): b.lathe([(.014,0),(.012,.02),(.001,.04)],'c1',6,c=(s*.022,.465,.222),rot=R(z=-s*.15)); b.ell((s*.012,.4,.362),(.005,.005,.004),'dark',5,3)
b.sheet([[(0,.475,.235),(0,.455,.2)],[(0,.462,.175),(0,.43,.165)],[(0,.42,.13),(0,.37,.14)],[(0,.37,.095),(0,.33,.115)],[(0,.34,.06),(0,.32,.08)]],'c2',.024); b.ell((0,.468,.25),(.016,.02,.02),'c2',6,4); b.tube([(0,.32,-.175),(0,.3,-.225),(0,.21,-.245),(0,.13,-.235)],[.016,.026,.028,.008],'c2',7)
leg4('horse_leg',0,0,.2,.026,.025)
b=P('horse_kit'); b.sheet([[(math.sin(a)*.088,.272+math.cos(a)*.083-(.02 if abs(a)>1.4 else 0),z) for a in [-1.9+i*.475 for i in range(9)]] for z in (-.1,-.02,.07)],'team',.01); b.box((.09,.03,.13),(0,.358,-.01),'leather',.012); b.box((.07,.03,.03),(0,.375,-.07),'leather',.01); b.box((.06,.026,.026),(0,.372,.05),'leather',.01)
for z in (-.1,.07): b.sheet([[(math.sin(a)*.09,.272+math.cos(a)*.085-(.02 if abs(a)>1.4 else 0),z+q) for a in [-1.9+i*.475 for i in range(9)]] for q in (-.006,.006)],'gold',.012)
b.tube([(-.034,.415,.3),(0,.43,.325),(.034,.415,.3)],.006,'leather',5); b.tube([(.036,.415,.3),(.06,.38,.2),(.05,.375,.08)],.0045,'leather',4); b.tube([(-.036,.415,.3),(-.06,.38,.2),(-.05,.375,.08)],.0045,'leather',4)
b=P('horse_armor'); b.sheet([[(math.sin(a)*(.098+.01*abs(math.sin(a))),.27+math.cos(a)*.088-(.05 if abs(a)>1.4 else 0),z) for a in [-2+i*.5 for i in range(9)]] for z in (-.19,-.1,0,.1,.17)],'armor',.012); b.sheet([[(x,.47-abs(x)*.6,.25),(x*.8,.43-abs(x)*.5,.33),(x*.7,.4,.37)] for x in (-.036,-.018,0,.018,.036)],'armor',.008); b.sheet([[(math.sin(a)*.06,.33+math.cos(a)*.05,.14+math.cos(a)*.0),(math.sin(a)*.05,.4+math.cos(a)*.045,.185)] for a in [-1.9+i*.475 for i in range(9)]],'armor',.008); b.lathe([(.008,0),(.02,.03),(.004,.06)],'team',6,c=(0,.485,.25))
for z in (-.19,.17): b.sheet([[(math.sin(a)*(.1+.01*abs(math.sin(a))),.27+math.cos(a)*.09-(.05 if abs(a)>1.4 else 0),z+q) for a in [-2+i*.5 for i in range(9)]] for q in (-.007,.007)],'gold',.014)
b=P('elephant',angle=60); b.meta([(0,.42,.0,.16),(0,.41,-.12,.15),(0,.44,.1,.14),(0,.52,.23,.115),(0,.56,.24,.08),(0,.47,.3,.075),(0,.4,.345,.052),(0,.33,.37,.045),(0,.26,.38,.038),(0,.19,.385,.034),(0,.14,.4,.03),(.05,.6,.22,.05),(-.05,.6,.22,.05)],'c1',620,.034); face(b,[(.085,.53,.31)],.013)
for s in (1,-1): b.sheet([[(s*.09,.62,.2),(s*.1,.53,.22),(s*.09,.43,.2)],[(s*.17,.64,.13),(s*.19,.52,.15),(s*.16,.4,.14)],[(s*.215,.58,.07),(s*.235,.5,.09),(s*.19,.42,.09)]],'c1',.018); b.tube([(s*.055,.42,.34),(s*.085,.35,.42),(s*.085,.33,.5),(s*.07,.37,.57)],[.02,.019,.014,.003],'cream',7)
b.tube([(0,.45,-.265),(0,.36,-.3),(0,.26,-.295)],[.012,.009,.014],'c1',5); leg4('elephant_leg',0,0,.27,.052,.062,'c1','c2')
b=P('mammoth',angle=30); b.meta([(0,.42,.0,.17),(0,.39,-.12,.15),(0,.46,.1,.16),(0,.53,.23,.125),(0,.63,.22,.085),(0,.46,.3,.08),(0,.39,.345,.055),(0,.32,.37,.046),(0,.25,.38,.038),(0,.18,.385,.034)],'c1',420,.034); face(b,[(.092,.53,.32)],.013)
for i in range(9):
    a=(i/8-.5)*2.6
    for s in (1,-1): b.sheet([[(s*(.15+.02*(i%2)),.36,a*.12-.04),(s*(.15+.02*(i%2)),.36,a*.12+.04)],[(s*(.165+.01*(i%2)),.24,a*.13-.03),(s*(.165+.01*(i%2)),.24,a*.13+.03)],[(s*.15,.17-.03*(i%2),a*.13-.003),(s*.15,.17-.03*(i%2),a*.13+.003)]],'c2',.012)
for s in (1,-1): b.box((.02,.12,.07),(s*.13,.53,.2),'c2',.01,rot=R(y=s*.5)); b.tube([(s*.06,.41,.35),(s*.13,.3,.42),(s*.15,.24,.52),(s*.1,.26,.62),(s*.03,.34,.66)],[.024,.024,.021,.015,.003],'cream',7)
b.ell((0,.68,.2),(.06,.05,.06),'c2',7,5); leg4('mammoth_leg',0,0,.27,.058,.064,'c1','c2')
b=P('camel',angle=60); b.meta([(0,.32,.08,.08),(0,.33,-.02,.085),(0,.32,-.12,.075),(0,.42,-.03,.055),(0,.45,-.03,.035),(0,.32,.17,.052),(0,.35,.225,.042),(0,.42,.25,.038),(0,.49,.265,.038),(0,.51,.31,.034),(0,.495,.35,.028)],'c1',420,.02); face(b,[(.034,.52,.305)])
for s in (1,-1): b.ell((s*.026,.545,.262),(.01,.018,.008),'c1',6,4)
b.tube([(0,.34,-.19),(0,.26,-.215),(0,.2,-.21)],[.01,.009,.014],'c2',5); leg4('camel_leg',0,0,.26,.024,.027)
b=P('elk',angle=60); b.meta([(0,.27,.09,.072),(0,.27,.0,.068),(0,.275,-.09,.068),(0,.33,.14,.05),(0,.39,.17,.042),(0,.43,.195,.04),(0,.425,.24,.03),(0,.415,.275,.024)],'c1',360,.018,paint=lambda c,n:'c2' if c.y>.3 and c.z<.17 and c.z>.1 and n.z>.3 else None); face(b,[(.031,.44,.225)]); b.ell((0,.418,.3),(.012,.009,.008),'dark',6,4); b.ell((0,.29,-.155),(.022,.034,.018),'cream',6,5)
for s in (1,-1):
    b.ell((s*.05,.455,.175),(.026,.012,.01),'c1',6,4); b.tube([(s*.016,.46,.19),(s*.06,.53,.165),(s*.1,.6,.15),(s*.095,.68,.17)],[.011,.011,.009,.003],'cream',6); b.tube([(s*.05,.515,.17),(s*.06,.55,.225),(s*.055,.59,.25)],[.009,.008,.002],'cream',5); b.tube([(s*.09,.585,.152),(s*.14,.62,.17),(s*.15,.66,.19)],[.009,.007,.002],'cream',5)
leg4('elk_leg',0,0,.2,.02,.02)
b=P('wolf',angle=40); b.meta([(0,.19,.09,.062),(0,.185,.0,.052),(0,.185,-.08,.05),(0,.23,.15,.046),(0,.255,.19,.045),(0,.24,.235,.028),(0,.235,.265,.022)],'c1',300,.016,paint=lambda c,n:'cream' if n.y<-.45 or (c.z>.2 and c.y<.235) else None); face(b,[(.026,.268,.222)],.008); b.ell((0,.243,.285),(.01,.008,.007),'dark',6,4)
for s in (1,-1): b.lathe([(.018,0),(.014,.02),(.001,.048)],'c2',5,c=(s*.026,.287,.18))
b.tube([(0,.2,-.12),(0,.2,-.18),(0,.16,-.235)],[.014,.028,.004],'c2',7); leg4('wolf_leg',0,0,.14,.018,.021,'c1','c2')
# wheel, spoked
w=P('wheel'); w.lathe([(.84,-.12),(1,-.12),(1,.12),(.84,.12),(.84,-.12)],'wood',14,rot=R(z=math.pi/2),cap=False); w.lathe([(.985,-.13),(1.04,-.13),(1.04,.13),(.985,.13)],'steel',14,rot=R(z=math.pi/2),cap=False); w.lathe([(.2,-.2),(.24,-.16),(.24,.16),(.2,.2)],'steel',8,rot=R(z=math.pi/2))
for i in range(4): w.box((.1,1.75,.12),(0,0,0),'wood',0,rot=R(x=i*math.pi/4))

# ───────────────────────────── nature: faceted on purpose
from mathutils import noise
def blob(p, c, r, mat, sy=.85, n=1, rough=.18, seed=0, top=None, under=None):
    b=bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=n, radius=1)
    for v in b.verts: v.co*=1+noise.noise(v.co*1.7+Vector((seed*3.1,seed,0)))*rough*2.2; v.co=Vector((v.co.x*r+c[0],v.co.y*r*sy+c[1],v.co.z*r+c[2]))
    k=len(p.bm.faces); p._add(b,mat); p.bm.faces.ensure_lookup_table(); p.bm.normal_update()
    for f in p.bm.faces[k:]:
        if top and f.normal.y>.55: f.material_index=MATS.index(top)
        elif under and f.normal.y<-.25: f.material_index=MATS.index(under)
    return p
def trunk(p, pts, rad, mat='wood', seg=6): return p.tube(pts, rad, mat, seg)
for v in (0,1):
    t=P(f'n_oak{v}',angle=2); trunk(t,[(0,-.03,0),(.01,.16,0),(.0,.36,.01)],[.075,.045,.04]); trunk(t,[(.005,.2,0),(.12,.36,.05)],[.03,.018],seg=5); trunk(t,[(.005,.22,0),(-.11,.36,-.05)],[.028,.018],seg=5)
    L=[(0,.56,0,.22),(.19,.45,.07,.17),(-.17,.46,-.07,.165),(.03,.43,-.18,.15),(-.05,.44,.18,.15)] if v==0 else [(0,.52,.0,.23),(.16,.42,-.1,.17),(-.15,.4,.09,.17),(.06,.67,.04,.14)]
    for i,(x,y,z,r) in enumerate(L): blob(t,(x,y,z),r,'c1',.82,1,.16,i+v*7,'c2','c3')
for n_,snow in (('n_pine',0),('n_snowpine',1)):
    t=P(n_,angle=2); trunk(t,[(0,-.03,0),(0,.25,0)],[.055,.04])
    for k,(y,r,h) in enumerate(((.14,.29,.3),(.31,.235,.27),(.47,.175,.25),(.62,.11,.24))):
        b=bmesh.new(); sg=9; ap=b.verts.new((0,y+h,0)); inn=b.verts.new((0,y+.05,0)); ring=[]
        for i in range(sg*2): a=(i+k*.7)/(sg*2)*6.2832; q=r*(1.08 if i%2 else .78); ring.append(b.verts.new((math.cos(a)*q,y-(.035 if i%2 else -.02),math.sin(a)*q)))
        n0=len(t.bm.faces)
        for i in range(sg*2): b.faces.new((ring[i],ap,ring[(i+1)%(sg*2)])); b.faces.new((ring[(i+1)%(sg*2)],inn,ring[i]))
        t._add(b,'c2' if k%2 else 'c1'); t.bm.faces.ensure_lookup_table(); t.bm.normal_update()
        for f in t.bm.faces[n0:]:
            if f.normal.y<0: f.material_index=MATS.index('c3')
    if snow:
        for y,r,h in ((.52,.12,.2),(.66,.095,.215)): t.lathe([(r,y),(r*.55,y+h*.45),(.004,y+h)],'white',7,cap=False)
for v in (0,1):
    t=P(f'n_palm{v}',angle=2); s_=1 if v==0 else -1; pts=[(0,-.03,0),(.02*s_,.2,0),(.065*s_,.42,.01),(.135*s_,.64,.02),(.19*s_,.78,.02)] if v==0 else [(0,-.03,0),(-.01,.2,0),(-.04,.4,.02),(-.1,.56,.04),(-.15,.66,.05)]
    trunk(t,pts,[.062,.045,.04,.036,.034]); top=Vector(pts[-1])
    for i in range(1,5):
        a=Vector(pts[i-1]); c=Vector(pts[i])
        for q in (.35,.8): m=a.lerp(c,q); t.lathe([(.05-.004*i,-.008),(.054-.004*i,.0),(.044-.004*i,.012)],'c3',6,c=m,cap=False)
    N=8
    for i in range(N):
        a=i/N*6.2832+v*.4+(i%2)*.12; dr=.34+(i%3)*.05; up=.1+(i%2)*.05; d=Vector((math.cos(a),0,math.sin(a))); sd=Vector((-d.z,0,d.x)); rows=[]
        for k in range(6):
            u=k/5; c=top+d*(dr*1.25*u)+Vector((0,up*math.sin(u*2.0)-.3*u*u*u*1.1+.01,0)); w=(.012,.06,.075,.066,.045,.004)[k]; rows.append([c-sd*w+Vector((0,-w*.5,0)),c,c+sd*w+Vector((0,-w*.5,0))])
        n0=len(t.bm.faces); t.sheet(rows,'c1' if i%2 else 'c2',0)
        for k in range(1,5): # split leaflets
            c=rows[k][1]
            for q in (1,-1): t.sheet([[c+Vector((0,.002,0)),c+d*.03],[c+sd*q*(.1-.012*k)+d*.045+Vector((0,-.062,0)),c+sd*q*(.1-.012*k)+d*.05+Vector((0,-.064,0))]],'c2' if i%2 else 'c1',0)
    for i in range(3): a=i*2.1; t.ell((top.x+math.cos(a)*.04,top.y-.025,top.z+math.sin(a)*.04),(.03,.032,.03),'leather',6,4)
t=P('n_acacia',angle=2); trunk(t,[(0,-.03,0),(.03,.18,0),(.02,.3,0)],[.05,.035,.03]); trunk(t,[(.02,.28,0),(.12,.38,.03),(.22,.47,.05)],[.026,.02,.014],seg=5); trunk(t,[(.02,.28,0),(-.09,.37,-.03),(-.18,.44,-.05)],[.026,.02,.014],seg=5)
for i,(x,y,z,r) in enumerate(((.13,.52,.04,.25),(-.17,.47,-.05,.2),(.02,.56,-.1,.17),(.3,.49,-.02,.13))): blob(t,(x,y,z),r,'c1',.27,1,.12,i,'c2','c3')
t=P('n_cactus',angle=2); t.lathe([(.05,-.02),(.062,.08),(.06,.3),(.045,.39),(.004,.42)],'c1',8); 
for s_,y,h in ((1,.16,.17),(-1,.23,.12)): t.tube([(0,y,0),(s_*.09,y+.01,0),(s_*.125,y+.04,0),(s_*.13,y+h,0)],[.032,.034,.034,.026],'c2',7)
t.ell((0,.43,0),(.024,.016,.024),'c3',6,4)
t=P('n_bush',angle=2)
for i,(x,y,z,r) in enumerate(((0,.08,0,.13),(.13,.06,.04,.095),(-.1,.055,.07,.085),(.02,.06,-.11,.08))): blob(t,(x,y,z),r,'c1',.75,1,.2,i,'c2','c3')
t=P('n_fern',angle=2)
for i in range(7): a=i/7*6.2832; d=Vector((math.cos(a),0,math.sin(a))); sd=Vector((-d.z,0,d.x)); t.sheet([[d*(.24*u)+Vector((0,.13*math.sin(u*2.4),0))-sd*w,d*(.24*u)+Vector((0,.13*math.sin(u*2.4)+w*.4,0)),d*(.24*u)+Vector((0,.13*math.sin(u*2.4),0))+sd*w] for u,w in ((0,.008),(.35,.036),(.7,.03),(1,.003))],'c1' if i%2 else 'c2',0)
t=P('n_grass',angle=2)
for i in range(9): a=i*2.4; r=.02+.055*(i%3)/2; h=.09+.07*((i*7)%5)/5; b=Vector((math.cos(a)*r,-.01,math.sin(a)*r)); d=Vector((math.cos(a)*.5,1,math.sin(a)*.5)).normalized(); sd=Vector((-math.sin(a),0,math.cos(a)))*.011; t.sheet([[b-sd,b+sd],[b+d*h*.6-sd*.7,b+d*h*.6+sd*.7],[b+d*h+Vector((math.cos(a)*.02,0,math.sin(a)*.02))-sd*.05,b+d*h+Vector((math.cos(a)*.02,0,math.sin(a)*.02))+sd*.05]],'c1' if i%2 else 'c2',0)
def boulder(p, c, r, seed, mat='c1', sy=.7, top='c2'):
    b=bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=2, radius=1); random.seed(seed)
    for _ in range(9): # chop it with planes
        n=Vector((random.uniform(-1,1),random.uniform(-.25,1),random.uniform(-1,1))).normalized(); d=random.uniform(.62,.86); g=b.verts[:]+b.edges[:]+b.faces[:]; res=bmesh.ops.bisect_plane(b,geom=g,plane_co=n*d,plane_no=n,clear_outer=True); e=[x for x in res['geom_cut'] if isinstance(x,bmesh.types.BMEdge)]
        if e: bmesh.ops.contextual_create(b,geom=e)
    def hull(q,dd):
        o=bmesh.new(); [o.verts.new(v.co) for v in q.verts]; bmesh.ops.remove_doubles(o,verts=o.verts,dist=dd); h=bmesh.ops.convex_hull(o,input=o.verts); bmesh.ops.delete(o,geom=[v for v in o.verts if not v.link_faces],context='VERTS'); q.free(); bmesh.ops.dissolve_limit(o,angle_limit=.12,verts=o.verts[:],edges=o.edges[:]); return o
    b=hull(b,.5); bmesh.ops.bevel(b,geom=b.edges[:],offset=.05,segments=1,affect='EDGES'); b=hull(b,.09)
    for v in b.verts: v.co=Vector((v.co.x*r+c[0],v.co.y*r*sy+c[1],v.co.z*r+c[2]))
    n0=len(p.bm.faces); p._add(b,mat); p.bm.faces.ensure_lookup_table(); p.bm.normal_update()
    for f in p.bm.faces[n0:]:
        if f.normal.y>.72: f.material_index=MATS.index(top)
t=P('n_stone',angle=2); boulder(t,(0,.1,0),.26,1); boulder(t,(.27,.05,.1),.16,2); boulder(t,(-.21,.05,.18),.14,3); boulder(t,(.05,.02,.3),.08,4)
t=P('n_ore',angle=2); boulder(t,(0,.12,0),.27,5); boulder(t,(.26,.06,-.1),.18,6); boulder(t,(-.22,.04,.16),.13,7)
for x,y,z,r in ((.13,.21,.17,.055),(-.17,.17,.12,.05),(.04,.3,.02,.06),(.3,.17,-.02,.045),(-.05,.2,.23,.04)): blob(t,(x,y,z),r,'c3',1,1,.25,x*9)
t=P('n_pebble',angle=2); boulder(t,(0,.02,0),.09,8); boulder(t,(.12,.012,.05),.05,9)
def peak(name, peaks, seed, snow):
    p=P(name,angle=2); b=bmesh.new(); rings=9; seg=18; rows=[]
    def H(x,z):
        h=-.4
        for px,pz,ph,pr in peaks:
            d=math.hypot(x-px,z-pz)/pr; a=math.atan2(z-pz,x-px); rg=1+.24*math.sin(a*3+seed+px*9)+.13*math.sin(a*7+seed*2); q=max(0,1-d*rg); h=max(h,-.4+(ph+.4)*q**1.12)
        return h+noise.noise(Vector((x*5,z*5,seed)))*.09
    for i in range(rings+1):
        r=.92*(i/rings)**.9; rows.append([b.verts.new((math.cos(a)*r,H(math.cos(a)*r,math.sin(a)*r),math.sin(a)*r)) for a in [(j+(i%2)*.5)/seg*6.2832 for j in range(seg)]] if i else [b.verts.new((0,H(0,0),0))]*seg)
    for i in range(rings):
        for j in range(seg):
            A,B_,C_,D=rows[i][j],rows[i][(j+1)%seg],rows[i+1][(j+1)%seg],rows[i+1][j]
            for f in ([(A,C_,D)] if i==0 else ([(A,B_,D),(B_,C_,D)] if i%2==0 else [(A,B_,C_),(A,C_,D)])):
                try: b.faces.new(f)
                except ValueError: pass
    bmesh.ops.recalc_face_normals(b,faces=b.faces)
    if sum(f.normal.y for f in b.faces)<0: bmesh.ops.reverse_faces(b,faces=b.faces)
    me=bpy.data.meshes.new('pk'); b.to_mesh(me); b.free(); p.bm.from_mesh(me); p.bm.normal_update()
    for f in p.bm.faces:
        c=f.calc_center_median(); lim=(.36 if snow else .68)+.08*math.sin(c.x*11+c.z*7); m='white' if c.y>lim and f.normal.y>.22 else ('c2' if f.normal.y>.62 else 'c1' if noise.noise(c*4+Vector((seed,0,0)))>-.12 else 'c3'); f.material_index=MATS.index(m)
for i,pk in enumerate(([(0,0,1.02,.8),(.42,.22,.5,.55),(-.4,-.24,.42,.5)],[(-.12,.05,.86,.7),(.34,-.16,.66,.58),(.0,.45,.3,.42)],[(0,0,.72,.85),(-.36,.3,.52,.5),(.4,-.3,.4,.5)])): peak(f'n_mount{i}',pk,i*2.3+1,False); peak(f'n_mountS{i}',pk,i*2.3+1,True)
# props for yards and streets
p=P('pots'); p.lathe([(.035,0),(.062,.03),(.066,.07),(.04,.11),(.03,.125),(.042,.14),(.034,.142)],'c1',10,c=(0,0,0)); p.lathe([(.067,.055),(.069,.062),(.067,.075)],'team',10,cap=False); p.lathe([(.028,0),(.05,.03),(.048,.06),(.028,.085),(.034,.1),(.026,.1)],'c2',9,c=(.11,0,.04)); p.lathe([(.024,0),(.04,.02),(.038,.05),(.022,.07),(.028,.08),(.02,.08)],'team',9,c=(.05,0,.11))
p=P('crates'); 
for x,y,z,w,a in ((0,.06,0,.12,.2),(.14,.05,.05,.1,-.3),(.05,.165,.02,.09,.6)):
    M=R(y=a); p.box((w,w,w),(x,y,z),'wood',.008,rot=M)
    for q in (1,-1): p.box((w*1.08,w*.16,w*1.08),(x,y+q*w*.42,z),'c2',.004,rot=M)
p=P('barrels')
for x,z in ((0,0),(.12,.05)): p.lathe([(.042,0),(.055,.05),(.055,.08),(.042,.13)],'wood',9,c=(x,0,z)); p.lathe([(.05,.025),(.053,.03),(.053,.042)],'steel',9,c=(x,0,z),cap=False); p.lathe([(.053,.09),(.053,.1),(.05,.105)],'steel',9,c=(x,0,z),cap=False)
p=P('sacks')
for i,(x,y,z) in enumerate(((0,.04,0),(.11,.04,.03),(.05,.1,.01))): p.ell((x,y,z),(.062,.045,.046),'cream',8,6,pw=.85); p.ell((x+.055,y+.018,z),(.014,.018,.014),'cream',5,4)

# ───────────────────────────── bake ambient shade, split sharp edges, write out
OFF={'leg':[(0,0,0)],'arm':[(0,0,0)]}
def finish(p):
    bmesh.ops.triangulate(p.bm, faces=p.bm.faces[:]); bmesh.ops.delete(p.bm, geom=[f for f in p.bm.faces if f.calc_area()<1e-9], context='FACES'); p.bm.normal_update(); p.bm.verts.ensure_lookup_table(); return p
for p in PARTS.values(): finish(p)
DIRS=[]
for i in range(48): y=(i+.5)/48; a=i*2.39996; q=math.sqrt(1-y*y); DIRS.append(Vector((math.cos(a)*q,y,math.sin(a)*q)))
def bake(p):
    occ=p.bm.copy()
    for o in p.occ:
        me=bpy.data.meshes.new('o'); PARTS[o].bm.to_mesh(me); occ.from_mesh(me)
    tree=BVHTree.FromBMesh(occ); size=max(max(abs(v.co.x) for v in p.bm.verts),.05); reach=.16 if size<.6 else .4 if size<.9 else .7; ca=math.cos(math.radians(p.angle)); verts={}; V=[]; I=[]
    for f in p.bm.faces:
        for l in f.loops:
            v=l.vert; n=Vector((0,0,0))
            for g in v.link_faces:
                if g.normal.dot(f.normal)>ca: n+=g.normal*g.calc_area()
            n=n.normalized() if n.length>1e-9 else f.normal
            key=(round(v.co.x,4),round(v.co.y,4),round(v.co.z,4),round(n.x,1),round(n.y,1),round(n.z,1),f.material_index)
            if key not in verts:
                q=n.to_track_quat('Y','X').to_matrix() if abs(n.y)<.999 else Matrix.Identity(3)*(1 if n.y>0 else -1); hit=0
                for d in DIRS:
                    w=q@d if abs(n.y)<.999 else (d if n.y>0 else Vector((d.x,-d.y,d.z))); r=tree.ray_cast(v.co+n*.004+w*.001, w, reach)
                    if r[0] is not None: hit+=1-(r[3]/reach)*.7
                verts[key]=len(V); V.append((v.co.copy(),n,f.material_index,max(.42,1-hit/len(DIRS)*1.05)))
            I.append(verts[key])
    return V,I
out=[]; buf=bytearray(); tot=0
for n,p in PARTS.items():
    V,I=bake(p); big=max(max(abs(c) for c in v[0]) for v in V); sc=big/32000; off=len(buf)
    for co,no,m,ao in V: buf+=struct.pack('<hhhbbbBBB', *[int(round(c/sc)) for c in co], *[int(max(-127,min(127,round(c*127)))) for c in no], m, int(ao*255), 0)
    for i in I: buf+=struct.pack('<H',i)
    out.append(f"  {n}: [{off}, {len(V)}, {len(I)}, {sc:.8g}],"); tot+=len(I)//3; print(n,len(I)//3,'tris')
s='// Written by tools/kit.py from Blender. Do not edit by hand.\nexport const MATS = %s as const;\nexport const INDEX: Record<string, [number, number, number, number]> = {\n%s\n};\nexport const DATA = \'%s\';\n'%(str(MATS).replace("'",'"'),'\n'.join(out),base64.b64encode(bytes(buf)).decode())
open('src/render/models/kit.gen.ts','w').write(s); print('parts',len(PARTS),'tris',tot,'kb',len(s)//1024)
