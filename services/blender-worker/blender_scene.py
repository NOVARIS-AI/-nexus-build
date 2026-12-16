"""Safe declarative scene renderer. No user-supplied Python is executed."""
import bpy, json, math, sys
from mathutils import Vector
from pathlib import Path

def add_part(part):
    shape = part.get("shape")
    pos = part.get("position", [0, 0, 0])
    scale = part.get("scale", [1, 1, 1])
    rot = part.get("rotation", [0, 0, 0])
    color = part.get("color", "#808080").lstrip("#")
    if shape == "box":
        bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    elif shape == "sphere":
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=.5, location=pos)
    elif shape == "cylinder":
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=.5, depth=1, location=pos)
    elif shape == "cone":
        bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=.5, depth=1, location=pos)
    elif shape == "torus":
        bpy.ops.mesh.primitive_torus_add(major_segments=48, minor_segments=12, location=pos)
    elif shape == "gem":
        # Octagonal brilliant cut: table, crown facets, girdle and pointed pavilion.
        ring = 8
        verts = [(0, 0, .34)]
        verts += [(0.19 * math.cos(2*math.pi*i/ring), 0.19 * math.sin(2*math.pi*i/ring), .34) for i in range(ring)]
        verts += [(0.48 * math.cos(2*math.pi*i/ring), 0.48 * math.sin(2*math.pi*i/ring), .10) for i in range(ring)]
        verts += [(0.44 * math.cos(2*math.pi*i/ring), 0.44 * math.sin(2*math.pi*i/ring), .015) for i in range(ring)]
        verts += [(0, 0, -.42)]
        faces = [tuple(range(1, ring+1))]
        for i in range(ring):
            j = (i+1) % ring
            faces.append((1+i, 1+ring+i, 1+ring+j, 1+j))
        for i in range(ring):
            j = (i+1) % ring
            faces.append((1+ring+i, 1+2*ring+i, 1+2*ring+j, 1+ring+j))
        tip = len(verts)-1
        for i in range(ring):
            j = (i+1) % ring
            faces.append((1+2*ring+i, tip, 1+2*ring+j))
        mesh = bpy.data.meshes.new("Octagonal brilliant-cut gemstone mesh")
        mesh.from_pydata(verts, [], faces)
        mesh.update()
        obj = bpy.data.objects.new("Octagonal brilliant-cut gemstone", mesh)
        bpy.context.collection.objects.link(obj)
        obj.location = pos
    elif shape == "text":
        bpy.ops.object.text_add(location=pos)
        text_obj = bpy.context.object
        text_obj.data.body = str(part.get("text", "N"))[:16]
        text_obj.data.align_x = "CENTER"
        text_obj.data.align_y = "CENTER"
        text_obj.data.extrude = .035
        text_obj.data.bevel_depth = .006
        bpy.ops.object.convert(target="MESH")
    else:
        raise ValueError("Unsupported primitive: " + str(shape))
    obj = bpy.context.object
    obj.name = str(part.get("name", "Part"))[:80]
    obj.scale = [max(.015, min(8, float(v))) for v in scale]
    obj.rotation_euler = [float(v) for v in rot]
    rgb = tuple(int(color[i:i+2], 16) / 255 for i in (0, 2, 4))
    mat = bpy.data.materials.new(obj.name + " · material")
    mat.diffuse_color = (*rgb, 1)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1)
    bsdf.inputs["Metallic"].default_value = float(part.get("metallic", .0))
    bsdf.inputs["Roughness"].default_value = float(part.get("roughness", .55))
    obj.data.materials.append(mat)
    if shape == "gem":
        # Slightly varied red facet tones make the cut readable in the studio render.
        for hex_color in ("#F45B78", "#D92D55", "#A9163A", "#7E102E"):
            rgb_facet = tuple(int(hex_color[i:i+2], 16) / 255 for i in (1, 3, 5))
            facet = bpy.data.materials.new("Ruby facet " + hex_color)
            facet.diffuse_color = (*rgb_facet, 1)
            facet.use_nodes = True
            facet_bsdf = facet.node_tree.nodes.get("Principled BSDF")
            facet_bsdf.inputs["Base Color"].default_value = (*rgb_facet, 1)
            facet_bsdf.inputs["Metallic"].default_value = 0.0
            facet_bsdf.inputs["Roughness"].default_value = .19
            obj.data.materials.append(facet)
        for index, polygon in enumerate(obj.data.polygons):
            polygon.material_index = 1 + (index % 4)
    bevel = obj.modifiers.new("Production edge bevel", "BEVEL")
    bevel.width = min(.025, max(.001, min(obj.scale) * .15))
    bevel.segments = 3
    obj.modifiers.new("Weighted corner normals", "WEIGHTED_NORMAL")
    return obj

def main():
    args = sys.argv[sys.argv.index("--") + 1:]
    plan = json.loads(Path(args[0]).read_text())
    out = Path(args[1]); out.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete(use_global=False)
    parts = plan.get("parts", [])
    if not 3 <= len(parts) <= 30: raise ValueError("A production scene must contain 3–30 parts")
    for part in parts: add_part(part)
    # Studio lighting and a neutral product-render setup.
    bpy.ops.object.camera_add(location=(5.4, -7.2, 5.1))
    camera = bpy.context.object
    direction = Vector((0, 0, .7)) - camera.location
    camera.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    camera.data.lens = 55
    scene = bpy.context.scene; scene.camera = camera
    for name, location, energy, size in [
        ("Key softbox", (4, -4, 6), 950, 4),
        ("Fill softbox", (-4, -2, 3), 500, 5),
        ("Rim light", (1, 4, 5), 1100, 3)]:
        bpy.ops.object.light_add(type="AREA", location=location)
        light = bpy.context.object; light.name = name
        light.data.energy = energy; light.data.shape = "DISK"; light.data.size = size
        light.rotation_euler = (Vector((0, 0, .5)) - light.location).to_track_quat("-Z", "Y").to_euler()
    try:
        scene.render.engine = "BLENDER_EEVEE_NEXT"
    except (TypeError, ValueError):
        scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 1024; scene.render.resolution_y = 1024
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(out / "preview.png")
    scene.world.color = (.055, .055, .055)
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "asset.blend"))
    bpy.ops.export_scene.gltf(filepath=str(out / "asset.glb"), export_format="GLB")
    bpy.ops.wm.obj_export(filepath=str(out / "asset.obj"), export_selected_objects=False)
    bpy.ops.render.render(write_still=True)

if __name__ == "__main__": main()
