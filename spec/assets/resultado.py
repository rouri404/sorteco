# Imagem do cartão de resultado: cabo de guerra entre os dois times, sem fundo.
# blender -b --factory-startup -P resultado.py -- <saida.png> <largura> <amostras> garra
import os
aqui=os.path.dirname(os.path.abspath(__file__)); base=open(os.path.join(aqui,'banner.py')).read()
exec(base[:base.index("if CENA=='garra'")])  # materiais e personagens do banner
CORDA=acetinado('corda','#9AA0BC',.6,.05)
Z=-.36
def puxador(x,m,ex,sg):
    """sg=1: puxa para a esquerda; sg=-1: para a direita"""
    s=1.55; e=dado((x,0,0),s,m,ex,rot=(4,-15*sg,14*sg),bracos=(),pernas=((-.1,-.8),(.44,-.7)) if sg==1 else ((-.44,-.7),(.1,-.8)))
    for lado,(hx,hz) in((-1,(-.7,Z+.1*sg)),(1,(.72,Z-.1*sg))):
        tube([(lado*.46,-.05,-.08),(lado*.72,-.3,-.12+(hz-Z)*.3),(hx,-.68,hz)],.06,m,e); ball(.13,MEMBRO,(hx,-.7,hz),e,(1.05,1,1))
    C.view_layer.update()
    return [e.matrix_world@Vector((hx,-.7,hz)) for hx,hz in((-.7,Z+.1*sg),(.72,Z-.1*sg))]
a1,a2=puxador(-3.4,CORAL,'bravo',1); b1,b2=puxador(3.4,YEL,'riso',-1)
meio=Vector((0,-1.0,a2.z-.12))
tube([a1+Vector((-.55,.1,-.22)),a1+Vector((-.3,0,-.06)),a1,a2,meio,b1,b2,b2+Vector((.3,0,-.06)),b2+Vector((.55,.1,-.22))],.062,CORDA)
for p,m in((a1+Vector((-.55,.1,-.22)),CORDA),(b2+Vector((.55,.1,-.22)),CORDA)): ball(.11,m,p)
die(.78,.125,.068,MARFIM,meio,(10,7,24),None,[(1,-1,P5),(0,1,P3),(0,-1,P2),(2,1,P2)],FURO)
def look(o,t): o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
def luz(loc,t,e,s,c):
    l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=s; l.color=c; o=bpy.data.objects.new('l',l); sc.collection.objects.link(o); o.location=loc; look(o,t)
luz((-5,-8,7),(0,0,0),900,5,(1,.96,.9)); luz((6,-7,4),(0,0,0),500,5,(.9,.94,1)); luz((0,5,6),(0,0,0),500,4,(1,1,1))
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; n=next(x for x in w.node_tree.nodes if x.type=='BACKGROUND'); n.inputs[0].default_value=(.85,.9,1,1); n.inputs[1].default_value=.5
sc.render.engine='CYCLES'; p=C.preferences.addons['cycles'].preferences; p.compute_device_type='CUDA'; p.get_devices()
for dv in p.devices: dv.use=dv.type=='CUDA'
gpu=[d.name for d in p.devices if d.use]; assert gpu,'sem GPU'; print('GPU:',gpu)
sc.cycles.device='GPU'; sc.cycles.samples=SPP; sc.cycles.use_denoising=True; sc.cycles.denoiser='OPENIMAGEDENOISE'; sc.cycles.denoising_use_gpu=True
sc.view_settings.view_transform='Khronos PBR Neutral'; sc.render.film_transparent=True; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam; cam.location=(0,-26,3); look(cam,(0,0,-.12)); cam.data.lens=88
sc.render.resolution_x=RES; sc.render.resolution_y=RES//4; sc.render.filepath=OUT; bpy.ops.render.render(write_still=True)
