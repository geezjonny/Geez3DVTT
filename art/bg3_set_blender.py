"""Deterministic, offline dark-fantasy tabletop kit; Blender 5.3, no dependencies.

Run: blender -b --factory-startup --python-exit-code 1 -P art/bg3_set_blender.py
All outputs stay beside this file. Geometry is Z-up, front -Y, one unit = 5 ft.
Standard GLB axis conversion maps Blender Z-up/-Y front to browser Y-up/+Z front.
Textures are periodic procedural fields baked to 1024px WebP inside Blender;
ORM red contains micro-cavity AO; ray-traced geometry AO multiplies COLOR_0.
"""
import json
import math
import os
import random
import struct
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
PREV = HERE / 'bg3_previews'
TEX = HERE / 'bg3_textures'
PREV.mkdir(exist_ok=True)
TEX.mkdir(exist_ok=True)
R = random.Random(3817)
TAU = math.tau
N = 1024
MATS = {}
ITEMS = []
COUNTS = {}
LARGE = {'bed', 'bookshelf', 'bar_counter', 'keg_rack', 'fireplace'}
EXPECTED = ('floor_cobble floor_wood floor_stone floor_dirt wall_wood wall_stone '
            'wall_brick wall_plaster door_frame door_leaf table round_table chair '
            'stool bench bed barrel crate chest bookshelf bar_counter keg_rack '
            'fireplace torch_sconce standing_torch brazier candelabra campfire rug sacks').split()


def periodic_noise(u, v, seed, freq=8):
    """Smooth periodic Fourier noise: no discontinuity at any texture edge."""
    rng = np.random.default_rng(seed)
    out = np.zeros_like(u)
    for octave in range(4):
        f = freq * 2 ** octave
        for _ in range(5):
            a, b = rng.integers(-f, f + 1, 2)
            out += np.sin(TAU * (a * u + b * v) + rng.uniform(0, TAU)) / (5 * 2 ** octave)
    return np.clip(.5 + out * .35, 0, 1)


def image_bake(name, rgb, data=False):
    image = bpy.data.images.new(name, width=N, height=N, alpha=False)
    image.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
    pixels = np.ones((N, N, 4), dtype=np.float32)
    pixels[:, :, :3] = np.clip(rgb, 0, 1)
    image.pixels.foreach_set(pixels.ravel())
    image.filepath_raw = str(TEX / (name + '.webp'))
    image.file_format = 'WEBP'
    image.save()
    # Reload compressed source so preview and exported texture agree.
    image.reload()
    return image


def materials():
    u, v = np.meshgrid(np.arange(N, dtype=np.float32) / N,
                       np.arange(N, dtype=np.float32) / N)
    palettes = {'oak': (.42, .265, .125), 'dark_timber': (.205, .125, .067),
                'cobble': (.34, .35, .325), 'cut_stone': (.43, .415, .365),
                'brick': (.39, .195, .12), 'plaster': (.59, .53, .415),
                'iron': (.155, .17, .18), 'cloth': (.65, .55, .38),
                'dirt': (.22, .175, .113)}
    for idx, (name, color) in enumerate(palettes.items()):
        broad = periodic_noise(u, v, idx + 10, 3)
        fine = periodic_noise(u, v, idx + 70, 35)
        grit = periodic_noise(u, v, idx + 170, 100)
        if name in ('oak', 'dark_timber'):
            bend = .008 * np.sin(TAU * v * 3) + .012 * np.sin(TAU * v)
            # Long fibres, nested growth rings and narrow open grain.
            grain = .5 + .5 * np.sin(TAU * (u * 47 + bend * 65 + broad * .23))
            fibre = np.zeros_like(u)
            rng = np.random.default_rng(221 + idx)
            for _ in range(14):
                fx,fy=int(rng.integers(70,260)),int(rng.integers(1,6))
                fibre += np.sin(TAU*(u*fx+v*fy+bend*fx)+rng.uniform(0,TAU))/14
            pores = np.clip((fibre-.08)*2.6,0,.65)
            knot = np.zeros_like(u)
            for x,y in ((.28,.37),(.76,.81)):
                dx=(u-x+.5)%1-.5
                dy=(v-y+.5)%1-.5
                radius=np.sqrt((dx*2.8)**2+(dy*.55)**2)
                mask=np.exp(-radius**2/.005)
                knot += mask*(.4+.25*np.cos(radius*TAU*100))
            h = .42 * broad + .08 * fine + .025 * grain - .20 * pores - .06*knot
            value = .70 + .42 * broad + .08 * grain - .44 * pores - .5*knot
            rough = .57 + .23 * fine - .08 * grain
        elif name == 'cloth':
            weave = np.sin(TAU * u * 210) * np.sin(TAU * v * 210)
            h = .4 * broad + .1 * fine + .07 * weave
            value = .72 + .35 * broad + .12 * weave
            rough = .86 + .1 * fine
        else:
            pits = np.maximum(0, .42 - grit)
            h = .4 * broad + .28 * fine + .13 * grit - pits * .6
            value = .63 + .5 * broad + .27 * fine - .5 * pits
            rough = .68 + .25 * fine
        base = np.stack([value * c for c in color], axis=-1)
        if name == 'iron':
            rust = np.clip((broad - .52) * 5, 0, .75)
            base = base * (1 - rust[:, :, None]) + np.array([.27, .105, .037]) * rust[:, :, None]
            metal = 1 - rust
            rough = .35 + .4 * fine + rust * .25
        else:
            metal = np.zeros_like(u)
        # Periodic central differences give a tangent-space normal bake.
        dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * (2.8 if name == 'cloth' else 5)
        dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 5
        normal = np.stack([-dx, -dy, np.ones_like(u)], axis=-1)
        normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
        cavity = np.clip(.82 + (h - broad * .4) * .65, .65, 1)
        orm = np.stack([cavity, np.clip(rough, .15, 1), metal], axis=-1)
        images = [image_bake(name + '_base', base),
                  image_bake(name + '_normal', normal * .5 + .5, True),
                  image_bake(name + '_orm', orm, True)]
        mat = bpy.data.materials.new('MAT_' + name)
        nt = mat.node_tree
        bs = nt.nodes.get('Principled BSDF')
        textures = []
        for im in images:
            t = nt.nodes.new('ShaderNodeTexImage')
            t.image = im
            t.extension = 'REPEAT'
            textures.append(t)
        vc = nt.nodes.new('ShaderNodeVertexColor')
        vc.layer_name = 'Col'
        mul = nt.nodes.new('ShaderNodeMixRGB')
        mul.blend_type = 'MULTIPLY'
        mul.inputs[0].default_value = 1
        nt.links.new(textures[0].outputs['Color'], mul.inputs[1])
        nt.links.new(vc.outputs['Color'], mul.inputs[2])
        nt.links.new(mul.outputs[0], bs.inputs['Base Color'])
        norm = nt.nodes.new('ShaderNodeNormalMap')
        nt.links.new(textures[1].outputs['Color'], norm.inputs['Color'])
        nt.links.new(norm.outputs[0], bs.inputs['Normal'])
        sep = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(textures[2].outputs[0], sep.inputs[0])
        nt.links.new(sep.outputs['Green'], bs.inputs['Roughness'])
        nt.links.new(sep.outputs['Blue'], bs.inputs['Metallic'])
        group = bpy.data.node_groups.get('glTF Material Output')
        if group is None:
            group = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
            group.interface.new_socket(name='Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
        occ = nt.nodes.new('ShaderNodeGroup')
        occ.node_tree = group
        nt.links.new(sep.outputs['Red'], occ.inputs['Occlusion'])
        MATS[name] = mat
    for name, color, strength in [('flame', (1, .17, .008), 1.8), ('heart', (1, .55, .08), 3)]:
        mat = bpy.data.materials.new('MAT_' + name)
        bs = mat.node_tree.nodes.get('Principled BSDF')
        bs.inputs['Base Color'].default_value = (*color, 1)
        bs.inputs['Emission Color'].default_value = (*color, 1)
        bs.inputs['Emission Strength'].default_value = strength
        MATS[name] = mat


class Model:
    def __init__(self, name, origin=(0, 0, 0)):
        self.name, self.origin = name, Vector(origin)
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new('UVMap')
        self.col = self.bm.verts.layers.float_color.new('Col')
        self.mats = []

    def add(self, verts, faces, mat='oak', tint=(1, 1, 1), bevel=0, warp=0, matrix=None, segments=2):
        p = bmesh.new()
        vv = [p.verts.new(v) for v in verts]
        for f in faces:
            p.faces.new([vv[i] for i in f])
        bmesh.ops.recalc_face_normals(p, faces=list(p.faces))
        if bevel:
            bmesh.ops.bevel(p, geom=list(p.edges), offset=bevel, segments=segments, affect='EDGES', clamp_overlap=True)
        if warp:
            low=[min(v[i] for v in verts) for i in range(3)]
            high=[max(v[i] for v in verts) for i in range(3)]
            for vert in p.verts:
                vert.co += Vector(tuple(R.uniform(-warp, warp) for _ in range(3)))
                for i in range(3):
                    vert.co[i]=max(low[i],min(high[i],vert.co[i]))
        p.normal_update()
        if mat not in self.mats:
            self.mats.append(mat)
        mi = self.mats.index(mat)
        shade = R.uniform(.83, 1.08)
        remap = {}
        # Project in part-local coordinates before transformation: grain follows joinery.
        coords = np.array([tuple(v.co) for v in p.verts])
        longest = int(np.argmax(np.ptp(coords, axis=0)))
        shift = (R.random(), R.random())
        for vert in p.verts:
            co = matrix @ vert.co if matrix is not None else vert.co
            q = self.bm.verts.new(co - self.origin)
            q[self.col] = (*(c * shade for c in tint), 1)
            remap[vert] = q
        for face in p.faces:
            f = self.bm.faces.new([remap[v] for v in face.verts])
            f.material_index = mi
            f.smooth = True
            axis = max(range(3), key=lambda i: abs(face.normal[i]))
            axes = [i for i in range(3) if i != axis]
            if longest in axes:
                axes = [i for i in axes if i != longest] + [longest]
            for loop, old in zip(f.loops, face.verts):
                loop[self.uv].uv = (old.co[axes[0]] * 1.7 + shift[0], old.co[axes[1]] * 1.7 + shift[1])
        p.free()

    def box(self, c, s, mat='oak', bevel=.006, tint=(1, 1, 1), warp=0, rot=0):
        x, y, z = [a / 2 for a in s]
        vs = [(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
        fs = [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
        self.add(vs, fs, mat, tint, min(bevel, min(s) * .22), warp,
                 Matrix.Translation(c) @ Matrix.Rotation(rot, 4, 'Z'))

    def lathe(self, c, profile, mat='oak', n=24, tint=(1,1,1), rotation=None, wobble=0, caps=True):
        vs = []
        for j, (z, r) in enumerate(profile):
            for i in range(n):
                a = TAU * i / n
                radius = r * (1 + wobble * math.sin(i * 7.13 + j * .67))
                vs.append((radius * math.cos(a), radius * math.sin(a), z))
        fs = [(j*n+i, j*n+(i+1)%n, (j+1)*n+(i+1)%n, (j+1)*n+i)
              for j in range(len(profile)-1) for i in range(n)]
        if caps:
            fs += [tuple(reversed(range(n))), tuple((len(profile)-1)*n+i for i in range(n))]
        self.add(vs, fs, mat, tint, matrix=Matrix.Translation(c) @ (rotation or Matrix.Identity(4)))

    def beam(self, a, b, radius, mat='dark_timber', n=12):
        d = Vector(b) - Vector(a)
        self.lathe(a, [(0,radius),(.008,radius*1.03),(d.length-.008,radius), (d.length,radius*.92)],
                   mat, n, rotation=d.to_track_quat('Z','Y').to_matrix().to_4x4())

    def ring(self, c, radius, tube=.009, mat='iron', rotation=None, n=32):
        vs = [((radius+tube*math.cos(TAU*j/6))*math.cos(TAU*i/n),
               (radius+tube*math.cos(TAU*j/6))*math.sin(TAU*i/n), tube*math.sin(TAU*j/6))
              for i in range(n) for j in range(6)]
        fs = [(i*6+j, ((i+1)%n)*6+j, ((i+1)%n)*6+(j+1)%6, i*6+(j+1)%6)
              for i in range(n) for j in range(6)]
        self.add(vs,fs,mat,matrix=Matrix.Translation(c) @ (rotation or Matrix.Identity(4)))

    def nail(self, c, axis=(0,0,1), r=.009):
        self.lathe(c, [(0,r*.8),(.003,r),(.006,r*.65)], 'iron', 8,
                   rotation=Vector(axis).to_track_quat('Z','Y').to_matrix().to_4x4())

    def plank(self,c,s,mat='oak',rot=0,tint=(1,1,1)):
        # Notched end creates an actual split, with segmented and slightly cupped edges.
        w, length, thick = s
        split=length*R.uniform(.035,.17) if R.random()<.45 else length*.008
        crack=R.uniform(-.23,.23)*w
        poly=[(-w/2,-length/2),(crack-w*.025,-length/2),(crack,-length/2+split),
              (crack+w*.015,-length/2),(w/2,-length/2),(w/2,0),(w/2,length/2),
              (-w/2,length/2),(-w/2,0)]
        vs=[(x,y,z+ .0015*math.sin(y*19+x*11)) for z in (-thick/2,thick/2) for x,y in poly]
        k=len(poly)
        fs=[tuple(reversed(range(k))),tuple(range(k,k*2))]
        fs += [(i,(i+1)%k,(i+1)%k+k,i+k) for i in range(k)]
        self.add(vs,fs,mat,tint,bevel=.0015,segments=1,
                 matrix=Matrix.Translation(c) @ Matrix.Rotation(rot,4,'Z'))

    def finish(self, ao=True):
        mesh=bpy.data.meshes.new(self.name)
        bmesh.ops.triangulate(self.bm,faces=list(self.bm.faces),quad_method='BEAUTY',ngon_method='BEAUTY')
        # Collinear cap points can leave zero-area triangles after tessellation.
        bmesh.ops.delete(self.bm,geom=[f for f in self.bm.faces if f.calc_area()<=1e-12],context='FACES_ONLY')
        self.bm.to_mesh(mesh)
        self.bm.free()
        for mat in self.mats:
            mesh.materials.append(MATS[mat])
        ob=bpy.data.objects.new(self.name,mesh)
        bpy.context.collection.objects.link(ob)
        ob.location=self.origin
        bpy.context.view_layer.objects.active=ob
        ob.select_set(True)
        mod=ob.modifiers.new('Area weighted corner normals','WEIGHTED_NORMAL')
        mod.keep_sharp=True
        mod.weight=40
        bpy.ops.object.modifier_apply(modifier=mod.name)
        # Actual self-occlusion bake in the delivered point colors, not a lighting guess.
        if ao:
            mesh=ob.data
            tree=BVHTree.FromPolygons([v.co for v in mesh.vertices], [list(p.vertices) for p in mesh.polygons])
            col=mesh.color_attributes['Col']
            dirs=[Vector((math.cos(i*2.39996)*math.sqrt(1-((i+.5)/12)**2),
                          math.sin(i*2.39996)*math.sqrt(1-((i+.5)/12)**2), (i+.5)/12)) for i in range(12)]
            for vert in mesh.vertices:
                normal=vert.normal.normalized()
                rotation=normal.to_track_quat('Z','Y')
                start=vert.co+normal*.0015
                hits=0
                for direction in dirs:
                    hit=tree.ray_cast(start,rotation @ direction,.24)
                    if hit[0] is not None:
                        hits+=1
                factor=1-.62*hits/len(dirs)
                c=col.data[vert.index].color
                col.data[vert.index].color=(c[0]*factor,c[1]*factor,c[2]*factor,1)
        ob.select_set(False)
        ob.data.calc_loop_triangles()
        tri=len(ob.data.loop_triangles)
        budget=3000 if self.name.startswith('floor_') else 4000 if self.name.startswith(('wall_','door_')) else 10000 if self.name in LARGE else 6000
        COUNTS[self.name]={'triangles':tri,'budget':budget}
        print(f'BUDGET {self.name}: {tri} / {budget}',flush=True)
        assert tri<=budget,(self.name,tri,budget)
        ITEMS.append(ob)
        return ob


def turned(m,x,y,h,r=.045):
    m.lathe((x,y,0),[(0,r*.82),(.025,r),(.05,r),(.07,r*.63),(h*.32,r*.58),
                    (h*.43,r*.92),(h*.49,r),(h*.55,r*.74),(h-.06,r*.72),(h-.04,r),(h,r)],'dark_timber',16)


def tabletop(m,w,d,z,n=5):
    for i in range(n):
        x=-w/2+(i+.5)*w/n
        m.plank((x,0,z-.035),(w/n-.005,d,.07))
        for y in (-d/2+.055,d/2-.055):
            m.nail((x,y,z+.001))


def stone(m,c,s,mat='cut_stone',bevel=.014):
    m.box(c,s,mat,bevel,warp=.003)


def floors():
    # All four borders share a symmetric perimeter joint. Rotation never opens a gap.
    for name,n,mat in [('cobble',6,'cobble'),('stone',3,'cut_stone')]:
        m=Model('floor_'+name)
        m.box((0,0,-.052),(1,1,.06),'dirt',bevel=0)
        points={}
        for i in range(n+1):
            for j in range(n+1):
                points[i,j]=Vector((-.5+i/n+(R.uniform(-.026,.026) if 0<i<n else 0),
                                    -.5+j/n+(R.uniform(-.026,.026) if 0<j<n else 0)))
        for i in range(n):
            for j in range(n):
                if name=='stone':
                    stone(m,(-.5+(i+.5)/n,-.5+(j+.5)/n,-.021+R.uniform(-.003,.003)),
                          (1/n-.013,1/n-.013,.058),mat,.012)
                else:
                    corners=[points[i,j],points[i+1,j],points[i+1,j+1],points[i,j+1]]
                    ring=[]
                    for k,p in enumerate(corners):
                        ring.extend([p.lerp(corners[k-1],.20),p.lerp(corners[(k+1)%4],.20)])
                    center=sum(ring,Vector((0,0)))/8
                    z=R.uniform(.001,.013)
                    vs=[(*center.lerp(p,s),zz) for s,zz in ((.95,-.047),(.94,z-.016),(.73,z)) for p in ring]
                    fs=[tuple(reversed(range(8))),tuple(range(16,24))]
                    fs += [(j*8+k,j*8+(k+1)%8,(j+1)*8+(k+1)%8,(j+1)*8+k) for j in range(2) for k in range(8)]
                    m.add(vs,fs,mat)
        m.finish()
    m=Model('floor_wood')
    m.box((0,0,-.05),(1,1,.04),'dark_timber',bevel=0)
    # End-grain perimeter: the same border joins regardless of tile rotation.
    for y in (-.4675,.4675):
        m.box((0,y,-.018),(1,.065,.036),'oak',.002)
    for x in (-.4675,.4675):
        m.box((x,0,-.018),(.065,.865,.036),'oak',.002)
    for i in range(6):
        for j in range(2):
            x=-.43+(i+.5)*.86/6
            y=-.215+j*.43
            m.plank((x,y,-.018),(.86/6-.006,.424,.036))
            for yy in (y-.175,y+.175):
                m.nail((x,yy,.002),r=.005)
    m.finish()
    m=Model('floor_dirt')
    n=24
    verts=[]
    for j in range(n+1):
        for i in range(n+1):
            x,y=i/n-.5,j/n-.5
            z=-.014+ .009*math.sin(TAU*i/n)**2*math.sin(TAU*j/n)**2
            verts.append((x,y,z))
    faces=[(j*(n+1)+i,j*(n+1)+i+1,(j+1)*(n+1)+i+1,(j+1)*(n+1)+i) for j in range(n) for i in range(n)]
    m.add(verts,faces,'dirt')
    for _ in range(28):
        x,y=R.uniform(-.43,.43),R.uniform(-.43,.43)
        stone(m,(x,y,-.008),(R.uniform(.013,.032),R.uniform(.014,.04),.012),'cobble',.004)
    ob=m.finish()
    # A whole dirt square spans exactly one repeat, so UV edges also tile.
    for loop in ob.data.loops:
        co=ob.data.vertices[loop.vertex_index].co
        ob.data.uv_layers.active.data[loop.index].uv=(co.x+.5,co.y+.5)


def walls():
    for name,rows,cols,mat in [('stone',6,3,'cut_stone'),('brick',10,4,'brick')]:
        m=Model('wall_'+name)
        m.box((0,0,.75),(1,.125,1.5),'dirt',bevel=0)
        for j in range(rows):
            # Running bond, clipped to exactly one grid cell.
            edges=sorted(set([-.5,.5]+[(-.5+(i+(j%2)*.5)/cols) for i in range(cols+1) if -.5<-.5+(i+(j%2)*.5)/cols<.5]))
            for a,b in zip(edges,edges[1:]):
                stone(m,((a+b)/2,0,(j+.5)*1.5/rows),
                      (b-a-.012,.18,1.5/rows-.014),mat,.011)
        m.finish()
    for kind in ('wood','plaster'):
        m=Model('wall_'+kind)
        if kind=='wood':
            for i in range(8):
                # Vertical planks are made in local Y then stood up.
                part=Model('_temporary')
                part.plank((0,0,0),(.113,1.4,.10),'dark_timber')
                # Transfer via the same mesh data path after standing the plank up.
                bm=part.bm
                bmesh.ops.transform(bm,matrix=Matrix.Translation((-.4375+i*.125,0,.75)) @ Matrix.Rotation(math.pi/2,4,'X'),verts=list(bm.verts))
                bm.verts.index_update()
                m.add([tuple(v.co) for v in bm.verts],[[v.index for v in f.verts] for f in bm.faces],'oak')
                bm.free()
        else:
            # Shallow displaced plaster faces, on both sides of the wall.
            m.box((0,0,.75),(.98,.12,1.48),'plaster',.014,warp=.003)
            for side in (-1,1):
                for i in range(5):
                    stone(m,(-.39+i*.19,side*.066,.13+R.uniform(-.02,.02)),(.18,.025,.16),'brick',.005)
        for z,h in ((.06,.12),(.78,.07),(1.45,.10)):
            m.box((0,0,z),(.82,.18,h),'dark_timber',.008)
        for x in (-.455,.455):
            m.box((x,0,.75),(.09,.18,1.5),'dark_timber',.009)
            for y in (-.094,.094):
                for z in (.08,.78,1.44):
                    m.nail((x,y,z),(0,1 if y>0 else -1,0),.011)
        m.finish()
    m=Model('door_frame')
    for x in (-.44,.44):
        for j in range(5):
            stone(m,(x,0,(j+.5)*.24),(.12,.18,.23),'cut_stone',.012)
        m.box((x,0,.035),(.12,.18,.07),'cut_stone')
    for i in range(5):
        stone(m,(-.4+i*.2,0,1.36),(.194,.18,.28),'cut_stone',.012)
    m.finish()
    m=Model('door_leaf',(-.37,0,0))
    for i in range(6):
        x=-.37+(i+.5)*.74/6
        m.box((x,0,.60),(.74/6-.005,.072,1.20),'oak',.004,warp=.001)
    for side in (-1,1):
        for z in (.19,.91):
            m.box((-.015,side*.043,z),(.69,.016,.055),'iron',.005)
            for x in (-.32,-.17,.12,.29):
                m.nail((x,side*.054,z),(0,side,0),.009)
        m.box((.235,side*.05,.55),(.075,.017,.16),'iron')
        m.ring((.235,side*.075,.57),.045,.009,rotation=Matrix.Rotation(math.pi/2,4,'X'),n=20)
    for z in (.19,.91):
        m.lathe((-.37,0,z-.05),[(0,.023),(.10,.023)],'iron',16)
    m.finish()


def barrel(m,c=(0,0,0),r=.33,h=.8,horizontal=False):
    transform=Matrix.Translation(c) @ (Matrix.Rotation(math.pi/2,4,'X') if horizontal else Matrix.Identity(4))
    # Each stave has curved outer and inner profiles, true open joints and a recessed head.
    for i in range(18):
        vs=[]
        for z in (0,h*.15,h*.35,h*.5,h*.65,h*.85,h):
            radius=r*(.79+.21*math.sin(math.pi*z/h))
            for rr,ang in ((radius,TAU*(i+.035)/18),(radius,TAU*(i+.965)/18),
                           (radius-.018,TAU*(i+.965)/18),(radius-.018,TAU*(i+.035)/18)):
                vs.append((rr*math.cos(ang),rr*math.sin(ang),z))
        fs=[(j*4+k,j*4+(k+1)%4,(j+1)*4+(k+1)%4,(j+1)*4+k) for j in range(6) for k in range(4)]
        fs += [(3,2,1,0),(24,25,26,27)]
        m.add(vs,fs,'oak',bevel=0 if horizontal else .0015,matrix=transform,segments=1)
    for z in (.10*h,.28*h,.72*h,.90*h):
        radius=r*(.79+.21*math.sin(math.pi*z/h))+.008
        # Flat, closed iron hoops, not wire rings.
        profile=[(z-.018,radius-.008),(z-.018,radius+.006),(z+.018,radius+.006),(z+.018,radius-.008),(z-.018,radius-.008)]
        vs=[]
        for zz,rr in profile:
            vs += [(rr*math.cos(TAU*i/36),rr*math.sin(TAU*i/36),zz) for i in range(36)]
        fs=[(j*36+i,j*36+(i+1)%36,(j+1)*36+(i+1)%36,(j+1)*36+i) for j in range(4) for i in range(36)]
        m.add(vs,fs,'iron',matrix=transform)
        for k in range(3 if horizontal else 6):
            a=TAU*k/(3 if horizontal else 6)+.14
            position=transform @ Vector(((radius+.007)*math.cos(a),(radius+.007)*math.sin(a),z))
            axis=transform.to_3x3() @ Vector((math.cos(a),math.sin(a),0))
            m.nail(position,axis,.007)
    for z in (.025,h-.025):
        # Inset head with modeled plank seams.
        radius=r*.755
        for j in range(5):
            lo=-radius+j*radius*2/5+.002
            hi=-radius+(j+1)*radius*2/5-.002
            poly=[]
            for x in np.linspace(lo,hi,5):
                poly.append((float(x),-math.sqrt(max(0,radius*radius-x*x)),z))
            for x in np.linspace(hi,lo,5):
                poly.append((float(x),math.sqrt(max(0,radius*radius-x*x)),z))
            m.add(poly,[tuple(range(len(poly)))],'dark_timber',matrix=transform)


def cloth(m,c,w,d,z,mat='cloth',tint=(1,1,1),drape=0,n=20):
    vs=[]
    for j in range(n+1):
        for i in range(n+1):
            x,y=(i/n-.5)*w,(j/n-.5)*d
            height=z+.008*math.sin(x*70+y*8)+.005*math.sin(y*49-x*12)
            # The blanket drops only beyond the mattress, never through its top.
            over=max(0,abs(x)-.33,-(c[1]+y)-.415)
            height-=drape*min(1,over/.03)**1.6
            vs.append((c[0]+x,c[1]+y,height))
    fs=[(j*(n+1)+i,j*(n+1)+i+1,(j+1)*(n+1)+i+1,(j+1)*(n+1)+i) for j in range(n) for i in range(n)]
    m.add(vs,fs,mat,tint)


def mug(m,x,y,z):
    m.lathe((x,y,z),[(0,.044),(.008,.047),(.09,.05),(.102,.049),(.102,.039),(.015,.035)],'oak',20)
    m.ring((x+.058,y,z+.057),.032,.008,'iron',Matrix.Rotation(math.pi/2,4,'X'),20)
    for zz in (.015,.085):
        m.ring((x,y,z+zz),.048,.004,n=24)


def furniture():
    m=Model('table')
    tabletop(m,.9,.62,.74)
    for x in (-.35,.35):
        for y in (-.22,.22):
            turned(m,x,y,.67)
        m.box((x,0,.24),(.055,.49,.06),'dark_timber')
    m.box((0,0,.24),(.72,.055,.055),'dark_timber')
    for y in (-.23,.23):
        m.box((0,y,.62),(.78,.04,.105),'dark_timber')
    mug(m,.18,.05,.742)
    m.lathe((-.18,-.02,.742),[(0,.09),(.005,.10),(.015,.10),(.019,.087),(.012,.06)],'iron',32)
    m.finish()
    m=Model('round_table')
    turned(m,0,0,.66,.09)
    # Circular tabletop clipped from individual planks.
    for i in range(7):
        lo=-.46+i*.92/7+.002
        hi=-.46+(i+1)*.92/7-.002
        poly=[]
        for x in np.linspace(lo,hi,8):
            poly.append((float(x),-math.sqrt(max(0,.46**2-x*x)),.66))
        for x in np.linspace(hi,lo,8):
            poly.append((float(x),math.sqrt(max(0,.46**2-x*x)),.66))
        k=len(poly)
        vs=poly+[(x,y,.74) for x,y,z in poly]
        fs=[tuple(reversed(range(k))),tuple(range(k,k*2))]+[(j,(j+1)%k,(j+1)%k+k,j+k) for j in range(k)]
        m.add(vs,fs,'oak',bevel=.003)
    for a in (0,TAU/3,2*TAU/3):
        m.beam((0,0,.16),(.30*math.cos(a),.30*math.sin(a),.04),.036)
    m.finish()
    m=Model('chair')
    tabletop(m,.42,.42,.44,4)
    for x in (-.15,.15):
        for y in (-.15,.15):
            turned(m,x,y,.38,.027)
        m.box((x,.18,.65),(.042,.045,.50),'dark_timber')
    for x in (-.12,0,.12):
        m.box((x,.18,.69),(.072,.025,.32),'oak',.005)
    m.box((0,.18,.88),(.42,.055,.06),'dark_timber')
    for y in (-.15,.15):
        m.beam((-.15,y,.16),(.15,y,.16),.013)
    m.finish()
    m=Model('stool')
    m.lathe((0,0,.38),[(0,.19),(.008,.20),(.06,.20),(.07,.185)],'oak',40)
    for a in (0,TAU/3,2*TAU/3):
        x,y=.12*math.cos(a),.12*math.sin(a)
        turned(m,x,y,.38,.025)
    m.ring((0,0,.14),.12,.012,'dark_timber',n=30)
    m.finish()
    m=Model('bench')
    tabletop(m,.92,.3,.40,6)
    for x in (-.34,.34):
        for y in (-.09,.09):
            turned(m,x,y,.32,.033)
    m.box((0,0,.17),(.74,.048,.065),'dark_timber')
    m.finish()
    m=Model('bed')
    for x in (-.34,.34):
        for y in (-.43,.43):
            turned(m,x,y,.48 if y>.0 else .32,.035)
        m.box((x,0,.22),(.07,.96,.13),'dark_timber')
    for i in range(7):
        m.box((0,-.4+i*.13,.275),(.69,.10,.025),'oak')
    m.box((0,0,.325),(.68,.86,.10),'cloth',.022)
    m.box((0,.47,.34),(.70,.05,.25),'oak',.014)
    m.box((0,.29,.413),(.44,.20,.08),'cloth',.018,warp=.007)
    cloth(m,(0,-.16),.72,.58,.403,tint=(.38,.085,.065),drape=.09)
    m.finish()


def storage():
    m=Model('barrel')
    barrel(m)
    m.finish()
    m=Model('crate')
    for side in (-1,1):
        for i in range(5):
            m.box((-.264+i*.132,side*.321,.33),(.126,.026,.64),'oak',.003,warp=.001)
            m.box((side*.321,-.264+i*.132,.33),(.026,.126,.64),'oak',.003)
        for z in (.04,.62):
            m.box((0,side*.346,z),(.70,.035,.065),'dark_timber')
        m.beam((-.29,side*.349,.09),(.29,side*.349,.57),.027,'dark_timber',4)
        for x in (-.29,.29):
            m.box((x,side*.343,.33),(.055,.04,.64),'dark_timber')
            for z in (.045,.62):
                m.nail((x,side*.37,z),(0,side,0))
    tabletop(m,.66,.66,.665,5)
    m.finish()
    m=Model('chest')
    m.box((0,0,.18),(.74,.48,.36),'dark_timber',.012)
    for side in (-1,1):
        for i in range(6):
            m.box((-.307+i*.123,side*.244,.18),(.118,.02,.32),'oak',.003)
    # Coopered, curved lid, full end caps and flat iron straps following its arc.
    for j in range(14):
        a,b=j*math.pi/14,(j+1)*math.pi/14-.006
        vs=[(x,.24*math.cos(t),.35+.18*math.sin(t)) for x in (-.37,.37) for t in (a,b)]
        m.add(vs,[(0,2,3,1)],'oak')
    for x in (-.37,.37):
        vs=[(x,0,.35)]+[(x,.24*math.cos(j*math.pi/20),.35+.18*math.sin(j*math.pi/20)) for j in range(21)]
        m.add(vs,[tuple(range(len(vs)))],'dark_timber')
    for x in (-.25,.25):
        for y in (-.259,.259):
            m.box((x,y,.18),(.045,.016,.35),'iron')
            for z in (.06,.27):
                m.nail((x,y+math.copysign(.012,y),z),(0,math.copysign(1,y),0))
        vs=[(xx,.247*math.cos(j*math.pi/20),.35+.188*math.sin(j*math.pi/20)) for xx in (x-.023,x+.023) for j in range(21)]
        m.add(vs,[(j,j+1,22+j,21+j) for j in range(20)],'iron')
    m.box((0,-.273,.30),(.085,.02,.13),'iron')
    m.ring((0,-.292,.27),.026,.007,rotation=Matrix.Rotation(math.pi/2,4,'X'),n=20)
    m.finish()
    m=Model('bookshelf')
    for x in (-.45,.45):
        m.box((x,.3,.60),(.06,.28,1.2),'dark_timber')
        for z in (.08,1.14):
            m.box((x,.14,z),(.065,.03,.06),'iron')
            m.nail((x,.12,z),(0,-1,0))
    for i in range(6):
        m.box((-.375+i*.15,.435,.60),(.144,.025,1.16),'oak',.003)
    for z in (.04,.42,.80,1.16):
        m.box((0,.30,z),(.90,.28,.05),'oak')
    for z in (.09,.47,.85):
        x=-.36
        for j in range(9):
            w=R.uniform(.047,.08)
            h=R.uniform(.21,.28)
            tint=R.choice([(.3,.13,.09),(.17,.23,.17),(.17,.18,.24),(.42,.25,.09)])
            m.box((x,.28,z+h/2),(w,.17,h),'cloth',.003,tint)
            for zz in (z+.035,z+h-.035):
                m.box((x,.190,zz),(w*.8,.007,.008),'cloth',.001,(.7,.5,.2))
            x+=w+.012
    for z in (.01,1.21):
        m.box((0,.30,z),(.97,.33,.05),'dark_timber')
    m.finish()
    m=Model('bar_counter')
    m.box((0,0,.35),(.90,.51,.70),'dark_timber')
    for i in range(9):
        m.box((-.4+i*.10,-.268,.36),(.094,.035,.61),'oak',.004)
    for z in (.055,.65):
        m.box((0,-.294,z),(.93,.045,.08),'dark_timber')
    for x in (-.42,0,.42):
        m.box((x,-.30,.35),(.055,.035,.55),'dark_timber')
    tabletop(m,.98,.62,.78,7)
    m.beam((-.43,-.40,.17),(.43,-.40,.17),.018,'iron',16)
    for x in (-.35,.35):
        m.beam((x,-.26,.12),(x,-.4,.17),.014,'iron')
    mug(m,-.25,-.05,.782)
    mug(m,.10,.10,.782)
    m.finish()
    m=Model('keg_rack')
    for x in (-.42,.42):
        for y in (-.18,.18):
            m.box((x,y,.43),(.07,.07,.86),'dark_timber')
    for z in (.05,.51):
        for y in (-.18,.18):
            m.box((0,y,z),(.77,.07,.07),'dark_timber')
    for x,z in ((-.23,.31),(.23,.31),(0,.75)):
        barrel(m,(x,.20,z),.19,.4,True)
        m.beam((x,-.22,z-.055),(x,-.29,z-.055),.016,'iron')
        m.beam((x-.028,-.265,z-.025),(x+.028,-.265,z-.025),.009,'iron')
    m.finish()


def flame(m,c,s=1):
    for k in range(3):
        x,y,z=c
        x+=(k-1)*.035*s
        height=(.24,.34,.21)[k]*s
        width=(.053,.041,.046)[k]*s
        profile=[(0,.55),(.16,1),(.38,.77),(.63,.47),(.83,.23),(1,.005)]
        vs=[]
        for j,(t,r) in enumerate(profile):
            lean=.025*s*math.sin(t*3+k)+(.035*s if k%2 else -.05*s)*t*t
            for i in range(12):
                a=TAU*i/12
                vs.append((x+lean+width*r*math.cos(a),y+.015*s*math.sin(t*4+k)+width*r*math.sin(a),z+t*height))
        fs=[(j*12+i,j*12+(i+1)%12,(j+1)*12+(i+1)%12,(j+1)*12+i) for j in range(5) for i in range(12)]
        fs+=[tuple(reversed(range(12))),tuple(range(60,72))]
        m.add(vs,fs,'flame' if k!=1 else 'heart')


def fire_pair(name,build,fire_positions):
    m=Model(name)
    build(m)
    m.finish()
    g=Model(name+'_glow')
    for c,s in fire_positions:
        flame(g,c,s)
    g.finish(ao=False)


def lights():
    def fireplace(m):
        m.box((0,.25,.035),(.98,.52,.07),'cut_stone')
        m.box((0,.43,.40),(.47,.035,.70),'dark_timber',tint=(.2,.2,.2))
        for x in (-.34,.34):
            for j in range(4):
                stone(m,(x,.27,.10+j*.18),(.22,.38,.17))
        # Voussoirs form a shallow arch around the firebox.
        for i in range(9):
            a=i*math.pi/9
            b=(i+1)*math.pi/9-.018
            vs=[(r*math.cos(t),y,.56+r*.62*math.sin(t)) for y in (.065,.46) for r,t in ((.24,a),(.24,b),(.43,b),(.43,a))]
            m.add(vs,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],'cut_stone',bevel=.007)
        m.box((0,.25,.82),(.98,.46,.14),'cut_stone',.018)
        for j in range(3):
            for i in range(3):
                stone(m,(-.20+i*.20,.32,.98+j*.18),(.194,.27,.17))
        for x in (-.11,.11):
            m.beam((x-.14,.18,.10),(x+.14,.30,.15),.036,'dark_timber')
        for i in range(5):
            m.beam((-.20+i*.10,.08,.08),(-.20+i*.10,.39,.08),.012,'iron')
    fire_pair('fireplace',fireplace,[((0,.22,.12),1.2)])
    def sconce(m):
        m.box((0,.47,.72),(.14,.04,.22),'iron',.018)
        for z in (.65,.79):
            m.nail((0,.443,z),(0,-1,0),.012)
        m.beam((0,.44,.68),(0,.32,.82),.022,'iron')
        m.beam((0,.32,.68),(0,.32,1.04),.034)
        m.lathe((0,.32,.98),[(0,.05),(.04,.065),(.08,.06)],'iron',24)
        for z in (1,1.03):
            m.ring((0,.32,z),.061,.005,'iron',n=24)
    fire_pair('torch_sconce',sconce,[((0,.32,1.02),.8)])
    def standing(m):
        m.lathe((0,0,0),[(0,.14),(.025,.15),(.055,.13),(.07,.06)],'iron',32)
        turned(m,0,0,1.15,.043)
        m.lathe((0,0,1.12),[(0,.065),(.02,.068),(.14,.10),(.16,.10),(.16,.083),(.03,.049)],'iron',28)
        for a in np.linspace(0,TAU,6,endpoint=False):
            m.beam((.07*math.cos(a),.07*math.sin(a),1.18),(.105*math.cos(a),.105*math.sin(a),1.31),.008,'iron',8)
    fire_pair('standing_torch',standing,[((0,0,1.28),1)])
    def brazier(m):
        for a in (0,TAU/3,2*TAU/3):
            m.beam((.22*math.cos(a),.22*math.sin(a),.015),(.14*math.cos(a),.14*math.sin(a),.52),.021,'iron')
        m.lathe((0,0,.46),[(0,.15),(.04,.17),(.10,.23),(.18,.26),(.20,.26),(.20,.24),(.12,.215),(.045,.145)],'iron',36)
        m.ring((0,0,.65),.255,.012,n=36)
        for i in range(10):
            a=i*TAU/10
            m.beam((.245*math.cos(a),.245*math.sin(a),.64),(.255*math.cos(a),.255*math.sin(a),.74),.008,'iron',8)
        for i in range(12):
            a=i*2.4
            stone(m,(.12*math.cos(a),.12*math.sin(a),.60),(.065,.045,.05),'dark_timber',.009)
    fire_pair('brazier',brazier,[((0,0,.62),1.05)])
    def candleholder(m):
        m.lathe((0,0,0),[(0,.15),(.018,.16),(.04,.13),(.06,.08),(.10,.04),(.70,.025),(.76,.05)],'iron',28)
        for side in (-1,1):
            points=[(0,0,.55),(side*.07,0,.58),(side*.16,0,.62),(side*.23,0,.70),(side*.24,0,.80)]
            for a,b in zip(points,points[1:]):
                m.beam(a,b,.015,'iron')
        for x,z in ((-.24,.8),(0,.82),(.24,.8)):
            m.lathe((x,0,z-.015),[(0,.05),(.012,.055),(.025,.05)],'iron',24)
            m.lathe((x,0,z),[(0,.026),(.11,.027),(.14,.021)],'cloth',20,tint=(1.2,1.15,.9),wobble=.08)
            for a in (0,2,4):
                m.beam((x+.024*math.cos(a),.024*math.sin(a),z+.07),(x+.025*math.cos(a),.025*math.sin(a),z+.13),.005,'cloth',8)
    fire_pair('candelabra',candleholder,[((x,0,z),.27) for x,z in ((-.24,.94),(0,.96),(.24,.94))])
    def camp(m):
        for i in range(11):
            a=TAU*i/11
            stone(m,(.34*math.cos(a),.34*math.sin(a),.04),(.12,.11,.095),'cobble',.025)
        for a in (0,math.pi/3,2*math.pi/3):
            m.beam((-.29*math.cos(a),-.29*math.sin(a),.07),(.29*math.cos(a),.29*math.sin(a),.12),.046,'dark_timber')
    fire_pair('campfire',camp,[((0,0,.10),1.4)])


def textiles():
    m=Model('rug')
    cloth(m,(0,0),.92,.92,.014,tint=(.32,.065,.055),n=28)
    # Woven border and diamond motif, follow the same folded height field.
    for side in (-1,1):
        for i in range(36):
            x=-.43+i*.86/35
            z=.014+.008*math.sin(x*70+side*.39*8)+.005*math.sin(side*.39*49-x*12)
            m.add([(x-.011,side*.39-.012,z+.003),(x+.011,side*.39-.012,z+.003),
                   (x+.011,side*.39+.012,z+.003),(x-.011,side*.39+.012,z+.003)],
                  [(0,1,2,3)],'cloth',(.82,.53,.18))
        for i in range(32):
            x=-.43+i*.86/31
            m.beam((x,side*.456,.015),(x+R.uniform(-.005,.005),side*.49,.009),.0018,'cloth',6)
    for side in (-1,1):
        m.box((side*.39,0,.022),(.025,.76,.003),'cloth',.001,tint=(.82,.53,.18))
    for a in range(4):
        t=a*math.pi/2
        p=(.22*math.cos(t),.22*math.sin(t),.028)
        q=(.22*math.cos(t+math.pi/2),.22*math.sin(t+math.pi/2),.028)
        m.beam(p,q,.009,'cloth',6)
    m.finish()
    m=Model('sacks')
    for x,y,r,h in ((-.18,.08,.21,.40),(.20,.05,.19,.34),(.03,-.24,.18,.30)):
        profile=[(0,.5*r),(.025,.85*r),(h*.25,r),(h*.55,r*.94),(h*.8,r*.64),
                 (h*.88,r*.23),(h*.94,r*.17),(h,r*.34),(h-.012,r*.25),(h*.90,r*.12)]
        m.lathe((x,y,0),profile,'cloth',36,wobble=.055)
        for z in (h*.88,h*.91):
            m.ring((x,y,z),r*.24,.005,'dark_timber',n=24)
        # Gathered seam and folds are geometry, not painted lines.
        for i in range(8):
            a=i*TAU/8
            m.beam((x+r*.6*math.cos(a),y+r*.6*math.sin(a),h*.75),
                   (x+r*.21*math.cos(a+.13),y+r*.21*math.sin(a+.13),h*.91),.003,'cloth',6)
    m.finish()


def validate_export():
    names={ob.name for ob in ITEMS}
    assert set(EXPECTED)<=names, set(EXPECTED)-names
    assert len(EXPECTED)==len(set(EXPECTED))
    for ob in ITEMS:
        assert ob.parent is None and ob.type=='MESH'
        assert tuple(ob.scale)==(1,1,1)
        expected=Vector((-.37,0,0)) if ob.name=='door_leaf' else Vector((0,0,0))
        assert (ob.location-expected).length<1e-6
        assert ob.data.uv_layers and all(p.area>1e-12 for p in ob.data.polygons),(ob.name,'bad geometry')
        bounds=np.array([tuple(ob.matrix_world @ Vector(c)) for c in ob.bound_box])
        if ob.name.startswith('floor_'):
            assert np.allclose(bounds[:,:2].min(0),[-.5,-.5],atol=.0001)
            assert np.allclose(bounds[:,:2].max(0),[.5,.5],atol=.0001)
        if ob.name.startswith('wall_') or ob.name=='door_frame':
            assert np.max(np.abs(bounds[:,0]))<=.5001,(ob.name,bounds.tolist())
            assert bounds[:,2].min()>=-.0001 and bounds[:,2].max()<=1.5001,(ob.name,bounds.tolist())
        # floors, walls and doors are painted by js/vtt/codetex.js; built here still so the props' random shapes stay put
        ob.select_set(not ob.name.startswith(('floor_','wall_','door_')))
    names={n for n in names if not n.startswith(('floor_','wall_','door_'))}
    path=HERE/'bg3_set.glb'
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,
        export_yup=True,export_image_format='WEBP',export_image_quality=86,
        export_texcoords=True,export_normals=True,export_tangents=True,
        export_vertex_color='NAME',export_vertex_color_name='Col',export_materials='EXPORT',
        export_cameras=False,export_lights=False,export_extras=True)
    size=path.stat().st_size
    print(f'GLB SIZE {size:,} bytes ({size/1e6:.2f} MB)',flush=True)
    assert size<=20_000_000, size
    # Inspect the delivered bytes, not just the scene used to generate them.
    raw=path.read_bytes()
    length,kind=struct.unpack_from('<II',raw,12)
    assert kind==0x4e4f534a
    doc=json.loads(raw[20:20+length])
    roots=[doc['nodes'][i] for i in doc['scenes'][doc.get('scene',0)]['nodes']]
    assert {n['name'] for n in roots}==names
    assert all('mesh' in n and not n.get('children') for n in roots)
    assert all(im.get('mimeType')=='image/webp' and 'bufferView' in im for im in doc['images'])
    assert all('normalTexture' in mat and 'metallicRoughnessTexture' in mat['pbrMetallicRoughness']
               for mat in doc['materials'] if not mat['name'].startswith(('MAT_flame','MAT_heart')))
    for mesh in doc['meshes']:
        assert all('TEXCOORD_0' in p['attributes'] for p in mesh['primitives'])
    report={'result':'PASS','unit':'one grid square (5 ft)','axes':'Blender Z up, front -Y; standard GLB Y up, front +Z',
            'file_bytes':size,'objects':COUNTS,'textures':len(doc['images']),
            'texture_resolution':1024,'glb_roots':len(roots),'materials':len(doc['materials']),
            'ao':'12 hemisphere BVH rays per vertex, plus packed ORM cavity channel'}
    (HERE/'bg3_validation.json').write_text(json.dumps(report,indent=2)+'\n')
    for ob in ITEMS:
        ob.select_set(False)


def previews():
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=24
    scene.cycles.use_denoising=True
    scene.render.resolution_x=600
    scene.render.resolution_y=600
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.065,.075,.095,1)
    scene.world.node_tree.nodes['Background'].inputs[1].default_value=.35
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.075))
    ground=bpy.context.object
    ground.name='PREVIEW_ground'
    mat=bpy.data.materials.new('PREVIEW_charcoal')
    mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.027,.023,.019,1)
    mat.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.86
    ground.data.materials.append(mat)
    def area(name,at,power,color,size):
        data=bpy.data.lights.new(name,'AREA')
        data.energy=power
        data.color=color
        data.shape='DISK'
        data.size=size
        ob=bpy.data.objects.new(name,data)
        scene.collection.objects.link(ob)
        ob.location=at
        ob.rotation_euler=(Vector((0,0,.5))-ob.location).to_track_quat('-Z','Y').to_euler()
        return ob
    area('PREVIEW_warm_torch',(-1.5,-2.2,2.5),180,(1,.59,.30),1.2)
    area('PREVIEW_soft_fill',(1.7,-.6,1.5),65,(.58,.69,1),2)
    area('PREVIEW_rim',(.4,1.6,2),160,(1,.72,.43),1)
    data=bpy.data.cameras.new('PREVIEW_camera')
    cam=bpy.data.objects.new('PREVIEW_camera',data)
    scene.collection.objects.link(cam)
    scene.camera=cam
    cam.data.type='ORTHO'
    for ob in ITEMS:
        ob.hide_render=True
    for ob in ITEMS:
        if ob.name.endswith('_glow'):
            continue
        visible=[ob]+[o for o in ITEMS if o.name==ob.name+'_glow']
        for o in visible:
            o.hide_render=False
        corners=[o.matrix_world @ Vector(c) for o in visible for c in o.bound_box]
        low=Vector(tuple(min(c[i] for c in corners) for i in range(3)))
        high=Vector(tuple(max(c[i] for c in corners) for i in range(3)))
        ground.location.z=low.z-.003 if ob.name.startswith('floor_') else -.003
        target=(low+high)/2
        floor=ob.name.startswith('floor_') or ob.name=='rug'
        cam.location=target+Vector((1.5,-2.2,2.6 if floor else 1.5))
        cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
        cam.data.ortho_scale=max(high.x-low.x,high.y-low.y,high.z-low.z)*1.55+.1
        scene.render.filepath=str(PREV/(ob.name+'.png'))
        print('PREVIEW '+ob.name,flush=True)
        bpy.ops.render.render(write_still=True)
        # Both sides of walls and open hinge are proportion-critical.
        if ob.name.startswith('wall_') or ob.name=='door_leaf':
            cam.location=target+Vector((-1.5,2.2,1.2))
            cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
            scene.render.filepath=str(PREV/(ob.name+'_back.png'))
            bpy.ops.render.render(write_still=True)
        for o in visible:
            o.hide_render=True


def main():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    materials()
    floors()
    walls()
    furniture()
    storage()
    lights()
    textiles()
    validate_export()
    previews()
    print('COMPLETE: art/bg3_set.glb, bg3_previews/, bg3_validation.json',flush=True)


if __name__=='__main__':
    main()
