"""Bake real factory meshes to RGBA sheets; requires NumPy and Pillow."""
import hashlib
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

SIZE = 128
SUPERSAMPLE = 2
GUTTER = 7
ATLAS_W, ATLAS_H = 1024, 512


def image_for(parts, yaw):
    """Orthographic triangle rasterization with nearest-surface depth."""
    side, eye = np.array([math.cos(yaw), 0, math.sin(yaw)]), np.array([-math.sin(yaw), 0, math.cos(yaw)])
    all_p = np.concatenate([np.array(part["p"], np.float64).reshape(-1, 3) for part in parts])
    w = max(abs((all_p @ side))) * 1.10
    floor, top = all_p[:, 1].min(), all_p[:, 1].max()
    padding = (top - floor) * .060
    y0, y1 = floor - padding, top + padding
    s = SIZE * SUPERSAMPLE
    depth = np.full((s, s), -np.inf)
    rgba = np.zeros((s, s, 4), np.uint8)
    triangle_count = 0
    for part in parts:
        p = np.array(part["p"], np.float64).reshape(-1, 3)
        color = np.array(part["c"], np.float64).reshape(-1, 3) if part["c"] else np.tile([.22, .26, .12], (len(p), 1))
        coords = np.column_stack((((p @ side) + w) / (2 * w) * s, (y1 - p[:, 1]) / (y1 - y0) * s, p @ eye))
        ids = np.array(part["i"], np.int32).reshape(-1, 3)
        triangle_count += len(ids)
        for ii in ids:
            a, b, c = coords[ii]
            # Pixel-center barycentrics; support both sides of thin needles.
            mn = np.maximum(0, np.floor(np.min([a[:2], b[:2], c[:2]], axis=0)).astype(int))
            mx = np.minimum(s - 1, np.ceil(np.max([a[:2], b[:2], c[:2]], axis=0)).astype(int))
            dx, dy = (b - a)[:2]
            ex, ey = (c - a)[:2]
            den = dx * ey - dy * ex
            if abs(den) < 1e-8 or np.any(mx < mn):
                continue
            y, x = np.mgrid[mn[1]:mx[1] + 1, mn[0]:mx[0] + 1]
            X, Y = x + .5 - a[0], y + .5 - a[1]
            u, v = (X * ey - Y * ex) / den, (dx * Y - dy * X) / den
            z = a[2] * (1 - u - v) + b[2] * u + c[2] * v
            mask = (u >= 0) & (v >= 0) & (u + v <= 1 + 1e-7) & (z > depth[y, x])
            if not mask.any():
                continue
            U, V = u[mask, None], v[mask, None]
            sv = (1 - U - V) * color[ii[0]] + U * color[ii[1]] + V * color[ii[2]]
            n = np.cross(p[ii[1]] - p[ii[0]], p[ii[2]] - p[ii[0]])
            n /= max(np.linalg.norm(n), 1e-9)
            if n @ eye < 0:
                n *= -1
            facing = max(0, n @ np.array([-.43, .83, .36]))
            sv = np.clip(sv * (.76 + .26 * facing) + .008, 0, 1)
            rgb = np.where(sv <= .0031308, sv * 12.92, 1.055 * sv ** (1 / 2.4) - .055)
            rgba[y[mask], x[mask], :3] = (255 * rgb).astype(np.uint8)
            rgba[y[mask], x[mask], 3] = 255
            depth[y[mask], x[mask]] = z[mask]
    # Compress into the gutter but preserve the known tree-unit framing. Texture
    # coords copy into a full tile; only ID-aligned neighbors never share a cutout.
    downsized = Image.fromarray(rgba).resize((SIZE, SIZE), Image.Resampling.LANCZOS)
    px = np.array(downsized)
    occupied = px[:, :, 3] >= 95
    # color-edge bleeding: hidden RGB near edges avoids dark mip fringes.
    valid = occupied.copy()
    rgb = px[:, :, :3].copy()
    for _ in range(GUTTER):
        next_valid = valid.copy()
        for axis in (0, 1):
            for k in (-1, 1):
                registered = np.roll(valid, k, axis=axis)
                edge = [slice(None), slice(None)]
                edge[axis] = slice(None, k) if k > 0 else slice(k, None)
                registered[tuple(edge)] = False
                put = registered & ~next_valid
                rgb[put] = np.roll(rgb, k, axis=axis)[put]
                next_valid |= registered
        valid = next_valid
    px[:, :, :3] = rgb
    alpha = px[:, :, 3]
    # Cutout does not eat the transparent end padding at any view.
    assert alpha[:, :3].max() < 95 and alpha[:, -3:].max() < 95
    assert alpha[:3, :].max() < 95 and alpha[-3:, :].max() < 95
    return Image.fromarray(px), dict(halfWidth=float(w), minY=float(y0), maxY=float(y1),
                                     opaquePixels=int(np.count_nonzero(alpha >= 128)),
                                     alphaSHA256=hashlib.sha256(alpha.tobytes()).hexdigest(),
                                     sourceTriangles=triangle_count)


def main():
    src, prefix = map(Path, sys.argv[1:3])
    atlas = Image.new("RGBA", (ATLAS_W, ATLAS_H))
    entries = []
    tile = 0
    for tree in json.loads(src.read_text()):
        views = []
        for yaw in (0., math.pi / 2):
            x, y = tile % (ATLAS_W // SIZE) * SIZE, tile // (ATLAS_W // SIZE) * SIZE
            image, meta = image_for(tree["parts"], yaw)
            atlas.paste(image, (x, y))
            views.append(dict(x=x, y=y, size=SIZE, yaw=yaw, **meta))
            tile += 1
        entries.append(dict(id=tree["id"], source=tree["source"], meshHash=tree["meshHash"], views=views))
    png = prefix.with_suffix(".png")
    atlas.save(png, optimize=True)
    manifest = dict(width=ATLAS_W, height=ATLAS_H, views=tile, alpha="mesh-rasterized",
                    pngSHA256=hashlib.sha256(png.read_bytes()).hexdigest(), entries=entries)
    prefix.with_suffix(".json").write_text(json.dumps(manifest, indent=2) + "\n")


if __name__ == "__main__":
    main()
