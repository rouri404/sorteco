# Emojis do bot: um dado sem braços por time (rosto maior, para ler em 22 px) e a cabeça do Sorteco.
# Uso: blender -b --factory-startup -P emojis.py -- pasta dados|sorteco largura amostras   Depois: convert X.png -trim, encaixe em 128x128
import os,sys
aqui=os.path.dirname(os.path.abspath(__file__)); a=sys.argv[sys.argv.index('--')+1:]
PASTA,TIPO,LARG,AM=a[0],a[1],a[2],a[3]
if TIPO=='sorteco':
    s=open(f'{aqui}/sorteco.py').read().replace("if RES>=1024:","if False:")
    sys.argv=['x','--',PASTA,LARG,AM,'cabeca']; exec(compile(s,'sorteco.py','exec'))
    for o in m['g'].values(): o.animation_data_clear()  # os quadros-chave da pose apagariam a expressão
    for n,k in(('sorteco',{}),('sorteco_pisca',dict(feliz=(0,1))),('sorteco_feliz',dict(feliz=(1,1),riso=1)),('sorteco_dorme',dict(ab=.16))):
        expr(m['g'],**k); C.view_layer.update(); sc.render.filepath=f'{PASTA}/{n}.png'; bpy.ops.render.render(write_still=True)
else:
    s=open(f'{aqui}/banner.py').read(); s=s[:s.index('def palco')]
    sys.argv=['x','--',PASTA,LARG,AM,'']; exec(compile(s,'banner.py','exec'))
    CORES=['#F0503F','#F5B21A','#1FB8AE','#7A5BE0','#4FB4F0','#FF86B8','#8CC63F','#FF8A2B','#3F55B5','#A5643C']
    EX=['riso','pisca','feliz','bravo']
    def look(o,t): o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
    for loc,e,t,c in(((-3,-5,5),260,3,(1,.96,.9)),((4,-4,2),90,3,(.85,.9,1)),((2,3,4),200,2,(1,1,1))):
        l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=t; l.color=c; o=bpy.data.objects.new('l',l); sc.collection.objects.link(o); o.location=loc; look(o,(0,0,0))
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; b=next(x for x in w.node_tree.nodes if x.type=='BACKGROUND'); b.inputs[0].default_value=(1,1,1,1); b.inputs[1].default_value=.6
    sc.render.engine='CYCLES'; p=C.preferences.addons['cycles'].preferences; p.compute_device_type='CUDA'; p.get_devices()
    for d in p.devices: d.use=d.type=='CUDA'
    gpu=[d.name for d in p.devices if d.use]; assert gpu,'sem GPU'; print('GPU:',gpu)
    cy=sc.cycles; cy.device='GPU'; cy.samples=SPP; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.denoising_use_gpu=True
    sc.view_settings.view_transform='Khronos PBR Neutral'; sc.render.film_transparent=True
    cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.lens=85; cam.location=(0,-7,1.6); look(cam,(0,0,-.08))
    sc.render.resolution_x=sc.render.resolution_y=RES
    cam.data.lens=150; cam.location=(0,-9,2.2); look(cam,(0,0,0))
    fixos=set(sc.objects)
    for i in range(-1,len(CORES)):  # -1: dado branco, sem rosto, para o botão Sortear
        for o in list(sc.objects):
            if o not in fixos: bpy.data.objects.remove(o)
        pip=MARFIM if i in(3,8,9) else FURO; e=empty((0,0,0),(4,0,26 if i<0 else (16,-16)[i%2]))
        die(1,.19,.1,MARFIM if i<0 else acetinado('t',CORES[i]),(0,0,0),(0,0,0),e,[(2,1,P5),(0,1,P3),(0,-1,P2)]+([(1,-1,P5)] if i<0 else []),pip)
        if i>=0: rosto(empty((0,0,-.02),parent=e),EX[i%4],pip); e.children[-1].scale=(1.4,1,1.4)
        sc.render.filepath=f'{PASTA}/'+('dado' if i<0 else f'time_{i+1}')+'.png'; bpy.ops.render.render(write_still=True)
