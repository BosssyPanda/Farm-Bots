"""Material factory. Every material is named M_* and built from palette keys."""
import bpy
import numpy as np

from .palette import Palette


def _new(name: str) -> tuple:
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat, nt, bsdf


def standard(name: str, color: tuple, roughness: float = 0.6, metallic: float = 0.0,
             sheen: float = 0.0, emission: tuple | None = None, strength: float = 0.0) -> bpy.types.Material:
    mat, _, bsdf = _new(name)
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if sheen:
        bsdf.inputs["Sheen Weight"].default_value = sheen
        bsdf.inputs["Sheen Roughness"].default_value = 0.45
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = strength
    mat.diffuse_color = color
    return mat


def fur(name: str, pal: Palette, mask_attribute: str = "mask") -> bpy.types.Material:
    """Two-tone fur: white where the mask is 0, black where it is 1, sheen on both."""
    mat, nt, bsdf = _new(name)
    attr = nt.nodes.new("ShaderNodeAttribute")
    attr.attribute_type = "GEOMETRY"
    attr.attribute_name = mask_attribute
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs["A"].default_value = pal["bossy.furWhite"]
    mix.inputs["B"].default_value = pal["bossy.furBlack"]
    nt.links.new(attr.outputs["Fac"], mix.inputs["Factor"])
    nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    rough = nt.nodes.new("ShaderNodeMapRange")
    rough.inputs["To Min"].default_value = 0.82
    rough.inputs["To Max"].default_value = 0.68
    nt.links.new(attr.outputs["Fac"], rough.inputs["Value"])
    nt.links.new(rough.outputs["Result"], bsdf.inputs["Roughness"])
    bsdf.inputs["Sheen Weight"].default_value = 0.55
    bsdf.inputs["Sheen Roughness"].default_value = 0.35
    bsdf.inputs["Sheen Tint"].default_value = (1.0, 0.97, 0.92, 1.0)
    mat.diffuse_color = pal["bossy.furWhite"]
    return mat


def eye(name: str, pal: Palette, iris_cos: float = 0.80, pupil_cos: float = 0.93) -> bpy.types.Material:
    """Glossy eyeball whose iris and pupil are caps around the object's local -Y axis."""
    mat, nt, bsdf = _new(name)
    coord = nt.nodes.new("ShaderNodeTexCoord")
    norm = nt.nodes.new("ShaderNodeVectorMath")
    norm.operation = "NORMALIZE"
    nt.links.new(coord.outputs["Object"], norm.inputs[0])
    dot = nt.nodes.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    dot.inputs[1].default_value = (0.0, -1.0, 0.0)
    nt.links.new(norm.outputs["Vector"], dot.inputs[0])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.interpolation = "LINEAR"
    cr.elements[0].position = iris_cos - 0.02
    cr.elements[0].color = pal["bossy.eyeSclera"]
    cr.elements[1].position = iris_cos
    cr.elements[1].color = pal["bossy.eyeIris"]
    e = cr.elements.new(pupil_cos - 0.01)
    e.color = pal["bossy.eyeIris"]
    e = cr.elements.new(pupil_cos)
    e.color = pal["bossy.eyePupil"]
    nt.links.new(dot.outputs["Value"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.12
    bsdf.inputs["Coat Weight"].default_value = 1.0
    bsdf.inputs["Coat Roughness"].default_value = 0.02
    mat.diffuse_color = pal["bossy.eyeIris"]
    return mat


def image_material(name: str, image: bpy.types.Image, roughness: float = 0.7) -> bpy.types.Material:
    mat, nt, bsdf = _new(name)
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = image
    tex.interpolation = "Linear"
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


def image_from_array(name: str, rgba: np.ndarray) -> bpy.types.Image:
    """Image from an (H, W, 4) float array in linear colour, row 0 at the bottom."""
    h, w, _ = rgba.shape
    img = bpy.data.images.get(name) or bpy.data.images.new(name, w, h, alpha=True, float_buffer=False)
    img.colorspace_settings.name = "sRGB"
    srgb = np.where(rgba[..., :3] <= 0.0031308, rgba[..., :3] * 12.92,
                    1.055 * np.power(np.clip(rgba[..., :3], 0, None), 1 / 2.4) - 0.055)
    out = np.concatenate([np.clip(srgb, 0, 1), rgba[..., 3:4]], axis=2)
    img.pixels.foreach_set(out.astype(np.float32).ravel())
    img.pack()
    return img
