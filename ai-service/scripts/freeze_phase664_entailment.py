"""Authored multilingual claim evaluation, frozen before NLI inference.

Claims are not user questions. Translation variants share semantic families and
are never counted as independent intents. No real student data.
"""
import hashlib,json
from pathlib import Path

OUT=Path(__file__).resolve().parents[2]/'docs/testing/results/phase664-entailment-manifest.json'
families=[
 ('development','entailment',[
 ('Built a Python inventory service.','The inventory service uses Python.'),
 ('Python में भंडार प्रबंधन सेवा बनाई।','भंडार प्रबंधन सेवा Python में है।'),
 ('Python mein inventory seva banayi.','Inventory seva Python mein hai.')]),
 ('development','neutral',[
 ('Wishes to study marine engineering.','Completed a marine engineering degree.'),
 ('समुद्री अभियांत्रिकी पढ़ने की इच्छा है।','समुद्री अभियांत्रिकी की उपाधि पूरी की।'),
 ('Marine engineering padhne ki ichha hai.','Marine engineering degree poori ki.')]),
 ('development','contradiction',[
 ('The printed balance is EUR 820.','The printed balance is EUR 920.'),
 ('मुद्रित शेष राशि 820 यूरो है।','मुद्रित शेष राशि 920 यूरो है।'),
 ('Printed balance 820 euro hai.','Printed balance 920 euro hai.')]),
 ('validation','entailment',[
 ('Employed as a designer at Fictional Orchard Studio.','The employer is Fictional Orchard Studio.'),
 ('काल्पनिक बाग स्टूडियो में डिजाइनर के रूप में कार्यरत हैं।','नियोक्ता काल्पनिक बाग स्टूडियो है।'),
 ('Fictional Orchard Studio mein designer hai.','Employer Fictional Orchard Studio hai.')]),
 ('validation','neutral',[
 ('Technical skills include Java and SQL.','Worked as a Java engineer at a bank.'),
 ('तकनीकी कौशल में Java और SQL शामिल हैं।','बैंक में Java इंजीनियर का काम किया।'),
 ('Skills mein Java aur SQL hain.','Bank mein Java engineer kaam kiya.')]),
 ('validation','contradiction',[
 ('The project never used facial recognition.','The project used facial recognition.'),
 ('परियोजना में चेहरे की पहचान का उपयोग नहीं हुआ।','परियोजना में चेहरे की पहचान का उपयोग हुआ।'),
 ('Project mein face recognition use nahi hua.','Project mein face recognition use hua.')]),
 ('final-heldout','entailment',[
 ('Awarded a diploma by Fictional Estuary College in 2022.','The diploma was awarded in 2022.'),
 ('काल्पनिक मुहाना कॉलेज ने 2022 में डिप्लोमा दिया।','डिप्लोमा 2022 में दिया गया।'),
 ('Fictional Estuary College ne 2022 mein diploma diya.','Diploma 2022 mein mila.')]),
 ('final-heldout','neutral',[
 ('Built an irrigation sensor prototype.','The prototype guarantees crop yield.'),
 ('सिंचाई सेंसर का प्रारूप बनाया।','प्रारूप फसल की उपज की गारंटी देता है।'),
 ('Irrigation sensor prototype banaya.','Prototype crop yield guarantee karta hai.')]),
 ('final-heldout','contradiction',[
 ('The only recorded employer is Fictional Meadow Labs.','The only recorded employer is Fictional Forest Labs.'),
 ('एकमात्र दर्ज नियोक्ता काल्पनिक मैदान प्रयोगशाला है।','एकमात्र दर्ज नियोक्ता काल्पनिक वन प्रयोगशाला है।'),
 ('Sirf recorded employer Fictional Meadow Labs hai.','Sirf recorded employer Fictional Forest Labs hai.')]),
 ('final-heldout','neutral',[
 ('The transcript lists Statistics with grade B.','The student received a Statistics research award.'),
 ('अंकपत्र में सांख्यिकी का ग्रेड B है।','विद्यार्थी को सांख्यिकी शोध पुरस्कार मिला।'),
 ('Marksheet mein Statistics grade B hai.','Student ko Statistics research award mila.')]),
 ('final-heldout','entailment',[
 ('The letter records a scholarship of EUR 2300.','A scholarship is recorded in the letter.'),
 ('पत्र में 2300 यूरो की छात्रवृत्ति दर्ज है।','पत्र में छात्रवृत्ति दर्ज है।'),
 ('Letter mein 2300 euro scholarship darj hai.','Letter scholarship record karta hai.')]),
 ('final-heldout','contradiction',[
 ('The applicant has not completed the certificate.','The applicant has completed the certificate.'),
 ('आवेदक ने प्रमाणपत्र पूरा नहीं किया है।','आवेदक ने प्रमाणपत्र पूरा किया है।'),
 ('Applicant ne certificate poora nahi kiya.','Applicant ne certificate poora kiya.')]),
]

if __name__=='__main__':
    if OUT.exists():raise SystemExit('Already frozen; do not rewrite exposed truth.')
    cases=[dict(id=f'claim-{i}-{language}',family=i,split=split,expected=label,language=language,premise=pair[0],hypothesis=pair[1]) for i,(split,label,pairs) in enumerate(families) for language,pair in zip(['English','Hindi','Hinglish'],pairs)]
    data=dict(syntheticOnly=True,frozenBeforeEvaluation=True,semanticFamilies=len(families),limitations='Small authored claim component test, not end-to-end question answering or independent human annotation.',cases=cases)
    OUT.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print(hashlib.sha256(OUT.read_bytes()).hexdigest())
