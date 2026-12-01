import os

import anthropic
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from auth import get_current_user
from scanner import API_ERRORS, ScanError, make_client, read_receipt, sniff_image_type, to_scan
import models, schemas

router = APIRouter(prefix="/receipts", tags=["receipts"])

MAX_BYTES = 5 * 1024 * 1024


@router.get("/enabled")
def enabled() -> dict:
    return {"enabled": bool(os.getenv("AI_API_KEY"))}


@router.post("/scan", response_model=schemas.ReceiptScan)
def scan(file: UploadFile = File(...), user: models.User = Depends(get_current_user)):
    client = make_client()
    if client is None:
        raise HTTPException(status_code=503, detail="Receipt scanning isn't set up. Add AI_API_KEY to .env.")

    data = file.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="Image is larger than 5 MB.")
    media_type = sniff_image_type(data)
    if media_type is None:
        raise HTTPException(status_code=415, detail="Upload a JPEG, PNG, GIF or WebP photo.")

    try:
        return to_scan(read_receipt(client, data, media_type))
    except ScanError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except anthropic.AuthenticationError:
        raise HTTPException(status_code=502, detail="The AI API key is invalid.")
    except anthropic.RateLimitError:
        raise HTTPException(status_code=429, detail="Too many scans right now. Try again in a minute.")
    except API_ERRORS:
        raise HTTPException(status_code=502, detail="Couldn't reach the AI service. Try again.")
