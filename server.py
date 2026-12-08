from flask import Flask, Response, jsonify, request, send_from_directory, stream_with_context
from rag_core import (
    MAX_QUESTION_LEN,
    check_rate_limit,
    get_sarcastic_error,
    load_vector_records,
    stream_rag_chat,
)

app = Flask(__name__, static_folder="static", static_url_path="/static")
app.config["SEND_FILE_MAX_AGE_DEFAULT"] = 0


@app.route("/")
def index():
    return send_from_directory("static", "index.html")


@app.route("/api/health")
def health():
    try:
        records = load_vector_records()
        return jsonify({"status": "ok", "chunks": len(records)})
    except Exception as exc:
        return jsonify({"status": "error", "detail": str(exc)}), 500


@app.route("/api/chat", methods=["POST"])
def api_chat():
    body = request.get_json(silent=True) or {}
    question = (body.get("question") or "").strip()
    active_section = (body.get("section") or "").strip()
    lang = "en" if body.get("lang") == "en" else "tr"
    raw_history = body.get("history") if isinstance(body.get("history"), list) else []
    history = [
        {"role": "model" if item.get("role") == "model" else "user", "text": str(item.get("text", ""))[:600]}
        for item in raw_history[-10:]
        if isinstance(item, dict) and item.get("text")
    ]

    client_ip = request.headers.get("X-Forwarded-For", request.remote_addr or "unknown").split(",")[0].strip()
    if not check_rate_limit(client_ip):
        return jsonify({"error": get_sarcastic_error(lang)}), 429

    if not question:
        return jsonify({"error": "Boş soru gönderilemez." if lang == "tr" else "Question cannot be empty."}), 400
    if len(question) > MAX_QUESTION_LEN:
        return jsonify({"error": f"Soru en fazla {MAX_QUESTION_LEN} karakter olabilir."}), 400

    try:
        gen = stream_rag_chat(question=question, active_section=active_section, lang=lang, history=history)
        first_chunk = next(gen)
    except Exception as exc:
        print(f"[ERROR][LOCAL_CHAT] {exc}")
        return jsonify({"error": get_sarcastic_error(lang)}), 500

    def full_stream():
        yield first_chunk
        yield from gen

    return Response(
        stream_with_context(full_stream()),
        mimetype="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


if __name__ == "__main__":
    print("=== Tobi Defter Portfolyo Sunucusu Başlatılıyor: http://127.0.0.1:5000 ===")
    app.run(host="127.0.0.1", port=5000, debug=False)
