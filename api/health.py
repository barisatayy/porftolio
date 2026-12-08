from flask import Flask, jsonify
from rag_core import load_vector_records

app = Flask(__name__)


@app.route("/api/health", methods=["GET"])
def api_health():
    try:
        records = load_vector_records()
        return jsonify({"status": "ok", "chunks": len(records)})
    except Exception as exc:
        return jsonify({"status": "error", "detail": str(exc)}), 500
