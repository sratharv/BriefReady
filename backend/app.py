
import os
import json
from flask import Flask, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv
from google import genai

load_dotenv()

app = Flask(__name__)
CORS(app)

api_key = os.getenv("GEMINI_API_KEY")

client = genai.Client(api_key=api_key)


@app.route("/analyse", methods=["POST"])
def analyse():

    data = request.get_json()
    user_request = data.get("request", "").strip()

    if not user_request:
        return jsonify({"error": "Please enter a request"}), 400

    prompt = f"""
    You are BriefReady, an expert project analyst.

    Analyse this client request:
    {user_request}

    Return JSON with these fields:
    confirmed: Clearly stated requirements.
    unclear: Vague or confusing requirements.
    missing: Important missing information.
    brief: Structured project brief.
    checklist: Deliverables checklist.
    questions: Questions for the client.

    Never invent requirements.
    Use only confirmed information in the brief.
    """

    try:
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt,
            config={
                "response_mime_type": "application/json"
            }
        )

        result = json.loads(response.text)
        return jsonify(result)

    except Exception as e:
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    app.run(debug=True, port=5000)