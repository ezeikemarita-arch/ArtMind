import math
import threading
import time
from functools import lru_cache

from flask import Blueprint, current_app, jsonify, request
from requests.exceptions import RequestException

from src.images import EXPECTED_FORMATS, decode_uploaded_image

tagging_blueprint = Blueprint("tagging", __name__)

MAX_IMAGE_BYTES = 5 * 1024 * 1024
MODEL_ID = "openai/clip-vit-base-patch32"
TAG_LABELS = (
    "abstract art",
    "animals",
    "architecture",
    "birds",
    "boats",
    "clouds",
    "cityscape",
    "church",
    "fields",
    "flowers",
    "forest",
    "fruit",
    "garden",
    "geometric shapes",
    "landscape",
    "mountains",
    "nature",
    "ocean",
    "people",
    "portrait",
    "religious scene",
    "river",
    "seascape",
    "sky",
    "still life",
    "sunset",
    "trees",
    "vase",
    "water",
)
TAG_LIMIT = 5
ART_CATEGORIES = (
    ("Abstract", "A non-representational abstract painting of geometric shapes, lines, or colour fields."),
    ("Landscape", "A scenic landscape painting of mountains, valleys, rivers, coast, or countryside."),
    ("Flower", "A botanical floral painting of flowers or a bouquet of blossoms in a vase."),
    ("Nature", "A still life painting of fruit, fish, food, or natural objects and trees without a vase of flowers."),
    ("Figurative", "A portrait or figurative painting depicting a person, human face, or figures."),
    ("Religious", "A sacred Christian religious painting depicting Christ, the Virgin Mary, angels, or saints."),
)
ART_STYLES = (
    "Impressionism",
    "Abstract",
    "Realism",
    "Expressionism",
    "Folk Art",
    "Cubism",
    "Surrealism",
    "Baroque",
    "Renaissance",
    "Romanticism",
    "Post-Impressionism",
    "Pop Art",
)
model_lock = threading.Lock()


@lru_cache(maxsize=1)
def load_model():
    import torch
    from transformers import CLIPModel, CLIPProcessor

    processor = CLIPProcessor.from_pretrained(MODEL_ID)
    model = CLIPModel.from_pretrained(MODEL_ID, use_safetensors=False)
    model.eval()
    return torch, processor, model


def classify_image(image):
    torch, processor, model = load_model()
    prompts = [f"A painting depicting {label}." for label in TAG_LABELS]
    inputs = processor(
        text=prompts,
        images=image,
        return_tensors="pt",
        padding=True,
    )
    with torch.inference_mode():
        scores = model(**inputs).logits_per_image.softmax(dim=1)[0].tolist()

    ranked_indices = sorted(
        range(len(TAG_LABELS)),
        key=lambda index: scores[index],
        reverse=True,
    )[:TAG_LIMIT]
    return [
        {
            "name": TAG_LABELS[index].title(),
            "score": round(float(scores[index]), 4),
        }
        for index in ranked_indices
    ]


def _relative_scores(logits):
    if not logits or any(not math.isfinite(float(value)) for value in logits):
        raise ValueError("The image model returned invalid scores.")

    maximum = max(logits)
    exponentials = [math.exp(float(value) - maximum) for value in logits]
    total = sum(exponentials)
    return [value / total for value in exponentials]


def classify_artwork(image):
    with model_lock:
        torch, processor, model = load_model()
        prompts = [
            *(category[1] for category in ART_CATEGORIES),
            *(f"A painting in the {style} art style." for style in ART_STYLES),
        ]
        inputs = processor(
            text=prompts,
            images=image,
            return_tensors="pt",
            padding=True,
        )
        with torch.inference_mode():
            logits = model(**inputs).logits_per_image[0].tolist()

    category_count = len(ART_CATEGORIES)
    if len(logits) != category_count + len(ART_STYLES):
        raise ValueError("The image model returned an unexpected number of scores.")

    category_scores = _relative_scores(logits[:category_count])
    style_scores = _relative_scores(logits[category_count:])
    ranked_categories = sorted(
        range(category_count),
        key=category_scores.__getitem__,
        reverse=True,
    )[:3]
    ranked_styles = sorted(
        range(len(ART_STYLES)),
        key=style_scores.__getitem__,
        reverse=True,
    )[:3]

    return {
        "category": ART_CATEGORIES[ranked_categories[0]][0],
        "categoryScore": round(category_scores[ranked_categories[0]], 4),
        "topCategories": [
            {
                "category": ART_CATEGORIES[index][0],
                "score": round(category_scores[index], 4),
            }
            for index in ranked_categories
        ],
        "topStyles": [
            {
                "style": ART_STYLES[index],
                "score": round(style_scores[index], 4),
            }
            for index in ranked_styles
        ],
    }


@tagging_blueprint.post("/tag")
def suggest_tags():
    content_type = request.mimetype
    if content_type not in EXPECTED_FORMATS:
        return jsonify({"error": "Upload a JPG, PNG, or WebP image."}), 400
    if request.content_length is not None and request.content_length > MAX_IMAGE_BYTES:
        return jsonify({"error": "Image must be 5 MB or smaller."}), 413

    image_bytes = request.get_data(cache=False)
    if not image_bytes:
        return jsonify({"error": "Choose a non-empty image to tag."}), 400
    if len(image_bytes) > MAX_IMAGE_BYTES:
        return jsonify({"error": "Image must be 5 MB or smaller."}), 413

    try:
        image = decode_uploaded_image(image_bytes, content_type)
    except ValueError as error:
        return jsonify({"error": str(error)}), 400

    for attempt in range(2):
        try:
            with model_lock:
                tags = classify_image(image)
            return jsonify({"model": MODEL_ID, "tags": tags})
        except (
            ImportError,
            OSError,
            RequestException,
            RuntimeError,
            ValueError,
        ) as error:
            if attempt == 1:
                current_app.logger.error(
                    "Local image tagger failed (%s).",
                    type(error).__name__,
                )
                return jsonify({
                    "error": "AI tag suggestions are unavailable. Check the model download and try again.",
                }), 503
            time.sleep(0.5)

    return jsonify({"error": "AI tag suggestions are temporarily unavailable."}), 503
