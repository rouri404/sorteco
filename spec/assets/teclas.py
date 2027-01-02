# Teclas 3D do topo do site: som (alto-falante), tema (rosto acordado ou dormindo), GitHub (a marca oficial, sem alterar o desenho) e idioma (PT ou EN). Sempre na placa de vídeo.
# blender -b --factory-startup -P teclas.py -- <pasta> <largura> <amostras> teclas [linhas]   -> <linha>-<coluna>.png, uma folha de 14x10. Com linhas, como 7,8,9, só elas:
#   linhas som-0, som-1, giro do som, tema-0, tema-1, giro do tema, github, idioma-0 (PT), idioma-1 (EN), giro do idioma; colunas 0-3 afundando e 4-13 reagindo ao mouse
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
# marca do GitHub, no desenho de 16x16 do Octicons
MARCA='M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z'
def marca(k=.05):
    import re
    P=[]; x=y=0; ant=None
    def curva(a,b,c,d): P.extend([tuple((1-t)**3*a[i]+3*(1-t)**2*t*b[i]+3*(1-t)*t*t*c[i]+t**3*d[i] for i in(0,1)) for t in[j/8 for j in range(1,9)]])
    for l,args in re.findall(r'([MCcsAZ])([^MCcsAZ]*)',MARCA):
        v=[float(q) for q in re.findall(r'-?(?:\d+\.\d+|\.\d+|\d+)',args)]
        if l=='M': x,y=v; P.append((x,y))
        elif l in 'Cc':
            for i in range(0,len(v),6):
                o=(x,y) if l=='c' else (0,0); b,c,d=[(o[0]+v[i+j],o[1]+v[i+j+1]) for j in(0,2,4)]
                curva((x,y),b,c,d); x,y=d; ant=c
        elif l=='s':
            for i in range(0,len(v),4):
                c,d=[(x+v[i+j],y+v[i+j+1]) for j in(0,2)]; b=(2*x-ant[0],2*y-ant[1]); curva((x,y),b,c,d); x,y=d; ant=c
        elif l=='A':
            a0=math.atan2(y-8,x-8); a1=0
            if a0<a1: a0+=2*math.pi
            P.extend([(8+8*cos(a0+(a1-a0)*j/16),8+8*math.sin(a0+(a1-a0)*j/16)) for j in range(1,17)]); x,y=v[5:7]
    L=[]
    for q in P:
        if not L or math.dist(q,L[-1])>.02: L.append(q)
    if math.dist(L[0],L[-1])<.02: L.pop()
    return [((a-8)*k,(8-b)*k) for a,b in L]
def desenho(t,n):
    f=lambda P:chapa(P,TINTA,t,(0,0,0),.02,.004)
    if n[:3]=='som': # som-1a: sem ondas; som-1b: uma onda
        f([(-.40,-.12),(-.24,-.12),(-.04,-.30),(-.04,.30),(-.24,.12),(-.40,.12)])
        if n in('som-1','som-1b'): f(traco(arco2(.20,-52,52,.03,0),.04))
        if n=='som-1': f(traco(arco2(.38,-52,52,.03,0),.04))
        if n=='som-0': f(traco([(.12,-.13),(.38,.13)],.04)); f(traco([(.12,.13),(.38,-.13)],.04))
    elif n=='github-0': f(marca())
    elif n[:6]=='idioma':
        reta=lambda *P:f(traco([(a+(c-a)*i/8,b+(d-b)*i/8) for (a,b),(c,d) in zip(P,P[1:]) for i in range(9) if i or (a,b)==P[0]],.05))
        if n=='idioma-0': # PT
            reta((-.36,-.2),(-.36,.2)); f(traco([(-.36,.2),(-.24,.2)]+arco2(.115,90,-90,-.22,.085)+[(-.24,-.03),(-.36,-.03)],.05)); reta((.05,.2),(.39,.2)); reta((.22,.2),(.22,-.2))
        else: # EN
            reta((-.36,-.2),(-.36,.2)); reta((-.36,.2),(-.1,.2)); reta((-.36,0),(-.14,0)); reta((-.36,-.2),(-.1,-.2)); reta((.08,-.2),(.08,.2)); reta((.08,.2),(.36,-.2)); reta((.36,-.2),(.36,.2))
    elif n=='tema-0b': # pisca
        for x in(-.2,.2): f(traco([(x-.1,.08),(x+.1,.08)],.036))
        f(traco([(x,y-.08) for x,y in arco(.19,-.13)],.04))
    elif n=='tema-1b': # espia com um olho
        f(traco([(-.2+a,b+.1) for a,b in arco(.11,-.08)],.036)); f(circ(.08,.2,.1,1.1)); f(circ(.055,0,-.16))
    elif n=='tema-0':
        for x in(-.2,.2): f(circ(.085,x,.1,1.1))
        f(traco([(x,y-.08) for x,y in arco(.19,-.13)],.04))
    else:
        for x in(-.2,.2): f(traco([(x+a,b+.1) for a,b in arco(.11,-.08)],.036))
        f(circ(.055,0,-.16))
base_=bloco((1.72,1.72,.34),.14); fin(base_,MT['junta']); base_.location=(0,0,.0)
haste=bloco((.42,.42,.26),.06); fin(haste,acetinado('haste','#5CF7D0',.4,.2)); haste.location=(0,0,.28)
luz((-4,-3,7),420,3,(1,.96,.9)); luz((5,-4,4),130,4,(.86,.88,1)); luz((2,6,4),300,2,(.86,.82,1))
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; n=next(x for x in w.node_tree.nodes if x.type=='BACKGROUND'); n.inputs[0].default_value=(.8,.8,1,1); n.inputs[1].default_value=.45
sc.render.engine='CYCLES'; p=C.preferences.addons['cycles'].preferences; p.compute_device_type='CUDA'; p.get_devices()
for dv in p.devices: dv.use=dv.type=='CUDA'
gpu=[d.name for d in p.devices if d.use]; assert gpu,'sem GPU'; print('GPU:',gpu)
cy=sc.cycles; cy.device='GPU'; cy.samples=SPP; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.denoising_use_gpu=True; cy.max_bounces=5
sc.view_settings.view_transform='Khronos PBR Neutral'; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.render.film_transparent=True
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam; cam.location=(0,-6.2,8.2); look(cam,(0,-.02,.42)); cam.data.lens=162*58/96
sc.render.resolution_x=sc.render.resolution_y=RES; sc.render.resolution_percentage=100
T={}
for n,c in(('som-0','#9A8FD0'),('som-1','#E8473A'),('som-1a','#E8473A'),('som-1b','#E8473A'),('tema-0','#EFA915'),('tema-0b','#EFA915'),('tema-1','#7D6AD6'),('tema-1b','#7D6AD6'),('github-0','#F1EBE0'),('idioma-0','#1FB8AE'),('idioma-1','#3F9FE8')): T[n]=cap(c); desenho(T[n][1],n)
familia=lambda o:[o]+[y for x in o.children for y in familia(x)]
from mathutils import Euler
def foto(n,lin,col,z=0,rx=0,ry=0,rz=0):
    for q,(h,_) in T.items():
        for o in familia(h): o.hide_render=q!=n
    g=T[n][0]; e=Euler((R(rx),R(ry),R(rz))); c=Vector((0,0,.62)); g.rotation_euler=e; g.location=Vector((0,0,z))+c-e.to_matrix()@c # gira em torno do meio da tecla
    C.view_layer.update(); sc.render.filepath=f'{OUT}/{lin}-{col:02d}.png'; bpy.ops.render.render(write_still=True)
volta=lambda u:1+2.7*(u-1)**3+1.7*(u-1)**2 # passa um pouco do ponto e volta
suave=lambda u:u*u*(3-2*u)
CARA={'som-1':lambda k:('som-1','som-1a','som-1a','som-1b','som-1b')[k] if k<5 else 'som-1','tema-0':lambda k:'tema-0b' if k in(3,4) else 'tema-0','tema-1':lambda k:'tema-1b' if k>4 else 'tema-1'}
SO=[int(x) for x in sys.argv[-1].split(',')] if sys.argv[-1]!='teclas' else range(10)
for lin,n in((0,'som-0'),(1,'som-1'),(3,'tema-0'),(4,'tema-1'),(6,'github-0'),(7,'idioma-0'),(8,'idioma-1')):
    if lin not in SO: continue
    for k,z in enumerate((0,-.12,-.24,-.32)): foto(n,lin,k,z)
    for k in range(10):
        u=(k+1)/10; m=CARA.get(n,lambda k:n)(k); d=1-u
        if n=='github-0': foto(n,lin,4+k,.2*u+.5*sin(pi*u),rz=360*suave(u))       # pulinho com volta completa
        elif n=='som-0': foto(m,lin,4+k,.2*volta(u),rz=26*sin(3*pi*u)*4*u*d*d**.5)           # faz que não
        elif n=='som-1': foto(m,lin,4+k,.2*volta(u)+.1*abs(sin(3*pi*u))*d,ry=16*sin(3*pi*u)*4*u*d*d**.5) # dança
        elif n[:6]=='idioma': foto(n,lin,4+k,.2*volta(u)+.07*abs(sin(3*pi*u))*d,rx=13*sin(3*pi*u)*4*u*d*d**.5,rz=7*sin(pi*u)) # fala: acena com a cabeça
        else: foto(m,lin,4+k,.2*volta(u),rx=(12 if n=='tema-0' else -8)*sin(pi*u),rz=-9*sin(pi*u)) # olha para cima
for lin,a,b in((2,'som-0','som-1'),(5,'tema-0','tema-1'),(9,'idioma-0','idioma-1')):                          # salta, dá a cambalhota e cai com a outra cara
    for k in range(14) if lin in SO else ():
        u=k/13; foto(a if u<.5 else b,lin,k,-.22+4*1.3*u*(1-u),rx=-360*suave(u))
print('TECLAS PRONTAS')
