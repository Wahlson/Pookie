"""Flask entry point for the Pookie lead finder."""
from __future__ import annotations

import re

from flask import Flask, jsonify, render_template, request

from scanner import scan_many

app = Flask(__name__)


@app.route("/")
def index():
    return render_template("index.html")


@app.post("/scan")
def scan():
    data = request.get_json(silent=True) or request.form
    keywords = (data.get("keywords") or "").strip()
    icp = (data.get("icp") or "").strip()
    urls_raw = (data.get("urls") or "").strip()

    if not urls_raw:
        return jsonify({"error": "Provide at least one website URL."}), 400
    if not keywords and not icp:
        return jsonify({"error": "Provide keywords or an ICP description."}), 400

    urls = [u for u in re.split(r"[\s,]+", urls_raw) if u]
    if len(urls) > 30:
        return jsonify({"error": "Please submit 30 URLs or fewer per scan."}), 400

    results = scan_many(urls, keywords, icp)
    return jsonify({"results": results})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)
