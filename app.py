import os
from pathlib import Path

from flask import Flask, jsonify, render_template
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / "config.env")

from offline_mode import offline_bp
from online_mode import online_bp


app = Flask(
    __name__,
    template_folder=str(BASE_DIR / "templates"),
    static_folder=str(BASE_DIR / "static"),
)

app.register_blueprint(offline_bp)
app.register_blueprint(online_bp)


@app.get("/")
def index():
    return render_template("index.html")


@app.errorhandler(404)
def not_found(_error):
    return jsonify({"error": "Endpoint not found"}), 404


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=int(os.getenv("APP_PORT", "5001")),
        debug=True,
    )
