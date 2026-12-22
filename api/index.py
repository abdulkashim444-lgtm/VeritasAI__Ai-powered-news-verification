"""Vercel Python serverless entry point for the VeritasAI API.

Vercel treats every file under ``api/`` as a serverless function. The
FastAPI application itself lives in ``backend/app`` and is imported here
unchanged, so local development (``uvicorn app.main:app`` from
``backend/``), Docker, and Vercel all run the exact same app object.

Routing contract
----------------
* ``vercel.json`` rewrites ``/api/(.*)`` to this file. The original
  request path is preserved, and FastAPI routes already include the
  ``/api`` prefix (``/api/health``, ``/api/verify/text``, ...), so no
  path rewriting happens here.
* Static frontend assets are served from ``frontend/dist`` by Vercel's
  filesystem handling before rewrites are applied; the SPA fallback
  rewrite in ``vercel.json`` must stay AFTER the ``/api`` rewrite.
"""

import os
import sys

# Make ``backend/`` importable (``from app.main import app``) regardless
# of the working directory Vercel invokes the function from.
_REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_BACKEND_DIR = os.path.join(_REPO_ROOT, "backend")
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from app.main import app  # noqa: E402,F401  (exposed for Vercel's ASGI handler)
