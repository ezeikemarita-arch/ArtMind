import unittest
from contextlib import nullcontext
from types import SimpleNamespace
from unittest.mock import patch

from src.recognition import build_recognition_result
from src.tagging import ART_CATEGORIES, ART_STYLES, classify_artwork


class FakeTensor:
    def __init__(self, values):
        self.values = values

    def __getitem__(self, index):
        return FakeTensor(self.values[index])

    def tolist(self):
        return self.values


class FakeProcessor:
    def __call__(self, **kwargs):
        self.prompts = kwargs["text"]
        return {}


class FakeModel:
    def __init__(self, logits):
        self.logits = logits

    def __call__(self, **inputs):
        self.inputs = inputs
        return SimpleNamespace(logits_per_image=FakeTensor([self.logits]))


class FakeTorch:
    @staticmethod
    def inference_mode():
        return nullcontext()


class FakeConnection:
    def __init__(self, paintings):
        self.paintings = paintings

    def execute(self, *args):
        self.query = args
        return self

    def fetchall(self):
        return self.paintings


class RecognitionTests(unittest.TestCase):
    def test_classifies_category_and_style_with_independent_relative_scores(self):
        category_logits = [0.0] * len(ART_CATEGORIES)
        style_logits = [0.0] * len(ART_STYLES)
        category_logits[1] = 3.0
        style_logits[0] = 2.0
        processor = FakeProcessor()
        model = FakeModel(category_logits + style_logits)

        with patch(
            "src.tagging.load_model",
            return_value=(FakeTorch, processor, model),
        ):
            result = classify_artwork(object())

        self.assertEqual(result["category"], "Landscape")
        self.assertEqual(result["topCategories"][0]["category"], "Landscape")
        self.assertEqual(result["topStyles"][0]["style"], "Impressionism")
        self.assertGreater(result["categoryScore"], 0.3)
        self.assertEqual(len(processor.prompts), len(ART_CATEGORIES) + len(ART_STYLES))
        self.assertEqual(len(result["topCategories"]), 3)
        self.assertTrue(all(0 <= category["score"] <= 1 for category in result["topCategories"]))
        self.assertTrue(all(0 <= style["score"] <= 1 for style in result["topStyles"]))

    def test_similarity_uses_palette_but_category_and_style_use_model_results(self):
        connection = FakeConnection([
            {
                "id": "1",
                "title": "Palette match",
                "artist_name": "A. Artist",
                "category": "Abstract",
                "style": "Realism",
                "image_url": "https://example.test/painting.jpg",
                "dominant_colors": ["#010203"],
                "popularity": 1,
            },
            {
                "id": "2",
                "title": "Other painting",
                "artist_name": "B. Artist",
                "category": "Flower",
                "style": "Folk Art",
                "image_url": "https://example.test/other.jpg",
                "dominant_colors": ["#FDFDFD"],
                "popularity": 1,
            },
        ])
        classification = {
            "category": "Landscape",
            "categoryScore": 0.7,
            "topCategories": [{"category": "Landscape", "score": 0.7}],
            "topStyles": [{"style": "Impressionism", "score": 0.6}],
        }

        result = build_recognition_result(
            connection,
            [{"hex": "#010203", "weight": 1.0}],
            classification,
        )

        self.assertEqual(result["category"], "Landscape")
        self.assertEqual(result["topCategories"], classification["topCategories"])
        self.assertEqual(result["topStyles"], classification["topStyles"])
        self.assertEqual(result["similarPaintings"][0]["title"], "Palette match")
        self.assertEqual(
            result["recognitionMethod"],
            "clip-zero-shot+catalogue-colour-similarity",
        )

    def test_low_confidence_warning_uses_the_documented_40_percent_threshold(self):
        for score, expected in ((0.3999, True), (0.4, False)):
            with self.subTest(score=score):
                classification = {
                    "category": "Landscape",
                    "categoryScore": score,
                    "topCategories": [{"category": "Landscape", "score": score}],
                    "topStyles": [],
                }
                result = build_recognition_result(
                    FakeConnection([]),
                    [],
                    classification,
                )
                self.assertEqual(result["lowConfidence"], expected)


if __name__ == "__main__":
    unittest.main()
