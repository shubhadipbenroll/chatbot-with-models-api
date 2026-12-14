import os

import openai
from flask import Blueprint, current_app, jsonify, request
from openai import OpenAI, OpenAIError

from metrics import get_system_metrics


online_bp = Blueprint("online", __name__)
NVIDIA_BASE_URL = os.getenv(
    "NVIDIA_BASE_URL", "https://integrate.api.nvidia.com/v1"
)
PREFERRED_CHAT_MODEL = "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning"

print("OpenAI Python SDK installed successfully!")
print("Version:", openai.__version__)


def create_client():
    api_key = os.getenv("NVIDIA_API_KEY")
    if not api_key:
        raise RuntimeError("NVIDIA_API_KEY is missing.")
    return OpenAI(api_key=api_key, base_url=NVIDIA_BASE_URL)


@online_bp.get("/api/online/models")
def online_models():
    try:
        client = create_client()
        models = client.models.list()
    except RuntimeError as error:
        return jsonify({"error": str(error)}), 503
    except OpenAIError as error:
        return jsonify({"error": "Could not fetch online models.", "details": str(error)}), 502

    model_ids = [
        model.id
        for model in models.data
        if getattr(model, "id", None)
    ]
    model_ids.sort(key=lambda model_id: model_id != PREFERRED_CHAT_MODEL)
    return jsonify({"models": model_ids})


@online_bp.post("/api/online/chat")
def online_chat():
    payload = request.get_json(silent=True) or {}
    model = payload.get("model")
    prompt = payload.get("prompt")

    if not model or not prompt:
        return jsonify({"error": "Both model and prompt are required."}), 400
    try:
        client = create_client()
        response = client.chat.completions.create(
            model=model,
            messages=[{"role": "user", "content": prompt}],
        )
    except RuntimeError as error:
        current_app.logger.warning("Online chat request is unavailable: %s", error)
        return jsonify({"error": str(error)}), 503
    except OpenAIError as error:
        current_app.logger.error("Online chat request failed: %s", error)
        return jsonify({"error": "The online model request failed.", "details": str(error)}), 502

    content = response.choices[0].message.content
    return jsonify({"response": content or ""})


@online_bp.get("/api/online/metrics")
def online_metrics():
    return jsonify(get_system_metrics())
