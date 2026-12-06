"""Lightweight lexicon sentiment analysis (no paid APIs)."""

from __future__ import annotations

import re
from typing import Any

POSITIVE = {
    "good", "great", "excellent", "love", "amazing", "fast", "happy", "recommend",
    "perfect", "awesome", "satisfied", "helpful", "beautiful", "quality",
}
NEGATIVE = {
    "bad", "terrible", "hate", "slow", "broken", "poor", "awful", "refund",
    "late", "damaged", "worst", "angry", "complaint", "fraud", "scam",
}


def _score_text(text: str) -> dict[str, Any]:
    tokens = re.findall(r"[a-zA-Z']+", text.lower())
    if not tokens:
        return {"label": "neutral", "score": 0.0, "confidence": 0.0}
    pos = sum(1 for token in tokens if token in POSITIVE)
    neg = sum(1 for token in tokens if token in NEGATIVE)
    total = pos + neg
    if total == 0:
        return {"label": "neutral", "score": 0.0, "confidence": 0.2}
    score = (pos - neg) / total
    label = "positive" if score > 0.2 else "negative" if score < -0.2 else "neutral"
    return {
        "label": label,
        "score": round(float(score), 4),
        "confidence": round(min(0.95, 0.4 + total * 0.08), 4),
        "positives": pos,
        "negatives": neg,
    }


def analyze_texts(items: list[dict[str, Any]]) -> dict[str, Any]:
    results = []
    for index, row in enumerate(items):
        text = str(row.get("text") or "")
        scored = _score_text(text)
        results.append({"id": row.get("id") or str(index), "text": text[:280], **scored})
    return {
        "status": "ready",
        "model": "lexicon-local-v1",
        "items": results,
        "summary": {
            "positive": sum(1 for item in results if item["label"] == "positive"),
            "neutral": sum(1 for item in results if item["label"] == "neutral"),
            "negative": sum(1 for item in results if item["label"] == "negative"),
        },
    }
