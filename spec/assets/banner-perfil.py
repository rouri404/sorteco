# Banner do perfil do bot: um dado de cada time batendo as mãos, com o fundo do site.
# blender -b --factory-startup -P banner-perfil.py -- <saida.png> <largura> <amostras> perfil
import os
aqui=os.path.dirname(os.path.abspath(__file__)); base=open(os.path.join(aqui,'banner.py')).read()
exec(base[:base.index("if CENA=='garra'")])  # materiais e personagens
CX=1.0  # centro da cena, um pouco à direita: o avatar cobre o canto inferior esquerdo
def exata(h):  # desfaz a correção do Khronos Neutral, para o roxo sair igual ao do site
    c=lin(h)[:3]; x=math.sqrt(min(c)/6.25); return tuple(v+x-6.25*x*x for v in c)+(1,)
def plano(n,h,pts,y):
    m=bpy.data.materials.new(n); m.use_nodes=True; t=m.node_tree; t.nodes.clear()
    e=t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=exata(h); o=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0],o.inputs[0])
    me=bpy.data.meshes.new(n); me.from_pydata([(x,y,z) for x,z in pts],[],[range(len(pts))]); ob=bpy.data.objects.new(n,me); sc.collection.objects.link(ob); me.materials.append(m)
    ob.visible_diffuse=ob.visible_glossy=False; return ob
k=math.tan(R(9)); H=20
plano('n1','#37237C',[(-40,-H),(CX-H*k,-H),(CX+H*k,H),(-40,H)],6); plano('n2','#2A1A62',[(CX-H*k,-H),(40,-H),(40,H),(CX+H*k,H)],6)
def heroi(m,ex,sg,alvo,s,pip=None):
    """sg=1: vem da esquerda; sg=-1: da direita. A mão da frente para no alvo."""
    frente,tras=(.93,.7),(-.95,.3)
    br=(tras,frente) if sg==1 else ((-frente[0],frente[1]),(-tras[0],tras[1]))
    pe=((-.52,-.66),(.12,-.78)) if sg==1 else ((-.12,-.78),(.52,-.66))
    e=dado((0,0,0),s,m,ex,rot=(6,9*sg,16*sg),bracos=br,pernas=pe,pip=pip); C.view_layer.update()
    e.location=Vector(alvo)-(e.matrix_world@Vector((sg*frente[0],-.12,frente[1])))
heroi(CORAL,'riso',1,(CX-.2,-.3,1.24),1.85); heroi(YEL,'pisca',-1,(CX+.2,-.3,1.24),1.85,DARK)
for ang in(38,64,90,116,142):  # estalo das mãos
    d=Vector((math.cos(R(ang)),0,math.sin(R(ang)))); p=Vector((CX,-.3,1.24)); tube([p+d*.42,p+d*.64],.045,WHITE)
for (x,y,z),t,r in(((-4.75,1,1.15),.8,(20,25,30)),((5.3,.5,-1.3),.85,(15,-20,-28))):
    die(t,t*.2,t*.115,WHITE,(x,y,z),r,None,[(1,-1,P5),(0,1,P3),(0,-1,P2),(2,1,P2),(2,-1,P3)],INK)
def look(o,t): o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
def luz(loc,e,s,c):
    l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=s; l.color=c; o=bpy.data.objects.new('l',l); sc.collection.objects.link(o); o.location=loc; look(o,(CX,0,0))
luz((-5,-8,7),900,5,(1,.96,.9)); luz((6,-7,3),450,5,(.9,.94,1)); luz((0,4.5,6),700,4,(.8,.75,1))
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; n=next(x for x in w.node_tree.nodes if x.type=='BACKGROUND'); n.inputs[0].default_value=(.8,.82,1,1); n.inputs[1].default_value=.45
sc.render.engine='CYCLES'; p=C.preferences.addons['cycles'].preferences; p.compute_device_type='CUDA'; p.get_devices()
for dv in p.devices: dv.use=dv.type=='CUDA'
gpu=[d.name for d in p.devices if d.use]; assert gpu,'sem GPU'; print('GPU:',gpu)
sc.cycles.device='GPU'; sc.cycles.samples=SPP; sc.cycles.use_denoising=True; sc.cycles.denoiser='OPENIMAGEDENOISE'; sc.cycles.denoising_use_gpu=True
sc.view_settings.view_transform='Khronos PBR Neutral'; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGB'
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam; cam.location=(0,-26,0); look(cam,(0,0,0)); cam.data.lens=36*26/12
sc.render.resolution_x=RES; sc.render.resolution_y=RES*6//17; sc.render.filepath=OUT; bpy.ops.render.render(write_still=True)
