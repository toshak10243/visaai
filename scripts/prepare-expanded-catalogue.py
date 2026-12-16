"""Manually reviewed official-source facts, not a scraper or an admissions oracle.

Review date is fixed: rerunning never manufactures a new verification date.
Unknown fees, country equivalences and dates are intentionally absent.
"""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DAY = '2026-12-16'
records = []


def add(uni, title, subject, url, duration=None, academic=None, english=None,
        intake=None, tuition=None, level='postgraduate', note=None):
    slug, name, country, website, campus, city = uni
    programme_slug = slug + '-' + ''.join(c.lower() if c.isalnum() else '-' for c in title).strip('-')
    while '--' in programme_slug:
        programme_slug = programme_slug.replace('--', '-')
    facts = dict(title=title, level=level, subject=subject, programmeUrl=url,
                 verifiedOn=DAY, staleAfterDays=30, requirementsComplete=False,
                 requirements=[dict(key='academic-review', label=academic or
                    'Programme is listed by the institution. Applicable academic entry criteria and international equivalence require official-source review.',
                    field='manual', source=url)], english=[], intakes=[],
                 sources=[dict(url=url, retrievedOn=DAY, note=note or
                    'Official programme page reviewed. Published programme facts only; complete admission requirements, country equivalence and unlisted costs remain unverified.')])
    if duration:
        facts['durationMonths'] = duration
    if english:
        facts['english'] = [dict(test='IELTS', overall=english[0],
            sections=dict.fromkeys(['reading','writing','listening','speaking'], english[1]), source=url)]
    if intake:
        facts['intakes'] = [dict(month=m, source=url) for m in intake]
    if tuition:
        amount, currency, basis, year = tuition
        facts['tuition'] = dict(amount=amount,currency=currency,basis=basis,academicYear=year,international=True,source=url)
    records.append(dict(slug=programme_slug,university=dict(slug=slug,name=name,country=country,website=website),campus=dict(name=campus,city=city),facts=facts))


waterloo = ('waterloo','University of Waterloo','CA','https://uwaterloo.ca','Waterloo','Waterloo')
w = 'https://uwaterloo.ca/future-graduate-students/programs/by-faculty/'
add(waterloo,'Master of Business, Entrepreneurship and Technology','Business',w+'engineering/business-entrepreneurship-and-technology-master-business',12)
add(waterloo,'Data Science MMath','Data Science',w+'math/data-science-master-math-mmath',24,
    'Four-year honours bachelor equivalent in a relevant quantitative discipline; Waterloo-equivalent 78% average and senior computing/statistics experience need review. Supervisor preparation applies.')
add(waterloo,'Biology MSc','Biology',w+'science/biology-master-science-msc',24,
    'Honours science bachelor equivalent and 75% standing in the last two years or equivalent; international equivalence and research supervision require review.')
add(waterloo,'Civil Engineering MEng','Civil Engineering',w+'engineering/civil-engineering-master-engineering-meng',16)
add(waterloo,'Computer Science MMath','Computer Science',w+'math/computer-science-master-math-mmath')

ucd = ('ucd','University College Dublin','IE','https://www.ucd.ie','Belfield','Dublin')
for code,title in [('X447','Biotechnology & Business MSc'),('X439','Biotechnology MSc'),('F103','Biotherapeutics & Business MSc'),('F080','Plant Biology & Biotechnology MSc'),('F104','Biological & Biomolecular Science (Negotiated Learning) MSc')]:
    add(ucd,title,'Biotechnology','https://hub.ucd.ie/usis/!W_HU_MENU.P_PUBLISH?MAJR='+code+'&p_tag=COURSE',12,
        'Relevant life/chemical science honours degree with upper-second-class standard or international equivalent; programme-specific discipline, references and alternatives require review.',
        (6.5,6), ['2027-09'], note='Official programme requirements and full-time duration reviewed. Non-EU fee is displayed but academic year is not explicit in the retrieved text; fee is not imported. TOEFL legacy scales and alternative entry routes require review.')
    if code == 'F103':
        records[-1]['facts']['english'][0]['validityMonths'] = 12
        records[-1]['facts']['documents'] = ['Two academic references, including at least one science faculty member']

monash = ('monash','Monash University','AU','https://www.monash.edu','Caulfield','Caulfield')
add(monash,'Master of Business','Business','https://www.monash.edu/study/courses/find-a-course/business-b6005?international=true',None,
    'Standard entry: bachelor equivalent with Australian credit (60%) average or equivalent GPA. One-, one-and-a-half- and two-year pathways depend on qualifications and experience; overseas equivalence needs review.',
    (6.5,6),tuition=(62140,'AUD','annual','2027'),note='International programme view: 2027 fee per 48 credit points (standard full-time year). Duration varies by entry pathway; no single duration is asserted. Recurring start months are not converted into an unverified dated intake.')
add(('monash','Monash University','AU','https://www.monash.edu','Clayton','Clayton'),'Bachelor of Nursing','Nursing','https://www.monash.edu/study/courses/find-a-course/nursing-m2006?international=true',36,
    'Country-specific school qualification, subject prerequisites, NMBA English standard, declarations and clinical placement conditions require individual review.',
    tuition=(47340,'AUD','annual','2027'),level='undergraduate',note='International view confirms 2027 fee per 48 credit points and Clayton/Peninsula delivery. This record is Clayton only; professional registration and clinical eligibility are not established by a match score.')

bath = ('bath','University of Bath','GB','https://www.bath.ac.uk','Claverton Down','Bath')
b='https://www.bath.ac.uk/courses/postgraduate-2027/taught-postgraduate-courses/'
for path,title,subject,academic in [
    ('msc-accounting-and-finance','Accounting and Finance MSc','Accounting','Relevant first degree and country-specific equivalence require review; exceptional experience route and upper work-experience restriction need consultant assessment.'),
    ('msc-advanced-machine-learning','Advanced Machine Learning MSc','Artificial Intelligence','Numerate first degree, calculus, linear algebra, probability/statistics and Python proficiency require evidence review.'),
    ('msc-advanced-mechanical-engineering','Advanced Mechanical Engineering MSc','Mechanical Engineering','Engineering, mathematics or physics first degree and country-specific equivalence require review.'),
    ('msc-artificial-intelligence','Artificial Intelligence MSc','Artificial Intelligence','Numerate first degree, mathematics, probability/statistics and programming background require review.'),
    ('msc-management','Management MSc','Management','Non-management graduate background and country-specific degree equivalence require review.')]:
    add(bath,title,subject,b+path+'/',12,academic,(6.5,6),['2027-09'],note='Official 2027/28 course page. International tuition is not quoted here; deposit is not tuition or an application fee. Programme and country-specific academic requirements remain incomplete.')

mdx=('middlesex-dubai','Middlesex University Dubai','AE','https://www.mdx.ac.ae','Dubai Knowledge Park','Dubai')
add(mdx,'Executive MBA','MBA','https://www.mdx.ac.ae/courses/executive-mba',12,
    'Normally a second-class honours degree or equivalent plus at least two years relevant business experience; exceptions require admissions review.',
    intake=['2027-01','2027-09'],note='Official page distinguishes January and September 2027 prices. A single unqualified fee would be misleading; fee import awaits intake-specific modelling. IELTS has different component thresholds; recorded separately below.')
records[-1]['facts']['english']=[dict(test='IELTS',overall=6,sections=dict(reading=6,writing=6,listening=5.5,speaking=5.5),source=records[-1]['facts']['programmeUrl'])]
records[-1]['facts']['requirements'].append(dict(key='work',label='At least two years relevant business experience; relevance requires consultant review.',field='workMonths',minimum=24,source=records[-1]['facts']['programmeUrl']))
add(mdx,'MBA (Daytime Delivery)','MBA','https://www.mdx.ac.ae/courses/course-list/course-detail/mba-daytime',12,
    intake=['2027-01','2027-09'],note='Official Dubai programme. Different January/September fees and conditional grants are not collapsed into one price or guaranteed discount. Programme entry and English rules still require review.')

hw=('heriot-watt-dubai','Heriot-Watt University Dubai','AE','https://www.hw.ac.uk','Dubai Knowledge Park','Dubai')
add(hw,'Data Science MSc','Data Science','https://www.hw.ac.uk/dubai/study/postgraduate/data-science',12,
    'Relevant honours degree (first/second class) with computing/IT including databases and programming; engineering/mathematics alternatives and country equivalence need review.',
    intake=['2027-01','2027-09'],note='Official Dubai page: full-time one-year programme. UAE/international prices are displayed, but fee-period qualification needs confirmation before machine budget comparison; English section has no extracted thresholds.')
add(hw,'Business Psychology MSc','Business','https://www.hw.ac.uk/dubai/study/postgraduate/business-psychology',12,
    'Relevant honours degree or overseas equivalent; compensating-experience diploma routes are not treated as direct MSc eligibility.',intake=['2027-01','2027-09'])

add(('monash','Monash University','AU','https://www.monash.edu','Clayton','Clayton'),'Master of Information Technology','Information Technology','https://www.monash.edu/study/courses/find-a-course/information-technology-c6001?international=true',None,
    'Australian bachelor equivalent with 60% average; shorter cognate-IT pathway requires specified computing coursework. Country equivalence and pathway duration need review.',(6.5,6),tuition=(57540,'AUD','annual','2027'))
galway=('galway','University of Galway','IE','https://www.universityofgalway.ie','University of Galway','Galway')
for path,title,subject in [('biotechnology.html','Biotechnology MSc','Biotechnology'),('business-analytics.html','Business Analytics MSc','Business'),('corporate-finance.html','Corporate Finance MSc','Finance'),('cybersecurity-risk-management.html','Cybersecurity Risk Management MSc','Cybersecurity'),('digitalmarketingmsc/','Digital Marketing MSc','Marketing')]:
    add(galway,title,subject,'https://www.universityofgalway.ie/courses/taught-postgraduate-courses/'+path,12,english=(6.5,6),intake=['2027-09'],tuition=({'biotechnology.html':29300,'digitalmarketingmsc/':21300}.get(path,22100),'EUR','annual','2027/28'))
    facts=records[-1]['facts']; source=facts['programmeUrl']
    facts['mandatoryFees']=[dict(label='Student levy',amount=150,currency='EUR',basis='annual',source=source)]
    facts['sources'][0]['note']='Official 2027/28 full-time non-EU tuition and separate student levy; IELTS thresholds are programme-specific. Country equivalence, exemptions and other English tests require review. No automatic scholarship discount.'
    if path=='biotechnology.html':
        facts['english'][0]['sections']['writing']=6.5
    elif path=='business-analytics.html':
        facts['requirements'][0]['label']='Normally NFQ Level 8 H2.1 or equivalent with quantitative study; H2.2 plus two relevant years is an alternative requiring admissions review.'
    elif path=='corporate-finance.html':
        facts['requirements'][0]['label']='Strong H1/H2.1-equivalent results in quantitative modules such as mathematics, statistics or econometrics; country equivalence needs review.'
    elif path=='cybersecurity-risk-management.html':
        facts['requirements'][0]['label']='Normally H2.1 equivalent, or reviewed H2.2 plus two relevant years. Prior IT exposure is required; country equivalence and alternative pathway need review.'
add(hw,'Logistics and Supply Chain Management MSc','Supply Chain Management','https://www.hw.ac.uk/dubai/study/postgraduate/logistics-supply-chain-management',12,intake=['2027-01'],note='Official Dubai page confirms January 2027 next intake and one-year full-time route; recurring September start is not converted into a dated intake without confirmation.')
add(('surrey','University of Surrey','GB','https://www.surrey.ac.uk','Stag Hill','Guildford'),'International Hospitality and Tourism Management BSc (Hons)','Hospitality','https://www.surrey.ac.uk/undergraduate/international-hospitality-and-tourism-management',36,
    'A-level BCC–CCC or accepted international equivalent; English/mathematics and country-specific requirements require review.',intake=['2027-09'],level='undergraduate',note='Official 2027 entry, standard three-year route at Stag Hill. Overseas price is displayed; fee period and applicable additional charges need confirmation before machine budget comparison. Placement variant is not combined into this record.')
add(('melbourne','The University of Melbourne','AU','https://www.unimelb.edu.au','Parkville','Parkville'),'Master of Public Health','Public Health','https://study.unimelb.edu.au/find/courses/graduate/master-of-public-health/',None,
    'Two-year standard route and shorter prior-qualification entry points require separate admissions review. Domestic CSP references are not international tuition evidence.',note='Official Parkville mixed-attendance programme. Pathway-specific duration, international fees, dated intake and entry rules remain incomplete; online-only variant is not imported.')

rit=('rit-dubai','Rochester Institute of Technology Dubai','AE','https://www.rit.edu/dubai','Dubai Silicon Oasis','Dubai')
for path,title,subject in [('computer-engineering','Computer Engineering','Computer Engineering'),('cybersecurity','Cybersecurity','Cybersecurity'),('computing-and-information-technologies','Computing and Information Technologies','Information Technology'),('finance','Finance','Finance'),('global-business-management','Global Business Management','Business')]:
    add(rit,'Bachelor of Science in '+title,subject,'https://www.rit.edu/dubai/bachelor-science-'+path,level='undergraduate',note='Official RIT Dubai programme page. Degree existence and curriculum verified; admissions, international tuition, duration and dated intakes require source-specific completion. Do not use New York campus fees or rules.')
curtin=('curtin-dubai','Curtin University Dubai','AE','https://curtindubai.ac.ae','Dubai (specific campus details pending)','Dubai')
for path,title,subject in [('master-of-artificial-intelligence','Master of Artificial Intelligence','Artificial Intelligence'),('master-of-business-administration-in-international-business','MBA in International Business','MBA'),('master-of-cyber-security','Master of Cyber Security','Cybersecurity'),('master-of-engineering-management','Master of Engineering Management','Engineering')]:
    add(curtin,title,subject,'https://curtindubai.ac.ae/postgraduate-programs/'+path+'/',note='Official Dubai programme page; detailed dynamic course sections were not fully exposed to the text reader. Admissions and costs require admin-assisted verification. Perth campus data is not substituted.')
add(curtin,'Bachelor of Science (Information Technology)','Information Technology','https://curtindubai.ac.ae/it-and-computing/information-technology/',level='undergraduate')
add(('birmingham-dubai','University of Birmingham Dubai','AE','https://www.birmingham.ac.uk/dubai','Dubai','Dubai'),'Business Management BSc','Business','https://www.birmingham.ac.uk/dubai/study/undergraduate/subjects/business-and-finance-courses/business-management-bsc',36,
    'A-level AAB–BBB or accepted equivalent; country-specific and English conditions require review.',level='undergraduate',note='Official Dubai course page. Visible fee selector is UK/Ireland: that audience is not imported as a general international fee. September start is recurring, not a confirmed dated intake.')
add(('dcu','Dublin City University','IE','https://www.dcu.ie','Dublin (course campus to confirm)','Dublin'),'MSc in Computing','Computer Science','https://www.dcu.ie/courses/postgraduate/school-computing/msc-computing',12,
    'Computing/related honours degree at 2.1 or higher, programming and mathematics competence; international equivalence and major-specific conditions need review.',
    intake=['2027-09'],tuition=(25000,'EUR','annual','2027–2028'),note='Official programme page: full-time non-EU 2027–2028 fee. January is limited to certain majors and its deadline has passed; no generic January option is offered. Major-specific curricula and campus assignment require review.')
records[-1]['facts']['intakes'][0]['deadline']='2027-07-01'
add(('sydney','The University of Sydney','AU','https://www.sydney.edu.au','Sydney (course campus to confirm)','Sydney'),'Master of Commerce','Business','https://www.sydney.edu.au/courses/courses/pc/master-of-commerce0.html',18,
    'Prior business study or relevant professional experience; complete entry rules require review.',note='Official course summary confirms 1.5-year postgraduate route. Dynamic detailed fees/admissions were not available in the retrieved text; requires admin-assisted completion.')
add(('rmit','RMIT University','AU','https://www.rmit.edu.au','Melbourne City','Melbourne'),'Master of Engineering (Management)','Engineering','https://www.rmit.edu.au/study-with-us/levels-of-study/postgraduate-study/masters-by-coursework/master-of-engineering-management-mc226',24,
    'Relevant Australian bachelor equivalent with 2.0/4.0 GPA or reviewed alternative qualification/experience routes. International qualification comparison is by AQF, not direct student GPA conversion.',tuition=(49920,'AUD','annual','2027'),note='Official programme page distinguishes international 2027 annual fee. Two-year standard City Campus route; exemption routes and Bundoora delivery require individual review. Programme is not professionally accredited.')
alberta=('alberta','University of Alberta','CA','https://www.ualberta.ca','Edmonton (course campus to confirm)','Edmonton')
add(alberta,'Computing Science MSc','Computer Science','https://www.ualberta.ca/en/graduate-programs/computing-science.html')
add(alberta,'Master of Public Health','Public Health','https://www.ualberta.ca/en/graduate-programs/public-health.html',academic='Course-based General Public Health MPH; specific admission requirements and competitive selection require review. Research MSc and PhD are separate programmes.')
add(('ucc','University College Cork','IE','https://www.ucc.ie','Cork (course campus to confirm)','Cork'),'Master of Public Health','Public Health','https://www.ucc.ie/en/ckx11/',12,intake=['2027-09'],tuition=(17814,'EUR','annual','2027/2028'))
records[-1]['facts']['intakes'][0]['deadline']='2027-06-15'

out=ROOT/'docs/catalogue/expanded-official-programmes.json'
out.write_text(json.dumps(records,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
with out.with_suffix('.csv').open('w',encoding='utf-8',newline='') as f:
    writer=csv.writer(f); writer.writerow(['record_json'])
    for r in records: writer.writerow([json.dumps(r,ensure_ascii=False,separators=(',',':'))])
print(json.dumps(dict(programmes=len(records),institutions=len({r['university']['slug'] for r in records}))))
