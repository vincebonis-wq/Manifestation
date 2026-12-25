exec(open('build.py').read())
import time
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=int(os.environ.get('S','24'));sc.cycles.use_denoising=True
R=int(os.environ.get('R','420'));sc.render.resolution_x=R;sc.render.resolution_y=R
sc.view_settings.view_transform='Standard'
wd=bpy.data.worlds.new('w');sc.world=wd;wd.use_nodes=True;bg=wd.node_tree.nodes['Background'];bg.inputs[0].default_value=(.95,.86,.70,1);bg.inputs[1].default_value=.4;sc.render.film_transparent=True
m=bpy.data.materials.new('iv');m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF']
b.inputs['Base Color'].default_value=(.90,.70,.50,1);b.inputs['Roughness'].default_value=.42
b.inputs['Subsurface Weight'].default_value=.25;b.inputs['Subsurface Radius'].default_value=(.3,.16,.08);b.inputs['Subsurface Scale'].default_value=.35
body.data.materials.append(m)
exec(open('look.py').read())
def area(loc,tgt,size,e,col):
    l=bpy.data.lights.new('a','AREA');l.size=size;l.energy=e;l.color=col;o=bpy.data.objects.new('a',l);o.location=loc;o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler();sc.collection.objects.link(o)
H=(0,-.6,7.3)
area((-7,-9,12),H,5,1150,(1,.94,.86));area((8,-6,7),H,6,150,(1,.88,.74));area((5,8,11),H,4,620,(1,.88,.68));area((-6,7,9),H,4,260,(1,.9,.75))
cd=bpy.data.cameras.new('c');cam=bpy.data.objects.new('c',cd);sc.collection.objects.link(cam);sc.camera=cam
def shot(name,tgt,az,el,scale,dist=22):
    t=Vector(tgt);a=math.radians(az);e=math.radians(el)
    cam.location=t+dist*Vector((math.sin(a)*math.cos(e),-math.cos(a)*math.cos(e),math.sin(e)))
    cam.rotation_euler=(t-cam.location).to_track_quat('-Z','Y').to_euler()
    cd.sensor_width=36;cd.lens=36*dist/scale;sc.render.filepath=os.path.abspath('out/'+name+'.png');bpy.ops.render.render(write_still=True)
if __name__=='__main__' and os.environ.get('GO'):
    t0=time.time()
    for a in os.environ['GO'].split(';'):
        n,x,y,z,az,el,s=a.split(',');shot(n,(float(x),float(y),float(z)),float(az),float(el),float(s));print(n,time.time()-t0)
