import io
import json
import os
import sys
import warnings

os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
try:
    import truststore
    truststore.inject_into_ssl()
except Exception:
    pass

import requests
import torch
import open_clip
from PIL import Image

warnings.filterwarnings("ignore")

# Use ViT-B-32-quickgelu with OpenAI CLIP weights (fast on CPU, strong zero-shot accuracy)
CLIP_MODEL_NAME = os.environ.get("CLIP_MODEL_NAME", "ViT-B-32-quickgelu")
CLIP_WEIGHTS_URL = os.environ.get(
    "CLIP_WEIGHTS_URL",
    "https://huggingface.co/timm/vit_base_patch32_clip_224.openai/resolve/main/open_clip_model.safetensors",
)
CLIP_CACHE_PATH = os.environ.get(
    "CLIP_CACHE_PATH",
    os.path.join(os.path.expanduser("~"), ".cache", "clip", "vit_b_32_openai.safetensors"),
)

# Minimum raw CLIP cosine similarity required to even consider an image a civic issue
MIN_CIVIC_SIMILARITY = float(os.environ.get("CLIP_MIN_CIVIC_SIMILARITY", "0.21"))
# Reject when reject_score exceeds (civic_score - CIVIC_ADVANTAGE_MARGIN)
# Positive margin means civic must clearly beat non-civic; negative means slight tolerance
CIVIC_MARGIN = float(os.environ.get("CLIP_CIVIC_MARGIN", "0.0"))

CIVIC_PROMPTS = [
    ("pothole", "an outdoor road photo showing a pothole, broken asphalt, or damaged street surface"),
    ("pothole", "a cracked road or damaged pavement with holes on a public street"),
    ("streetlight", "an outdoor photo of a broken streetlight, damaged street lamp pole, or non-working street light"),
    ("streetlight", "a fallen or damaged electric street light pole on a road"),
    ("garbage", "an outdoor photo of a garbage pile, trash dump, or overflowing waste bin on a street"),
    ("garbage", "litter, plastic waste, discarded trash, or waste pile on a road or ground"),
    ("water_leakage", "an outdoor photo of water pipe leakage, burst water main, or water flooding on a street"),
    ("water_leakage", "water leaking or gushing from a broken municipal pipe onto the road"),
    ("drainage", "an outdoor photo of an overflowing drainage gutter, open manhole, or blocked sewer on a street"),
    ("drainage", "clogged storm drain or stagnant sewage water overflowing on a public road"),
]

NON_CIVIC_PROMPTS = [
    ("person or selfie", "a photo of a person, human face, portrait, or selfie"),
    ("vehicle", "a closeup photo of a car, motorcycle, scooter, bus, or parked vehicle"),
    ("floor or wall tiles", "indoor ceramic floor tiles, marble tiles, bathroom tiles, or tiled wall"),
    ("plain wall", "a plain indoor wall, painted wall, plaster wall, or clean brick wall"),
    ("home or indoor room", "indoor room, ceiling light, bedroom, living room, kitchen, or home interior"),
    ("clean house or building", "a residential house, home exterior, front porch, or apartment building"),
    ("screen or document", "a mobile phone screenshot, computer screen, app interface, or printed document"),
    ("food or meal", "a plate of food, meal, drink, or restaurant dish"),
    ("pet or animal", "a closeup photo of a pet dog, cat, or animal"),
    ("electronics or clothes", "a laptop computer, television, mobile phone, clothes, or shoes"),
]

_model = None
_preprocess = None
_text_features = None
_all_entries = CIVIC_PROMPTS + NON_CIVIC_PROMPTS
_num_civic = len(CIVIC_PROMPTS)


def _ensure_weights_cached() -> str:
    if os.path.exists(CLIP_CACHE_PATH) and os.path.getsize(CLIP_CACHE_PATH) > 500_000_000:
        return CLIP_CACHE_PATH

    os.makedirs(os.path.dirname(CLIP_CACHE_PATH), exist_ok=True)
    part_path = CLIP_CACHE_PATH + ".part"
    existing_size = os.path.getsize(part_path) if os.path.exists(part_path) else 0
    headers = {"Range": f"bytes={existing_size}-"} if existing_size > 0 else {}

    print(f"[CLIP] Downloading ViT-B-32 weights to {CLIP_CACHE_PATH}...", file=sys.stderr, flush=True)
    with requests.get(CLIP_WEIGHTS_URL, headers=headers, stream=True, timeout=60) as resp:
        if resp.status_code == 416:
            existing_size = 0
        resp.raise_for_status()
        mode = "ab" if (resp.status_code == 206 and existing_size > 0) else "wb"
        downloaded = existing_size if mode == "ab" else 0
        next_log = ((downloaded // (100 * 1024 * 1024)) + 1) * 100 * 1024 * 1024
        with open(part_path, mode) as f:
            for chunk in resp.iter_content(chunk_size=1024 * 1024):
                if not chunk:
                    continue
                f.write(chunk)
                downloaded += len(chunk)
                if downloaded >= next_log:
                    print(f"[CLIP] Downloaded {downloaded / (1024 * 1024):.0f} MB...", file=sys.stderr, flush=True)
                    next_log += 100 * 1024 * 1024

    os.replace(part_path, CLIP_CACHE_PATH)
    print(f"[CLIP] Weights cached at {CLIP_CACHE_PATH}", file=sys.stderr, flush=True)
    return CLIP_CACHE_PATH


def _load_clip():
    global _model, _preprocess, _text_features
    if _model is not None:
        return _model, _preprocess, _text_features

    device = "cuda" if torch.cuda.is_available() else "cpu"
    weights_path = _ensure_weights_cached()
    model, _, preprocess = open_clip.create_model_and_transforms(
        CLIP_MODEL_NAME, pretrained=weights_path, device=device
    )
    model.eval()
    tokenizer = open_clip.get_tokenizer(CLIP_MODEL_NAME)

    prompts = [text for _, text in _all_entries]
    with torch.no_grad():
        tokens = tokenizer(prompts).to(device)
        text_feats = model.encode_text(tokens)
        text_feats = text_feats / text_feats.norm(dim=-1, keepdim=True)

    _model = model
    _preprocess = preprocess
    _text_features = text_feats
    return _model, _preprocess, _text_features


def _load_image_from_source(image_source: str) -> Image.Image:
    if image_source.startswith("http://") or image_source.startswith("https://"):
        url = image_source.replace("http://localhost:", "http://127.0.0.1:")
        resp = requests.get(url, verify=False, timeout=15)
        resp.raise_for_status()
        return Image.open(io.BytesIO(resp.content)).convert("RGB")
    return Image.open(image_source).convert("RGB")


def verify_image_bytes(image_bytes: bytes) -> dict:
    image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    return verify_pil_image(image)


def verify_pil_image(image: Image.Image) -> dict:
    model, preprocess, text_features = _load_clip()
    device = next(model.parameters()).device

    with torch.no_grad():
        image_input = preprocess(image).unsqueeze(0).to(device)
        image_features = model.encode_image(image_input)
        image_features = image_features / image_features.norm(dim=-1, keepdim=True)

        # Raw cosine similarities in [-1, 1] (typically 0.15 - 0.35 for CLIP ViT-B-32)
        similarities = (image_features @ text_features.T).squeeze(0)
        # Softmax probabilities across civic vs non-civic prompts
        probs = (similarities * 25.0).softmax(dim=-1)

    sim_list = similarities.cpu().tolist()
    prob_list = probs.cpu().tolist()

    civic_sims = sim_list[:_num_civic]
    reject_sims = sim_list[_num_civic:]

    best_civic_idx = max(range(_num_civic), key=lambda i: civic_sims[i])
    best_reject_idx = max(range(len(NON_CIVIC_PROMPTS)), key=lambda i: reject_sims[i])

    best_civic_score = float(civic_sims[best_civic_idx])
    best_civic_label = CIVIC_PROMPTS[best_civic_idx][0]

    best_reject_score = float(reject_sims[best_reject_idx])
    best_reject_label = NON_CIVIC_PROMPTS[best_reject_idx][0]

    civic_prob_sum = float(sum(prob_list[:_num_civic]))
    reject_prob_sum = float(sum(prob_list[_num_civic:]))

    low_civic_match = best_civic_score < MIN_CIVIC_SIMILARITY
    non_civic_won = best_reject_score > (best_civic_score - CIVIC_MARGIN)

    is_real_civic = (not low_civic_match) and (not non_civic_won)

    if is_real_civic:
        reason = f"Verified civic issue ({best_civic_label}, CLIP score {best_civic_score:.2f})"
    elif low_civic_match:
        reason = (
            f"Not Real Civic Issue: Image does not match Potholes, Streetlights, Garbage, "
            f"Water Leakage, or Drainage (detected: {best_reject_label})."
        )
    else:
        reason = (
            f"Not Real Civic Issue: Detected '{best_reject_label}' instead of a valid civic issue "
            f"(Potholes, Streetlight, Garbage, Water Leakage, Drainage)."
        )

    return {
        "isRealCivicIssue": is_real_civic,
        "suggestedCategory": best_civic_label if is_real_civic else "non_civic",
        "detectedNonCivic": None if is_real_civic else best_reject_label,
        "bestCivicLabel": best_civic_label,
        "bestCivicScore": round(best_civic_score, 4),
        "bestRejectLabel": best_reject_label,
        "bestRejectScore": round(best_reject_score, 4),
        "civicProbability": round(civic_prob_sum, 4),
        "rejectProbability": round(reject_prob_sum, 4),
        "reason": reason,
        "engine": "clip-zero-shot",
    }


def verify_image(image_source: str) -> dict:
    image = _load_image_from_source(image_source)
    return verify_pil_image(image)


def _run_worker():
    """Persistent JSON-line worker over stdin/stdout so Node.js only loads CLIP once."""
    _load_clip()
    sys.stdout.write(json.dumps({"ready": True, "model": CLIP_MODEL_NAME}) + "\n")
    sys.stdout.flush()

    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue
        req_id = None
        try:
            payload = json.loads(line)
            req_id = payload.get("id")
            image_source = payload.get("imageUrl") or payload.get("imagePath") or ""
            if not image_source:
                raise ValueError("Missing imageUrl or imagePath")
            result = verify_image(image_source)
            result["id"] = req_id
            sys.stdout.write(json.dumps(result) + "\n")
        except Exception as exc:
            sys.stdout.write(
                json.dumps({"id": req_id, "error": str(exc)}) + "\n"
            )
        sys.stdout.flush()


if __name__ == "__main__":
    if "--worker" in sys.argv:
        _run_worker()
    elif len(sys.argv) >= 2:
        source = sys.argv[1]
        output = verify_image(source)
        print(json.dumps(output, indent=2))
    else:
        print("Usage: python clip_gatekeeper.py <image_url_or_path> | --worker")
        sys.exit(1)
