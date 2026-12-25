"""Freeze synthetic multilingual questions before first evaluation.

Different records/intents per language, no translated copies of one English
dataset. Within-language question patterns repeat: 300 questions are NOT 300
independent intents or independently adjudicated human questions.
"""
import hashlib
import json
from pathlib import Path

OUT=Path(__file__).resolve().parents[2]/'docs/testing/results/phase665-query-manifest.json'

SCENARIOS={
 'English':[
  ('projects','Built a Rust compiler project using LLVM.','Rust compiler project','Python compiler project'),
  ('skills','Technical skills include Terraform and Kubernetes.','Terraform skills','COBOL skills'),
  ('employment','Employment as a network technician at Fictional Juniper.','network technician employment','network technician employment at NASA'),
  ('education','Education included archaeology and conservation.','archaeology education','archaeology doctorate education'),
  ('projects','Created a flood simulation project for coastal planning.','flood simulation project','flood simulation project supporting 9999 users'),
  ('skills','Technical skills include Julia matrix optimization.','Julia matrix optimization','Julia quantum optimization'),
  ('employment','Employment as a technical writer included API documentation.','technical writer employment','technical writer employment at Oracle'),
  ('education','Education included thermodynamics and experiments.','thermodynamics education','thermodynamics education in 1899'),
  ('projects','Built a bicycle sharing project for campus.','bicycle sharing project','bicycle sharing project won Nobel'),
  ('motivation','Student aspiration: wishes to study renewable materials.','renewable materials motivation','completed renewable materials PhD'),
 ],
 'Hindi':[
  ('projects','Built a library search project with accessible filters.','पुस्तकालय खोज परियोजना','पुस्तकालय खोज परियोजना COBOL'),
  ('employment','Employment as a conservation assistant included wetland surveys.','आर्द्रभूमि सर्वेक्षण अनुभव','आर्द्रभूमि सर्वेक्षण अनुभव NASA'),
  ('education','Education included econometrics and research.','अर्थमिति की पढ़ाई','अर्थमिति की पढ़ाई ९९९९'),
  ('skills','Technical skills include PostgreSQL indexing.','PostgreSQL कौशल','PostgreSQL कौशल quantum'),
  ('projects','Developed a meal donation project for a community kitchen.','सामुदायिक रसोई परियोजना','सामुदायिक रसोई परियोजना नोबेल'),
  ('projects','Designed a moisture controller project.','नमी नियंत्रित परियोजना','नमी नियंत्रित परियोजना गारंटी'),
  ('employment','Employment as a software developer at Fictional Tern.','सॉफ्टवेयर डेवलपर की नौकरी','सॉफ्टवेयर डेवलपर की नौकरी Microsoft'),
  ('education','Education included geographic analysis.','भौगोलिक विश्लेषण की पढ़ाई','भौगोलिक विश्लेषण की पढ़ाई doctorate'),
  ('skills','Technical skills include typography and colour selection.','रंग चुनने का कौशल','रंग चुनने का कौशल असमर्थितविशेषता'),
  ('projects','Built a recycling collection path project.','पुनर्चक्रण रास्तों परियोजना','पुनर्चक्रण रास्तों परियोजना नहीं'),
 ],
 'Hinglish':[
  ('projects','Built a Python grocery ordering project.','Python grocery project','Python grocery project uses COBOL'),
  ('skills','Technical skills include Rust memory safety.','Rust memory skills','Rust memory skills ballet'),
  ('employment','Employment as a designer at Fictional Aspen.','designer ka anubhav','designer ka anubhav at NASA'),
  ('education','Education included robotics and control systems.','robotics padhai','robotics padhai PhD'),
  ('projects','Built a clinic appointment application project.','clinic appointment app project','clinic appointment app project 9999'),
  ('skills','Technical skills include SQL query planning.','SQL query planning skill','SQL query planning skill quantum'),
  ('employment','Employment as an engineer included router maintenance.','engineer naukri','engineer naukri Microsoft'),
  ('education','Education included historical conservation.','conservation education','conservation education Harvard'),
  ('projects','Built a meal donation scheduling tool project.','khana donation schedule project','khana donation schedule project nahi'),
  ('motivation','Student aspiration: wishes to study assistive robotics.','assistive robotics ichha','assistive robotics completed doctorate'),
 ]}


def freeze():
    if OUT.exists():raise SystemExit('Frozen manifest already exists; never overwrite truth')
    sources=[];queries=[]
    for language,scenarios in SCENARIOS.items():
        for i,(section,text,positive,negative) in enumerate(scenarios):
            sid=f'new-{language}-{i}'
            split='development' if i<2 else 'validation' if i<4 else 'final-heldout'
            sources.append(dict(id=sid,section=section,text=text,source={'page':i+1,'method':'authored-synthetic'},split=split))
            if language=='English':
                positives=[positive+'?', 'Tell me about '+positive, 'Describe '+positive,
                           'Which records describe '+positive+'?', 'Show supporting information about '+positive]
                negatives=[negative+'?', 'Tell me about '+negative, 'Describe '+negative,
                           'Which records describe '+negative+'?', 'Show supporting information about '+negative]
            elif language=='Hindi':
                positives=[positive+' के बारे में बताओ', 'मेरे '+positive+' की जानकारी',
                           positive+' क्या है?', 'कौन से रिकॉर्ड में '+positive+' है?', positive+' बताइए']
                negatives=[negative+' के बारे में बताओ', 'मेरे '+negative+' की जानकारी',
                           negative+' क्या है?', 'कौन से रिकॉर्ड में '+negative+' है?', negative+' बताइए']
            else:
                positives=[positive+' ke baare mein batao', 'Mere '+positive+' kya hai?',
                           positive+' ki information do', 'Show my '+positive, positive+' describe karo']
                negatives=[negative+' ke baare mein batao', 'Mere '+negative+' kya hai?',
                           negative+' ki information do', 'Show my '+negative, negative+' describe karo']
            for expected,questions in [(True,positives),(False,negatives)]:
                for j,q in enumerate(questions):
                    queries.append(dict(id=f'{sid}-{int(expected)}-{j}',language=language,split=split,
                        text=q,gold=[sid] if expected else [],scenario=sid))
    data=dict(syntheticOnly=True,indexCreated=False,frozenBeforeEvaluation=True,
              limitations='30 authored scenarios; 10 per language, five positive/five hard-negative surface variants each. Not 300 independent intents or human-adjudicated natural queries. No cross-split scenario reuse; new entities are synthetic.',
              sources=sources,queries=queries)
    OUT.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print(json.dumps(dict(queries=len(queries),sources=len(sources),sha256=hashlib.sha256(OUT.read_bytes()).hexdigest())))

if __name__=='__main__':freeze()
