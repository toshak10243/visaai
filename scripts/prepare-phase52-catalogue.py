"""Reproducible, explicitly reviewed public-source amendments; never refresh dates on execution."""
import copy
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
base = sum((json.loads((ROOT / 'docs/catalogue' / f).read_text(encoding='utf8')) for f in
            ['initial-official-programmes.json', 'expanded-official-programmes.json']), [])
updates = []
DAY = '2026-12-16'

def source(f, url, note):
    if not any(s['url'] == url for s in f['sources']):
        f['sources'].append(dict(url=url, note=note, retrievedOn=DAY))

def requirement(f, key, text, url):
    f['requirements'] = [r for r in f['requirements'] if r['key'] != key]
    f['requirements'].append(dict(key=key, label=text, field='manual', source=url))

def note(f, kind, text, url):
    f.setdefault('admissionNotes', []).append(dict(kind=kind, label=text, source=url))

def english(test, overall, url, sections=None):
    r = dict(test=test, overall=overall, source=url)
    if sections:
        r['sections'] = sections
    return r

for original in base:
    r = copy.deepcopy(original)
    f, slug = r['facts'], r['slug']
    if slug.startswith('waterloo-'):
        url = 'https://uwaterloo.ca/future-graduate-students/admissions/how-to-apply'
        source(f, url, 'Graduate application process and non-refundable CAD 150 per-programme application fee; programme-specific documents remain subject to its portal checklist.')
        f['applicationFee'] = dict(amount=150, currency='CAD', source=url)
        f['applyUrl'] = 'https://grad.apply.uwaterloo.ca/'
        source(f, f['applyUrl'], 'Official application account destination linked by the reviewed graduate application instructions. No application submitted.')
        f['documents'] = ['Academic transcripts', 'Programme-specific portal checklist; references and statement requirements need individual review']
    if slug.startswith('rit-dubai-'):
        url = 'https://www.rit.edu/dubai/undergraduate-admissions'
        source(f, url, 'General undergraduate full-admission English thresholds, curriculum-specific academic criteria, placement and attestation conditions; yearless deadlines not converted to dated intakes.')
        f['english'] = [dict(**english('IELTS', 6.5, url), validityMonths=24), dict(**english('TOEFL', 79, url), validityMonths=24)]
        requirement(f, 'indian-curriculum', 'India/Pakistan school curriculum: minimum 60% overall. Applicable school qualification, subject preparation and placement tests require review; this is not a universal grade conversion.', url)
        requirement(f, 'placement', 'Engineering requires mathematics and physics placement; computing/business mathematics; cybersecurity mathematics, physics optional. Check exemptions and programme preparation.', url)
        note(f, 'conditional_admission', 'Conditional English entry exists below full-admission thresholds; required support courses and individual admission review still apply.', url)
        note(f, 'english_waiver', 'Indian English-medium schooling requires certified medium-of-instruction evidence and board-specific English placement. No automatic exemption; PTE and Duolingo are not accepted for undergraduate applications.', url)
        f['documents'] = ['Final school diploma and three-year transcript', 'State examination result where applicable', 'Required origin-country and UAE attestations and equivalency review']
    if slug in ('curtin-dubai-master-of-artificial-intelligence', 'curtin-dubai-master-of-cyber-security', 'curtin-dubai-master-of-engineering-management'):
        suffix = slug.removeprefix('curtin-dubai-')
        url = 'https://curtindubai.ac.ae/' + suffix + '/'
        source(f, url, 'Official 2027 recruitment page; entry criteria and IELTS bands reviewed. Scholarship advertising is conditional, not a guaranteed reduction.')
        f['english'] = [english('IELTS', 6, url, dict(reading=6, writing=6, listening=6, speaking=6))]
        if suffix == 'master-of-engineering-management':
            requirement(f, 'engineering-degree', 'Recognised four-year degree in an Engineering discipline; qualification equivalence requires document review.', url)
            f['tuition'] = dict(amount=87000, currency='AED', basis='programme', academicYear='2027', international=True, source=url)
            f['intakes'] = [dict(month='2027-02', source=url), dict(month='2027-09', source=url)]
        else:
            f['durationMonths'] = 12
            f['intakes'] = [dict(month='2027-09', source=url)]
            note(f, 'alternative_pathway', 'A four-year IT, Computational Science or Engineering degree OR a three-year relevant degree plus at least two years relevant work. Review the complete branch; do not require work from every applicant.', url)
            requirement(f, 'relevant-degree', 'Relevant IT, Computational Science or Engineering degree; degree length and experience branch require review.', url)
            if suffix == 'master-of-artificial-intelligence':
                requirement(f, 'intake-conflict', 'Page repeats programme details with February/September in one block and September only in another. February availability needs admissions confirmation. AED 84,000 is displayed but fee period needs explicit corroboration before budget matching.', url)
        f['mode'] = 'On campus; full-time route (part-time alternatives require separate review)'
    if slug.startswith('middlesex-dubai-'):
        url = f['programmeUrl']
        finance = 'https://www.mdx.ac.ae/studentfinance/tuition-fees'
        source(f, finance, '2026/2027 postgraduate fee schedule labels MBA and Executive MBA amounts as total tuition. January 2027 programme prices match this table; September prices require separate fee-period confirmation.')
        f['durationMonths'] = 12
        f['english'] = [english('IELTS', 6, url, dict(reading=6, writing=6, listening=5.5, speaking=5.5))]
        f['intakes'] = [dict(month='2027-01', source=url), dict(month='2027-09', source=url)]
        executive = 'executive' in slug
        f.pop('tuition', None)
        f['tuitionOptions'] = [dict(intake='2027-01', fee=dict(amount=117548 if executive else 84872, currency='AED', basis='programme', academicYear='2027', international=True, source=finance))]
        note(f, 'english_waiver', 'Some Indian school-board English results of at least 65% may meet English requirements; Gujarat, Haryana and Punjab boards are excluded. Review board evidence and current programme rules.', url)
        requirement(f, 'degree-entry', 'Normally a second-class honours degree or equivalent; international equivalence requires review.', url)
        if executive:
            f['english'].append(english('PTE', 59, url, dict(reading=59, writing=59, listening=59, speaking=59)))
            f['requirements'].append(dict(key='experience-minimum', field='workMonths', minimum=24, label='At least two years relevant business experience', source=url))
            requirement(f, 'toefl-scale', 'Published TOEFL requirement uses a newer four-point threshold and must not be interpreted as a 0–120 iBT score. Verify scale/version before matching.', url)
        else:
            f['english'].extend([english('TOEFL', 72, url, dict(reading=18, writing=21, listening=17, speaking=20)), english('PTE', 59, url)])
            requirement(f, 'campus-intake', 'Delivery venue varies: January Dubai Media City; April Dubai Knowledge Park; September Dubai International Academic City. Confirm selected intake venue; no single campus is promised.', url)
            r['campus'] = dict(name='MBA Study Hubs (intake-specific)', city='Dubai')
    if slug == 'heriot-watt-dubai-business-psychology-msc':
        url = f['programmeUrl']
        f.pop('durationMonths', None)
        f['durationOptions'] = [dict(intake='2027-01', months=16, source=url)]
        if not any(i['month'] == '2027-01' for i in f['intakes']):
            f['intakes'].append(dict(month='2027-01', source=url))
        requirement(f, 'duration-conflict', 'January full-time duration is explicitly described as 16 months despite a conflicting one-year headline and component arithmetic. The printed intake-specific duration is displayed pending university clarification; no assumed 12-month January route.', url)
    if slug == 'ucc-master-of-public-health':
        course = f['programmeUrl']
        f['tuition'] = dict(amount=17814, currency='EUR', basis='annual', academicYear='2027/28', international=True, source=course)
        f['intakes'] = [dict(month='2027-09', deadline='2027-06-15', source=course)]
        requirement(f, 'rolling-deadline', 'Non-EU applications may close when places fill, before the latest 15 June deadline for the displayed September 2027 intake. Check availability before applying.', course)
        f['documents'] = ['Original qualification documents and transcripts', 'Programme-specific supplementary evidence and motivation/readiness information']
        url = 'https://www.ucc.ie/en/study/comparison/postgrad/africa-me-india/india/'
        source(f, url, 'Indian postgraduate equivalence depends on programme honours threshold, institution category and degree evidence. No global percentage or CGPA conversion.')
        note(f, 'country_equivalence', 'Indian equivalence differs by NIRF Top-100 versus other/deemed institutions and the required 2H1/2H2 grade. Verify institution category and three-year degree conditions against the official table; no automatic conversion.', url)
    if r != original:
        f['requirementsComplete'] = False
        updates.append(dict(slug=slug, expectedFacts=original['facts'], expectedCampus=original['campus'], facts=f, campus=r['campus']))

output = ROOT / 'docs/catalogue/phase52-reviewed-updates.json'
output.write_text(json.dumps(updates, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
print(json.dumps(dict(reviewedUpdates=len(updates), recordsRemain=len(base))))
