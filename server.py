from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
import urllib.error
import urllib.request


HOST = "127.0.0.1"
PORT = int(os.environ.get("PORT", "5173"))
OPENAI_URL = "https://api.openai.com/v1/responses"
ALLOWED_MODELS = {"gpt-5.5", "gpt-5.4-mini"}
ALLOWED_REASONING = {"none", "low", "medium", "high", "xhigh"}


class ChatHandler(SimpleHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/api/chat":
            self.send_json({"error": "Not found"}, 404)
            return

        api_key = os.environ.get("OPENAI_API_KEY")
        if not api_key:
            self.send_json({"error": "OPENAI_API_KEY is not set in this terminal."}, 500)
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            payload = json.loads(self.rfile.read(length).decode("utf-8"))
            model = payload.get("model") if payload.get("model") in ALLOWED_MODELS else "gpt-5.5"
            reasoning_effort = payload.get("reasoningEffort")
            if reasoning_effort not in ALLOWED_REASONING:
                reasoning_effort = "medium"

            messages = payload.get("messages", [])
            transcript = build_transcript(messages)
            if not transcript.strip():
                self.send_json({"error": "Send a message first."}, 400)
                return

            response_payload = {
                "model": model,
                "instructions": (
                    "You are ChatGPT inside a local ChatGPT 5.5 clone. "
                    "Answer naturally, accurately, and helpfully. "
                    "Keep formatting clear and avoid claiming to be the official ChatGPT product."
                ),
                "input": transcript,
                "reasoning": {"effort": reasoning_effort},
            }

            answer = call_openai(api_key, response_payload)
            self.send_json({"content": answer})
        except urllib.error.HTTPError as error:
            detail = error.read().decode("utf-8", errors="replace")
            self.send_json({"error": parse_openai_error(detail)}, error.code)
        except Exception as error:
            self.send_json({"error": str(error)}, 500)

    def send_json(self, payload, status=200):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def build_transcript(messages):
    lines = []
    for message in messages[-24:]:
        role = message.get("role")
        content = str(message.get("content", "")).strip()
        if role not in {"user", "assistant"} or not content:
            continue
        speaker = "User" if role == "user" else "Assistant"
        lines.append(f"{speaker}: {content}")
    return "\n\n".join(lines)


def call_openai(api_key, payload):
    request = urllib.request.Request(
        OPENAI_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=120) as response:
        data = json.loads(response.read().decode("utf-8"))
    return extract_text(data)


def extract_text(data):
    if data.get("output_text"):
        return data["output_text"]

    pieces = []
    for item in data.get("output", []):
        for content in item.get("content", []):
            text = content.get("text")
            if text:
                pieces.append(text)

    if pieces:
        return "\n".join(pieces)
    return ""


def parse_openai_error(detail):
    try:
        data = json.loads(detail)
        return data.get("error", {}).get("message") or detail
    except json.JSONDecodeError:
        return detail or "OpenAI API request failed."


if __name__ == "__main__":
    server = ThreadingHTTPServer((HOST, PORT), ChatHandler)
    print(f"ChatGPT 5.5 clone running at http://localhost:{PORT}")
    print("Press Ctrl+C to stop.")
    server.serve_forever()
