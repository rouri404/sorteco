# Recorte dos dados: renderize com 640 e rode convert dado-N.png -resize 50% -crop 210x190+55+61 +repage; perdido.png: -trim e redimensione para 480x405.
# Imagens do site. Uso: blender -b --factory-startup -P site.py -- pasta mascote|dados|perdido largura amostras
import os,sys
aqui=os.path.dirname(os.path.abspath(__file__)); a=sys.argv[sys.argv.index('--')+1:]
PASTA,TIPO,LARG,AM=a[0],a[1],a[2],a[3]
if TIPO=='mascote':  # corpo.png vira mascote.webp e mascote-720.webp; cabeca.png vira sorteco.png
    s=open(f'{aqui}/sorteco.py').read().replace("if RES>=1024:","if False:")
    sys.argv=['x','--',PASTA,LARG,AM,'corpo,cabeca']; exec(compile(s,'sorteco.py','exec'))
else:  # um dadinho por time, mais o branco, que ainda não tem time
    s=open(f'{aqui}/banner.py').read(); s=s[:s.index('def palco')]
    sys.argv=['x','--',PASTA,LARG,AM,'']; exec(compile(s,'banner.py','exec'))
    CORES=['#F0503F','#F5B21A','#1FB8AE','#7A5BE0','#4FB4F0','#FF86B8','#8CC63F','#FF8A2B','#3F55B5','#A5643C']
    EX=['riso','pisca','feliz','bravo']; BR=[((-.72,.55),(.7,.6)),((-.85,.5),(.72,-.32)),((-.72,-.32),(.8,.55)),((-.72,-.32),(.72,-.32))]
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
    fixos=set(sc.objects)
    for i in range(-1,0 if TIPO=='perdido' else len(CORES)):  # perdido: só o branco, grande, para a página 404
        for o in list(sc.objects):
            if o not in fixos: bpy.data.objects.remove(o)
        if i<0: dado((0,0,0),1,MARFIM,'uau',(3,5,-16),None,((-.72,-.3),(.72,-.3)))
        else: dado((0,0,0),1,acetinado('t',CORES[i]),EX[i%4],(3,(-5,5)[i%2],(16,-18)[i%2]),None,BR[i%4],pip=MARFIM if i in(3,8,9) else None)  # rosto claro nas cores escuras
        sc.render.filepath=f'{PASTA}/perdido.png' if TIPO=='perdido' else f'{PASTA}/dado-{i+1}.png'; bpy.ops.render.render(write_still=True)
