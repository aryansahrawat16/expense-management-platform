"""Prints the API's OpenAPI schema. The frontend generates its TypeScript types from it."""
import json
import os

os.environ.setdefault("SECRET_KEY", "openapi-export")
os.environ.setdefault("DATABASE_URL", "sqlite://")

from main import app  # noqa: E402

print(json.dumps(app.openapi(), indent=2, sort_keys=True))
