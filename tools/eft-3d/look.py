from mathutils.bvhtree import BVHTree
dg=bpy.context.evaluated_depsgraph_get();ev=body.evaluated_get(dg);bvh=BVHTree.FromObject(body,dg)
def front(x,z):
    r=bvh.ray_cast(Vector((x,-8,z)),Vector((0,1,0)));return r[0],r[1]
def mat(n,col,ro,me=0):
    q=bpy.data.materials.new(n);q.use_nodes=True;p=q.node_tree.nodes['Principled BSDF'];p.inputs['Base Color'].default_value=(*col,1);p.inputs['Roughness'].default_value=ro;p.inputs['Metallic'].default_value=me;return q
bronze=mat('br',(.12,.07,.035),.45)
def tube(pts,r,ma,name='t'):
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.bevel_depth=1;c.bevel_resolution=3;s=c.splines.new('POLY');s.points.add(len(pts)-1)
    for q,p,rr in zip(s.points,pts,r):q.co=(*p,1);q.radius=rr
    o=bpy.data.objects.new(name,c);c.materials.append(ma);sc.collection.objects.link(o);return o
E=w(J['l-eye'])
if __name__=='__main__':
    print('eye',E,'lid',w(J['l-upperlid']),w(J['l-lowerlid']))
    for z in np.arange(6.2,8.7,.1):print(round(z,2),[round(-front(x,z)[0].y,2) if front(x,z)[0] else None for x in(0,.15,.3,.45,.6)])
zs=np.arange(0,1,.02)
def crease(x,a,b):
    best=None
    for z in np.arange(a,b,.004):
        p,_=front(x,z)
        if p and (best is None or p.y>best.y):best=p.copy()
    return best
mc=crease(0,6.45,6.75);print('mouth',mc)
# lèvres : teinte douce autour de la ligne de bouche
nt=m.node_tree;N=nt.nodes;L=nt.links
def nd(t,**k):
    n=N.new(t)
    for a,v in k.items():setattr(n,a,v)
    return n
tc=nd('ShaderNodeTexCoord');mp=nd('ShaderNodeMapping');mp.inputs['Location'].default_value=(0,1.5/.35,-(mc.z-.012)/.105);mp.inputs['Scale'].default_value=(1/.30,1/.35,1/.105)
ln=nd('ShaderNodeVectorMath',operation='LENGTH');mr=nd('ShaderNodeMapRange',interpolation_type='SMOOTHSTEP');mr.inputs['From Min'].default_value=1.08;mr.inputs['From Max'].default_value=.72
mx=nd('ShaderNodeMix',data_type='RGBA');mx.inputs[6].default_value=b.inputs['Base Color'].default_value;mx.inputs[7].default_value=(.66,.33,.20,1)
L.new(tc.outputs['Object'],mp.inputs[0]);L.new(mp.outputs[0],ln.inputs[0]);L.new(ln.outputs['Value'],mr.inputs['Value']);L.new(mr.outputs[0],mx.inputs[0]);L.new(mx.outputs[2],b.inputs['Base Color'])
# cils et sourcils
for s in(-1,1):
    lx=np.linspace(.140,.472,24);lz=np.interp(lx,[.14,.17,.20,.24,.28,.32,.36,.40,.44,.472],[7.222,7.208,7.197,7.187,7.183,7.184,7.188,7.198,7.212,7.226]);pts=[]
    for x,z in zip(lx,lz):
        p,n=front(s*x,z);pts.append(p+n*.002)
    tube(pts,[.003+.0115*(i/23)**.6*(1 if i<21 else (24-i)/4) for i in range(24)],bronze)
    k=[(.125,7.462),(.21,7.495),(.31,7.522),(.41,7.518),(.50,7.478),(.55,7.435)]
    xs=np.linspace(k[0][0],k[-1][0],26);cf=np.polyfit([a for a,_ in k],[c for _,c in k],3);pts=[]
    for x in xs:
        p,n=front(s*x,float(np.polyval(cf,x)));pts.append(p-n*.012)
    tube(pts,[.036*min(1,(i+3)/6)*(1-(max(0,i-9)/17)**1.6*.85) for i in range(26)],bronze)
# chevelure sculptée : coque gonflée depuis le crâne, peignée vers l'arrière
hb=mesh('hair',[f for f,gg in zip(F,FG) if gg=='body' and min(V[i][1] for i in f)>5.9 and max(abs(V[i][0]) for i in f)<1.2],3)
dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(hb.evaluated_get(dg));hb.modifiers.clear();hb.data=me
n=len(me.vertices);co=np.empty(n*3);me.vertices.foreach_get('co',co);co=co.reshape(-1,3);no=np.empty(n*3);me.vertex_normals.foreach_get('vector',no);no=no.reshape(-1,3)
top=co[:,2].max();print('top',top)
hy=[-1.6,-1.3,-1.1,-.85,-.66,-.52,-.42,-.25,0,.12,.3,1.2];hz=[7.93,7.93,7.90,7.76,7.42,7.12,7.12,7.40,7.10,6.75,6.35,6.2]
f=co[:,2]-np.interp(co[:,1],hy,hz)-.045*np.exp(-((np.abs(co[:,0])-.47)/.17)**2)*np.clip((-.75-co[:,1])/.25,0,1)+.02*np.exp(-(co[:,0]/.2)**2)*(co[:,1]<-1)
ear=np.where((np.abs(co[:,0])>.55),np.sqrt(((co[:,1]+.22)/.33)**2+((co[:,2]-7.08)/.40)**2)-1,9);f=np.minimum(f,ear*.4)
st=np.clip(f/.5,0,1);st=st*st*(3-2*st)
phi=np.arctan2(co[:,0],co[:,2]-7.15);rng=np.random.RandomState(3)
rid=.6*np.sin(phi*46+1.5*np.sin(phi*7))+.4*np.sin(phi*91+2)
d=np.where(f>0,.010+.085*st+.0055*rid*np.clip(f/.12,0,1),-.03+np.clip(f,-.2,0)*.2)
co+=no*d[:,None]
me.vertices.foreach_set('co',co.ravel());me.update()
import bmesh
bm=bmesh.new();bm.from_mesh(me);bm.verts.ensure_lookup_table()
bmesh.ops.delete(bm,geom=[v for v in bm.verts if f[v.index]<-.06],context='VERTS');bm.to_mesh(me);bm.free()
for p in me.polygons:p.use_smooth=True
hair=mat('hair',(.10,.056,.028),.46);me.materials.clear();me.materials.append(hair)
