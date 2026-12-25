import io
from copy import deepcopy
from PIL import Image
from docx import Document
from app.document_intelligence.docx_images import embedded_images
from app.document_intelligence.region_recovery import recover


def token(text, confidence=.8):
    return dict(text=text, confidence=confidence, method='synthetic', bbox=[[10,10],[80,10],[80,40],[10,40]])


def test_numeric_alternatives_never_silently_replace_or_reverse_values():
    lines=[token('06')];original=deepcopy(lines);calls=[]
    def read(image):
        calls.append(image.size)
        return [token('90',.99)], {'name':'fake-local'}
    with Image.new('RGB',(200,100),'white') as image:
        result=recover(image,lines,read)
    assert lines==original and result['automaticReplacement'] is False
    assert len(calls)==2
    assert result['observations'][0]['original']['text']=='06'
    assert result['observations'][0]['alternatives'][0]['tokens'][0]['text']=='90'
    assert not result['observations'][0]['selected']


def test_clear_numeric_and_native_text_do_not_trigger_unbounded_ocr():
    with Image.new('RGB',(200,100),'white') as image:
        def forbidden(_):raise AssertionError('unexpected OCR')
        assert recover(image,[token('1250',.99),token('Ordinary text'),token('S17'),token('123456789012'),token('ID123456789')],forbidden)['attemptedRegions']==0


def test_high_confidence_short_numeric_inversion_is_still_reviewed():
    with Image.new('RGB',(200,100),'white') as image:
        result=recover(image,[token('06',.99996)],lambda _:([token('90',.99)],{}))
    assert result['attemptedRegions']==1
    assert result['observations'][0]['original']['text']=='06'
    assert result['observations'][0]['selected'] is False


def test_optional_failure_preserves_primary_and_deadline_is_not_swallowed():
    import pytest
    lines=[token('06')]
    with Image.new('RGB',(200,100),'white') as image:
        def unavailable(_):raise RuntimeError('private internal detail')
        result=recover(image,lines,unavailable)
        assert result['observations'][0]['alternatives'][0]['unavailable']=='RuntimeError'
        assert lines[0]['text']=='06'
        assert 'private internal detail' not in str(result)
        def deadline():raise TimeoutError('job deadline')
        with pytest.raises(TimeoutError):recover(image,lines,unavailable,deadline)


def test_fused_identifiers_are_candidates_not_guessed_spaces_and_region_count_is_bounded():
    lines=[token('Unit7') for _ in range(20)]
    with Image.new('RGB',(200,100),'white') as image:
        result=recover(image,lines,lambda _:([token('Unit 7')],{}))
    assert result['attemptedRegions']==3
    assert all(not r['selected'] and r['original']['text']=='Unit7' for r in result['observations'])


def test_invalid_or_oversized_boxes_never_reach_ocr():
    lines=[{**token('06'),'bbox':[[float('nan'),0]]*4},
           {**token('06'),'bbox':[[0,0],[1000,0],[1000,1000],[0,1000]]}]
    with Image.new('RGB',(1000,1000),'white') as image:
        assert recover(image,lines,lambda _:(_ for _ in ()).throw(AssertionError()))['attemptedRegions']==0


def test_first_even_headers_footers_and_linked_parts_keep_image_occurrences_once():
    doc=Document();out=io.BytesIO()
    with Image.new('RGB',(30,20),'white') as image:image.save(out,format='PNG')
    for kind in ('header','first_page_header','even_page_header','footer','first_page_footer','even_page_footer'):
        getattr(doc.sections[0],kind).paragraphs[0].add_run().add_picture(io.BytesIO(out.getvalue()))
    doc.add_section()
    images,skipped=embedded_images(doc)
    assert skipped==0 and len(images)==1
    assert len(images[0]['occurrences'])==6
    assert {r['container'] for r in images[0]['occurrences']}=={
        f'{kind}-0' for kind in ('header','first_page_header','even_page_header','footer','first_page_footer','even_page_footer')}


def test_native_notes_skip_word_separator_machinery_without_losing_note_text():
    from docx.opc.part import Part
    from docx.opc.packuri import PackURI
    from app.document_intelligence.docx_structure import extract
    doc=Document()
    xml=b'''<w:footnotes xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
      <w:footnote w:type="continuationSeparator" w:id="0"><w:p><w:r><w:t>NOT NOTE CONTENT</w:t></w:r></w:p></w:footnote>
      <w:footnote w:id="2"><w:p><w:r><w:t>Complete specimen footnote</w:t></w:r></w:p></w:footnote>
    </w:footnotes>'''
    part=Part(PackURI('/word/footnotes.xml'),'application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml',xml,doc.part.package)
    doc.part.relate_to(part,'http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes')
    chunks,_,_,_=extract(doc)
    assert 'Complete specimen footnote' in '\n'.join(chunks)
    assert 'NOT NOTE CONTENT' not in '\n'.join(chunks)


def test_region_options_restore_after_success_and_engine_failure(monkeypatch):
    from app.document_intelligence import engines
    class Fake:
        use_det=True;use_cls=True;return_word_box=True
        def __call__(self, image, **options):
            self.use_det=options['use_det'];self.use_cls=options['use_cls'];self.return_word_box=options['return_word_box']
            raise RuntimeError('controlled alternative failure')
    import pytest
    engine=Fake();monkeypatch.setattr(engines,'initialize',lambda:(engine,{}))
    monkeypatch.setattr('app.core.config.settings.OCR_DEFAULT_ENGINE','rapidocr')
    with Image.new('RGB',(50,20),'white') as image:
        with pytest.raises(RuntimeError,match='controlled alternative'):
            engines.recognize_region(image)
    assert (engine.use_det,engine.use_cls,engine.return_word_box)==(True,True,True)
