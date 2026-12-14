import unittest
from contextlib import nullcontext
from unittest.mock import patch

from flask import Flask

from src.summaries import (
    build_catalogue_context,
    build_summary_prompt,
    summary_blueprint,
)


class FakeTokenizer:
    def __call__(self, prompt, **kwargs):
        self.prompt = prompt
        self.options = kwargs
        return {}

    def decode(self, output, **kwargs):
        self.output = output
        self.decode_options = kwargs
        return "A concise summary generated from the supplied catalogue facts."


class FakeModel:
    def generate(self, **kwargs):
        self.generation_options = kwargs
        return ["summary"]


class FakeTorch:
    @staticmethod
    def inference_mode():
        return nullcontext()


class SummaryTests(unittest.TestCase):
    def test_prompt_uses_catalogue_facts_and_requests_factual_summary(self):
        prompt = build_summary_prompt({
            "title": "The Garden Gate",
            "artist": "Mina Laurent",
            "description": "A sample painting.",
        })

        self.assertIn("The Garden Gate", prompt)
        self.assertIn("Mina Laurent", prompt)
        self.assertIn("Use only the supplied catalogue facts", prompt)
        self.assertNotIn("Artist era:", prompt)
        self.assertEqual(
            build_catalogue_context({
                "category": "Nature",
                "style": "Impressionism",
                "medium": "Oil",
                "surface": "Canvas",
            }),
            "The catalogue identifies it as a nature painting, in the Impressionism style, made with oil on canvas.",
        )

    def test_local_model_summary_route_returns_generated_text(self):
        app = Flask(__name__)
        app.register_blueprint(summary_blueprint)
        tokenizer = FakeTokenizer()
        with patch(
            "src.summaries.load_model",
            return_value=(FakeTorch, tokenizer, FakeModel()),
        ):
            response = app.test_client().post(
                "/summarize",
                json={"title": "The Garden Gate", "category": "Landscape"},
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json["summary"],
            "A concise summary generated from the supplied catalogue facts. "
            "The catalogue identifies it as a landscape painting.",
        )
        self.assertIn("The Garden Gate", tokenizer.prompt)

    def test_summary_route_rejects_missing_title(self):
        app = Flask(__name__)
        app.register_blueprint(summary_blueprint)

        response = app.test_client().post("/summarize", json={"category": "Landscape"})

        self.assertEqual(response.status_code, 400)
        self.assertIn("title is required", response.json["error"])


if __name__ == "__main__":
    unittest.main()
