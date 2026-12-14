import os

import requests
from flask import Blueprint, jsonify, request

from metrics import get_system_metrics


offline_bp = Blueprint("offline", __name__)
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/")


@offline_bp.get("/api/offline/models")
def offline_models():
    try:
        response = requests.get(f"{OLLAMA_BASE_URL}/api/tags", timeout=10)
        response.raise_for_status()
    except requests.RequestException as error:
        return (
            jsonify(
                {
                    "error": (
                        "Could not connect to Ollama. Start Ollama and verify "
                        "OLLAMA_BASE_URL."
                    ),
                    "details": str(error),
                }
            ),
            503,
        )

    models = response.json().get("models", [])
    return jsonify({"models": [model["name"] for model in models if model.get("name")]})


@offline_bp.post("/api/offline/chat")
def offline_chat():
    payload = request.get_json(silent=True) or {}
    model = payload.get("model")
    prompt = payload.get("prompt")

    if not model or not prompt:
        return jsonify({"error": "Both model and prompt are required."}), 400

    try:
        response = requests.post(
            f"{OLLAMA_BASE_URL}/api/chat",
            json={
                "model": model,
                "messages": [{"role": "user", "content": prompt}],
                "stream": False,
            },
            timeout=120,
        )
        response.raise_for_status()
    except requests.RequestException as error:
        return (
            jsonify(
                {
                    "error": "Ollama could not complete the request.",
                    "details": str(error),
                }
            ),
            503,
        )

    message = response.json().get("message", {})
    return jsonify({"response": message.get("content", "")})


@offline_bp.get("/api/offline/metrics")
def offline_metrics():
    return jsonify(get_system_metrics())
