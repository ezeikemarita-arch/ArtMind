
import json
import logging
import os
import re

from flask import Blueprint
from google import genai
from google.genai import types

logger = logging.getLogger(__name__)

tagging_blueprint = Blueprint("tagging", __name__)

MODEL_ID = "gemini-3.5-flash-lite"
CATEGORIES = [
    "Abstract",
    "Landscape",
    "Flower",
    "Nature",
    "Figurative",
    "Religious",
]

STYLES = [
    "Impressionism",
    "Realism",
    "Cubism",
    "Surrealism",
    "Expressionism",
    "Renaissance",
    "Baroque",
    "Abstract Art",
    "Minimalism",
    "Pop Art",
    "Romanticism",
    "Modernism",
]


def classify_artwork(image):
    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not configured.")

    client = genai.Client(api_key=api_key)

    prompt = f"""
    Analyse this artwork.

    Choose the most likely category from:
    {", ".join(CATEGORIES)}

    Choose the most likely artistic style from:
    {", ".join(STYLES)}

    Return ONLY valid JSON in this exact structure:
    {{
      "categories": [
        {{"category": "category name", "score": 0.95}}
      ],
      "styles": [
        {{"style": "style name", "score": 0.90}}
      ]
    }}

    Return up to 3 categories and 3 styles.
    Scores must be between 0 and 1.
    Do not invent certainty. Use lower scores when uncertain.
    """

    response = client.models.generate_content(
        model=MODEL_ID,
        contents=[
            prompt,
            image,
        ],
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0.1,
        ),
    )

    raw_text = response.text

    if not raw_text:
        raise ValueError("Gemini returned an empty response.")

    result = json.loads(raw_text)

    categories = result.get("categories", [])
    styles = result.get("styles", [])

    if not isinstance(categories, list) or not categories:
        raise ValueError("Gemini returned no artwork categories.")

    if not isinstance(styles, list):
        raise ValueError("Gemini returned invalid artwork styles.")

    valid_categories = [
        item for item in categories
        if isinstance(item, dict)
        and item.get("category") in CATEGORIES
        and isinstance(item.get("score"), (int, float))
        and 0 <= item["score"] <= 1
    ][:3]

    valid_styles = [
        item for item in styles
        if isinstance(item, dict)
        and item.get("style") in STYLES
        and isinstance(item.get("score"), (int, float))
        and 0 <= item["score"] <= 1
    ][:3]

    if not valid_categories or not valid_styles:
        raise ValueError("Gemini returned invalid classification results.")

    return {
        "topCategories": valid_categories,
        "topStyles": valid_styles,
    }
