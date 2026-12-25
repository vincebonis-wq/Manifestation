import bpy, sys, math, numpy as np
from mathutils import Vector
D='mh/makehuman/data/'
V=[];F=[];FG=[];g=''
for l in open(D+'3dobjs/base.obj'):
    if l[:2]=='v ':V.append([float(x) for x in l.split()[1:4]])
    elif l[:2]=='g ':g=l.split()[1]
    elif l[:2]=='f ':F.append([int(x.split('/')[0])-1 for x in l.split()[1:]]);FG.append(g)
V=np.array(V)
def T(p,w):
    for l in open(D+'targets/'+p+'.target'):
        if l[0]=='#' or not l.strip():continue
        a=l.split();V[int(a[0])]+=w*np.array([float(x) for x in a[1:4]])
V0=V.copy()
def variant(m):
    global V
    V=V0.copy()
    T('macrodetails/caucasian-female-young',1-m);T('macrodetails/caucasian-male-young',m)
    T('macrodetails/universal-female-young-averagemuscle-averageweight',1-m);T('macrodetails/universal-male-young-averagemuscle-averageweight',m)
    return V.copy()
A=variant(.32);B=variant(1.0)
# visage doux, buste neutre : fondu au niveau du cou, recalé en hauteur
neck=[i for i in range(len(V0)) if 5.9<V0[i][1]<6.1 and abs(V0[i][0])<.8]
B=B+(A[neck]-B[neck]).mean(0)
t=np.clip((A[:,1]-5.0)/(6.3-5.0),0,1);t=(t*t*(3-2*t))[:,None]
V=A*t+B*(1-t)
for s in('left','right'):T(f'expression/units/caucasian/eye-{s}-closure',1)
import os
for t in os.environ.get('EXTRA','').split(','):
    if t:T(t.split(':')[0],float(t.split(':')[1]))
grp={}
for f,gg in zip(F,FG):grp.setdefault(gg,set()).update(f)
J={k[6:]:V[list(v)].mean(0) for k,v in grp.items() if k.startswith('joint-')}
def mesh(name,faces,sub):
    ids=sorted({i for f in faces for i in f});m={i:n for n,i in enumerate(ids)}
    me=bpy.data.meshes.new(name);me.from_pydata([(V[i][0],-V[i][2],V[i][1]) for i in ids],[],[[m[i] for i in f] for f in faces]);me.update()
    o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o)
    for p in me.polygons:p.use_smooth=True
    s=o.modifiers.new('s','SUBSURF');s.render_levels=sub;s.levels=sub
    return o
bpy.ops.wm.read_factory_settings(use_empty=True)
body=mesh('body',[f for f,gg in zip(F,FG) if gg=='body'],2)
def w(p):return Vector((p[0],-p[2],p[1]))
