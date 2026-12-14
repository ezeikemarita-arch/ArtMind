import os
import time
from pathlib import Path

import psycopg
from dotenv import load_dotenv
from flask import Flask, jsonify
from src.chat import chat_blueprint
from src.recognition import recognition_blueprint
from src.summaries import summary_blueprint
from src.tagging import tagging_blueprint

project_root = Path(__file__).resolve().parents[2]
load_dotenv(project_root / ".env")

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 5 * 1024 * 1024
app.register_blueprint(chat_blueprint)
app.register_blueprint(recognition_blueprint)
app.register_blueprint(summary_blueprint)
app.register_blueprint(tagging_blueprint)


@app.get("/health")
def health():
    database_url = os.getenv("AI_DATABASE_URL")
    if not database_url:
        app.logger.error("AI_DATABASE_URL is missing from the root .env file.")
        return jsonify({"service": "artmind-ai", "status": "degraded", "database": "unavailable"}), 503

    for attempt in range(3):
        try:
            with psycopg.connect(database_url, connect_timeout=4) as connection:
                with connection.transaction():
                    connection.execute("SET TRANSACTION READ ONLY")
                    connection.execute(
                        """SELECT p.id, p.dominant_colors, a.name
                           FROM paintings p
                           LEFT JOIN artists a ON a.id = p.artist_id
                           LIMIT 1"""
                    )
            return jsonify({"service": "artmind-ai", "status": "ok", "database": "ok"})
        except psycopg.Error as error:
            if attempt == 2:
                app.logger.error("Read-only Neon health check failed after retries: %s", error)
                return jsonify({"service": "artmind-ai", "status": "degraded", "database": "unavailable"}), 503
            time.sleep(0.25 * (2**attempt))

    return jsonify({"service": "artmind-ai", "status": "degraded", "database": "unavailable"}), 503
