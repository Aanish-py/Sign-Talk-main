import os
import sys
import unittest

INSIGNIA_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if INSIGNIA_DIR not in sys.path:
    sys.path.insert(0, INSIGNIA_DIR)

import inference_service

EXPECTED_CLASSES = [
    "Baby", "Bill", "Boy", "Brother", "cold", "Daughter", "Deaf", "Doctor",
    "dry", "Family", "Father", "Girl", "healthy", "Heavy", "High", "Hospital",
    "Medicine", "Money", "Mother", "Patient", "sick", "Sister", "Son", "Weak",
]


class TestInsigniaService(unittest.TestCase):
    def test_health_and_24_class_mapping(self):
        data = inference_service.health()
        self.assertEqual(data["status"], "ok")
        self.assertEqual(data["num_classes"], 24)
        self.assertEqual(data["seq_len"], 60)
        self.assertEqual(data["feature_dim"], 1662)
        self.assertEqual(data["classes"], EXPECTED_CLASSES)
        self.assertEqual(inference_service.model.head[3].out_features, 24)

    def test_sample_videos_sick_and_dry(self):
        base = r"C:\Zoro\SignTalk\insignia_test_videos\Adjectives"
        cases = [
            (os.path.join(base, "98. sick", "MVI_5172.MOV"), "sick"),
            (os.path.join(base, "97. dry", "MVI_5167.MOV"), "dry"),
        ]
        for path, expected in cases:
            if not os.path.isfile(path):
                self.skipTest(f"Sample video not found: {path}")
            res = inference_service.predict_video_file(path, top_k=3)
            self.assertEqual(res.label, expected)
            self.assertEqual(res.class_index, EXPECTED_CLASSES.index(expected))
            self.assertGreater(res.confidence, 0.9)
            self.assertEqual(len(res.top_k), 3)

    def test_invalid_video_raises(self):
        with self.assertRaises(ValueError):
            inference_service.predict_video_file("nonexistent_video_file.mp4")


if __name__ == "__main__":
    unittest.main()
