# Emojis do bot: um dado sem braços por time (rosto maior, para ler em 22 px), a cabeça do Sorteco e os ícones dos botões.
# Uso: blender -b --factory-startup -P emojis.py -- pasta dados|botoes|sorteco largura amostras   Depois: convert X.png -trim, encaixe em 128x128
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
    def limpa():
        for o in list(sc.objects):
            if o not in fixos: bpy.data.objects.remove(o)
    def redondo(P,r,n=6):
        """arredonda as pontas de um contorno, dentro e fora"""
        S=[]
        for i,p in enumerate(P):
            p=Vector(p); u=Vector(P[i-1])-p; v=Vector(P[(i+1)%len(P)])-p; k=min(r,u.length*.48,v.length*.48); A,B=p+u.normalized()*k,p+v.normalized()*k
            S+=[tuple((1-t)**2*A+2*(1-t)*t*p+t*t*B) for t in[j/n for j in range(n+1)]]
        return S
    if TIPO=='botoes': # formas cheias, sem detalhe fino: aparecem com 20 px. Coral é sempre o time 1 e amarelo, o time 2
        CO,AM_,ME,AG=[acetinado(n,h) for n,h in(('co','#F0503F'),('am','#F5B21A'),('me','#8A8FA8'),('ag','#1FB8AE'))]
        placa=lambda P,m,e,x=0,z=0,r=.05,y=0,esp=.13: chapa(redondo(P,r),m,e,(x,y,z),esp,.05)
        vira=lambda P,g:[(x*cos(R(g))-z*sin(R(g)),x*sin(R(g))+z*cos(R(g))) for x,z in P]
        SETA=[(.44,0),(0,.44),(0,.17),(-.40,.17),(-.40,-.17),(0,-.17),(0,-.44)]
        def setas(e,g,d): # na diagonal, para encher o quadrado: abrindo ou fechando
            placa(vira(SETA,g),CO,e,-d,d); placa(vira(SETA,g+180),AM_,e,d,-d)
        ret_=lambda w,h:[(w/2,h/2),(-w/2,h/2),(-w/2,-h/2),(w/2,-h/2)]
        def mais(e,m,g=0):
            a_,b_=.17,.5; P=[(b_,a_),(a_,a_),(a_,b_),(-a_,b_),(-a_,a_),(-b_,a_),(-b_,-a_),(-a_,-a_),(-a_,-b_),(a_,-b_),(a_,-a_),(b_,-a_)]
            placa(vira(P,g),m,e)
        def mover(e): setas(e,135,.38)
        def juntar(e): setas(e,-45,.42)
        def separar(e): # um dado partido ao meio, como o corpo do Sorteco
            for x,z,m in((-.39,.09,CO),(.39,-.09,AM_)):
                placa(ret_(.50,1.06),m,e,x,z,.13,esp=.26)
                for k in(-.27,.27): ball(.125,FURO,(x,-.31,z+k),e,(1,.3,1))
        def adicionar(e): mais(e,AG)
        def cancelar(e): mais(e,MARFIM,45)
        def nomes(e): placa(ret_(.15,1.35),ME,e,-.42,r=.07); placa([(-.34,.62),(.62,.30),(-.34,-.06)],CO,e,r=.12,esp=.09)
        def ajustar(e):
            for z,x,m in((.27,-.2,CO),(-.27,.22,AM_)): placa(ret_(1.25,.15),ME,e,0,z,.07,.04,.05); cyl(.25,.34,m,(x,-.02,z),e,(90,0,0),.07)
        for n,f in dict(mover=mover,juntar=juntar,separar=separar,adicionar=adicionar,cancelar=cancelar,nomes=nomes,ajustar=ajustar).items():
            limpa(); f(empty((0,0,0),(6,0,-14))); sc.render.filepath=f'{PASTA}/{n}.png'; bpy.ops.render.render(write_still=True)
        sys.exit()
    for i in range(-1,len(CORES)):  # -1: dado branco, sem rosto, para o botão Sortear
        for o in list(sc.objects):
            if o not in fixos: bpy.data.objects.remove(o)
        pip=MARFIM if i in(3,8,9) else FURO; e=empty((0,0,0),(4,0,26 if i<0 else (16,-16)[i%2]))
        die(1,.19,.1,MARFIM if i<0 else acetinado('t',CORES[i]),(0,0,0),(0,0,0),e,[(2,1,P5),(0,1,P3),(0,-1,P2)]+([(1,-1,P5)] if i<0 else []),pip)
        if i>=0: rosto(empty((0,0,-.02),parent=e),EX[i%4],pip); e.children[-1].scale=(1.4,1,1.4)
        sc.render.filepath=f'{PASTA}/'+('dado' if i<0 else f'time_{i+1}')+'.png'; bpy.ops.render.render(write_still=True)
