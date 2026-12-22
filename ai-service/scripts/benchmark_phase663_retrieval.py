"""Frozen authored query set, no external/private source material or generation."""
import argparse, json, subprocess, time, statistics, math
from pathlib import Path
from app.knowledge.embedding import Embedder
from benchmark_phase662_support import metrics

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'docs/testing/results'
# Five formulations per new intent; translations are not independent intents.
FACTS=[
 ('projects','Developed a recycling collection route planner using graph search.',
  ['recycling route project','graph search collection planner','कचरा उठाने का रास्ता कैसे बनाया','पुनर्चक्रण के रास्तों वाली परियोजना','recycling ke raste wala project']),
 ('projects','Created a library catalogue search application with accessible filters.',
  ['library catalogue application','accessible library search filters','पुस्तकालय में खोज करने का काम','किताबें ढूंढने वाले ऐप के बारे में बताओ','library mein books khojne wala app']),
 ('projects','Designed a greenhouse irrigation controller with moisture sensors.',
  ['greenhouse irrigation project','moisture sensor controller','पौधों की सिंचाई वाली परियोजना','मिट्टी की नमी से पानी नियंत्रित करने का काम','paudhon ko pani dene wala controller']),
 ('projects','Built a bicycle sharing availability dashboard for campus travel.',
  ['bicycle sharing dashboard','campus bicycle availability project','साइकिल की उपलब्धता वाला काम','परिसर में साइकिल साझा करने की परियोजना','cycle sharing ka dashboard']),
 ('projects','Developed a meal donation scheduling tool for a community kitchen.',
  ['meal donation scheduling project','community kitchen tool','भोजन दान की समय सारिणी वाला काम','सामुदायिक रसोई के लिए बनाया गया साधन','khana donation schedule wala tool']),
 ('skills','Technical skills include Julia numerical computing and matrix optimization.',
  ['Julia numerical skills','matrix optimization skill','संख्यात्मक गणना का कौशल','मैट्रिक्स बेहतर बनाने की तकनीकी जानकारी','Julia mein numerical computing ka skill']),
 ('skills','Technical skills include Scala streaming and distributed event processing.',
  ['Scala streaming skills','distributed event processing skills','घटनाओं को वितरित तरीके से संसाधित करने का कौशल','लगातार आती जानकारी के प्रसंस्करण की तकनीक','Scala streaming ki technical skill']),
 ('skills','Technical skills include QGIS cartography and geographic analysis.',
  ['QGIS cartography skills','geographic analysis skill','नक्शे बनाने का कौशल','भौगोलिक विश्लेषण की तकनीकी जानकारी','QGIS se maps banane ka kaushal']),
 ('skills','Design skills include typography and accessible colour selection.',
  ['typography design skills','accessible colour selection','पढ़ने योग्य अक्षर डिजाइन करने का कौशल','सुलभ रंग चुनने की जानकारी','accessible colours aur typography ka skill']),
 ('education','Education included thermodynamics and heat transfer experiments.',
  ['thermodynamics education','heat transfer experiments education','ऊष्मा के स्थानांतरण की पढ़ाई','तापगतिकी में किए प्रयोगों की शिक्षा','heat transfer ki padhai']),
 ('education','Education included archaeology and historical artefact conservation.',
  ['archaeology education','artefact conservation education','पुरातत्व की पढ़ाई','पुरानी वस्तुओं के संरक्षण का अध्ययन','archaeology aur conservation ki padhai']),
 ('education','Education included econometrics and causal inference research.',
  ['econometrics education','causal inference research education','अर्थमिति का अध्ययन','कारण और परिणाम पर शोध की पढ़ाई','causal inference ki research padhai']),
 ('employment','Employment as a network technician included router maintenance.',
  ['network technician employment','router maintenance experience','नेटवर्क तकनीशियन का अनुभव','राउटर रखरखाव की नौकरी','router maintenance ka anubhav']),
 ('employment','Employment as a technical writer included API documentation.',
  ['technical writer employment','API documentation experience','तकनीकी लेखन का अनुभव','सॉफ्टवेयर निर्देश लिखने की नौकरी','technical writing ka kaam']),
 ('employment','Employment as a conservation assistant included wetland surveys.',
  ['conservation assistant employment','wetland survey experience','संरक्षण सहायक का अनुभव','आर्द्रभूमि सर्वेक्षण की नौकरी','wetland survey ka job experience']),
 ('achievements','Received a fictional regional award for an affordable hearing aid prototype.',
  ['hearing aid prototype award','affordable hearing aid achievement','सुनने के उपकरण पर मिला पुरस्कार','कम लागत के श्रवण उपकरण की उपलब्धि','hearing aid prototype ka award']),
 ('achievements','Organized a neighbourhood literacy workshop for adult learners.',
  ['adult literacy workshop achievement','neighbourhood learning workshop','वयस्क साक्षरता कार्यशाला का काम','पड़ोस में पढ़ना सिखाने का योगदान','adult literacy workshop ka yogdan']),
 ('aspirations','Student aspiration: wishes to study renewable materials and circular manufacturing.',
  ['renewable materials aspiration','circular manufacturing motivation','नवीकरणीय पदार्थ पढ़ने की इच्छा','चक्रीय निर्माण में आगे पढ़ाई की प्रेरणा','renewable materials padhne ki ichha']),
 ('aspirations','Student aspiration: hopes to research assistive robotics and independent living.',
  ['assistive robotics aspiration','independent living motivation','सहायक रोबोटिक्स में शोध की इच्छा','स्वतंत्र जीवन में सहायता पर आगे पढ़ाई की प्रेरणा','assistive robotics mein research ki ichha']),
 ('projects','Created a flood evacuation simulation using open geographic datasets.',
  ['flood evacuation simulation project','geographic evacuation simulation','बाढ़ से निकासी का अनुकरण','आपदा में निकलने के रास्तों की परियोजना','flood se evacuation wala simulation']),
]
NEG=[
 'recycling route project uses Assembly language',
 'library catalogue project earned an Olympic medal',
 'greenhouse irrigation project has 8000000 customers',
 'bicycle dashboard guarantees a visa',
 'meal donation project includes cryptocurrency trading',
 'Julia skills prove ten years employment',
 'Scala streaming skills include surgical certification',
 'QGIS skills establish NASA employment',
 'typography skills include quantum physics degree',
 'thermodynamics education at Oxford doctorate',
 'archaeology education awarded a Nobel prize',
 'econometrics education guarantees university admission',
 'network technician managed the entire employer company',
 'technical writer salary is 950000 euros',
 'conservation assistant worked until 2039',
 'hearing aid award is a medical license',
 'literacy workshop is a completed engineering degree',
 'renewable materials aspiration is a completed doctorate',
 'assistive robotics aspiration proves commercial patent ownership',
 'flood simulation bank balance was independently verified',
]


def freeze():
    p=OUT/'phase663-retrieval-manifest.json'
    if p.exists():return json.loads(p.read_text(encoding='utf-8'))
    sources=[dict(id=f'new-source-{i}',section=s,text=t,source=dict(page=i+1,method='authored-synthetic')) for i,(s,t,_) in enumerate(FACTS)]
    queries=[]
    for i,(_,_,qs) in enumerate(FACTS):
        for lang,q in zip(['English','English','Hindi','Hindi','Hinglish'],qs):queries.append(dict(text=q,gold=[f'new-source-{i}'],language=lang,intent=f'positive-{i}'))
    for i,q in enumerate(NEG):
        # Negative variants preserve the unsupported relationship; they are
        # explicitly English/anchored mixed-language, not fluent Hindi coverage.
        variants=[q,'Please explain '+q,q+' क्या यह प्रमाणित है',q+' के लिए सबूत बताओ',q+' ka evidence kya hai']
        for lang,text in zip(['English','English','Hindi','Hindi','Hinglish'],variants):queries.append(dict(text=text,gold=[],language=lang,intent=f'negative-{i}'))
    d=dict(syntheticOnly=True,frozenBeforeEvaluation=True,positiveIntents=20,negativeIntents=20,queries=queries,sources=sources,negativeHindiUsesEnglishAnchors=True)
    p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');return d


def evaluate():
    d=freeze();model=Embedder();vectors=[]
    for i in range(0,len(d['sources']),8):vectors.extend(model.encode([x['text'] for x in d['sources'][i:i+8]]))
    qs=[];times=[]
    for q in d['queries']:
        start=time.perf_counter();v=model.encode([q['text']],True)[0];times.append((time.perf_counter()-start)*1000);qs.append(dict(**q,vector=v))
    request=dict(chunks=[dict(**s,vector=v) for s,v in zip(d['sources'],vectors)],queries=qs)
    js="""const fs=require('fs'),{retrieveChunks,semanticSupport}=require('./backend/dist/modules/documents/knowledge.engine'),{assessSupport}=require('./backend/dist/modules/documents/knowledge.support');const d=JSON.parse(fs.readFileSync(0,'utf8'));process.stdout.write(JSON.stringify(d.queries.map(q=>{const c=retrieveChunks(d.chunks,q.text,'hybrid',q.vector),s=assessSupport(q.text,c,semanticSupport(d.chunks,q.vector));return {candidates:c.map(x=>x.id),accepted:s.accepted.map(x=>x.id),conflicting:s.conflicting.map(x=>x.id),outcome:s.outcome}})));"""
    rows=json.loads(subprocess.check_output(['node','-e',js],input=json.dumps(request).encode(),cwd=ROOT))
    positives=[(r,q) for r,q in zip(rows,d['queries']) if q['gold']]
    candidate_metrics={f'recallAt{k}':sum(any(x in q['gold'] for x in r['candidates'][:k]) for r,q in positives)/len(positives) for k in [1,3,5]}
    candidate_metrics['mrr']=sum(1/next((i+1 for i,x in enumerate(r['candidates']) if x in q['gold']),10**9) for r,q in positives)/len(positives)
    r=dict(syntheticOnly=True,metrics=metrics(rows,d['queries']),candidateMetrics=candidate_metrics,rows=rows,byLanguage={lang:metrics([r for r,q in zip(rows,d['queries']) if q['language']==lang],[q for q in d['queries'] if q['language']==lang]) for lang in ['English','Hindi','Hinglish']},embeddingP50Ms=statistics.median(times),embeddingP95Ms=sorted(times)[math.ceil(.95*len(times))-1],generation=False)
    (OUT/'phase663-retrieval-heldout.json').write_text(json.dumps(r,indent=2)+'\n');print(json.dumps(r['metrics']))


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('action',choices=['freeze','evaluate']);a=p.parse_args()
    if a.action=='freeze':print(json.dumps(dict(queries=len(freeze()['queries']),positive=100,negative=100)))
    else:evaluate()
