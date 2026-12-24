# Sorteco: o modelo 3D e as fotos dele. Sempre na placa de vídeo.
# blender -b --factory-startup -P sorteco.py -- <pasta> <largura> <amostras> <fotos: avatar,corpo,cabeca>
# Duas partes: o modelo só define funções (video/cena.py usa esse trecho); as fotos montam a cena e fotografam.
#   mascote() -> dict(G,H,B,br=[(ombro,cotovelo,mão) do lado +x, idem do lado -x],an,g=dict(oe,od,fe,fd,bl,bs))
#   A sola fica em z=-0,275 e a cabeça gira em torno do próprio centro.
import os,sys
aqui=os.path.dirname(os.path.abspath(__file__)); base=open(os.path.join(aqui,'banner.py')).read(); exec(base[:base.index("if CENA=='garra'")])  # materiais e formas
# ---- modelo
import bmesh
from math import sin,cos,pi
NADA=.001; P4=[(-.5,-.5),(.5,.5),(-.5,.5),(.5,-.5)]; P6=P4+[(-.5,0),(.5,0)]; P1=[(0,0)]
CORAL_N,AMBAR_N='#E8473A','#EFA915'
GIRO_CABECA,INCL_CABECA=-24,6   # três quartos de fábrica: mostra os pontos da lateral e do topo
LED=('#25F2BE',1.1)             # cor e força da tela; no vídeo (AgX) é preciso compensar
CAB=1.92                        # lado da cabeça
def grupo(loc,pai): return empty(loc,(0,0,0),pai)

# ---- materiais: acetinados, quase sem verniz
def luminoso(n,h,e):
    m=mat(n,'#000000',.6,0,0); I=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED').inputs
    I['Emission Color'].default_value=lin(h); I['Emission Strength'].default_value=e; I['Specular IOR Level'].default_value=0; return m
def materiais():
    M=dict(casca=acetinado('casca','#EFEAE0',.42,.12),ponto=mat('furo','#1A1436',.34,.35,0),coral=acetinado('coral2',CORAL_N),ambar=acetinado('ambar2',AMBAR_N),
        membro=acetinado('membro','#7D8199',.5,.05),junta=acetinado('junta','#34364A',.42,.1),vidro=mat('vidro','#0B0A18',.16,.6,0),luz=luminoso('led',*LED))
    b=next(x for x in M['membro'].node_tree.nodes if x.type=='BSDF_PRINCIPLED').inputs; b['Metallic'].default_value=.35
    return M

# ---- formas
def limpa(o,larg=.012,ang=35):
    md=o.modifiers.new('q','BEVEL'); md.width=larg; md.segments=3; md.limit_method='ANGLE'; md.angle_limit=R(ang); o.modifiers.new('w','WEIGHTED_NORMAL').weight=100
def bloco(tam,r,topo=(1,1),seg=10):
    """caixa arredondada, centrada na origem; topo = escala x,y da parte de cima em relação à de baixo"""
    o=rbox(tam,r,WHITE,(0,0,0),None,seg); o.modifiers.clear()
    for v in o.data.vertices:
        k=v.co.z/tam[2]+.5; v.co.x*=1+(topo[0]-1)*k; v.co.y*=1+(topo[1]-1)*k
    return o
def metades(o,mE,mD,pai,loc,folga=.013):
    """corta a peça em x=0: duas cascas com friso entre elas (mE = lado -x, coral)"""
    for sg,m in((-1,mE),(1,mD)):
        me=o.data.copy(); n=bpy.data.objects.new('casca',me); sc.collection.objects.link(n); bm=bmesh.new(); bm.from_mesh(me)
        r=bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(sg*folga,0,0),plane_no=(-sg,0,0),clear_outer=True)
        bmesh.ops.contextual_create(bm,geom=[e for e in r['geom_cut'] if isinstance(e,bmesh.types.BMEdge)]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]); bm.to_mesh(me); bm.free()
        fin(n,m,pai); n.location=loc; limpa(n,.014,50)
    o.scale=(.965,.965,.965); fin(o,MT['junta'],pai); o.location=loc
def haste(r1,r2,z1,z2,m,pai,bev=.035):
    """segmento rígido, de z1 (raio r1) a z2 (raio r2)"""
    bpy.ops.mesh.primitive_cone_add(vertices=72,radius1=r2,radius2=r1,depth=abs(z1-z2),location=(0,0,0)); o=C.object
    md=o.modifiers.new('b','BEVEL'); md.width=bev; md.segments=6; md.limit_method='ANGLE'; md.angle_limit=R(40); fin(o,m,pai); o.modifiers.new('w','WEIGHTED_NORMAL'); o.location=(0,0,(z1+z2)/2); return o

# ---- rosto: só três sinais acesos na tela. Os olhos são pontos do dado.
def rosto_robo(H,y=None):
    Y=-CAB/2-.012 if y is None else y; g={}; L=MT['luz']
    for n,x in(('oe',-.33),('od',.33)):
        o=grupo((x,Y,.1),H); chapa([(.16*cos(R(t)),.166*sin(R(t))) for t in range(0,360,6)],L,o); g[n]=o
        o=grupo((x,Y,.1),H); chapa(traco(arco(.165,.15),.042),L,o,(0,0,-.075)); g[n.replace('o','f')]=o
    o=grupo((0,Y,-.25),H); chapa(traco(arco(.15,-.085),.036),L,o,(0,0,.04)); g['bl']=o
    o=grupo((0,Y,-.2),H); chapa([(.17*cos(R(t)),.17*sin(R(t))) for t in range(180,361,6)],L,o); g['bs']=o
    return g
def expr(g,ab=1,feliz=(0,0),olha=(0,0),riso=0):
    """ab: abertura dos olhos; feliz: olho em arco (piscadinha); riso: 0 = sorriso de linha, >0 = boca aberta"""
    for n,fz in(('oe',feliz[0]),('od',feliz[1])):
        o=g[n]; f=g[n.replace('o','f')]
        if 'z' not in o: o['z']=tuple(o.location)
        o.location=(o['z'][0]+.6*olha[0],o['z'][1],o['z'][2]+olha[1]); o.scale=(NADA,)*3 if fz else (1,1,max(ab,.16)); f.scale=(1,1,1) if fz else (NADA,)*3
    g['bl'].scale=(NADA,)*3 if riso>.05 else (1,1,1); g['bs'].scale=(.85+.15*riso,1,max(.3,riso)) if riso>.05 else (NADA,)*3
def pisca(f,fs): return min([1]+[(1,.55,.12,.12,.5,.85,1)[f-q] if 0<=f-q<7 else 1 for q in fs])

def mao(m,pai,sg):
    """mão relaxada: palma em bloco, três dedos de curva única e polegar; dedos para -z, polegar para fora"""
    p=bloco((.27,.145,.25),.06,(.82,.9)); fin(p,m,pai); p.location=(0,0,-.155)
    def dedo(P,r):
        o=tube(P,r,m,pai); o.data.splines[0].bezier_points[-1].radius=.86; ball(r*.86,m,P[-1],pai); ball(r,m,P[0],pai)
    for x,l in((-.088,.2),(0,.23),(.088,.205)): dedo([(x,0,-.24),(x*1.05,-.012,-.27-l*.45),(x*.98,-.06,-.25-l)],.043)
    dedo([(sg*.1,-.02,-.12),(sg*.178,-.05,-.19),(sg*.185,-.085,-.285)],.043)

def normais(o,lado,r):
    """normais exatas de caixa arredondada na casca, para os cortes não mancharem as faces planas"""
    me=o.data; q=lado/2-r; me.shade_smooth(); ns=[x.vector.copy() for x in me.corner_normals]; ci=[i for i,x in enumerate(me.materials) if x==MT['casca']]
    for p in me.polygons:
        if p.material_index not in ci: continue
        fora=Vector([c-max(-q,min(q,c)) for c in p.center])
        if fora.length<1e-4 or p.normal.dot(fora.normalized())<.9: continue
        for l in p.loop_indices: c=me.vertices[me.loops[l].vertex_index].co; ns[l]=Vector([x-max(-q,min(q,x)) for x in c]).normalized()
    me.normals_split_custom_set(ns)
def cabeca(Hc):
    h=CAB/2; o=die(CAB,CAB*.15,CAB*.085,MT['casca'],(0,0,0),(0,0,0),Hc,[(0,1,P3),(0,-1,P4),(2,1,P6),(2,-1,P1)],MT['ponto'])
    # encaixe da tela: rebaixo na casca, aro escuro e vidro rente
    W,Hh,r=1.46,1.14,.33; cut=chapa(ret(W,Hh,r),MT['junta'],None,(0,-h,0),.07); C.view_layer.update()
    me=bpy.data.meshes.new_from_object(cut.evaluated_get(C.evaluated_depsgraph_get())); cm=bpy.data.objects.new('corte',me); sc.collection.objects.link(cm); cm.matrix_world=cut.matrix_world.copy(); bpy.data.objects.remove(cut)
    o.parent=None; o.modifiers.clear(); md=o.modifiers.new('x','BOOLEAN'); md.operation='DIFFERENCE'; md.object=cm; md.solver='EXACT'; md.material_mode='TRANSFER'; C.view_layer.update(); apply(o); bpy.data.objects.remove(cm)
    o.parent=Hc; normais(o,CAB,CAB*.15)
    chapa(ret(W-.05,Hh-.05,r-.025),MT['vidro'],Hc,(0,-h+.03,0),.022,.016)
def antena(Hc):
    h=CAB/2; cyl(.17,.05,MT['junta'],(0,0,h+.02),Hc,bev=.015); cyl(.105,.12,MT['membro'],(0,0,h+.07),Hc,bev=.025); an=grupo((0,0,h),Hc)
    tube([(0,0,.08),(.01,0,.2),(.09,0,.30),(-.05,0,.42),(-.09,0,.56)],.034,MT['membro'],an); ball(.145,MT['coral'],(-.10,0,.68),an); return an

def mascote():
    global MT
    MT=materiais(); G=empty((0,0,0)); root=grupo((0,0,0),G); H=grupo((0,0,3.02),root); B=grupo((0,.05,0),root)
    Hc=empty((0,0,0),(INCL_CABECA,0,GIRO_CABECA),H); cabeca(Hc); an=antena(Hc); cE,cD=MT['coral'],MT['ambar']; J,K=MT['junta'],MT['membro']
    cyl(.24,.5,J,(0,0,1.95),B,bev=.03)
    # tronco em bloco afunilado, bacia separada, membros em segmentos
    metades(bloco((1.12,.78,.98),.2,(1.22,1.1)),cE,cD,B,(0,0,1.42)); cyl(.33,.09,K,(0,0,1.93),B,bev=.025)
    o=bloco((.94,.64,.3),.11); fin(o,J,B); o.location=(0,0,.86); ox,oz,px=.80,1.66,.28
    b=bloco((.3,.09,.3),.04); fin(b,MT['casca'],B); b.location=(0,-.425,1.5)   # o cinco do peito
    for a_,c_ in P5: ball(.028,MT['ponto'],(a_*.17,-.469,1.5+c_*.17),B,(1,.3,1))
    for sg in(1,-1):   # pernas e botas
        m=cD if sg>0 else cE; e=grupo((sg*px,0,0),B); ball(.17,J,(0,0,.72),e); haste(.155,.135,.78,.42,K,e); cyl(.15,.06,J,(0,0,.40),e,bev=.02); haste(.15,.175,.37,.02,m,e)
        b=bloco((.44,.70,.27),.075,(.86,.70)); fin(b,m,e); b.location=(sg*.03,-.13,-.095); q=bloco((.39,.64,.07),.03); fin(q,J,e); q.location=(sg*.03,-.13,-.24)
    br=[]
    for sg in(1,-1):
        m=cD if sg>0 else cE; o=grupo((sg*ox,.05,oz),root); cyl(.185,.12,J,(-sg*.02,0,0),o,(0,90,0),.03); ball(.165,m,(sg*.05,0,0),o); l=.46
        haste(.12,.105,-.02,-l+.07,K,o); cyl(.125,.2,J,(sg*.05,0,-l),o,(90,0,0),.025); c=grupo((sg*.05,0,-l),o)
        for x in o.children:
            if x.type=='MESH' and x.location.z<-.1 and x.location.x==0: x.location.x=sg*.05
        haste(.115,.15,-.06,-.42,m,c); cyl(.125,.06,J,(0,0,-.44),c,bev=.015); h=grupo((0,0,-.44),c); mao(K,h,sg); br.append((o,c,h))
    return dict(G=G,H=H,B=B,br=br,an=an,g=rosto_robo(Hc))

def giro_mao(ab,co):  # caída: polegar para a frente; aberta ou erguida: palma para a câmera
    t=max(0,min(1,(ab+co-8)/45)); return 62*(1-t*t*(3-2*t))
def pose_m(m,f,pos,s,giro=0,cab=(0,0,0),bd=(14,-12,0),be=(14,-12,0),ant=0,resp=0):
    """bd/be: braço direito/esquerdo na tela = (abre para o lado, dobra o cotovelo, para a frente)"""
    m['G'].location=(pos[0],pos[1],pos[2]+.275*s); m['G'].rotation_euler=(0,0,R(giro)); m['G'].scale=(s*(1-.003*resp),s*(1-.003*resp),s*(1+.006*resp))
    m['H'].rotation_euler=[R(x) for x in cab]; m['an'].rotation_euler=(0,R(ant),0)
    for sg,(o,c,h),(ab,co,fr) in zip((1,-1),m['br'],(bd,be)): o.rotation_euler=(R(-fr),R(-sg*ab),0); c.rotation_euler=(R(-fr*.6),R(-sg*co),0); h.rotation_euler=(0,0,R(-sg*giro_mao(ab,co)))
    for o in(m['G'],m['H'],m['an'])+tuple(x for t in m['br'] for x in t):
        for k in('location','rotation_euler','scale'): o.keyframe_insert(k,frame=f)
    for n,o in m['g'].items():
        for d in(-.3,.3): o.keyframe_insert('scale',frame=f+d)
        if n in('oe','od'): o.keyframe_insert('location',frame=f)

# ---- fotos
def look(o,t): o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
def luz(loc,alvo,e,s,c,s2=None):
    l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=s; l.color=c
    if s2: l.shape='RECTANGLE'; l.size_y=s2
    o=bpy.data.objects.new('l',l); sc.collection.objects.link(o); o.location=loc; look(o,alvo); o.visible_camera=False; return o
m=mascote(); tudo=lambda o:[o]+[y for x in o.children for y in tudo(x)]
dado_=die(.5,.075,.042,MT['casca'],(0,0,0),(0,0,-22),None,[(1,-1,P5),(1,1,P2),(0,1,P3),(0,-1,P4),(2,1,P6),(2,-1,P1)],MT['ponto'])
luz((-5,-7,8),(0,0,2.4),900,4,(1,.96,.9)); luz((6.5,-6,3.5),(0,0,2.4),330,5,(.86,.88,1))
luz((4.2,4.5,5.6),(0,0,2.4),900,1,(.86,.82,1),5); luz((-4.6,4.2,5),(0,0,2.4),650,1,(1,.86,.76),5)
def exata(h):  # desfaz a correção do Khronos Neutral, como em banner-perfil.py
    c=lin(h)[:3]; x=math.sqrt(min(c)/6.25); return tuple(v+x-6.25*x*x for v in c)+(1,)
# fundo do avatar: roxo da marca, com um clarão atrás da cabeça
f_=bpy.data.materials.new('fundo2'); f_.use_nodes=True; t=f_.node_tree; t.nodes.clear(); N=t.nodes.new
tc=N('ShaderNodeTexCoord'); mp=N('ShaderNodeMapping'); mp.inputs['Location'].default_value=(-.5,-.56,0); ln=N('ShaderNodeVectorMath'); ln.operation='LENGTH'
rp=N('ShaderNodeValToRGB'); e_=rp.color_ramp.elements; e_[0].color=exata('#5B45AE'); e_[1].color=exata('#2A1A62'); e_[1].position=.62; em=N('ShaderNodeEmission'); ou=N('ShaderNodeOutputMaterial')
for x,y in((tc.outputs['Window'],mp.inputs['Vector']),(mp.outputs['Vector'],ln.inputs[0]),(ln.outputs['Value'],rp.inputs[0]),(rp.outputs[0],em.inputs[0]),(em.outputs[0],ou.inputs[0])): t.links.new(x,y)
bpy.ops.mesh.primitive_plane_add(size=60,location=(0,7,3),rotation=(R(90),0,0)); fundo=C.object; fin(fundo,f_); fundo.visible_diffuse=fundo.visible_glossy=fundo.visible_shadow=False
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; n=next(x for x in w.node_tree.nodes if x.type=='BACKGROUND'); n.inputs[0].default_value=(.8,.8,1,1); n.inputs[1].default_value=.38
sc.render.engine='CYCLES'; p=C.preferences.addons['cycles'].preferences; p.compute_device_type='CUDA'; p.get_devices()
for dv in p.devices: dv.use=dv.type=='CUDA'
gpu=[d.name for d in p.devices if d.use]; assert gpu,'sem GPU'; print('GPU:',gpu)
cy=sc.cycles; cy.device='GPU'; cy.samples=SPP; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.denoising_use_gpu=True; cy.max_bounces=6
sc.view_settings.view_transform='Khronos PBR Neutral'; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam
POSE={'corpo':(5,(0,2,-3),(16,62,16)),'avatar':(4,(0,3,-3),(12,-8,4)),'cabeca':(4,(0,3,-3),(12,-8,4))}
CAM={'corpo':((0,-17,3.6),(-.07,0,2.53),104),'avatar':((0,-17,4.2),(.02,0,3.27),166),'cabeca':((0,-17,4.2),(.05,0,3.5),198)}
an0=m['an'].location.copy()
for q,s in enumerate(CENA.split(','),1):
    m['an'].location=an0 if s=='corpo' else an0+Vector((-.08,0,-.2))  # nas fotos de perto, haste mais curta
    giro,cab,be=POSE[s]; expr(m['g'],1,(0,1)); pose_m(m,q,(0,0,0),1,giro,cab,(10,-5,9) if s=='corpo' else (12,-8,4),be,2); h=m['br'][1][2]
    if s=='corpo': h.rotation_euler=(0,R(8),R(-90)); h.keyframe_insert('rotation_euler',frame=q)  # palma para cima, com o dado
    sc.frame_set(q); C.view_layer.update(); dado_.location=h.matrix_world@Vector((0,-.36,-.28)); dado_.hide_render=s!='corpo'; fundo.hide_render=s!='avatar'
    for o in tudo(m['B'])+[y for b in m['br'] for y in tudo(b[0])]: o.hide_render=s=='cabeca'  # cabeca: só ela, para os tamanhos pequenos
    l,a_,z=CAM[s]; cam.location=l; look(cam,a_); cam.data.lens=z; sc.render.film_transparent=s!='avatar'
    sc.render.resolution_x=sc.render.resolution_y=RES; sc.render.resolution_percentage=100; sc.render.filepath=f'{OUT}/{s}.png'; bpy.ops.render.render(write_still=True)
if RES>=1024: bpy.ops.wm.save_as_mainfile(filepath=OUT+'/sorteco.blend',compress=True)
