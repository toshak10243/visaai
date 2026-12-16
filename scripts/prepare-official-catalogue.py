"""Reproducible manually reviewed source notes, not a scraper or synthetic seed."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DAY = '2026-12-16'
records = []
def manual(key, label, source):
    return dict(key=key, label=label, field='manual', source=source)
def add(slug, name, country, website, city, campus, title, subject, url, duration, requirements, english=None, intakes=None, tuition=None, extra=None):
    facts = dict(title=title, level='postgraduate', subject=subject, durationMonths=duration, programmeUrl=url, applyUrl=url, verifiedOn=DAY, staleAfterDays=30, requirements=requirements, english=english or [], requirementsComplete=False, intakes=intakes or [], sources=[dict(url=url,note='Official programme information. Remaining admission conditions must be checked before applying.',retrievedOn=DAY)])
    if tuition: facts['tuition'] = tuition
    for u,note in extra or []: facts['sources'].append(dict(url=u,note=note,retrievedOn=DAY))
    records.append(dict(slug=slug,university=dict(slug=slug.split('-programme')[0],name=name,country=country,website=website),campus=dict(name=campus,city=city),facts=facts))

u='https://www.southampton.ac.uk/courses/computer-science-masters-msc'
add('southampton-programme-msc-computer-science','University of Southampton','GB','https://www.southampton.ac.uk','Southampton','Highfield','Computer Science MSc','Computer Science',u,12,[manual('academic-equivalence','UK upper-second-class standard in a listed computing discipline; country equivalence requires review.',u),manual('modules','Prior programming, advanced mathematics and data structures/algorithms modules require review.',u)],[dict(test='IELTS',overall=6.5,sections=dict(reading=6,writing=6,listening=6,speaking=6),source=u)],[dict(month='2027-09',source=u)],dict(amount=36800,currency='GBP',basis='annual',academicYear='2027 entry',international=True,source=u))
u='https://www.tcd.ie/courses/postgraduate/courses/computer-science---intelligent-systems--mscpgraddip/'
a='https://www.tcd.ie/scss/courses/postgraduate/computer-science/application-requirements/'
add('trinity-dublin-programme-intelligent-systems','Trinity College Dublin','IE','https://www.tcd.ie','Dublin','Trinity College Dublin','Computer Science — Intelligent Systems MSc','Artificial Intelligence',u,12,[manual('academic-equivalence','Upper-second-class honours or better in computing/related study; international equivalence requires review.',u),manual('programming','Programming competence and possible admission programming test.',u)],[dict(test='IELTS',overall=6.5,source=a)],[dict(month='2027-09',deadline='2027-06-30',source=u)],extra=[(a,'School admissions minimum; English section minima and other tests still require verification.')])
u='https://www.unsw.edu.au/study/postgraduate/master-of-information-technology'
add('unsw-programme-master-information-technology','UNSW Sydney','AU','https://www.unsw.edu.au','Sydney','UNSW Sydney','Master of Information Technology','Information Technology',u,24,[manual('degree-equivalence','Bachelor equivalence and university-assessed average; cognate/pathway entry requires review.',u),manual('grade-equivalence','Standard entry uses a 65% university-equivalent average; no direct overseas percentage conversion.',u)])
u='https://www.uowdubai.ac.ae/degrees/masters/information-technology/master-digital-transformation'
add('wollongong-dubai-programme-digital-transformation','University of Wollongong in Dubai','AE','https://www.uowdubai.ac.ae','Dubai','University of Wollongong in Dubai','Master of Digital Transformation','Information Technology',u,18,[manual('qualification','Recognised bachelor and relevant background or reviewed alternative pathway; attestation requirements apply.',u),manual('english-source-conflict','Official page has inconsistent English minima in separate sections. Admissions must confirm the applicable standard.',u)])
u='https://www.grad.ubc.ca/prospective-students/graduate-degree-programs/master-of-data-science'
a='https://masterdatascience.ubc.ca/admissions'
add('ubc-programme-master-data-science','The University of British Columbia','CA','https://www.ubc.ca','Vancouver','Vancouver','Master of Data Science','Data Science',u,10,[manual('qualification-equivalence','Four-year bachelor equivalence and UBC B+ standard; country-specific equivalence requires review.',a),manual('prerequisites','Programming, probability/statistics and calculus or linear algebra coursework requires evidence review.',a)],intakes=[dict(month='2027-09',deadline='2027-01-31',source=a)],extra=[(a,'Official admissions prerequisites and 2027 application deadline.')])

target=ROOT/'docs/catalogue/initial-official-programmes.json'
target.parent.mkdir(parents=True,exist_ok=True)
target.write_text(json.dumps(records,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
print('Five sourced programme records prepared; incomplete requirements remain explicit.')
