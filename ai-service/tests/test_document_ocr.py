"""Synthetic fixtures only; no student personal data."""
import io
import os
import unittest
from PIL import Image, ImageDraw, ImageFont
from fastapi.testclient import TestClient
from app.main import app
from app.core.config import settings

class DocumentOcrTests(unittest.TestCase):
    def setUp(self):
        os.environ['OCR_SERVICE_KEY'] = 'test-only-service-key'
        settings.OCR_SERVICE_KEY = 'test-only-service-key'
        self.client = TestClient(app)
        self.headers = {'X-Service-Key': 'test-only-service-key'}

    def test_internal_endpoint_requires_key(self):
        self.assertEqual(self.client.post('/api/v1/documents/extract', files={'file': ('x.png', b'bad')}).status_code, 403)

    def test_no_metadata_only_fake_verification(self):
        self.assertEqual(self.client.post('/api/v1/documents/verify', json={}).status_code, 410)

    def test_invalid_file_does_not_pass(self):
        self.assertEqual(self.client.post('/api/v1/documents/extract', headers=self.headers, files={'file': ('x.png', b'bad')}).status_code, 422)

    def test_structural_inspection_requires_key_and_parses_pages(self):
        route = '/api/v1/documents/inspect'
        self.assertEqual(self.client.post(route, files={'file': ('fake.pdf', b'%PDF-1.4')}).status_code, 403)
        self.assertEqual(self.client.post(route, headers=self.headers, files={'file': ('fake.pdf', b'%PDF-1.4')}).status_code, 422)
        with Image.new('RGB', (200, 100), 'white') as image:
            png = io.BytesIO()
            image.save(png, format='PNG')
            result = self.client.post(route, headers=self.headers, files={'file': ('sample.png', png.getvalue())})
            self.assertEqual(result.json(), {'mime': 'image/png', 'pageCount': 1})
            pdf = io.BytesIO()
            image.save(pdf, format='PDF', save_all=True, append_images=[image])
            result = self.client.post(route, headers=self.headers, files={'file': ('two.pdf', pdf.getvalue())})
            self.assertEqual(result.json(), {'mime': 'application/pdf', 'pageCount': 2})
            long_pdf = io.BytesIO()
            image.save(long_pdf, format='PDF', save_all=True, append_images=[image] * 5)
            self.assertEqual(self.client.post(route, headers=self.headers, files={'file': ('six.pdf', long_pdf.getvalue())}).status_code, 422)

    def test_real_image_extraction(self):
        image = Image.new('RGB', (1400, 600), 'white')
        draw = ImageDraw.Draw(image)
        try:
            font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 48)
        except OSError:
            font = ImageFont.load_default(size=48)
        draw.multiline_text((60, 50), 'Name: Asha Sharma\nDate of Birth: 01/02/2000\nPassport Number: X1234567\nPercentage: 82%', fill='black', font=font, spacing=35)
        buffer = io.BytesIO()
        image.save(buffer, format='PNG')
        response = self.client.post('/api/v1/documents/extract', headers=self.headers, files={'file': ('sample.png', buffer.getvalue(), 'image/png')})
        self.assertEqual(response.status_code, 200, response.text)
        data = response.json()
        self.assertIn('Asha', data['rawText'])
        self.assertIn('82', data['rawText'])
        self.assertFalse(data['authenticityVerified'])
        self.assertEqual(data['pageCount'], 1)
        print('Real scan OCR: expected name and marks extracted')

        pdf = io.BytesIO()
        image.save(pdf, format='PDF')
        response = self.client.post('/api/v1/documents/extract', headers=self.headers, files={'file': ('scan.pdf', pdf.getvalue(), 'application/pdf')})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertIn('Asha', response.json()['rawText'])

        long_pdf = io.BytesIO()
        image.save(long_pdf, format='PDF', save_all=True, append_images=[image] * 5)
        response = self.client.post('/api/v1/documents/extract', headers=self.headers, files={'file': ('long.pdf', long_pdf.getvalue(), 'application/pdf')})
        self.assertEqual(response.status_code, 422)

if __name__ == '__main__':
    unittest.main()
