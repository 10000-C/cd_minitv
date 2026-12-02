"""Small brand icons must retain visible foreground and background contrast."""

import unittest
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]


class SmallBrandIconTests(unittest.TestCase):
    def test_favicons_have_visible_light_artwork(self):
        for app in ("web", "h5", "admin"):
            with self.subTest(app=app):
                image = Image.open(ROOT / app / "public/brand/favicon-32.png").convert("RGBA")
                white_pixels = sum(
                    red >= 240 and green >= 240 and blue >= 240 and alpha >= 220
                    for red, green, blue, alpha in (image.getpixel((x, y)) for y in range(image.height) for x in range(image.width))
                )
                self.assertGreater(white_pixels, 20, "Favicon must retain visible light strokes at 32px")

    def test_favicons_have_an_opaque_contrasting_tile(self):
        for app in ("web", "h5", "admin"):
            with self.subTest(app=app):
                image = Image.open(ROOT / app / "public/brand/favicon-32.png").convert("RGBA")
                self.assertEqual(image.size, (32, 32))
                self.assertEqual(image.getpixel((2, 16))[3], 255, "Icon needs a background instead of faint strokes on the browser surface")


if __name__ == "__main__":
    unittest.main()
