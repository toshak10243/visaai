import io
import pytest
from PIL import Image
from app.document_intelligence.transport import render_page_job
from app.core.config import settings
from intelligence_fixtures import pdf_fixture


def test_actual_pdf_page_renders_to_bounded_image(monkeypatch):
    monkeypatch.setattr(settings,'OCR_MAX_RENDER_PIXELS',100000)
    image=Image.open(io.BytesIO(render_page_job(pdf_fixture('SPECIMEN preview'),1)))
    assert image.format=='PNG' and image.width*image.height<=100000
    image.close()


@pytest.mark.parametrize('page',[0,2,51])
def test_unsupported_page_rejected(page):
    with pytest.raises(ValueError):render_page_job(pdf_fixture('SPECIMEN'),page)


def test_active_pdf_never_reaches_rendering():
    with pytest.raises(ValueError):render_page_job(pdf_fixture('SPECIMEN').replace(b'%%EOF',b'/JavaScript\n%%EOF'),1)
