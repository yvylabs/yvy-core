import unittest

from prepare_overlay import prepare_overlay


class PrepareOverlayTests(unittest.TestCase):
    def test_excludes_osm_sourced_buildings_and_keeps_non_osm_coverage(self):
        document = {
            "type": "FeatureCollection",
            "features": [
                {"type": "Feature", "properties": {"sources": [{"dataset": "OpenStreetMap,"}]}, "geometry": None},
                {"type": "Feature", "properties": {"sources": [{"dataset": "Google Open Buildings"}]}, "geometry": None},
                {"type": "Feature", "properties": {"sources": [{"dataset": "Microsoft ML Buildings"}]}, "geometry": None},
            ],
        }
        overlay, stats = prepare_overlay(document)
        self.assertEqual(len(overlay["features"]), 2)
        self.assertEqual(stats["excluded_openstreetmap_sourced"], 1)
        self.assertEqual(stats["feature_count"], 2)

    def test_excludes_osm_provider_even_when_dataset_label_differs(self):
        document = {
            "type": "FeatureCollection",
            "features": [
                {"type": "Feature", "properties": {"sources": [{"dataset": "community data", "provider": "osm"}]}, "geometry": None},
            ],
        }
        overlay, stats = prepare_overlay(document)
        self.assertEqual(overlay["features"], [])
        self.assertEqual(stats["excluded_openstreetmap_sourced"], 1)

    def test_excludes_features_without_source_metadata_and_reports_them(self):
        document = {
            "type": "FeatureCollection",
            "features": [
                {"type": "Feature", "properties": {}, "geometry": None},
            ],
        }
        overlay, stats = prepare_overlay(document)
        self.assertEqual(len(overlay["features"]), 0)
        self.assertEqual(stats["features_without_source_metadata"], 1)
        self.assertEqual(stats["excluded_without_source_metadata"], 1)

    def test_rejects_invalid_feature_collection(self):
        with self.assertRaises(ValueError):
            prepare_overlay({"type": "Feature", "features": []})


if __name__ == "__main__":
    unittest.main()
