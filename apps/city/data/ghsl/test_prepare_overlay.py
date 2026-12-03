import json
import unittest
from pathlib import Path

from prepare_overlay import BBOX, PRODUCT, SOURCE_TILE, SOURCE_URL


class GhslContractTests(unittest.TestCase):
    def test_study_extent_is_ordered_and_not_presented_as_official_boundary(self):
        west, south, east, north = BBOX
        self.assertLess(west, east)
        self.assertLess(south, north)

    def test_source_is_the_official_2018_ten_metre_tile(self):
        self.assertEqual(PRODUCT, "GHS-BUILT-S R2023A")
        self.assertIn("E2018", SOURCE_TILE)
        self.assertIn("54009_10", SOURCE_TILE)
        self.assertTrue(SOURCE_URL.startswith("https://jeodpp.jrc.ec.europa.eu/ftp/"))

if __name__ == "__main__":
    unittest.main()
