# Teclas 3D do topo do site: som (alto-falante) e tema (rosto acordado ou dormindo). Sempre na placa de vídeo.
# blender -b --factory-startup -P teclas.py -- <pasta> <largura> <amostras> teclas   -> <tecla>-<estado>-<quadro>.png
import os
aqui_=os.path.dirname(os.path.abspath(__file__)); src=open(os.path.join(aqui_,'sorteco.py')).read()
__file__=os.path.join(aqui_,'sorteco.py'); src=src[:src.index("# ---- fotos")]; exec(src)
MT=materiais(); TINTA=mat('tinta','#1A1436',.5,0,0)
def look(o,t): o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
def luz(loc,e,s,c):
    l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=s; l.color=c; o=bpy.data.objects.new('l',l); sc.collection.objects.link(o); o.location=loc; look(o,(0,0,0)); o.visible_camera=False
def cap(cor):
    g=grupo((0,0,0),None); b=bloco((1.5,1.5,.86),.2,(.78,.78)); fin(b,acetinado('cap'+cor,cor,.38,.25),g); b.location=(0,0,.62)
    t=grupo((0,0,1.058),g); t.rotation_euler=(R(-90),0,0); return g,t
circ=lambda r,x=0,y=0,k=1:[(x+r*cos(R(a)),y+r*k*sin(R(a))) for a in range(0,360,8)]
def arco2(r,a0,a1,x,y): return [(x+r*cos(R(a0+(a1-a0)*i/14)),y+r*sin(R(a0+(a1-a0)*i/14))) for i in range(15)]
def desenho(t,n):
    f=lambda P:chapa(P,TINTA,t,(0,0,0),.02,.004)
    if n[:3]=='som':
        f([(-.40,-.12),(-.24,-.12),(-.04,-.30),(-.04,.30),(-.24,.12),(-.40,.12)])
        if n=='som-1': f(traco(arco2(.20,-52,52,.03,0),.04)); f(traco(arco2(.38,-52,52,.03,0),.04))
        else: f(traco([(.12,-.13),(.38,.13)],.04)); f(traco([(.12,.13),(.38,-.13)],.04))
    elif n=='tema-0':
        for x in(-.2,.2): f(circ(.085,x,.1,1.1))
        f(traco([(x,y-.08) for x,y in arco(.19,-.13)],.04))
    else:
        for x in(-.2,.2): f(traco([(x+a,b+.1) for a,b in arco(.11,-.08)],.036))
        f(circ(.055,0,-.16))
base_=bloco((1.72,1.72,.34),.14); fin(base_,MT['junta']); base_.location=(0,0,.0)
luz((-4,-3,7),420,3,(1,.96,.9)); luz((5,-4,4),130,4,(.86,.88,1)); luz((2,6,4),300,2,(.86,.82,1))
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; n=next(x for x in w.node_tree.nodes if x.type=='BACKGROUND'); n.inputs[0].default_value=(.8,.8,1,1); n.inputs[1].default_value=.45
sc.render.engine='CYCLES'; p=C.preferences.addons['cycles'].preferences; p.compute_device_type='CUDA'; p.get_devices()
for dv in p.devices: dv.use=dv.type=='CUDA'
gpu=[d.name for d in p.devices if d.use]; assert gpu,'sem GPU'; print('GPU:',gpu)
cy=sc.cycles; cy.device='GPU'; cy.samples=SPP; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.denoising_use_gpu=True; cy.max_bounces=5
sc.view_settings.view_transform='Khronos PBR Neutral'; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.render.film_transparent=True
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam; cam.location=(0,-6.2,8.2); look(cam,(0,-.02,.42)); cam.data.lens=162
sc.render.resolution_x=sc.render.resolution_y=RES; sc.render.resolution_percentage=100
T={}
for n,c in(('som-0','#9A8FD0'),('som-1','#E8473A'),('tema-0','#EFA915'),('tema-1','#7D6AD6')): T[n]=cap(c); desenho(T[n][1],n)
familia=lambda o:[o]+[y for x in o.children for y in familia(x)]
for n,(g,_) in T.items():
    for q,(h,_2) in T.items():
        for o in familia(h): o.hide_render=q!=n
    for k,z in enumerate((0,-.12,-.24,-.32)):
        g.location=(0,0,z); C.view_layer.update(); sc.render.filepath=f'{OUT}/{n}-{k}.png'; bpy.ops.render.render(write_still=True)
print('TECLAS PRONTAS')
