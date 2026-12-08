"""Generate clearly labelled, fictional fixtures in the ignored private benchmark folder."""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
DEST = ROOT / 'private-storage' / 'ocr-benchmark' / 'synthetic'


def main():
    DEST.mkdir(parents=True, exist_ok=True)
    try:
        font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 44)
        heading = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 25)
    except OSError:
        font, heading = ImageFont.load_default(size=44), ImageFont.load_default(size=25)
    cases = []
    specs = [
        ('S01', 'passport', 'clear', 'passport.png'),
        ('S02', 'marksheet_10', 'clear', 'marks10.jpg'),
        ('S03', 'marksheet_12', 'scanned_pdf', 'marks12.pdf'),
        ('S04', 'passport', 'blurred', 'passport-blurred.png'),
        ('S05', 'marksheet_12', 'rotated', 'marks12-rotated.png'),
        ('S06', 'marksheet_10', 'clear', 'marks10-multiline.png'),
    ]
    for case_id, category, quality, filename in specs:
        fields = {'name': 'TEST STUDENT', 'dateOfBirth': '01/02/2000'}
        fields.update({'passportNumber': 'ZZ1234567'} if category == 'passport' else {'marks': '82%'})
        lines = ['Name: TEST STUDENT', 'Date of Birth: 01/02/2000', 'Passport Number: ZZ1234567' if category == 'passport' else 'Percentage: 82%']
        if case_id == 'S06':
            lines = ['Name of Candidate', 'TEST STUDENT', 'Date of Birth', '01/02/2000', 'Percentage', '82%']
        image = Image.new('RGB', (1600, 950), 'white')
        draw = ImageDraw.Draw(image)
        draw.text((60, 35), 'SYNTHETIC TEST FIXTURE - NOT A VALID DOCUMENT', fill='black', font=heading)
        draw.multiline_text((70, 130), '\n'.join(lines), font=font, fill='black', spacing=40)
        if quality == 'blurred':
            image = image.filter(ImageFilter.GaussianBlur(2))
        if quality == 'rotated':
            image = image.rotate(7, expand=True, fillcolor='white')
        image.save(DEST / filename)
        cases.append({'id': case_id, 'file': filename, 'documentType': category, 'quality': quality, 'expectedOutcome': 'extract', 'expectedFields': fields})
        image.close()
    (DEST / 'invalid.pdf').write_bytes(b'NOT A PDF - SYNTHETIC INVALID FIXTURE')
    cases.append({'id': 'N01', 'file': 'invalid.pdf', 'documentType': 'passport', 'quality': 'invalid', 'expectedOutcome': 'reject'})
    image = Image.new('RGB', (300, 300), 'white')
    image.save(DEST / 'six-pages.pdf', save_all=True, append_images=[image]*5)
    image.close()
    cases.append({'id': 'N02', 'file': 'six-pages.pdf', 'documentType': 'marksheet_12', 'quality': 'invalid', 'expectedOutcome': 'reject'})
    (DEST / 'manifest.json').write_text(json.dumps({'schemaVersion':1,'datasetKind':'synthetic','cases':cases}, indent=2), encoding='utf-8')
    print('Generated 6 synthetic extraction cases and 2 rejection cases in the ignored benchmark folder.')

if __name__ == '__main__':
    main()
