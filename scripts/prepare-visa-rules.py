"""Explicitly reviewed public authority facts, not a scraper or automatic date renewal."""
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
CA='https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/study-permit/get-documents/financial-support.html'
PAL='https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/study-permit/get-documents/provincial-attestation-letter.html'
IE='https://www.irishimmigration.ie/coming-to-study-in-ireland/what-are-my-study-options/a-fee-paying-private-primary-or-secondary-school/information-on-student-finances/'
IED='https://www.irishimmigration.ie/coming-to-study-in-ireland/what-are-my-study-visa-options/how-to-apply-for-long-term-study-visa/'
AE='https://alsaada.gdrfad.gov.ae/en/services/f52024e0-b812-11ed-5210-4cd98f768936'
AU='https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500'
AUL='https://www.legislation.gov.au/F2019L01366/latest/text'
GB='https://www.gov.uk/student-visa/money'
GBD='https://www.gov.uk/student-visa/documents-you-must-provide'
eq=lambda f,v:dict(op='eq',field=f,value=v)
def rule(key,label,source,docs,description,field=None,manual=True,condition=None,exceptions=None):
    r=dict(key=key,label=label,source=source,requiredEvidence=docs,description=description,manual=manual)
    if field:r['test']=eq(field,True)
    if condition:r['condition']=condition
    if exceptions:r['exceptions']=exceptions
    return r
def bundle(country,category,source,strategy,currency,rules,amounts=None,extra=None):
    urls=list(dict.fromkeys([source]+[r['source'] for r in rules]+(extra or [])))
    return dict(country=country,category=category,verifiedOn='2026-12-16',effectiveFrom='2026-12-16',reviewAfter='2027-01-15',effectiveDateBasis='Observation validity starts on the review date; this is not an asserted legislative change date or historical applicability.',applicants='Adult primary applicant planning; nationality, residence, family and exception conditions require review.',programmes='Institution-sponsored postsecondary study; course/sponsor eligibility must be separately established.',coverageComplete=False,limitations=['Selected published requirements only; not all applicant-specific requirements or exceptions.','Authority decisions, genuine access and issuer authenticity are not certified.','Dependants, minors, residence exemptions, alternative funding routes and local visa-office conditions require professional review.'],sources=[dict(url=u,note='Official authority page reviewed 2026-12-16; only the explicitly recorded facts are modelled. Dynamic/inaccessible details and exceptions remain manual.') for u in urls],rules=rules,finance=dict(currency=currency,strategy=strategy,source=source,**(amounts or {})))
rules=[]
rules.append(bundle('CA','Study permit',CA,'canada','CAD',[
 rule('admission','DLI and letter of acceptance',CA,['admission'],'Verify the institution DLI status and current letter of acceptance; catalogue presence is not DLI confirmation.','admission'),
 rule('passport','Passport and identity',CA,['passport'],'Verify required valid travel and identity evidence.','passportValid'),
 rule('pal','PAL / TAL applicability',PAL,['pal'],'Most applicants need attestation; public-DLI degree-granting master/doctoral and other exemptions require exact verification.','pal',exceptions=eq('palExemption',True)),
 rule('caq','Quebec acceptance',PAL,['caq'],'Quebec acceptance and province-specific financial requirements need a separate review.','caq',condition=eq('quebec',True)),
 rule('financial','Available financial support',CA,['financial'],'First-year tuition, living and return transport; show a longer-duration funding plan. GIC is an option, not universally mandatory.'),
 rule('medical','Medical / biometrics / local instructions',CA,[],'Check applicant-specific medical, biometrics and local visa-office instructions.')
],dict(living=['23448','29192','35888','43572','49419','55736','62054'],extraPerson='6318')))
rules.append(bundle('IE','Long-stay study / student permission',IE,'ireland','EUR',[
 rule('visa-pathway','Nationality and permission pathway',IED,[],'Visa-required and visa-exempt pathways differ; establish nationality, residence and registration obligations.'),
 rule('admission','Eligible full-time course and acceptance',IED,['admission'],'Verify the approved course/provider and acceptance conditions.','admission'),
 rule('fees','Tuition payment evidence',IED,['tuition_receipt'],'Check fees paid and applicable local-office instructions; do not assume every offer establishes payment.'),
 rule('insurance','Private medical insurance',IED,['insurance'],'Provide required insurance evidence.','insurance'),
 rule('english','Academic / language / education history',IED,['academic','english'],'Review ability to follow the course, English evidence and education gaps; no automatic gap-based adverse decision.'),
 rule('financial','Finances and sponsor evidence',IE,['financial'],'Review six-month statements, funds access/source and sponsor support. Subsequent years need a financing plan.','admission'),
 rule('passport','Passport and prior visa history',IED,['passport'],'Review travel-document validity and required prior refusal disclosures.','passportValid')
],dict(annual='10000',monthly='833',shortCap='6665')))
rules.append(bundle('AE','Dubai institution-sponsored student residence',AE,'manual','AED',[
 rule('admission','Accredited institution admission',AE,['admission'],'Verify the actual institution and approved host/guarantor route.','admission'),
 rule('sponsor','Institution host / guarantor',AE,['sponsorship'],'This recorded route uses the educational institution as host/guarantor; other routes need separate rules.','sponsorship'),
 rule('passport','Passport and photograph',AE,['passport','photo'],'Provide passport copy and appropriate photograph; validity and document specifics require authority review.','passportValid'),
 rule('medical','Medical fitness applicability',AE,['medical'],'Establish age/category and applicable medical fitness requirements; no unsupported blanket exemption.',condition=eq('medicalRequired',True)),
 rule('insurance','Health insurance',AE,['insurance'],'Review required health cover.','insurance'),
 rule('id','Emirates ID / residence procedure',AE,['emirates_id'],'Review ID receipt, residence procedure and current authority/institution charges.')
]))
rules.append(bundle('AU','Student visa Subclass 500',AUL,'australia','AUD',[
 rule('coe','CoE and registered course',AU,['admission'],'Verify CoE, course registration and applicable exceptions.','coe'),
 rule('gs','Genuine Student preparation',AU,['study_statement'],'Review evidence-backed GS responses; no credibility decision from nationality or gaps.','gs'),
 rule('oshc','OSHC coverage',AU,['insurance'],'Review required cover period and any evidenced exemption.','insurance'),
 rule('english','English evidence / exemption',AU,['english'],'Apply current approved-test, section, validity and exact exemption rules.'),
 rule('financial','Financial capacity pathway',AUL,['financial'],'Selected deposit/loan/scholarship route requires genuine access and first-period course/living/travel costs. Income and family alternatives need review.'),
 rule('health','Health, character and application conditions',AU,[],'Check health, character, onshore and family rules against current official instructions.')
],dict(annual='29710'),[AU]))
rules.append(bundle('GB','Student visa',GB,'uk','GBP',[
 rule('cas','CAS and licensed sponsor',GBD,['admission'],'Verify CAS and sponsor/course eligibility.','cas'),
 rule('passport','Valid travel document',GBD,['passport'],'Provide current valid passport or travel documentation.','passportValid'),
 rule('financial','Financial evidence',GB,['financial'],'CAS tuition and location-based maintenance; cash normally needs 28 consecutive days ending within 31 days of application.',exceptions=eq('uk12Months',True)),
 rule('english','English requirement',GBD,['english'],'Verify sponsor/test evidence and any applicable exemption.'),
 rule('atas','ATAS applicability',GBD,['atas'],'Establish course/nationality applicability and required certificate.',condition=eq('atasRequired',True)),
 rule('tb','Tuberculosis test applicability',GBD,['medical'],'Establish residence/travel and age applicability; provide required test.',condition=eq('tbRequired',True)),
 rule('charges','Visa fee and health surcharge',GBD,[],'Application page currently lists GBP 558; student IHS currently GBP 776/year, with visa-length/partial-year rules. Verify exact payable amount; do not infer visa duration from course length.')
],dict(london='1570',outsideLondon='1203'),['https://www.gov.uk/healthcare-immigration-application/how-much-pay']))
(ROOT/'docs/visa').mkdir(exist_ok=True)
(ROOT/'docs/visa/official-rule-bundles.json').write_text(json.dumps(rules,indent=2)+'\n',encoding='utf8')
print('Prepared five bounded official-source rule bundles; complete coverage is false.')
