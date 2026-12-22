"""Image upload validation: content-type AND magic bytes must agree."""

from __future__ import annotations

from app.core.config import settings

# mime -> magic-byte predicate
def _is_jpeg(data: bytes) -> bool:
    return data[:3] == b"\xff\xd8\xff"


def _is_png(data: bytes) -> bool:
    return data[:8] == b"\x89PNG\r\n\x1a\n"


def _is_webp(data: bytes) -> bool:
    return len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"


_CHECKS = {
    "image/jpeg": _is_jpeg,
    "image/jpg": _is_jpeg,
    "image/png": _is_png,
    "image/webp": _is_webp,
}

_CANONICAL = {"image/jpg": "image/jpeg"}


class ImageValidationError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.status_code = status_code


def validate_image(data: bytes, content_type: str | None) -> str:
    """Return the canonical mime type or raise ImageValidationError."""
    if not data:
        raise ImageValidationError("The uploaded file is empty.")
    if len(data) > settings.max_upload_bytes:
        raise ImageValidationError(
            f"Image exceeds the maximum size of {settings.max_upload_mb:g} MB.",
            status_code=413,
        )
    mime = (content_type or "").split(";")[0].strip().lower()
    check = _CHECKS.get(mime)
    if check is None:
        raise ImageValidationError(
            "Unsupported image type. Please upload a JPG, PNG, or WEBP image.",
            status_code=415,
        )
    if not check(data):
        raise ImageValidationError(
            "The file contents do not match its declared image type. "
            "Please upload a valid JPG, PNG, or WEBP image.",
            status_code=415,
        )
    return _CANONICAL.get(mime, mime)
