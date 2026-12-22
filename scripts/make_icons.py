from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
ICONS = PUBLIC / "icons"
ICONS.mkdir(parents=True, exist_ok=True)


def render_icon(size: int, maskable: bool = False) -> Image.Image:
    scale = 4
    w = size * scale
    img = Image.new("RGBA", (w, w), "#151B16")
    # 很淡的径向光，给深色底一点层次
    glow = Image.new("RGBA", (w, w), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for i in range(16, 0, -1):
        radius = int(w * (0.28 + i * 0.035))
        alpha = max(0, int(14 - i * 0.8))
        cx, cy = int(w * 0.80), int(w * 0.15)
        gd.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=(215, 243, 106, alpha))
    img = Image.alpha_composite(img, glow)
    layer = Image.new("RGBA", (w, w), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)

    visual = 0.78 if maskable else 1.0
    def pt(x: float, y: float):
        return (int((0.5 + (x / 40 - 0.5) * visual) * w), int((0.5 + (y / 40 - 0.5) * visual) * w))

    def stroke(points, color, width, round_caps=True):
        px = [pt(x, y) for x, y in points]
        thickness = max(1, int(width / 40 * w * visual))
        draw.line(px, fill=color, width=thickness, joint="curve")
        if round_caps:
            r = thickness / 2
            for x, y in px:
                draw.ellipse((x - r, y - r, x + r, y + r), fill=color)

    stroke([(12.2, 10.5), (12.2, 28.7), (27.3, 28.7)], "#D7F36A", 4.0)
    stroke([(18.2, 17.8), (27.3, 17.8)], (244, 241, 234, 108), 2.3)
    dot_x, dot_y = pt(27.7, 12.0)
    dot_r = int(3.6 / 40 * w * visual)
    draw.ellipse((dot_x - dot_r, dot_y - dot_r, dot_x + dot_r, dot_y + dot_r), fill="#D7F36A")

    img = Image.alpha_composite(img, layer).convert("RGB")
    return img.resize((size, size), Image.Resampling.LANCZOS)


for size in (192, 512):
    render_icon(size).save(ICONS / f"icon-{size}.png", optimize=True)
render_icon(512, maskable=True).save(ICONS / "icon-maskable-512.png", optimize=True)
render_icon(180).save(PUBLIC / "apple-touch-icon.png", optimize=True)
print("icons written")
