"""Create a disposable, textured cube for the Blender/GLB toolchain check."""

from pathlib import Path
from struct import unpack
import sys

import bpy


output = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
assert output.is_dir() and output.parent.name.startswith(".preflight-")
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_cube_add(size=2)
cube = bpy.context.object

# Make a tiny lossless texture and test the PNG reader as well as the writer.
png = output.parent / "sample.png"
image = bpy.data.images.new("probe", width=4, height=4)
image.pixels[:] = [0.0, 1.0, 0.0, 1.0] * 16
image.filepath_raw = str(png)
image.file_format = "PNG"
image.save()
texture = bpy.data.images.load(str(png), check_existing=False)
assert tuple(texture.size) == (4, 4) and texture.pixels[1] > 0.99
material = bpy.data.materials.new("ProbeMaterial")
if bpy.app.version < (5, 0, 0):
    material.use_nodes = True
nodes = material.node_tree.nodes
color = nodes.new("ShaderNodeTexImage")
color.image = texture
shader = next(node for node in nodes if node.type == "BSDF_PRINCIPLED")
material.node_tree.links.new(color.outputs["Color"], shader.inputs["Base Color"])
cube.data.materials.append(material)

source = output.parent / "sample.blend"
assert bpy.ops.wm.save_as_mainfile(filepath=str(source)) == {"FINISHED"}
assert source.stat().st_size > 0
model = output / "sample.glb"
assert bpy.ops.export_scene.gltf(filepath=str(model), export_format="GLB") == {"FINISHED"}
data = model.read_bytes()
assert unpack("<4sII", data[:12]) == (b"glTF", 2, len(data))
assert b"image/png" in data
bpy.ops.wm.read_factory_settings(use_empty=True)
assert bpy.ops.import_scene.gltf(filepath=str(model)) == {"FINISHED"}
meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
assert len(meshes) == 1 and len(meshes[0].data.materials) == 1
assert all(abs(axis - 2) < 0.0001 for axis in meshes[0].dimensions)
meshes[0].data.calc_loop_triangles()
assert len(meshes[0].data.loop_triangles) == 12
print("PASS Blender", bpy.app.version_string, "PNG, blend, GLB", len(data), "bytes")
