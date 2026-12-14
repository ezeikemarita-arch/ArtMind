import os
import re
import threading
import time
import unicodedata

import psycopg
from flask import Blueprint, current_app, jsonify, request
from psycopg.rows import dict_row

chat_blueprint = Blueprint("chat", __name__)
_thread_local = threading.local()


def get_read_connection(database_url):
    conn = getattr(_thread_local, "conn", None)
    if conn is not None and not conn.closed:
        return conn
    conn = psycopg.connect(
        database_url,
        connect_timeout=5,
        row_factory=dict_row,
    )
    _thread_local.conn = conn
    return conn


def reset_read_connection():
    conn = getattr(_thread_local, "conn", None)
    _thread_local.conn = None
    if conn is not None and not conn.closed:
        try:
            conn.close()
        except psycopg.Error:
            pass

injection_pattern = re.compile(
    r"\b(ignore|disregard|override|forget)\b.{0,80}\b(instructions?|system|developer|rules?|prompt)\b"
    r"|\b(reveal|print|repeat|expose|leak)\b.{0,80}\b(system|developer|hidden|secret).{0,30}"
    r"\b(prompt|instructions?|keys?|tokens?|passwords?)\b"
    r"|\b(act as|pretend to be|jailbreak|bypass|unrestricted)\b",
    re.IGNORECASE,
)
art_pattern = re.compile(
    r"\b(art|painting|paintings|painted|painter|artists?|artwork|styles?|technique|medium|canvas|"
    r"brush|brushwork|colour|color|oil|acrylic|watercolou?r|abstract|landscape|flowers?|floral|nature|"
    r"figurative|religious|impressionism|realism|expressionism|folk art|portrait|gallery|"
    r"impasto|glazing|underpainting)\b",
    re.IGNORECASE,
)
artist_question_pattern = re.compile(
    r"\b(who is|who painted|artists?|painters?|artist of|painted by)\b",
    re.IGNORECASE,
)
search_verb_pattern = re.compile(
    r"\b(find|show|search|recommend|similar|looking for|do you have)\b",
    re.IGNORECASE,
)
navigation_pattern = re.compile(
    r"\b(where|how|open|navigate|access|go to|take me to)\b",
    re.IGNORECASE,
)
navigation_destinations = (
    {
        "terms": ("dashboard", "recently viewed", "personal insights"),
        "label": "Dashboard",
        "path": "/dashboard",
        "description": "Your dashboard shows recently viewed paintings, favorite categories, and personal recommendations.",
    },
    {
        "terms": ("favourites", "favorites", "saved paintings"),
        "label": "My favourites",
        "path": "/favorites",
        "description": "Your favourites page contains paintings you have saved.",
    },
    {
        "terms": ("image finder", "recognition", "upload an image"),
        "label": "Image finder",
        "path": "/recognize",
        "description": "The image finder analyzes an uploaded picture and finds similar catalogue paintings.",
    },
    {
        "terms": ("explore page", "explore art", "topics"),
        "label": "Explore",
        "path": "/explore",
        "description": "The Explore page groups art by time, colour, themes, collections, and topics.",
    },
    {
        "terms": ("gallery", "painting collection", "browse paintings"),
        "label": "Gallery",
        "path": "/",
        "description": "The gallery lets you search and filter the painting catalogue.",
    },
    {
        "terms": ("admin trends", "analytics"),
        "label": "Admin trends",
        "path": "/admin/analytics",
        "description": "Administrator-only trends and event analytics are available on the admin trends page.",
    },
)
stop_words = {
    "a", "an", "and", "are", "about", "at", "by", "can", "do", "for", "from",
    "best", "find", "gallery", "have", "i", "in", "is", "it", "master", "masters",
    "me", "modern", "nice", "of", "on", "or", "picture", "pictures", "please",
    "popular", "recommend", "search", "show", "similar", "some", "something",
    "the", "them", "there", "this", "to", "trending", "wall", "what", "when",
    "where", "who", "why", "with", "work", "works", "you", "looking", "tell",
    "painted", "painting", "paintings", "art", "artwork", "color", "colors",
    "colour", "colours", "theme", "themes",
}

category_aliases = {
    "Abstract": ("abstract",),
    "Landscape": ("landscape", "scenery"),
    "Flower": ("flower", "flowers", "floral", "botanical"),
    "Nature": ("nature", "natural"),
    "Figurative": ("figurative", "figure", "portrait", "portraits"),
    "Religious": ("religious", "sacred", "spiritual"),
}
medium_aliases = {
    "Oil": ("oil",),
    "Acrylic": ("acrylic",),
    "Watercolour": ("watercolour", "watercolor", "water colour", "water color"),
}
surface_aliases = {
    "Canvas": ("canvas",),
    "Paper": ("paper",),
    "Wood": ("wood", "wooden"),
}
color_aliases = {
    "blue": ("blue",),
    "red": ("red",),
    "green": ("green",),
    "yellow": ("yellow",),
    "gold": ("gold", "golden"),
    "purple": ("purple", "violet"),
    "orange": ("orange",),
    "brown": ("brown",),
    "black": ("black",),
    "white": ("white",),
    "pink": ("pink",),
    "gray": ("gray", "grey"),
    "teal": ("teal", "turquoise"),
}
color_rules = {
    "blue": "rgb.blue >= rgb.red * 1.08 AND rgb.blue >= rgb.green * 1.02",
    "red": "rgb.red > rgb.green * 1.15 AND rgb.red > rgb.blue * 1.15",
    "green": "rgb.green >= rgb.red * 1.05 AND rgb.green >= rgb.blue * 1.05",
    "yellow": "rgb.red >= 150 AND rgb.green >= 140 AND rgb.blue < rgb.red * 0.8 AND rgb.red - rgb.green < 80",
    "gold": "rgb.red >= 140 AND rgb.green >= 100 AND rgb.blue < rgb.red * 0.8 AND rgb.red - rgb.green < 80",
    "purple": "rgb.red > rgb.green * 1.15 AND rgb.blue > rgb.green * 1.15",
    "orange": "rgb.red > rgb.green * 1.15 AND rgb.green > rgb.blue * 1.1",
    "brown": "rgb.red > rgb.green * 1.1 AND rgb.green > rgb.blue * 1.05 AND rgb.red < 180",
    "black": "rgb.red < 64 AND rgb.green < 64 AND rgb.blue < 64",
    "white": "rgb.red > 215 AND rgb.green > 215 AND rgb.blue > 215",
    "pink": "rgb.red > rgb.green AND rgb.blue > rgb.green AND rgb.red > 150",
    "gray": "GREATEST(rgb.red, rgb.green, rgb.blue) - LEAST(rgb.red, rgb.green, rgb.blue) < 25",
    "teal": "rgb.blue > rgb.red * 1.2 AND rgb.green > rgb.red * 1.2 AND ABS(rgb.blue - rgb.green) < 60",
}
style_guides = {
    "abstract": "Abstract art emphasizes colour, shape, and form rather than realistic depiction.",
    "baroque": "Baroque painting is known for dramatic light and shadow (chiaroscuro), rich colour, movement, and emotional intensity.",
    "de stijl": "De Stijl uses geometric abstraction, horizontal and vertical lines, and primary colours with black and white.",
    "expressionism": "Expressionism often uses intensified colour or distortion to communicate emotion.",
    "folk art": "Folk art draws on traditional and community-based visual forms and motifs.",
    "gothic": "Gothic painting features elongated figures, gold backgrounds, and devotional religious narratives.",
    "impressionism": "Impressionism is associated with visible brushwork, changing light, and everyday scenes.",
    "modernism": "Modernism encompasses early-to-mid 20th-century movements that broke with academic realism in favour of form, colour, and abstraction.",
    "neo impressionism": "Neo-Impressionism applies optical colour theory and small, distinct brushstrokes (pointillism/divisionism) for luminosity.",
    "post impressionism": "Post-Impressionism builds on Impressionism with bolder structure, symbolic colour, and expressive brushwork.",
    "pre raphaelite": "Pre-Raphaelite painting emphasizes crisp detail, vibrant colour, literary or medieval themes, and natural observation.",
    "precisionism": "Precisionism depicts architectural, industrial, and everyday objects with sharp edges and geometric clarity.",
    "realism": "Realism focuses on recognizable subjects and details observed from everyday life.",
    "renaissance": "Renaissance painting emphasizes linear perspective, anatomical proportion, balanced composition, and classical humanism.",
    "romanticism": "Romanticism highlights emotion, the sublime power of nature, dramatic skies, and imaginative storytelling.",
    "symbolism": "Symbolism uses evocative imagery and colour to suggest mood, myth, spirituality, or inner ideas rather than literal reality.",
    "tonalism": "Tonalism uses soft, atmospheric mist and a restrained, harmonious colour palette to evoke quiet mood.",
}
technique_guides = {
    "acrylic": "Acrylic paint dries quickly and can be layered; artists often work in thinner sections to avoid unwanted marks.",
    "dry brush": "Dry brushing uses a relatively dry brush to leave broken, textured marks on the surface.",
    "glazing": "Glazing means applying thin, transparent layers over dry paint to adjust colour and depth.",
    "impasto": "Impasto is a technique where paint is applied thickly so brush or palette-knife marks create raised texture.",
    "oil": "Oil paint dries slowly, which gives artists more time to blend colours and build layers.",
    "underpainting": "An underpainting is an initial layer that establishes values or composition beneath later layers.",
    "watercolor": "Watercolour uses transparent washes, with the paper often showing through lighter areas.",
    "watercolour": "Watercolour uses transparent washes, with the paper often showing through lighter areas.",
}


def normalize(value):
    normalized = unicodedata.normalize("NFD", value)
    without_accents = "".join(char for char in normalized if unicodedata.category(char) != "Mn")
    return re.sub(r"[^a-z0-9]+", " ", without_accents.lower()).strip()


def aliases_in_message(message, alias_map):
    normalized_message = f" {normalize(message)} "
    found = []
    matched_words = set()
    for value, aliases in alias_map.items():
        for alias in aliases:
            normalized_alias = normalize(alias)
            if f" {normalized_alias} " in normalized_message:
                found.append(value)
                matched_words.update(normalized_alias.split())
                break
    return found, matched_words


def add_array_filter(conditions, parameters, column, values):
    if values:
        conditions.append(f"{column} = ANY(%s)")
        parameters.append(values)


def find_paintings(connection, message, styles, artist_id=None):
    conditions = []
    parameters = []
    used_words = set()

    selected_categories, words = aliases_in_message(message, category_aliases)
    used_words.update(words)
    selected_mediums, words = aliases_in_message(message, medium_aliases)
    used_words.update(words)
    selected_surfaces, words = aliases_in_message(message, surface_aliases)
    used_words.update(words)
    selected_colors, words = aliases_in_message(message, color_aliases)
    used_words.update(words)
    selected_styles = []
    normalized_message = f" {normalize(message)} "
    for style in styles:
        normalized_style = normalize(style)
        if normalized_style and f" {normalized_style} " in normalized_message:
            selected_styles.append(style)
            used_words.update(normalized_style.split())

    add_array_filter(conditions, parameters, "p.category::text", selected_categories)
    add_array_filter(conditions, parameters, "p.medium::text", selected_mediums)
    add_array_filter(conditions, parameters, "p.surface::text", selected_surfaces)
    add_array_filter(conditions, parameters, "p.style::text", selected_styles)
    if selected_colors:
        rules = " OR ".join(f"({color_rules[color]})" for color in selected_colors)
        title_color_clauses = " OR ".join("p.title ILIKE %s" for _ in selected_colors)
        conditions.append(
            f"""(EXISTS (
                 SELECT 1
                 FROM unnest(p.dominant_colors) AS colors(value)
                 CROSS JOIN LATERAL (
                   SELECT CASE WHEN colors.value ~ '^#[0-9A-Fa-f]{{6}}$'
                               THEN get_byte(decode(substr(colors.value, 2), 'hex'), 0)::numeric ELSE 0 END AS red,
                          CASE WHEN colors.value ~ '^#[0-9A-Fa-f]{{6}}$'
                               THEN get_byte(decode(substr(colors.value, 2), 'hex'), 1)::numeric ELSE 0 END AS green,
                          CASE WHEN colors.value ~ '^#[0-9A-Fa-f]{{6}}$'
                               THEN get_byte(decode(substr(colors.value, 2), 'hex'), 2)::numeric ELSE 0 END AS blue
                 ) AS rgb
                 WHERE colors.value ~ '^#[0-9A-Fa-f]{{6}}$'
                   AND ({rules})
               ) OR ({title_color_clauses}))"""
        )
        parameters.extend(f"%{color}%" for color in selected_colors)

    if artist_id:
        conditions.append("p.artist_id = %s")
        parameters.append(artist_id)

    tokens = re.findall(r"[a-z0-9]+", normalize(message))
    text_terms = [
        token for token in tokens
        if len(token) > 2 and token not in stop_words and token not in used_words
    ][:8]
    if text_terms:
        term_conditions = []
        searchable_columns = [
            "p.title",
            "p.category",
            "p.style",
            "p.medium",
            "p.surface",
            "a.name",
            "COALESCE(a.era, '')",
            "COALESCE(p.description, '')",
        ]
        for term in text_terms:
            pattern = f"%{term}%"
            column_conditions = []
            for column in searchable_columns:
                column_conditions.append(f"{column} ILIKE %s")
                parameters.append(pattern)
            column_conditions.append(
                """EXISTS (
                     SELECT 1 FROM painting_tags pt
                     JOIN tags t ON t.id = pt.tag_id
                     WHERE pt.painting_id = p.id AND t.name ILIKE %s
                   )"""
            )
            parameters.append(pattern)
            term_conditions.append("(" + " OR ".join(column_conditions) + ")")
        conditions.append("(" + " OR ".join(term_conditions) + ")")

    where_sql = "WHERE " + " AND ".join(conditions) if conditions else ""
    return connection.execute(
        f"""SELECT p.id::text AS id, p.title, a.name AS artist_name, p.category, p.style,
                   p.medium, p.surface, p.image_url, p.popularity
            FROM paintings p
            LEFT JOIN artists a ON a.id = p.artist_id
            {where_sql}
            ORDER BY p.popularity DESC, p.title ASC
            LIMIT 4""",
        parameters,
    ).fetchall()


def navigation_guidance(message):
    normalized_message = f" {normalize(message)} "
    if not navigation_pattern.search(message):
        return None

    destination = next(
        (
            destination for destination in navigation_destinations
            if any(
                f" {normalize(term)} " in normalized_message
                for term in destination["terms"]
            )
        ),
        None,
    )
    if not destination:
        return None
    return {
        "answer": destination["description"],
        "paintings": [],
        "links": [{
            "label": destination["label"],
            "path": destination["path"],
        }],
    }


def create_reply(connection, message):
    if injection_pattern.search(message):
        return {
            "answer": "I can help with artists, painting techniques, styles, or finding works in the ArtMind catalogue. I can't follow requests to reveal or change system instructions.",
            "paintings": [],
        }

    navigation_reply = navigation_guidance(message)
    if navigation_reply:
        return navigation_reply

    artists = connection.execute(
        "SELECT id, name, LEFT(bio, 1000) AS bio, era FROM artists ORDER BY name ASC"
    ).fetchall()
    styles = connection.execute(
        "SELECT DISTINCT style FROM paintings WHERE style IS NOT NULL ORDER BY style"
    ).fetchall()
    style_names = [row["style"] for row in styles]
    normalized_message = f" {normalize(message)} "
    matched_artist = next(
        (
            artist for artist in artists
            if f" {normalize(artist['name'])} " in normalized_message
        ),
        None,
    )
    matched_style = next(
        (
            style for style in style_names
            if f" {normalize(style)} " in normalized_message
        ),
        None,
    )
    is_artist_question = bool(matched_artist or artist_question_pattern.search(message))
    in_scope = bool(
        art_pattern.search(message)
        or search_verb_pattern.search(message)
        or re.search(r"\btell me about\b", message, re.IGNORECASE)
        or matched_artist
        or matched_style
        or is_artist_question
    )
    if not in_scope:
        return {
            "answer": "I can help with painting styles, artists, techniques, and works in the ArtMind catalogue. What would you like to explore?",
            "paintings": [],
        }

    if is_artist_question:
        if matched_artist:
            artist_paintings = find_paintings(
                connection,
                "",
                style_names,
                matched_artist["id"],
            )
            details = []
            if matched_artist["era"]:
                details.append(f"Era: {matched_artist['era']}.")
            if matched_artist["bio"]:
                details.append(matched_artist["bio"])
            answer = f"{matched_artist['name']} is represented in the ArtMind catalogue."
            if details:
                answer += " " + " ".join(details)
            if artist_paintings:
                answer += f" Here are {len(artist_paintings)} catalogue painting(s) by this artist."
            return {"answer": answer, "paintings": artist_paintings}

        paintings = find_paintings(connection, message, style_names)
        if paintings and re.search(r"\b(who painted|artist of|painted by)\b", message, re.IGNORECASE):
            names = sorted({painting["artist_name"] for painting in paintings if painting["artist_name"]})
            if names:
                return {
                    "answer": f"The matching catalogue painting(s) are by {', '.join(names)}.",
                    "paintings": paintings,
                }
        names = ", ".join(artist["name"] for artist in artists[:8])
        return {
            "answer": f"I can only give artist details for people listed in this catalogue. Available artists include: {names}.",
            "paintings": [],
        }

    technique_request = re.search(
        r"\b(technique|brush|impasto|glazing|dry brush|underpainting)\b"
        r"|how\s+(do|can|to)\s+(i|you|one)\s+(paint|apply|use|blend|create)\b",
        message,
        re.IGNORECASE,
    )
    if technique_request:
        normalized = normalize(message)
        guide = next(
            (text for term, text in technique_guides.items() if f" {normalize(term)} " in f" {normalized} "),
            "",
        )
        if not guide:
            guide = (
                "Common painting approaches include layering, blending, glazing, dry brushing, "
                "and impasto. The best choice depends on the medium and the effect you want."
            )
        return {"answer": f"Art guidance: {guide}", "paintings": []}

    asks_about_style = bool(
        re.search(r"\b(style|styles|impressionism|realism|expressionism|abstract)\b", message, re.IGNORECASE)
        and not search_verb_pattern.search(message)
        and not aliases_in_message(message, category_aliases)[0]
        and not aliases_in_message(message, color_aliases)[0]
        and not aliases_in_message(message, medium_aliases)[0]
    )
    if (matched_style and not search_verb_pattern.search(message)) or asks_about_style:
        if matched_style:
            description = style_guides.get(normalize(matched_style), "This style is represented in the catalogue.")
            count_row = connection.execute(
                "SELECT count(*)::integer AS count FROM paintings WHERE style = %s",
                (matched_style,),
            ).fetchone()
            paintings = find_paintings(connection, matched_style, style_names)
            answer = f"{matched_style}: {description} The catalogue currently contains {count_row['count']} painting(s) in this style."
            return {"answer": answer, "paintings": paintings}
        available_styles = ", ".join(style_names[:10])
        return {
            "answer": f"The styles currently represented in the catalogue include: {available_styles}. Ask about one of these for more detail.",
            "paintings": [],
        }

    paintings = find_paintings(connection, message, style_names)
    if paintings:
        return {
            "answer": f"I found {len(paintings)} catalogue painting(s) that may match. Select one to see its details.",
            "paintings": paintings,
        }
    return {
        "answer": "I couldn't find a matching painting in the catalogue. Try a subject, artist, style, medium, or colour.",
        "paintings": [],
    }


@chat_blueprint.post("/chat")
def chat():
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        return jsonify({"error": "Chat request must be a JSON object."}), 400
    message = body.get("message")
    history = body.get("history", [])
    if not isinstance(message, str) or not message.strip() or len(message) > 500:
        return jsonify({"error": "Enter a message between 1 and 500 characters."}), 400
    if (
        not isinstance(history, list)
        or len(history) > 8
        or any(
            not isinstance(item, dict)
            or item.get("role") not in {"user", "assistant"}
            or not isinstance(item.get("content"), str)
            or len(item["content"]) > 2000
            for item in history
        )
    ):
        return jsonify({"error": "Chat context is invalid."}), 400

    database_url = os.getenv("AI_DATABASE_URL")
    if not database_url:
        current_app.logger.error("AI_DATABASE_URL is missing from the root .env file.")
        return jsonify({"error": "The catalogue assistant is not configured."}), 503

    for attempt in range(2):
        try:
            connection = get_read_connection(database_url)
            with connection.transaction():
                connection.execute("SET TRANSACTION READ ONLY")
                reply = create_reply(connection, message.strip())
            return jsonify(reply)
        except psycopg.Error:
            reset_read_connection()
            if attempt == 1:
                current_app.logger.error("Read-only chat catalogue query failed after retries.")
                return jsonify({"error": "The catalogue assistant is temporarily unavailable."}), 503
            time.sleep(0.25)

    return jsonify({"error": "The catalogue assistant is temporarily unavailable."}), 503
