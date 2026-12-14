# Local AI Test Bench

A four-tab Flask application for testing local Ollama models and NVIDIA-hosted
models while monitoring machine CPU, memory, and disk usage.

## Project structure

```text
chatbot-with-models-api/
├── app.py                 # Flask server and web entry point
├── offline_mode.py        # Ollama model and chat endpoints
├── online_mode.py         # NVIDIA/OpenAI-compatible endpoints
├── metrics.py             # Shared CPU, memory, and disk metrics
├── templates/index.html    # Four-tab web interface
├── static/app.js           # UI behavior and API calls
├── static/styles.css       # Responsive interface styles
├── requirements.txt        # Python dependencies
├── config.env.example      # Configuration template
└── README.md
```

## Requirements

- Python 3.10 or newer
- Ollama installed and running for offline mode
- Internet access and a valid NVIDIA API key for online mode
- A free API key from NVIDIA NIM

## Setup

1. Create and activate a virtual environment:

   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   ```

2. Install the OpenAI SDK and the remaining dependencies:

   ```bash
   python3 -m pip install openai
   python3 -m pip install -r requirements.txt
   ```

3. Create `config.env` from the example:

   ```bash
   cp config.env.example config.env
   ```

4. Add your own NVIDIA API key to `config.env`:

   ```dotenv
   NVIDIA_API_KEY=your_nvidia_api_key
   NVIDIA_BASE_URL=https://integrate.api.nvidia.com/v1
   OLLAMA_BASE_URL=http://localhost:11434
   ```

   `config.env` is ignored by Git. Never commit a real API key.

## Run

Start Ollama in a separate terminal:

```bash
ollama serve
```

Activate the virtual environment in the terminal where you will run the app:

```bash
source .venv/bin/activate
```

Then start the Flask application:

```bash
python3 app.py
```

You can also run the app without activating the environment:

```bash
.venv/bin/python app.py
```

Do not run `python3 app.py` before activating `.venv`; on macOS, that
may resolve to the system Python, which does not contain the project
dependencies.

Open <http://127.0.0.1:5001>.

The application loads `config.env` automatically. The server uses
`127.0.0.1:5001` by default because macOS uses port 5000 for
ControlCenter/AirTunes. Set `APP_PORT` in `config.env` to use another port.

## Four-tab workflow

1. **Offline models** — loads the models from Ollama, lets you select one, and
   sends chat prompts to the selected local model. Disconnect the internet to
   verify that this tab continues to work.
2. **Offline metrics** — refreshes CPU, memory, and disk usage every three
   seconds while using local models.
3. **Online models** — loads models exposed by the configured NVIDIA
   OpenAI-compatible API, lets you select one, and sends chat prompts online.
4. **Online metrics** — refreshes CPU, memory, and disk usage every three
   seconds while using API-hosted models.

Chat replies render Markdown locally, including headings, bold/italic text,
lists, links, tables, blockquotes, horizontal rules, inline code, and fenced
code blocks. This formatting works in both chat tabs without an internet
connection.

## Configuration

| Variable | Purpose | Default |
| --- | --- | --- |
| `NVIDIA_API_KEY` | NVIDIA API key for online mode | Required |
| `NVIDIA_BASE_URL` | OpenAI-compatible NVIDIA API URL | `https://integrate.api.nvidia.com/v1` |
| `OLLAMA_BASE_URL` | Ollama HTTP API URL | `http://localhost:11434` |

You can export variables in your shell instead of using `config.env`.

## API routes

| Route | Method | Purpose |
| --- | --- | --- |
| `/api/offline/models` | GET | List Ollama models |
| `/api/offline/chat` | POST | Chat with a selected Ollama model |
| `/api/offline/metrics` | GET | Read local machine metrics |
| `/api/online/models` | GET | List models from the configured API |
| `/api/online/chat` | POST | Chat with a selected API model |
| `/api/online/metrics` | GET | Read local machine metrics |

The server returns explicit JSON errors if Ollama is unavailable, the API key
is missing, or a provider request fails.
