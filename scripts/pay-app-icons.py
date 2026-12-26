from pathlib import Path
from PIL import Image
import sys
root = Path(sys.argv[1])
logo = Image.open(root / "brand/vizora-pay-mark.webp").convert("RGBA")
out = root / "pay/icons"
out.mkdir(parents=True, exist_ok=True)
for size in (192, 512):
    canvas = Image.new("RGBA", (size,size), "#08285a")
    mark = logo.copy()
    mark.thumbnail((round(size*.65), round(size*.65)), Image.Resampling.LANCZOS) if mark.width > size*.65 else None
    scale = min(size*.65/mark.width, size*.65/mark.height)
    mark = mark.resize((round(mark.width*scale),round(mark.height*scale)),Image.Resampling.LANCZOS)
    canvas.alpha_composite(mark, ((size-mark.width)//2,(size-mark.height)//2))
    canvas.convert("RGB").save(out / f"pay-{size}.png")
