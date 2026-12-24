# Materiais, formas e dados com rosto usados pelos outros scripts, e o banner antigo. Uso: blender -b --factory-startup -P banner.py -- saida.png 2040 384 garra
import bpy, sys, math
from math import sin,cos,pi
from mathutils import Vector
from math import radians as R
a=sys.argv[sys.argv.index('--')+1:]
OUT,RES,SPP,CENA=a[0],int(a[1]),int(a[2]),a[3]  # saída.png largura amostras cena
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
WHITE=mat('branco','#F7F3EA'); DARK=mat('pontos','#2B2558',.35); CORAL=mat('coral','#F0503F',.46,.1,.02); YEL=mat('amarelo','#F5B21A',.46,.1,.02)
GREY=mat('metal','#8E9BC4',.3); SCREEN=mat('tela','#17133A',.12,1,0); MINT=mat('olhos','#5CF7D0',.4,0,0,1.5)
SHINE=mat('brilho','#FFFFFF',.4,0,0,2); PINK=mat('bochecha','#FF7FA0',.5,0,0,.5); BG=mat('fundo','#6CC8F0',.9,0,0)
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

def die(size,r,pip,m,loc,rot,parent,faces,pm=None):
    """cubo arredondado com cavidades nos pontos"""
    o=rbox((size,)*3,r,m); o.modifiers.clear(); h=size/2; cs=[]
    for (ax,sg,pts) in faces:
        for u,v in pts:
            p=[0,0,0]; k=[i for i in range(3) if i!=ax]; p[ax]=sg*(h+pip*.45); p[k[0]]=u*h; p[k[1]]=v*h
            c=ball(pip*1.1,pm or DARK,p); cs.append(c)
    if cs:
        bpy.ops.object.select_all(action='DESELECT')
        for c in cs: c.select_set(True)
        C.view_layer.objects.active=cs[0]
        if len(cs)>1: bpy.ops.object.join()
        cut=C.object; md=o.modifiers.new('x','BOOLEAN'); md.operation='DIFFERENCE'; md.object=cut; md.solver='EXACT'; md.material_mode='TRANSFER'
        C.view_layer.update(); apply(o); bpy.data.objects.remove(cut)
    o.modifiers.new('w','WEIGHTED_NORMAL'); o.location=loc; o.rotation_euler=[R(x) for x in rot]; o.parent=parent; return o

INK=mat('tinta','#1E1640',.2,.8,0); LILAC=mat('lilas','#7A5BE0',.4,.3); NIGHT=mat('noite','#4A2A8C',.85,0,0); MOUTH=mat('boca','#5A1230',.5,.2,0); TONGUE=mat('lingua','#FF7F8E',.5,.2)
STEEL=mat('garra','#B9C2E6',.22,1,0)
P5=[(-.5,.5),(.5,-.5),(-.5,-.5),(.5,.5),(0,0)]; P3=[(-.5,.5),(0,0),(.5,-.5)]; P2=[(-.45,-.45),(.45,.45)]
FURO=mat('furo','#1A1436',.34,.35,0)
def acetinado(n,h,rough=.46,coat=.10,grao=.012):
    m=mat(n,h,rough,coat,.02); t=m.node_tree; b=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED'); b.inputs['Coat Roughness'].default_value=.35
    if grao:  # textura finíssima de plástico injetado
        tc=t.nodes.new('ShaderNodeTexCoord'); no=t.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=90; bu=t.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=.05; bu.inputs['Distance'].default_value=grao
        t.links.new(tc.outputs['Object'],no.inputs['Vector']); t.links.new(no.outputs[0],bu.inputs['Height']); t.links.new(bu.outputs['Normal'],b.inputs['Normal'])
    return m
MARFIM=acetinado('marfim','#EFEAE0',.42,.12); MEMBRO=acetinado('membro_dado','#8A8FA8',.5,.05)
def ret(w,h,r,n=16):
    P=[]
    for cx,cy,a0 in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for i in range(n+1): t=R(a0+90*i/n); P.append((cx+r*cos(t),cy+r*sin(t)))
    return P
def chapa(P,m,pai,loc=(0,0,0),esp=.004,bev=0):
    """contorno fechado (x,z) virado para a frente"""
    cu=bpy.data.curves.new('c','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=esp; cu.bevel_depth=bev; cu.bevel_resolution=4
    s=cu.splines.new('POLY'); s.points.add(len(P)-1)
    for p,q in zip(s.points,P): p.co=(q[0],q[1],0,1)
    s.use_cyclic_u=True; o=bpy.data.objects.new('c',cu); sc.collection.objects.link(o); cu.materials.append(m); o.rotation_euler=(R(90),0,0); o.location=loc; o.parent=pai; return o
def traco(P,e):
    """linha grossa com pontas redondas, como contorno fechado"""
    def nor(i):
        a_,b_=P[max(0,i-1)],P[min(len(P)-1,i+1)]; dx,dy=b_[0]-a_[0],b_[1]-a_[1]; l=math.hypot(dx,dy); return -dy/l,dx/l
    A_=[(p[0]+nor(i)[0]*e,p[1]+nor(i)[1]*e) for i,p in enumerate(P)]; B_=[(p[0]-nor(i)[0]*e,p[1]-nor(i)[1]*e) for i,p in enumerate(P)]
    def ponta(i,s):
        n=nor(i); t0=math.atan2(n[1]*s,n[0]*s); return [(P[i][0]+e*cos(t0-pi*k/10),P[i][1]+e*sin(t0-pi*k/10)) for k in range(1,10)]
    return A_+ponta(len(P)-1,1)+B_[::-1]+ponta(0,-1)
def arco(l,h,n=18): return [(-l+2*l*i/n,h*(1-(2*i/n-1)**2)) for i in range(n+1)]
def rosto(e,ex,m):
    """rosto do dado: sinais lisos, na cor dos pontos. ex: riso, pisca, feliz, uau, bravo"""
    y=-.504; bola=lambda r,k=1:[(r*math.cos(R(t)),r*k*math.sin(R(t))) for t in range(0,360,6)]
    def olho(x,k=1,z=.09): chapa(bola(.08*k,1.08),m,e,(x,y,z))
    def feito(x):  # olho decidido: a pálpebra corta o ponto em diagonal
        P=[(u,v) for u,v in bola(.09,1.08) if v<.048+.24*u*(1 if x>0 else -1)]; chapa(P,m,e,(x,y,.09))
    def alegre(x): chapa(traco(arco(.09,.085),.025),m,e,(x,y,.055))
    def linha(l,h,z,g=0): chapa([(u*math.cos(g)-v*math.sin(g),u*math.sin(g)+v*math.cos(g)) for u,v in traco(arco(l,-h),.022)],m,e,(0,y,z))
    def boca(w,h,z): chapa([(w*math.cos(R(t)),h*math.sin(R(t))) for t in range(180,361,6)],m,e,(0,y,z))
    if ex=='riso': alegre(-.19); alegre(.19); boca(.13,.15,-.06)
    elif ex=='pisca': olho(-.19); alegre(.19); linha(.1,.06,-.09)
    elif ex=='uau': olho(-.18,1.12,.11); olho(.18,1.12,.11); chapa(bola(.05,1.2),m,e,(0,y,-.14))
    elif ex=='bravo': feito(-.18); feito(.18); linha(.1,.035,-.12,.16)
    else: olho(-.19); olho(.19); boca(.105,.115,-.07)
def dado(loc,s,m,ex,rot=(0,0,0),fone=None,bracos=((-.85,.35),(.85,.35)),pernas=((-.2,-.72),(.2,-.72)),pip=None):
    """dado com rosto; pip é a cor dos pontos e do rosto"""
    e=empty(loc,rot); e.scale=(s,)*3; pip=pip or FURO
    die(1,.17,.082,m,(0,0,0),(0,0,0),e,[(2,1,P5),(0,1,P3),(0,-1,P2)],pip); rosto(e,ex,pip)
    for sg,(x,z) in zip((-1,1),pernas): tube([(sg*.2,0,-.42),((sg*.2+x)/2+sg*.02,0,(z-.45)/2),(x,0,z+.04)],.06,m,e); ball(.12,MEMBRO,(x,-.05,z+.05),e,(1,1.35,.75))
    for sg,(x,z) in zip((-1,1),bracos): tube([(sg*.46,0,-.1),(sg*.68,-.05,-.1+(z>0)*.04),(x,-.12,z)],.055,m,e); ball(.115,MEMBRO,(x,-.12,z),e)
    if fone:
        tube([(.6*math.cos(R(t)),0,.08+.57*math.sin(R(t))) for t in range(0,181,15)],.045,fone,e)
        for sg in(-1,1): cyl(.19,.14,fone,(sg*.56,0,.06),e,(0,90,0),.05)
        tube([(-.6,-.1,-.05),(-.56,-.5,-.26),(-.24,-.62,-.27)],.022,fone,e); ball(.05,INK,(-.22,-.62,-.27),e)
    return e
def palco(x0,x1,top,m):
    w=x1-x0; rbox((w,3.2,top+1.5),.32,m,((x0+x1)/2,.5,(top-1.5)/2))
if CENA=='garra':
    T=2.5
    AGUA=mat('agua','#1FB8AE',.4,.3); palco(-10.5,-2.7,T,AGUA); palco(2.7,10.5,T,AGUA)
    # bandeirinhas: coral de um lado, amarelo do outro
    for sg,cor in((-1,CORAL),(1,YEL)):
        for a0 in(1.0,5.0):
            zf=lambda t:6.05-.62*4*t*(1-t); X=lambda t:sg*(a0+4.0*t)
            tube([(X(k/8),1.2,zf(k/8)) for k in range(9)],.025,WHITE)
            for k in range(5):
                t=(k+.5)/5; me=bpy.data.meshes.new('b'); x,z=X(t),zf(t); w_=.25
                me.from_pydata([(x-w_,1.2,z),(x+w_,1.2,z),(x,1.15,z-.55)],[],[(0,1,2)]); o=bpy.data.objects.new('b',me); sc.collection.objects.link(o)
                fin(o,cor if k%2==0 else WHITE,None,False); md=o.modifiers.new('s','SOLIDIFY'); md.thickness=.05; md=o.modifiers.new('v','BEVEL'); md.width=.02; md.segments=3
    for x,z in((4.5,1.62),(6.9,1.62),(5.7,1.08),(4.5,.54),(6.9,.54)): ball(.27,WHITE,(x,-1.1,z),None,(1,.12,1))
    LUZINHA=mat('luzinha','#FFE08A',.4,0,0,2.2)
    for k in range(8):
        for sg in(-1,1): ball(.085,LUZINHA,(sg*(3.15+k*.75),-1.1,2.16))
    g=lambda s:T+.72*s
    dado((-6.75,.1,g(1.45)),1.45,CORAL,'riso',(0,-5,14),None,((-.72,.55),(.7,.6)))
    dado((-5.05,-.3,g(1.2)),1.2,CORAL,'bravo',(0,4,16),YEL,((-.72,-.32),(.72,-.32)))
    dado((-3.35,.0,g(1.45)),1.45,CORAL,'feliz',(0,6,24),None,((-.72,-.3),(.85,.55)))
    dado((3.35,-.0,g(1.45)),1.45,YEL,'pisca',(0,-6,-24),None,((-.85,.55),(.72,-.3)))
    dado((5.05,-.3,g(1.2)),1.2,YEL,'riso',(0,-3,-14),CORAL,((-.72,-.32),(.72,-.32)))
    dado((6.75,.1,g(1.45)),1.45,YEL,'bravo',(0,5,-14),None,((-.7,.6),(.72,.55)))
    # garra com o dado ainda sem time
    dado((0,-.3,3.05),1.65,WHITE,'uau',(4,7,-8),None,((-.66,-.42),(.68,-.36)),((-.32,-.74),(.26,-.8)))
    tube([(0,-.3,8),(0,-.3,5.1)],.09,STEEL); cyl(.5,.42,CORAL,(0,-.3,4.95),None,(0,0,0),.12); cyl(.3,.2,STEEL,(0,-.3,4.68),None,(0,0,0),.06)
    for a0 in(180,0,90):
        c,q=math.cos(R(a0)),math.sin(R(a0)); pt=lambda r,z:(r*c,-.3+r*q,z)
        tube([pt(.2,4.72),pt(1.0,4.45),pt(1.3,3.75),pt(1.12,3.05)],.1,STEEL); ball(.15,CORAL,pt(1.1,3.0))
    import random; random.seed(3)
    for x,y,z,s,r in((-1.75,.2,.35,.95,20),(-.6,-.5,.3,.9,-15),(.65,-.3,.35,1,30),(1.8,.1,.3,.9,-25),(-1.15,.6,.95,.8,50),(.1,.7,1.0,.85,10),(1.3,.7,1.0,.8,-40)):
        die(s,.2*s,.09*s,WHITE,(x,y,z),(random.uniform(-25,25),random.uniform(-25,25),r),None,[(1,-1,random.choice([P5,P3,P2])),(2,1,P3),(0,1,P2),(0,-1,P5)])
else: # gangorra
    tilt=8; e=lambda x:2.35-math.tan(R(tilt))*x*1.0
    o=rbox((14.6,1.7,.36),.16,LILAC,(0.3,0,2.05)); o.rotation_euler=(0,R(tilt),0)
    die(1.9,.36,.18,WHITE,(.3,.1,.85),(0,0,20),None,[(1,-1,P5),(0,1,P3),(2,1,P3)])
    for x,s,m,ex,rz,f in((-6,1.35,CORAL,'riso',12,None),(-4.3,1.1,CORAL,'uau',16,YEL),(-2.7,1.3,CORAL,'feliz',20,None),(3.1,1.3,YEL,'pisca',-20,None),(4.8,1.1,YEL,'riso',-14,CORAL),(6.5,1.4,YEL,'bravo',-14,None)):
        dado((x,-.1,e(x)+.72*s-.1),s,m,ex,(0,tilt,rz),f)
    dado((.3,-.2,4.5),1.25,WHITE,'uau',(0,-10,-8),None,((-.8,.5),(.8,.5)),((-.4,-.7),(.35,-.78)))
cu=[(-9,-.12),(4,-.12)]+[(4+3*math.sin(R(t)),2.88-3*math.cos(R(t))) for t in range(5,91,5)]+[(7,18)]
me=bpy.data.meshes.new('cyc'); vs=[(x,y,z) for x in(-30,30) for y,z in cu]; n=len(cu)
me.from_pydata(vs,[],[(i,i+n,i+n+1,i+1) for i in range(n-1)]); cyc=bpy.data.objects.new('cyc',me); sc.collection.objects.link(cyc); fin(cyc,NIGHT)
def look(o,t): o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
def luz(loc,t,e,s,c,k='AREA'):
    l=bpy.data.lights.new('l',k); l.energy=e; l.color=c
    if k=='AREA': l.size=s
    else: l.spot_size=R(s); l.spot_blend=1; l.shadow_soft_size=.3
    o=bpy.data.objects.new('l',l); sc.collection.objects.link(o); o.location=loc; look(o,t); return o
for x in(-6,1,7): luz((x-2,-8,9),(x,0,2.5),620,4,(1,.96,.9))
luz((0,-14,3),(0,0,2.5),260,6,(.85,.85,1))
pers=bpy.data.collections.new('pers')
for o in sc.objects:
    if o.type in('MESH','CURVE') and o!=cyc: pers.objects.link(o)
for x,c in((-7,(1,.55,.7)),(0,(1,.95,.9)),(7,(1,.8,.45))): luz((x,4,8),(x,0,3),420,3,c).light_linking.receiver_collection=pers
fundo=bpy.data.collections.new('fundo'); fundo.objects.link(cyc)
for x,c,k in((-7,(1,.2,.4),3600),(7,(1,.5,.1),3200),(0,(.8,.6,1),2600)): luz((x*.9,-6,5),(x,7,4.6),k,62,c,'SPOT').light_linking.receiver_collection=fundo
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; b=next(x for x in w.node_tree.nodes if x.type=='BACKGROUND'); b.inputs[0].default_value=(.75,.7,1,1); b.inputs[1].default_value=.4
sc.render.engine='CYCLES'; p=C.preferences.addons['cycles'].preferences; p.compute_device_type='CUDA'; p.get_devices()
for dv in p.devices: dv.use=dv.type=='CUDA'
gpu=[d.name for d in p.devices if d.use]; assert gpu,'sem GPU'; print('GPU:',gpu)
cy=sc.cycles; cy.device='GPU'; cy.samples=SPP; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.denoising_use_gpu=True
sc.view_settings.view_transform='Khronos PBR Neutral'; sc.render.image_settings.file_format='PNG'
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.lens=57; cam.location=(0,-27,6.2); look(cam,(0,0,2.86))
sc.render.resolution_x=RES; sc.render.resolution_y=round(RES*6/17); sc.render.filepath=OUT; bpy.ops.render.render(write_still=True)
