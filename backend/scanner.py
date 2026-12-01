import base64
import os
from datetime import date
from typing import Literal, Optional

import anthropic
from pydantic import BaseModel, Field, ValidationError

from categories import CATEGORIES
import schemas

MODEL = "claude-opus-5"
MAGIC = {
    b"\xff\xd8\xff": "image/jpeg",
    b"\x89PNG\r\n\x1a\n": "image/png",
    b"GIF87a": "image/gif",
    b"GIF89a": "image/gif",
}
API_ERRORS = (anthropic.APIStatusError, anthropic.APIConnectionError)

PROMPT = f"""Read this receipt and extract the purchase details.

- merchant: the store or business name, cleaned up (e.g. "Tim Hortons", not "TIM HORTONS #4521").
- total: the final amount paid, including tax and tip. Use the grand total, not the subtotal.
- date: the purchase date as YYYY-MM-DD, or null if it isn't visible.
- category: the best fit from this list: {", ".join(CATEGORIES)}.
- summary: a short note of what was bought (e.g. "2 coffees, bagel"), max 100 characters.

If the image is not a receipt, set total to 0."""


class ReceiptFields(BaseModel):
    merchant: str
    total: float
    date: Optional[str] = Field(description="YYYY-MM-DD or null")
    category: Literal[tuple(CATEGORIES)]
    summary: str


class ScanError(Exception):
    """The model answered, but not with something we can save."""


def sniff_image_type(data: bytes) -> str | None:
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return next((mime for magic, mime in MAGIC.items() if data.startswith(magic)), None)


def make_client(key: str | None = None) -> anthropic.Anthropic | None:
    key = key or os.getenv("AI_API_KEY")
    if not key:
        return None
    return anthropic.Anthropic(api_key=key, timeout=60.0)


def read_receipt(client, data: bytes, media_type: str):
    """Sends the image to the model. Returns the raw response; API errors are raised as-is."""
    try:
        return client.beta.messages.parse(
            model=MODEL,
            max_tokens=16000,
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            output_format=ReceiptFields,
            messages=[{
                "role": "user",
                "content": [
                    {"type": "image", "source": {
                        "type": "base64", "media_type": media_type,
                        "data": base64.standard_b64encode(data).decode(),
                    }},
                    {"type": "text", "text": PROMPT},
                ],
            }],
        )
    except ValidationError as e:
        raise ScanError("Couldn't read this receipt. Try a clearer photo.") from e


def to_scan(response) -> schemas.ReceiptScan:
    fields = response.parsed_output
    if response.stop_reason == "refusal" or fields is None:
        raise ScanError("Couldn't read this receipt. Try a clearer photo.")
    if fields.total <= 0:
        raise ScanError("That doesn't look like a receipt.")

    try:
        purchase_date = date.fromisoformat(fields.date) if fields.date else None
    except ValueError:
        purchase_date = None

    return schemas.ReceiptScan(
        title=fields.merchant[:200],
        amount=round(fields.total, 2),
        date=purchase_date,
        category=fields.category,
        notes=fields.summary[:1000],
    )
