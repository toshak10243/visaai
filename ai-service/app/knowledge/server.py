"""Separate bounded loopback-only embeddings service; no generation or persistence."""
import os
import secrets
import threading
from fastapi import FastAPI, Request, HTTPException, Header
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field
from .embedding import Embedder

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
gate = threading.BoundedSemaphore(1)
model = None


@app.middleware('http')
async def boundary(request: Request, call_next):
    key = os.environ.get('OCR_SERVICE_KEY', '')
    if len(key) < 16 or not secrets.compare_digest(request.headers.get('x-service-key', ''), key):
        return JSONResponse({'detail': 'Unauthorized internal service'}, status_code=401)
    body = bytearray()
    async for part in request.stream():
        body.extend(part)
        if len(body) > 150000:
            return JSONResponse({'detail':'Request limit'}, status_code=413)
    request._body = bytes(body)
    response = await call_next(request)
    response.headers['Cache-Control'] = 'no-store'
    return response


class Input(BaseModel):
    model_config = ConfigDict(extra='forbid')
    texts: list[str] = Field(min_length=1, max_length=8)
    query: bool = False


@app.get('/health')
def health():
    return {'generation': False, 'loaded': model is not None, 'localOnly': True}


@app.post('/embed')
def embed(body: Input):
    global model
    if not gate.acquire(blocking=False):
        raise HTTPException(429, 'Embedding worker busy')
    try:
        if model is None:
            model = Embedder(os.environ.get('KNOWLEDGE_MODEL', 'e5-small'))
        return {'model': model.version, 'dimensions':384, 'vectors':model.encode(body.texts, body.query)}
    except ValueError:
        raise HTTPException(422, 'Embedding input or artifact invalid') from None
    except Exception:
        raise HTTPException(503, 'Local embedding model unavailable') from None
    finally:
        gate.release()
