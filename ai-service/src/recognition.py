
import math
import os
import re
import time

import psycopg
from flask import Blueprint, current_app, jsonify, request
from PIL import Image
from psycopg.rows import dict_row

from src.images import EXPECTED_FORMATS, decode_uploaded_image
from src.tagging import classify_artwork

recognition_blueprint = Blueprint("recognition", __name__)

MAX_IMAGE_BYTES = 5 * 1024 * 1024
PALETTE_SIZE = 5
HEX_PATTERN = re.compile(r"^#[0-9a-fA-F]{6}$")


def extract_dominant_colors(image):
    image = image.copy()
    image.thumbnail((128, 128), Image.Resampling.LANCZOS)

    quantized = image.quantize(
        colors=PALETTE_SIZE,
        method=Image.Quantize.MEDIANCUT,
    )

    color_counts = quantized.getcolors(maxcolors=128 * 128)
    palette = quantized.getpalette()

    if not color_counts or not palette:
        raise ValueError("Could not read the image colours.")

    total_pixels = sum(count for count, _ in color_counts)
    colors = []

    for count, index in sorted(color_counts, reverse=True):
        red, green, blue = palette[index * 3:index * 3 + 3]

        colors.append({
            "hex": f"#{red:02X}{green:02X}{blue:02X}",
            "weight": round(count / total_pixels, 4),
        })

    return colors


def parse_hex_color(value):
    if not isinstance(value, str) or not HEX_PATTERN.fullmatch(value):
        return None

    return tuple(
        int(value[index:index + 2], 16)
        for index in (1, 3, 5)
    )


def palette_similarity(upload_colors, catalogue_colors):
    target_colors = [
        parse_hex_color(color)
        for color in catalogue_colors or []
    ]

    target_colors = [color for color in target_colors if color]

    if not target_colors:
        return 0.0

    score = 0.0

    for uploaded in upload_colors:
        source_color = parse_hex_color(uploaded["hex"])

        if not source_color:
            continue

        distances = [
            math.sqrt(
                sum(
                    (source_color[channel] - target[channel]) ** 2
                    for channel in range(3)
                ) / (3 * 255**2)
            )
            for target in target_colors
        ]

        score += uploaded["weight"] * (1 - min(distances))

    return max(0.0, min(1.0, score))


def build_recognition_result(connection, upload_colors, classification):
    paintings = connection.execute(
        """SELECT p.id::text AS id,
                  p.title,
                  a.name AS artist_name,
                  p.category,
                  p.style,
                  p.image_url,
                  p.dominant_colors,
                  p.popularity
           FROM paintings p
           LEFT JOIN artists a ON a.id = p.artist_id
           WHERE p.image_url IS NOT NULL
             AND p.image_url <> ''
             AND p.title IS NOT NULL
           ORDER BY p.popularity DESC, p.title ASC
           LIMIT 1000"""
    ).fetchall()

    ranked = []

    for painting in paintings:
        score = palette_similarity(
            upload_colors,
            painting["dominant_colors"],
        )

        if score <= 0:
            continue

        ranked.append({
            "id": painting["id"],
            "title": painting["title"],
            "artist_name": painting["artist_name"],
            "category": painting["category"],
            "style": painting["style"],
            "image_url": painting["image_url"],
            "matchScore": round(score, 4),
            "popularity": painting["popularity"],
        })

    ranked.sort(
        key=lambda item: (item["matchScore"], item["popularity"]),
        reverse=True,
    )

    similar_paintings = [
        {
            key: value
            for key, value in painting.items()
            if key != "popularity"
        }
        for painting in ranked[:3]
    ]

    top_categories = classification["topCategories"]
    category = top_categories[0]["category"]
    category_score = top_categories[0]["score"]

    return {
        "category": category,
        "categoryScore": category_score,
        "topCategories": top_categories,
        "topStyles": classification["topStyles"],
        "dominantColors": upload_colors,
        "similarPaintings": similar_paintings,
        "lowConfidence": category_score < 0.4,
        "recognitionMethod": "gemini+catalogue-colour-similarity",
    }


@recognition_blueprint.post("/recognize")
def recognize():
    content_type = request.mimetype

    if content_type not in EXPECTED_FORMATS:
        return jsonify({
            "error": "Upload a JPG, PNG, or WebP image."
        }), 400

    if (
        request.content_length is not None
        and request.content_length > MAX_IMAGE_BYTES
    ):
        return jsonify({
            "error": "Image must be 5 MB or smaller."
        }), 413

    image_bytes = request.get_data(cache=False)

    if not image_bytes:
        return jsonify({
            "error": "Choose a non-empty image to analyze."
        }), 400

    if len(image_bytes) > MAX_IMAGE_BYTES:
        return jsonify({
            "error": "Image must be 5 MB or smaller."
        }), 413

    try:
        image = decode_uploaded_image(image_bytes, content_type)
        upload_colors = extract_dominant_colors(image)

    except ValueError as error:
        return jsonify({"error": str(error)}), 400

    database_url = os.getenv("AI_DATABASE_URL")

    if not database_url:
        current_app.logger.error("AI_DATABASE_URL is missing.")
        return jsonify({
            "error": "Image recognition is not configured."
        }), 503

    try:
        classification = classify_artwork(image)

    except Exception as error:
        current_app.logger.exception(
            "Gemini artwork classification failed (%s).",
            type(error).__name__,
        )

        return jsonify({
            "error": "AI image classification is unavailable. Please try again."
        }), 503

    for attempt in range(3):
        try:
            with psycopg.connect(
                database_url,
                connect_timeout=3,
                row_factory=dict_row,
            ) as connection:

                with connection.transaction():
                    connection.execute("SET TRANSACTION READ ONLY")

                    result = build_recognition_result(
                        connection,
                        upload_colors,
                        classification,
                    )

            return jsonify(result)

        except psycopg.Error as error:
            if attempt == 2:
                current_app.logger.error(
                    "Read-only image catalogue query failed after retries "
                    "(SQLSTATE %s, %s).",
                    error.sqlstate or "unknown",
                    type(error).__name__,
                )

                return jsonify({
                    "error": "Image recognition is temporarily unavailable."
                }), 503

            time.sleep(0.25 * (2**attempt))

    return jsonify({
        "error": "Image recognition is temporarily unavailable."
    }), 503
