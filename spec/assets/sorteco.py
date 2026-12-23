import bpy, sys, math
from mathutils import Vector
from math import radians as R
a=sys.argv[sys.argv.index('--')+1:]
OUT,RES,SPP,SHOTS=a[0],int(a[1]),int(a[2]),a[3].split(',')
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; C=bpy.context
def lin(h):
    v=[int(h[i:i+2],16)/255 for i in(1,3,5)]
    return tuple(x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4 for x in v)+(1,)
def mat(n,h,rough=.32,coat=.4,sss=.08,emit=0):
    m=bpy.data.materials.new(n); m.use_nodes=True
    b=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED'); I=b.inputs
    I['Base Color'].default_value=lin(h); I['Roughness'].default_value=rough
    I['Coat Weight'].default_value=coat; I['Coat Roughness'].default_value=.12
    I['Subsurface Weight'].default_value=sss; I['Subsurface Radius'].default_value=(.1,.06,.04)
    if emit: I['Emission Color'].default_value=lin(h); I['Emission Strength'].default_value=emit
    return m
WHITE=mat('branco','#F7F3EA'); DARK=mat('pontos','#2B2558',.35); CORAL=mat('coral','#FF5A4C'); YEL=mat('amarelo','#FFC21A')
GREY=mat('metal','#8E9BC4',.3); SCREEN=mat('tela','#17133A',.12,1,0); MINT=mat('olhos','#5CF7D0',.4,0,0,1.5)
SHINE=mat('brilho','#FFFFFF',.4,0,0,2); PINK=mat('bochecha','#FF7FA0',.5,0,0,.5); BG=mat('fundo','#6CC8F0',.9,0,0)
# corpo bicolor
SPLIT=CORAL.copy(); nt=SPLIT.node_tree; b=next(x for x in nt.nodes if x.type=='BSDF_PRINCIPLED')
tc=nt.nodes.new('ShaderNodeTexCoord'); sx=nt.nodes.new('ShaderNodeSeparateXYZ'); gt=nt.nodes.new('ShaderNodeMath'); gt.operation='GREATER_THAN'; gt.inputs[1].default_value=0
mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'
col=[s for s in mx.inputs if s.type=='RGBA']; col[0].default_value=lin('#FF5A4C'); col[1].default_value=lin('#FFC21A')
nt.links.new(tc.outputs['Object'],sx.inputs[0]); nt.links.new(sx.outputs['X'],gt.inputs[0]); nt.links.new(gt.outputs[0],mx.inputs[0])
nt.links.new(next(s for s in mx.outputs if s.type=='RGBA'),b.inputs['Base Color'])

def fin(o,m,parent=None,smooth=True):
    o.data.materials.clear(); o.data.materials.append(m)
    if smooth and o.type=='MESH': o.data.shade_smooth()
    if parent: o.parent=parent
    return o
def empty(loc,rot=(0,0,0),parent=None):
    e=bpy.data.objects.new('ctrl',None); sc.collection.objects.link(e); e.location=loc; e.rotation_euler=[R(x) for x in rot]; e.parent=parent; return e
def apply(o):
    dg=C.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=me
def rbox(size,r,m,loc=(0,0,0),parent=None,seg=14):
    bpy.ops.mesh.primitive_cube_add(size=1); o=C.object; o.scale=size; bpy.ops.object.transform_apply(scale=True)
    md=o.modifiers.new('b','BEVEL'); md.width=r; md.segments=seg; md.limit_method='NONE'; md.harden_normals=False
    C.view_layer.update(); apply(o); o.location=loc; fin(o,m,parent)
    w=o.modifiers.new('w','WEIGHTED_NORMAL'); w.weight=100; return o
def ball(r,m,loc,parent=None,sc3=(1,1,1),rot=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=32,radius=r,location=loc,rotation=[R(x) for x in rot]); o=C.object; o.scale=sc3; return fin(o,m,parent)
def cyl(r,d,m,loc,parent=None,rot=(0,0,0),bev=.03):
    bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=r,depth=d,location=loc,rotation=[R(x) for x in rot]); o=C.object
    md=o.modifiers.new('b','BEVEL'); md.width=bev; md.segments=6; md.limit_method='ANGLE'; fin(o,m,parent); o.modifiers.new('w','WEIGHTED_NORMAL'); return o
def tube(pts,r,m,parent=None):
    cu=bpy.data.curves.new('t','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=10; cu.use_fill_caps=True; cu.resolution_u=24
    s=cu.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1)
    for p,q in zip(s.bezier_points,pts): p.co=q; p.handle_left_type=p.handle_right_type='AUTO'
    o=bpy.data.objects.new('t',cu); sc.collection.objects.link(o); cu.materials.append(m); o.parent=parent; return o

def die(size,r,pip,m,loc,rot,parent,faces):
    """cubo arredondado com cavidades nos pontos"""
    o=rbox((size,)*3,r,m); o.modifiers.clear(); h=size/2; cs=[]
    for (ax,sg,pts) in faces:
        for u,v in pts:
            p=[0,0,0]; k=[i for i in range(3) if i!=ax]; p[ax]=sg*(h+pip*.45); p[k[0]]=u*h; p[k[1]]=v*h
            c=ball(pip*1.1,DARK,p); cs.append(c)
    if cs:
        bpy.ops.object.select_all(action='DESELECT')
        for c in cs: c.select_set(True)
        C.view_layer.objects.active=cs[0]
        if len(cs)>1: bpy.ops.object.join()
        cut=C.object; md=o.modifiers.new('x','BOOLEAN'); md.operation='DIFFERENCE'; md.object=cut; md.solver='EXACT'; md.material_mode='TRANSFER'
        C.view_layer.update(); apply(o); bpy.data.objects.remove(cut)
    o.modifiers.new('w','WEIGHTED_NORMAL'); o.location=loc; o.rotation_euler=[R(x) for x in rot]; o.parent=parent; return o

root=empty((-.12,0,.62),(0,9,0))  # no ar, inclinado
# ---- cabeça
H=empty((0,0,3.02),(6,-3,-20),root)
d=.46
die(2.3,.42,.21,WHITE,(0,0,0),(0,0,0),H,[(0,1,[(-d,d),(0,0),(d,-d)]),(2,1,[(-d,-d+.02),(d,d)]),(0,-1,[(-d,d),(d,-d)])])
rbox((1.78,.22,1.5),.105,GREY,(0,-1.10,0),H)
# tela com cantos redondos: contorno 2D extrudado
def panel(w,h,r,y,depth,m,bev=.04):
    cu=bpy.data.curves.new('p','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=depth; cu.bevel_depth=bev; cu.bevel_resolution=6
    s=cu.splines.new('POLY'); P=[]
    for cx,cy,a0 in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for i in range(17): t=R(a0+90*i/16); P.append((cx+r*math.cos(t),cy+r*math.sin(t),0,1))
    s.points.add(len(P)-1)
    for p,q in zip(s.points,P): p.co=q
    s.use_cyclic_u=True; o=bpy.data.objects.new('p',cu); sc.collection.objects.link(o); cu.materials.append(m); o.rotation_euler=(R(90),0,0); o.location=(0,y,0); o.parent=H; return o
bpy.data.objects.remove(C.object)
panel(1.74,1.5,.44,-1.13,.05,GREY,.05); panel(1.56,1.32,.36,-1.2,.03,SCREEN,.03)
Y=-1.262
for x in(-.37,):
    ball(.235,MINT,(x,Y,.19),H,(1,.14,1.15)); ball(.078,SHINE,(x+.07,Y-.03,.31),H,(1,.2,1)); ball(.036,SHINE,(x-.09,Y-.03,.08),H,(1,.2,1))
tube([(.16,Y,.1),(.38,Y,.31),(.6,Y,.1)],.05,MINT,H)
for x in(.16,.6): ball(.05,MINT,(x,Y,.1),H)
for x in(-.62,.62): ball(.085,PINK,(x,Y+.005,-.2),H,(1.25,.12,.8))
# boca aberta
cu=bpy.data.curves.new('m','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=.008; cu.bevel_depth=.018; cu.bevel_resolution=4
s=cu.splines.new('POLY'); P=[(.29*math.cos(R(t)),.36*math.sin(R(t)),0,1) for t in range(180,361,6)]; s.points.add(len(P)-1)
for p,q in zip(s.points,P): p.co=q
s.use_cyclic_u=True; mo=bpy.data.objects.new('m',cu); sc.collection.objects.link(mo); cu.materials.append(MINT); mo.rotation_euler=(R(90),0,0); mo.location=(.04,Y,-.2); mo.parent=H
ball(.17,CORAL,(.04,Y-.012,-.43),H,(1,.12,.55))
# antena com mola
cyl(.2,.12,GREY,(0,0,1.18),H); N=90
pts=[(.085*math.cos(i*.42)-.3*(i/N)**2,.085*math.sin(i*.42),1.22+i*.0046) for i in range(N)]
tube(pts,.026,GREY,H); ball(.2,CORAL,(-.36,0,1.76),H)
# parafuso-orelha esquerda
cyl(.3,.2,YEL,(-1.2,0,0),H,(0,90,0),.06)
# ---- corpo
B=empty((0,.05,0),(0,0,-14),root)
cyl(.27,.5,GREY,(0,0,1.8),B)
body=ball(.8,SPLIT,(0,0,1.18),B,(1,.86,.93))
bpy.ops.mesh.primitive_torus_add(major_radius=.34,minor_radius=.075,location=(0,0,1.8),major_segments=96,minor_segments=24); fin(C.object,WHITE,B)
# botão-dado no peito
die(.36,.08,.055,WHITE,(0,-.66,1.24),(-6,0,0),B,[(1,-1,[(-.45,.45),(.45,-.45),(-.45,-.45),(.45,.45),(0,0)])])
# pernas e pés
for sg,m,knee,ank,rot in((-1,CORAL,(-.62,-.12,.42),(-1.0,-.3,.36),(-28,38,-18)),(1,YEL,(.62,-.1,.36),(.72,.1,-.08),(24,-22,16))):
    tube([(sg*.34,0,.72),knee,ank],.15,GREY,B)
    e=empty(ank,rot,B); ball(.37,m,(0,-.13,-.1),e,(.95,1.28,.76))
# ---- braços e mãos
def hand(loc,rot,m,mir,curl=0):
    e=empty(loc,rot,root); parts=[]
    def cap(p,q,r):
        p,q=Vector(p),Vector(q)
        for i in range(9): bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=12,radius=r,location=p.lerp(q,i/8)); parts.append(C.object)
    cap((-.07,0,.2),(.07,0,.2),.21); cap((0,0,.06),(0,0,.2),.17)
    for x,t,l in((-.17,-.16,.27),(0,0,.33),(.17,.16,.27)): cap((x,0,.3),(x+t,-curl,.3+l*(1-curl)),.098)
    cap((mir*.16,-.03,.14),(mir*.42,-.08-curl*.5,.3),.095)
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts: p.select_set(True)
    C.view_layer.objects.active=parts[0]; bpy.ops.object.join(); o=C.object; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=.014; r.use_smooth_shade=True
    s=o.modifiers.new('s','SMOOTH'); s.factor=.5; s.iterations=14
    fin(o,m,e)
    bpy.ops.mesh.primitive_torus_add(major_radius=.155,minor_radius=.07,location=(0,0,0),major_segments=64,minor_segments=20); fin(C.object,WHITE,e); return e
tube([(.6,0,1.45),(1.32,-.15,1.3),(1.8,-.35,1.98)],.125,GREY,root); hand((1.82,-.36,2.02),(6,20,-8),YEL,-1)
tube([(-.62,0,1.45),(-1.32,-.2,1.42),(-1.74,-.45,2.12)],.125,GREY,root); hand((-1.76,-.46,2.16),(6,-16,10),CORAL,1)
F=[(1,-1,[(-.45,.45),(.45,-.45),(0,0)]),(0,1,[(0,0)]),(2,1,[(-.45,-.45),(.45,.45)]),(0,-1,[(-.45,-.45),(.45,.45),(-.45,.45),(.45,-.45)]),(2,-1,[(-.45,-.45),(.45,.45),(-.45,.45),(.45,-.45),(0,0)])]
die(.62,.13,.08,WHITE,(-1.78,-.7,4.12),(24,-22,34),None,F)
die(.46,.1,.06,WHITE,(1.98,-.5,3.98),(-16,30,-28),None,F)
# confete
import random; random.seed(7)
from mathutils import noise
for i,(x,z) in enumerate([(-.6,5.2),(-2.3,3.25),(-1.0,4.95),(1.55,4.75),(2.4,3.2),(1.0,5.15),(-2.2,1.55),(-1.75,.75),(2.15,1.35),(1.6,.75),(-1.25,4.55),(1.55,4.35),(2.3,2.1),(-2.45,2.3)]):
    m=(CORAL,YEL,MINT,PINK,WHITE)[i%5]; rot=[random.uniform(-60,60) for _ in range(3)]; y=random.uniform(-.5,.7)
    if i%3==0: ball(.075,m,(x,y,z))
    elif i%3==1: rbox((.2,.05,.12),.02,m,(x,y,z),None,5).rotation_euler=[R(t) for t in rot]
    else: tube([(x-.13,y,z-.05),(x-.04,y,z+.06),(x+.05,y,z-.05),(x+.14,y,z+.06)],.03,m)
# ---- cenário
cu=[(-9,0),(3.2,0)]+[(3.2+2.6*math.sin(R(t)),2.6-2.6*math.cos(R(t))) for t in range(5,91,5)]+[(5.8,16)]
me=bpy.data.meshes.new('cyc'); vs=[(x,y,z) for x in(-20,20) for y,z in cu]; n=len(cu)
me.from_pydata(vs,[],[(i,i+n,i+n+1,i+1) for i in range(n-1)]); cyc=bpy.data.objects.new('cyc',me); sc.collection.objects.link(cyc); fin(cyc,BG)
def look(o,t): o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
def area(loc,t,e,s,c):
    l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=s; l.color=c; o=bpy.data.objects.new('l',l); sc.collection.objects.link(o); o.location=loc; look(o,t); return o
area((-4.5,-6,7.5),(0,0,2),620,3.5,(1,.95,.88)); area((6,-4,3.5),(0,0,2),200,4,(.8,.9,1)); r1=area((3.5,3.4,6.5),(0,0,2.6),480,2,(1,.93,.85)); r2=area((-4.5,3,4),(0,0,2),220,2,(.8,.9,1))
only=bpy.data.collections.new('personagem')
for o in sc.objects:
    if o.type in('MESH','CURVE') and o!=cyc: only.objects.link(o)
for l in(r1,r2): l.light_linking.receiver_collection=only
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bgn=next(x for x in w.node_tree.nodes if x.type=='BACKGROUND'); bgn.inputs[0].default_value=(.75,.88,1,1); bgn.inputs[1].default_value=.45
# ---- render
sc.render.engine='CYCLES'; p=C.preferences.addons['cycles'].preferences; p.compute_device_type='CUDA'; p.get_devices()
for dv in p.devices: dv.use=dv.type=='CUDA'
cy=sc.cycles; cy.device='GPU'; cy.samples=SPP; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.denoising_use_gpu=True; print('GPU:',[(d.name,d.type) for d in p.devices if d.use])
sc.view_settings.view_transform='Khronos PBR Neutral'; sc.render.image_settings.file_format='PNG'
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.lens=70
V={'avatar':((0,-13.4,4.3),(.03,0,2.76),78,False),'corpo':((0,-13.4,4.3),(.03,0,2.82),76,True),'lado':((9,-9,4.5),(0,0,2.4),62,False)}
for s in SHOTS:
    l,t,f,tr=V[s]; cam.location=l; look(cam,t); cam.data.lens=f; cyc.hide_render=tr; sc.render.film_transparent=tr
    sc.render.resolution_x=sc.render.resolution_y=RES; sc.render.filepath=f'{OUT}/{s}.png'; bpy.ops.render.render(write_still=True)
if RES>=1024: bpy.ops.wm.save_as_mainfile(filepath=OUT+'/sorteco.blend',compress=True)
