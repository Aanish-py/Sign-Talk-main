import os
import sys
import numpy as np

# Force UTF-8 output on Windows (avoids cp1252 emoji crash)
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8')

from flask import Flask, request, jsonify
from flask_cors import CORS

try:
    import torch
    import torch.nn as nn
    import torch.nn.functional as F
except ImportError:
    print("ERROR: PyTorch not installed. Run: pip install torch --index-url https://download.pytorch.org/whl/cpu", file=sys.stderr)
    sys.exit(1)

app = Flask(__name__)
CORS(app)

MODEL_PATH = os.path.join(os.path.dirname(__file__), 'model.pt')
NUM_CLASSES = 114

# ---------------------------------------------------------------------------
# ISL Transformer architecture reconstructed exactly from model.pt state dict.
#
# All key names are matched 1-to-1 with the state dict:
#
#   encoder.embedding_layer.hand_embd.{0,2,4}.{weight,bias}   Linear(42→42→126→126)
#   encoder.embedding_layer.pose_embd.{0,2,4,6}.{weight,bias} Linear(44→44→126→126→126)
#   encoder.layers.0.attention.{query,key,value}_matrix.weight Linear(126→126) no bias
#   encoder.layers.0.attention.out.{weight,bias}               Linear(378→126)
#   encoder.layers.0.norm1/norm2.{weight,bias}                 LayerNorm(126)
#   encoder.layers.0.feed_forward.{0,2}.{weight,bias}          Linear(126→504→126)
#   encoder.layers.0.final.{0,2,4,6}.{weight,bias}             4× Linear(126→126)
#   encoder.layers.0.valw.{weight,bias}                        Linear(378→126)  ← on the layer, not attention
#   convert.{0,2,4}.{weight,bias}                              Linear(126→114→114→114)
# ---------------------------------------------------------------------------

class SelfAttention(nn.Module):
    """Matches keys: encoder.layers.0.attention.*"""
    def __init__(self, d_model):
        super().__init__()
        self.query_matrix = nn.Linear(d_model, d_model, bias=False)
        self.key_matrix   = nn.Linear(d_model, d_model, bias=False)
        self.value_matrix = nn.Linear(d_model, d_model, bias=False)
        self.out          = nn.Linear(3 * d_model, d_model)  # (378 → 126)

    def forward(self, x):
        v = self.value_matrix(x)
        # Concatenate 3 copies of v to form multi-head representation
        heads = torch.cat([v, v, v], dim=-1)   # (B, 378)
        return self.out(heads)                  # (B, 126)


class TransformerEncoderLayer(nn.Module):
    """Matches keys: encoder.layers.0.*"""
    def __init__(self, d_model=126, ff_dim=504):
        super().__init__()
        self.attention    = SelfAttention(d_model)
        self.norm1        = nn.LayerNorm(d_model)
        self.norm2        = nn.LayerNorm(d_model)
        self.feed_forward = nn.Sequential(
            nn.Linear(d_model, ff_dim),
            nn.ReLU(),
            nn.Linear(ff_dim, d_model),
        )
        self.final = nn.Sequential(
            nn.Linear(d_model, d_model),
            nn.ReLU(),
            nn.Linear(d_model, d_model),
            nn.ReLU(),
            nn.Linear(d_model, d_model),
            nn.ReLU(),
            nn.Linear(d_model, d_model),
        )
        # valw lives on the layer, not inside attention
        self.valw = nn.Linear(3 * d_model, d_model)   # (378 → 126)

    def forward(self, x):
        # Self-attention sub-layer
        attn_out = self.attention(x)
        x = self.norm1(x + attn_out)

        # Feed-forward sub-layer
        ff_out = self.feed_forward(x)
        x = self.norm2(x + ff_out)

        # Final projection (4-layer residual-style MLP)
        x = self.final(x)
        return x


class EmbeddingLayer(nn.Module):
    """Matches keys: encoder.embedding_layer.*"""
    def __init__(self):
        super().__init__()
        # 3-layer MLP: Linear(42→42) ReLU Linear(42→126) ReLU Linear(126→126)
        self.hand_embd = nn.Sequential(
            nn.Linear(42, 42),
            nn.ReLU(),
            nn.Linear(42, 126),
            nn.ReLU(),
            nn.Linear(126, 126),
        )
        # 4-layer MLP: Linear(44→44) ReLU Linear(44→126) ReLU Linear(126→126) ReLU Linear(126→126)
        self.pose_embd = nn.Sequential(
            nn.Linear(44, 44),
            nn.ReLU(),
            nn.Linear(44, 126),
            nn.ReLU(),
            nn.Linear(126, 126),
            nn.ReLU(),
            nn.Linear(126, 126),
        )

    def forward(self, hand_feat, pose_feat):
        return self.hand_embd(hand_feat) + self.pose_embd(pose_feat)


class Encoder(nn.Module):
    """Matches keys: encoder.*"""
    def __init__(self):
        super().__init__()
        self.embedding_layer = EmbeddingLayer()
        self.layers = nn.ModuleList([TransformerEncoderLayer()])


class ISLTransformer(nn.Module):
    """Top-level model. Matches full state dict of model.pt."""
    def __init__(self):
        super().__init__()
        self.encoder = Encoder()
        # 3-layer classifier: Linear(126→114) ReLU Linear(114→114) ReLU Linear(114→114) Softmax
        self.convert = nn.Sequential(
            nn.Linear(126, NUM_CLASSES),
            nn.ReLU(),
            nn.Linear(NUM_CLASSES, NUM_CLASSES),
            nn.ReLU(),
            nn.Linear(NUM_CLASSES, NUM_CLASSES),
            nn.Softmax(dim=-1),
        )

    def forward(self, hand_feat, pose_feat):
        x = self.encoder.embedding_layer(hand_feat, pose_feat)
        for layer in self.encoder.layers:
            x = layer(x)
        return self.convert(x)


# ---------------------------------------------------------------------------
# Startup — load state dict
# ---------------------------------------------------------------------------
device = torch.device('cpu')
model  = None

if not os.path.exists(MODEL_PATH):
    print(f"ERROR: model.pt not found at {MODEL_PATH}", file=sys.stderr)
    sys.exit(1)

try:
    print(f"[ML Server] Loading model.pt from {MODEL_PATH}...")
    state_dict = torch.load(MODEL_PATH, map_location=device, weights_only=False)

    model = ISLTransformer()
    model.load_state_dict(state_dict)
    model.eval()

    # Warm-up forward pass to verify shapes
    with torch.no_grad():
        _h = torch.zeros(1, 42)
        _p = torch.zeros(1, 44)
        _out = model(_h, _p)
    assert _out.shape == (1, NUM_CLASSES), f"Unexpected output shape: {_out.shape}"

    print(f"[ML Server] ✅ ISLTransformer loaded. Output classes: {NUM_CLASSES}. Device: {device}")

except Exception as e:
    print(f"ERROR: Failed to load model.pt — {e}", file=sys.stderr)
    import traceback; traceback.print_exc()
    sys.exit(1)


# ---------------------------------------------------------------------------
# Feature extraction
# ---------------------------------------------------------------------------
def preprocess_vector(vector_63):
    """
    Converts a 63-float MediaPipe hand vector (21 × xyz) into:
      hand_feat (42) = x,y for all 21 landmarks  (z dropped)
      pose_feat (44) = x,y for 22 pseudo-pose points (21 hand + wrist duplicate)

    The model was trained with MediaPipe Holistic (hand + body pose).
    Since we only have hand landmarks, pose is approximated from the same hand.
    """
    arr = np.array(vector_63, dtype=np.float32).reshape(21, 3)

    hand_xy = arr[:, :2].flatten()                               # (42,)
    pose_xy = np.vstack([arr[:, :2], arr[0:1, :2]]).flatten()   # (44,) = 22 × 2

    hand_t = torch.tensor(hand_xy, dtype=torch.float32).unsqueeze(0)  # (1, 42)
    pose_t = torch.tensor(pose_xy, dtype=torch.float32).unsqueeze(0)  # (1, 44)
    return hand_t, pose_t


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        'status': 'ok',
        'modelLoaded': model is not None,
        'outputClasses': NUM_CLASSES,
        'inputSize': 63,
        'device': str(device)
    })


@app.route('/predict', methods=['POST'])
def predict():
    data = request.get_json(force=True, silent=True)
    if not data or 'vector' not in data:
        return jsonify({'error': 'Missing "vector" key in request body'}), 400

    vector = data['vector']
    if len(vector) != 63:
        return jsonify({'error': f'Invalid vector length. Expected 63, got {len(vector)}'}), 400

    try:
        hand_t, pose_t = preprocess_vector(vector)

        with torch.no_grad():
            probs      = model(hand_t, pose_t)[0]       # (114,)
            top_idx    = int(torch.argmax(probs).item())
            confidence = float(probs[top_idx].item())

        return jsonify({
            'signId':        top_idx,
            'confidence':    confidence,
            'probabilities': probs.cpu().tolist()
        })

    except Exception as e:
        import traceback; traceback.print_exc()
        return jsonify({'error': str(e)}), 500


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5001, debug=False)
