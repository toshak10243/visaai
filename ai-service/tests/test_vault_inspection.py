"""Synthetic structure/security fixtures only. No OCR or external services."""
import io
import zipfile
import pytest
from PIL import Image
from app.api.v1.endpoints.documents import inspect_document_bytes

MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
def docx(extra=None, main=None, types=None):
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, "w", compression=zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", types or '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
        z.writestr("_rels/.rels", '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>')
        z.writestr("word/document.xml", main or '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Synthetic fixture</w:t></w:r></w:p></w:body></w:document>')
        for name, body in (extra or {}).items():
            z.writestr(name, body)
    return stream.getvalue()

def test_valid_docx_is_package_validation_not_ocr_or_page_estimation():
    result = inspect_document_bytes(docx(), vault=True)
    assert result["mime"] == MIME
    assert result["pageCountKind"] == "package-not-pagination"
    assert "rawText" not in result

@pytest.mark.parametrize("extra", [
    {"../../escape.xml": "<x/>"},
    {"word/vbaProject.bin": "macro"},
    {"word/embeddings/a.bin": "embedded"},
    {"word/_rels/document.xml.rels": '<Relationships><Relationship TargetMode="External" Target="https://invalid.example"/></Relationships>'},
    {"word/settings.xml": '<!DOCTYPE x [<!ENTITY a "bad">]><x/>'},
    {"word/data.bin": "A" * (11 * 1024 * 1024)},
])
def test_rejects_unsafe_office_structures(extra):
    with pytest.raises(Exception):
        inspect_document_bytes(docx(extra), vault=True)

def test_rejects_other_zip_and_macro_content_type():
    with pytest.raises(Exception):
        inspect_document_bytes(docx(types='<Types>application/vnd.ms-word.document.macroEnabled.main+xml</Types>'), vault=True)
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, "w") as z:
        z.writestr("ordinary.txt", "not a Word package")
    with pytest.raises(Exception):
        inspect_document_bytes(stream.getvalue(), vault=True)

@pytest.mark.parametrize("format", ["PNG", "JPEG"])
def test_decodes_images_and_rejects_trailing_polyglot_content(format):
    out = io.BytesIO()
    with Image.new("RGB", (20, 20), "white") as image:
        image.save(out, format=format)
    assert inspect_document_bytes(out.getvalue(), vault=True)["pageCount"] == 1
    with pytest.raises(Exception):
        inspect_document_bytes(out.getvalue() + b"<script>bad()</script>", vault=True)

def test_pdf_page_limit_is_separate_from_legacy_ocr_limit():
    out = io.BytesIO()
    with Image.new("RGB", (20, 20), "white") as image:
        image.save(out, format="PDF", save_all=True, append_images=[image] * 5)
    assert inspect_document_bytes(out.getvalue(), vault=True)["pageCount"] == 6
    with pytest.raises(Exception):
        inspect_document_bytes(out.getvalue())
    with pytest.raises(Exception):
        inspect_document_bytes(out.getvalue().replace(b"%%EOF", b"/JavaScript %%EOF"), vault=True)

def test_empty_and_malformed_inputs_never_release():
    for data in [b"", b"%PDF-1.4", b"PK\x03\x04broken", b"\x89PNG\r\n\x1a\n"]:
        with pytest.raises(Exception):
            inspect_document_bytes(data, vault=True)


def test_internal_vault_endpoint_requires_service_auth_and_validates_docx(monkeypatch):
    from fastapi.testclient import TestClient
    from app.main import app
    from app.core.config import settings
    monkeypatch.setattr(settings, "OCR_SERVICE_KEY", "synthetic-internal-key")
    client = TestClient(app)
    route = "/api/v1/documents/inspect?mode=vault"
    assert client.post(route, files={"file": ("sample.docx", docx(), MIME)}).status_code == 403
    result = client.post(route, headers={"X-Service-Key": "synthetic-internal-key"}, files={"file": ("sample.docx", docx(), MIME)})
    assert result.status_code == 200
    assert result.json()["mime"] == MIME
