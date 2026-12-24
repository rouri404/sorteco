# Peças do Sorteco que reage no site: corpo, braço do arremesso, cabeça em 39 ângulos e o dado rolando. Sempre na placa de vídeo.
# blender -b --factory-startup -P vivo.py -- <pasta> <largura> <amostras> <corpo,braco,cabeca,dado,tudo>
import os,sys,json
aqui_=os.path.dirname(os.path.abspath(__file__)); src=open(os.path.join(aqui_,'sorteco.py')).read()
__file__=os.path.join(aqui_,'sorteco.py'); exec(src[:src.index("an0=m['an'].location.copy()")])
from bpy_extras.object_utils import world_to_camera_view as proj
from mathutils import Matrix,Euler
v_=next(x for x in MT['vidro'].node_tree.nodes if x.type=='BSDF_PRINCIPLED').inputs; v_['Coat Weight'].default_value=0; v_['Specular IOR Level'].default_value=.08  # sem reflexo do estúdio quando olha para cima
QUAIS=CENA.split(','); fundo.hide_render=True; sc.render.film_transparent=True
cam.location=(0,-17,3.6); look(cam,(-.07,0,2.53)); cam.data.lens=104; sc.render.resolution_x=sc.render.resolution_y=RES; sc.render.resolution_percentage=100
expr(m['g'],1,(0,0)); pose_m(m,1,(0,0,0),1,5,(0,2,-3),(10,-5,9),(16,62,16),2)
for o in bpy.data.objects:
    if o.animation_data: o.animation_data_clear()
GH=tudo(m['H']); GB=tudo(m['B'])+tudo(m['br'][0][0]); GA=tudo(m['br'][1][0]); LEDS=[y for o in m['g'].values() for y in tudo(o)]
geo=lambda l:[o for o in l if o.type in('MESH','CURVE')]
h=m['br'][1][2]; h.rotation_euler=(0,R(8),R(-90)); H=m['H']; hz=H.rotation_euler.copy(); om,cot=m['br'][1][0],m['br'][1][1]; r0,c0=om.rotation_euler.copy(),cot.rotation_euler.copy()
def px(p): q=proj(sc,cam,Vector(p)); return (q.x,1-q.y)
def mostra(alvo,buraco=()):
    for o in geo(GH)+geo(GB)+geo(GA)+[dado_]:
        o.visible_camera=o in alvo or o in buraco; o.is_holdout=o in buraco
    for o in geo(LEDS): o.hide_render=True
    dado_.hide_render=dado_ not in alvo
def foto(n,cx=None):
    sc.render.use_border=sc.render.use_crop_to_border=bool(cx)
    if cx: sc.render.border_min_x,sc.render.border_max_x=cx[0],cx[2]; sc.render.border_min_y,sc.render.border_max_y=1-cx[3],1-cx[1]
    sc.render.filepath=f'{OUT}/{n}.png'; bpy.ops.render.render(write_still=True)
def caixa(a,b): p,q=px(a),px(b); return [round(v*RES)/RES for v in (p[0],p[1],q[0],q[1])]
C.view_layer.update(); D={'corte':{},'colunas':13}
if 'tudo' in QUAIS:
    for o in geo(LEDS): o.hide_render=False
    C.view_layer.update(); dado_.location=h.matrix_world@Vector((0,-.36,-.28)); foto('tudo')
if 'corpo' in QUAIS: mostra(geo(GB)); foto('corpo')
# braço: abaixa, joga e volta
BR=[0,-9,-15,-4,13,8,0]; D['palma']=[]; cb=D['corte']['braco']=caixa((-2.75,-.6,2.3),(-.35,-.6,.75))
for i,a in enumerate(BR):
    om.rotation_euler=r0; cot.rotation_euler=(c0.x,c0.y+R(a),c0.z); h.rotation_euler=(0,R(8)-R(a),R(-90)); C.view_layer.update(); D['palma'].append(px(h.matrix_world@Vector((0,-.36,-.28))))
    if 'braco' in QUAIS: mostra(geo(GA),geo(GB)); foto(f'braco-{i}',cb)
cot.rotation_euler=c0; h.rotation_euler=(0,R(8),R(-90)); C.view_layer.update()
# cabeça: 13 giros x 3 inclinações; guarda onde a tela do rosto fica em cada um
ch=D['corte']['cabeca']=caixa((-1.62,-.9,5.16),(1.62,-.9,1.72)); D['rosto']=[]; Hc=H.children[0]
if 'cabeca' in QUAIS: mostra(geo(GH))
for j,t in enumerate((-13,0,13)):
    for i in range(13):
        g_=-26+i*5.83; H.rotation_euler=(R(t),hz.y+R(-g_*.06),R(g_)+R(0)); C.view_layer.update(); M=Hc.matrix_world; y=-CAB/2-.012
        o,a,b=(px(M@Vector(v)) for v in((0,y,0),(.5,y,0),(0,y,.5))); D['rosto'].append([round(v,5) for v in(o[0],o[1],a[0]-o[0],a[1]-o[1],b[0]-o[0],b[1]-o[1])])
        if 'cabeca' in QUAIS: foto(f'cabeca-{j}-{i:02d}',ch)
H.rotation_euler=hz
p=px(h.matrix_world@Vector((0,-.36,-.28))); l=.092; cd=D['corte']['dado']=[round(v*RES)/RES for v in(p[0]-l,p[1]-l,p[0]+l,p[1]+l)]
# dado: 6 resultados, 14 quadros cada; o último é o repouso, com o resultado de frente
if 'dado' in QUAIS:
    mostra([dado_])
    for o in geo(GH)+geo(GB)+geo(GA): o.hide_render=True  # sem a mão por baixo, que mancharia o dado no ar
    dado_.rotation_mode='QUATERNION'; dado_.location=h.matrix_world@Vector((0,-.36,-.28));
    F={5:(0,0,0),2:(0,0,180),3:(0,0,-90),4:(0,0,90),6:(90,0,0),1:(-90,0,0)}; rest=Euler((0,0,R(-22))).to_matrix()
    for n,e in F.items():
        base_=Euler([R(v) for v in e]).to_matrix(); f=(rest@base_)@Vector((0,0,0))
        for k in range(14):
            u=1-(k+1)/14; ang=u**1.35; giro_=Matrix.Rotation(-ang*2*pi*1.75,3,Vector((1,.25,.1)).normalized())@Matrix.Rotation(ang*2*pi*.9,3,'Z')
            dado_.rotation_quaternion=(giro_@rest@base_).to_quaternion(); foto(f'dado-{n}-{k:02d}',cd)
D['dadoCentro']=px(h.matrix_world@Vector((0,-.36,-.28))); json.dump(D,open(OUT+'/pecas.json','w')); print('PEÇAS PRONTAS')
