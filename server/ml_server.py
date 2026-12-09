import base64
import io
import json
import os
import sys
import zlib

# Force UTF-8 output on Windows (avoids cp1252 emoji crash)
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8')

import requests
from dotenv import load_dotenv
from flask import Flask, request, jsonify
from flask_cors import CORS
from PIL import Image
import google.generativeai as genai

load_dotenv(os.path.join(os.path.dirname(__file__), '.env'))

SANKET_API_URL = (os.getenv('SANKET_API_URL') or '').strip().rstrip('/')
GEMINI_API_KEY = (os.getenv('GEMINI_API_KEY') or '').strip()

GEMINI_MODEL_NAME = 'gemini-3.5-flash-lite'
gemini_model = None
if GEMINI_API_KEY:
    genai.configure(api_key=GEMINI_API_KEY)
    gemini_model = genai.GenerativeModel(
        GEMINI_MODEL_NAME,
        generation_config={
            'response_mime_type': 'application/json',
            'temperature': 0.1,
        },
    )

if not SANKET_API_URL and not gemini_model:
    print("ERROR: Set SANKET_API_KEY/SANKET_API_URL or GEMINI_API_KEY in server/.env.", file=sys.stderr)
    sys.exit(1)

ISL_PROMPT = (
    "These sequential webcam frames show a person performing an Indian Sign Language (ISL) "
    "gesture or short phrase. Look at their hand shapes, finger positions, movement across the frames, "
    "and facial expression. Translate the ISL sign into the exact English word or short phrase.\n"
    "Rules:\n"
    "- Return ONLY JSON: {\"text\": \"<word or short phrase>\", \"confidence\": <0.0 to 1.0>}.\n"
    "- Keep \"text\" concise (1-4 words, e.g. \"Bad\", \"Good\", \"Hello\", \"Thank you\", \"I need water\").\n"
    "- If the person is just resting, adjusting the camera, or no clear sign is being performed, "
    "return {\"text\": \"\", \"confidence\": 0.0}."
)

app = Flask(__name__)
CORS(app)

if SANKET_API_URL:
    print(f"[ML Server] ✅ Forwarding /predict_frames to Sanket Colab GPU at {SANKET_API_URL}")
else:
    print(f"[ML Server] ✅ Gemini Vision ready ({GEMINI_MODEL_NAME})")


def decode_base64_image(data_url):
    if ',' in data_url:
        data_url = data_url.split(',', 1)[1]
    img_bytes = base64.b64decode(data_url)
    return Image.open(io.BytesIO(img_bytes)).convert('RGB')


@app.route('/health', methods=['GET'])
def health():
    if SANKET_API_URL:
        return jsonify({
            'status': 'ok',
            'modelLoaded': True,
            'modelType': f'Sanket-Colab-GPU ({SANKET_API_URL})',
            'mode': 'sanket-gpu',
            'outputClasses': 250,
        })
    return jsonify({
        'status': 'ok',
        'modelLoaded': True,
        'modelType': f'GeminiVision ({GEMINI_MODEL_NAME})',
        'mode': 'gemini-vision',
        'outputClasses': 'open-vocabulary',
    })


@app.route('/reset', methods=['POST'])
def reset_buffer():
    return jsonify({'status': 'ok'})


@app.route('/predict_frames', methods=['POST'])
def predict_frames():
    data = request.get_json(force=True, silent=True)
    if not data or not data.get('frames'):
        return jsonify({'error': 'Missing "frames" array in request body'}), 400

    raw_frames = data['frames'][:8]

    if SANKET_API_URL:
        try:
            resp = requests.post(
                f"{SANKET_API_URL}/predict_frames",
                json={'frames': raw_frames},
                timeout=30,
            )
            return jsonify(resp.json()), resp.status_code
        except Exception as e:
            return jsonify({'error': f'Sanket Colab GPU request failed: {e}'}), 502

    try:
        pil_images = [decode_base64_image(f) for f in raw_frames]
        response = gemini_model.generate_content([ISL_PROMPT, *pil_images])
        raw_text = (response.text or '').strip()

        parsed = json.loads(raw_text)
        text = str(parsed.get('text', '')).strip()
        confidence = float(parsed.get('confidence', 0.0))

        if not text or confidence < 0.35:
            return jsonify({
                'signId': -1,
                'label': '',
                'displayText': '',
                'ttsText': '',
                'confidence': confidence,
            })

        sign_id = zlib.crc32(text.lower().encode('utf-8')) & 0x7FFFFFFF
        return jsonify({
            'signId': sign_id,
            'label': text.upper(),
            'displayText': f'🤟 {text}',
            'ttsText': text,
            'confidence': confidence,
        })

    except Exception as e:
        import traceback; traceback.print_exc()
        return jsonify({'error': str(e)}), 500


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5001, debug=False)
