"""Golden Hour Diorama review lighting and render settings (AGENTS.md section 6.1).

Plan values: sun #FFD27A at about 20 degrees elevation; sky dome #8FB8DE (zenith)
to #F4D9B0 (horizon); hemisphere fill #8FB8DE over #6E9F45; bounce #F4D9B0.
Tone mapping: Khronos PBR Neutral (three.js NeutralToneMapping), which keeps
palette mid-tones at their hex values. Spike V1 picks AgX or Neutral for the game.
"""
import math

import bpy
from mathutils import Vector

from .palette import Palette


def reset() -> None:
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.cameras, bpy.data.lights,
                  bpy.data.images, bpy.data.armatures, bpy.data.curves):
        for item in list(block):
            block.remove(item)


def render_settings(width: int = 1920, height: int = 1080, samples: int = 64) -> bpy.types.Scene:
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x = width
    sc.render.resolution_y = height
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = False
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.image_settings.color_depth = "8"
    sc.render.image_settings.compression = 90
    sc.eevee.taa_render_samples = samples
    sc.eevee.use_raytracing = True
    sc.eevee.use_shadows = True
    sc.eevee.shadow_ray_count = 2
    sc.eevee.shadow_step_count = 8
    sc.eevee.use_fast_gi = True
    sc.view_settings.view_transform = "Khronos PBR Neutral"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = 0.0
    sc.view_settings.gamma = 1.0
    sc.display_settings.display_device = "sRGB"
    return sc


def golden_hour_world(pal: Palette, strength: float = 0.75, backdrop: bool = True) -> bpy.types.World:
    """Sky dome lighting; camera rays see a screen-space gradient of the same two colours."""
    world = bpy.data.worlds.get("W_GoldenHour") or bpy.data.worlds.new("W_GoldenHour")
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")

    coord = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(coord.outputs["Generated"], sep.inputs["Vector"])
    dome = nt.nodes.new("ShaderNodeValToRGB")
    cr = dome.color_ramp
    cr.elements[0].position = 0.0
    cr.elements[0].color = tuple(c * 0.55 for c in pal["plan.grass"][:3]) + (1.0,)
    cr.elements[1].position = 1.0
    cr.elements[1].color = pal["plan.skyTop"]
    e = cr.elements.new(0.47)
    e.color = tuple(c * 0.8 for c in pal["plan.grass"][:3]) + (1.0,)
    e = cr.elements.new(0.5)
    e.color = pal["plan.skyHorizon"]
    e = cr.elements.new(0.62)
    e.color = pal["plan.skyTop"]
    to01 = nt.nodes.new("ShaderNodeMapRange")
    to01.inputs["From Min"].default_value = -1.0
    to01.inputs["From Max"].default_value = 1.0
    nt.links.new(sep.outputs["Z"], to01.inputs["Value"])
    nt.links.new(to01.outputs["Result"], dome.inputs["Fac"])
    light_bg = nt.nodes.new("ShaderNodeBackground")
    light_bg.inputs["Strength"].default_value = strength
    nt.links.new(dome.outputs["Color"], light_bg.inputs["Color"])

    if not backdrop:
        nt.links.new(light_bg.outputs["Background"], out.inputs["Surface"])
        return _assign(world)

    win = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(coord.outputs["Window"], win.inputs["Vector"])
    screen = nt.nodes.new("ShaderNodeValToRGB")
    sr = screen.color_ramp
    sr.elements[0].position = 0.0
    sr.elements[0].color = pal["plan.skyHorizon"]
    sr.elements[1].position = 1.0
    sr.elements[1].color = pal["plan.skyTop"]
    nt.links.new(win.outputs["Y"], screen.inputs["Fac"])
    cam_bg = nt.nodes.new("ShaderNodeBackground")
    cam_bg.inputs["Strength"].default_value = 1.0
    nt.links.new(screen.outputs["Color"], cam_bg.inputs["Color"])
    path = nt.nodes.new("ShaderNodeLightPath")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(path.outputs["Is Camera Ray"], mix.inputs["Fac"])
    nt.links.new(light_bg.outputs["Background"], mix.inputs[1])
    nt.links.new(cam_bg.outputs["Background"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    return _assign(world)


def _assign(world: bpy.types.World) -> bpy.types.World:
    bpy.context.scene.world = world
    return world


def sun(pal: Palette, azimuth_deg: float, elevation_deg: float, strength: float = 3.0,
        angle_deg: float = 1.5, name: str = "LGT_Sun") -> bpy.types.Object:
    """Sun shining from the compass ``azimuth_deg`` (0 = from +Y/north, 90 = from +X/east)."""
    data = bpy.data.lights.new(name, "SUN")
    data.color = pal["plan.sun"][:3]
    data.energy = strength
    data.angle = math.radians(angle_deg)
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    az, el = math.radians(azimuth_deg), math.radians(elevation_deg)
    toward_sun = Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))
    obj.rotation_euler = (-toward_sun).to_track_quat("-Z", "Y").to_euler()
    return obj


def area_light(name: str, color: tuple, energy: float, location, target, size: float = 2.0) -> bpy.types.Object:
    data = bpy.data.lights.new(name, "AREA")
    data.color = color[:3]
    data.energy = energy
    data.size = size
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = (Vector(target) - Vector(location)).to_track_quat("-Z", "Y").to_euler()
    return obj


def camera(name: str, location, target, lens_mm: float = 85.0) -> bpy.types.Object:
    data = bpy.data.cameras.new(name)
    data.lens = lens_mm
    data.sensor_fit = "AUTO"
    data.clip_start = 0.05
    data.clip_end = 400.0
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = (Vector(target) - Vector(location)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = obj
    return obj


def camera_fov(name: str, location, target, vertical_fov_deg: float) -> bpy.types.Object:
    """Camera with a vertical field of view, as three.js PerspectiveCamera.fov defines it."""
    obj = camera(name, location, target)
    obj.data.sensor_fit = "VERTICAL"
    obj.data.angle_y = math.radians(vertical_fov_deg)
    return obj


def render(path: str) -> None:
    sc = bpy.context.scene
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
