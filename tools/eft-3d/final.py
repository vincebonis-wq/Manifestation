exec(open('r2.py').read())
import json
from bpy_extras.object_utils import world_to_camera_view as wc
def fr(x,z):return front(x,z)[0]
S_={ # nom: cible, az, el, largeur, points
'th':((0,-.35,7.55),-24,20,3.3,[bvh.ray_cast(Vector((0,-.28,12)),Vector((0,0,-1)))[0]]),
'eb':((0,-1,7.18),-8,2,2.5,[fr(-.125,7.455),fr(.125,7.455)]),
'se':((-.1,-1,7.12),-34,2,2.5,[fr(-.545,7.24)]),
'ue':((0,-1,7.08),-8,2,2.5,[fr(-.30,6.94),fr(.30,6.94)]),
'un':((0,-1,6.95),-12,1,2.3,[fr(0,6.79)]),
'ch':((0,-1,6.75),-12,0,2.3,[fr(0,6.46)]),
'cb':((0,-.6,5.75),-8,3,3.7,[fr(-.27,5.12),fr(.27,5.12)]),
'ua':((-.55,-.3,4.35),-22,2,4.4,[bvh.ray_cast(Vector((-1.75,-.15,3.6)),Vector((1,0,0)))[0]]),
}
def proj(P):
    bpy.context.view_layer.update();o=[]
    for p in P:
        c=wc(sc,cam,p);o.append([round(c.x*100,2),round((1-c.y)*100,2)])
    return o
out={}
for n in os.environ['N'].split(','):
    if n=='kc':
        wr,f2,f5,f3=[w(J['l-'+k]) for k in('hand','finger-2-1','finger-5-1','finger-3-2')]
        u=(f3-wr).normalized();p=(f5-f2);p=(p-u*p.dot(u)).normalized();nn=u.cross(p)
        for f in [o for o in sc.objects if o.type in('CURVE',) or o.name.startswith('hair')]:f.hide_render=True
        body.hide_render=True
        arm=mesh('arm',[f for f,gg in zip(F,FG) if gg=='body' and min(V[i][0] for i in f)>2.9],2);arm.data.materials.append(m)
        sg=float(os.environ.get('SG','1'))
        d=(p*.84+nn*.54*sg).normalized();t=wr*.30+f3*.70;cam.location=t+d*20
        z=d;x=u.cross(z).normalized();y=z.cross(x)
        from mathutils import Matrix
        cam.matrix_world=Matrix.Translation(cam.location)@Matrix((x,y,z)).transposed().to_4x4()
        for l in [o for o in sc.objects if o.type=='LIGHT']:l.location=l.location+(t-Vector(H))
        for l,(a,bb,c) in zip([o for o in sc.objects if o.type=='LIGHT'],((-6,6,8),(7,0,6),(5,5,-7),(-5,3,-7))):
            l.location=t+x*a+y*bb+z*c;l.rotation_euler=(t-l.location).to_track_quat('-Z','Y').to_euler()
        cd.lens=36*20/2.5;mid=f5*.6+wr*.4
        q=(p*.99+nn*.12*sg).normalized();P=[bvh.ray_cast(mid+q*3,-q)[0]]
        sc.render.filepath=os.path.abspath('out/kc.png');bpy.ops.render.render(write_still=True)
    else:
        tg,az,el,wi,P=S_[n];shot(n,tg,az,el,wi)
    out[n]=proj(P)
    json.dump(out[n],open('out/'+n+'.json','w'))
