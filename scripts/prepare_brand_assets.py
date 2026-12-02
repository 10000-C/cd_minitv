"""Export web-ready brand assets without modifying the supplied source images."""

import argparse
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter


def transparent_mark(source: Path, color: tuple[int, int, int]) -> Image.Image:
    image = Image.open(source).convert("RGBA")
    if image.getchannel("A").getextrema() != (255, 255):
        return image
    red, green, blue, _alpha = image.split()
    chroma = ImageChops.darker(ImageChops.subtract(red, green), ImageChops.subtract(red, blue))
    alpha = chroma.point(lambda value: max(0, min(255, (value - 45) * 16)))
    result = Image.new("RGBA", image.size, (*color, 0))
    result.putalpha(alpha)
    return result


def trim(image: Image.Image) -> Image.Image:
    bounds = image.getchannel("A").getbbox()
    if bounds is None:
        raise ValueError("No colored artwork found; provide a transparent source image")
    return image.crop(bounds)


def square(image: Image.Image, size: int) -> Image.Image:
    mark = trim(image)
    mark.thumbnail((round(size * 0.84), round(size * 0.84)), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size))
    canvas.alpha_composite(mark, ((size - mark.width) // 2, (size - mark.height) // 2))
    return canvas


def compact_icon(head: Image.Image, size: int, color: tuple[int, int, int]) -> Image.Image:
    scale = 8 if size <= 32 else 4
    edge = size * scale
    mark = trim(head)
    ratio = edge * 0.82 / max(mark.size)
    mark = mark.resize((round(mark.width * ratio), round(mark.height * ratio)), Image.Resampling.LANCZOS)
    mask = Image.new("L", (edge, edge))
    mask.paste(mark.getchannel("A"), ((edge - mark.width) // 2, (edge - mark.height) // 2))
    mask = mask.point(lambda alpha: 255 if alpha >= 160 else 0)
    radius = max(2, round(edge * 0.008))
    mask = mask.filter(ImageFilter.MaxFilter(radius * 2 + 1))
    canvas = Image.new("RGBA", (edge, edge))
    background = tuple(round(channel * 0.8) for channel in color)
    ImageDraw.Draw(canvas).rounded_rectangle((0, 0, edge - 1, edge - 1), radius=round(edge * 0.22), fill=(*background, 255))
    foreground = Image.new("RGBA", canvas.size, "white")
    foreground.putalpha(mask)
    canvas.alpha_composite(foreground)
    return canvas.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--logo", type=Path, required=True)
    parser.add_argument("--wordmark", type=Path, required=True)
    parser.add_argument("--color", default="#B76E79")
    args = parser.parse_args()
    color = tuple(bytes.fromhex(args.color.removeprefix("#")))
    if len(color) != 3:
        raise ValueError("Color must contain three RGB bytes")
    logo = transparent_mark(args.logo, color)
    symbol = trim(logo.crop((0, 0, logo.width, round(logo.height * 0.635))))
    wordmark = trim(transparent_mark(args.wordmark, color))
    wordmark.thumbnail((1200, 300), Image.Resampling.LANCZOS)
    head = trim(symbol.crop((round(symbol.width * 0.20), 0, symbol.width, round(symbol.height * 0.47))))
    exports = {
        "logo.png": square(symbol, 512),
        "wordmark.png": wordmark,
        "icon.png": compact_icon(head, 512, color),
        "favicon-16.png": compact_icon(head, 16, color),
        "favicon-32.png": compact_icon(head, 32, color),
        "apple-touch-icon.png": compact_icon(head, 180, color),
    }
    root = Path(__file__).resolve().parents[1]
    for app in ("web", "h5", "admin"):
        destination = root / app / "public" / "brand"
        destination.mkdir(parents=True, exist_ok=True)
        for name, image in exports.items():
            target = destination / name
            image.save(target, optimize=True)
            print(f"{target.relative_to(root)} {image.width}x{image.height}")


if __name__ == "__main__":
    main()
