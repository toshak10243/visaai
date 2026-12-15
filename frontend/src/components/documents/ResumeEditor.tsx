'use client'
import type { OcrResult, OcrSource } from '@/lib/document-intelligence'

type Patches = Record<string, unknown>
export function ResumeEditor({resume,patches,onChange,disabled,onSource,onSave,onConfirm}: {
  resume: NonNullable<OcrResult['data']['resume']>; patches:Patches; onChange:(patches:Patches)=>void;
  disabled:boolean; onSource:(source:OcrSource)=>void; onSave:()=>void; onConfirm:()=>void
}) {
  function set(path:string,value:unknown) { onChange({...patches,[path]:value}) }
  function value(path:string,original:unknown) { return Object.hasOwn(patches,path) ? patches[path] : original }
  return <section className="workspace-panel resume-editor">
    <h2>Review structured resume</h2>
    <a className="ws-text-button" href="#ocr-original" onClick={event=>{
      const original=document.getElementById('ocr-original')
      const viewport=original?.closest('.workspace-content')
      if(original && viewport) {
        event.preventDefault()
        viewport.scrollTo({top:viewport.scrollTop+original.getBoundingClientRect().top-viewport.getBoundingClientRect().top-16,behavior:'instant'})
        original.focus({preventScroll:true})
      }
    }}>Back to original document</a>
    <p>Edits are saved separately from the original extraction. Confirm relationships, dates and claims against the original. No profile import happens here.</p>
    {(['education','employment'] as const).map(section=><div key={section}>
      <h3>{section === 'education' ? 'Education' : 'Employment'}</h3>
      {resume[section].map((record,index)=>{
        const prefix=`${section}.${index}`
        const item=record as unknown as Record<string,unknown>
        const fields=section==='employment' ? [['organization','Company'],['title','Role'],['location','Location'],['startMonth','Start month'],['endMonth','End month']] : [['organization','Institution'],['qualification','Qualification'],['gradeText','Printed grade'],['location','Location'],['startMonth','Start month'],['endMonth','End month']]
        const label=`${section === 'education' ? 'Education' : 'Employment'} ${index+1}`
        return <fieldset key={prefix} disabled={disabled} className="resume-record"><legend>{label}</legend>
          <div className="resume-record-fields">{fields.map(([field,title])=><label key={field}>
            {title}<input aria-label={`${label} ${title.toLowerCase()}`} type={field.endsWith('Month')?'month':'text'} maxLength={1000}
              value={String(value(`${prefix}.${field}`,item[field]) ?? '')} onChange={e=>set(`${prefix}.${field}`,e.target.value||null)} />
          </label>)}</div>
          {record.datePrecision==='year' && <><p>Original dates have year precision only. Do not invent months.</p>
            <div className="resume-record-fields">{(['startYear','endYear'] as const).map(field=><label key={field}>{field==='startYear'?'Printed start year':'Printed end year'}
              <input type="number" min={1900} max={2100} aria-label={`${label} ${field}`} value={String(value(`${prefix}.${field}`,item[field]) ?? '')} onChange={e=>set(`${prefix}.${field}`,e.target.value?Number(e.target.value):null)}/>
            </label>)}</div></>}
          {section==='employment' && <>
            <label className="resume-current"><input type="checkbox" aria-label={`${label} current employment`} checked={Boolean(value(`${prefix}.current`,item.current))}
              onChange={e=>onChange({...patches,[`${prefix}.current`]:e.target.checked,...(e.target.checked?{[`${prefix}.endMonth`]:null,[`${prefix}.endYear`]:null}:{})})}/>Current employment</label>
            <label>Responsibilities — one paragraph per line<textarea aria-label={`${label} responsibilities`} rows={5} maxLength={40000}
              value={(value(`${prefix}.responsibilities`,item.responsibilities) as string[] || []).join('\n')}
              onChange={e=>set(`${prefix}.responsibilities`,e.target.value.split('\n'))}/></label>
          </>}
          <details><summary>Original machine reading and source</summary><pre className="ocr-source-text">{record.source.text}</pre></details>
          <button className="ws-text-button" type="button" onClick={()=>onSource(record.source)}>Show {label.toLowerCase()} source</button>
        </fieldset>
      })}
    </div>)}
    {(['skills','projects','certifications','awards','languages','professionalLinks'] as const).map(section=><div className="ocr-field" key={section}>
      <label htmlFor={`resume-${section}`}>{section==='professionalLinks'?'Professional links':section.charAt(0).toUpperCase()+section.slice(1)} — one item or paragraph per line</label>
      <textarea id={`resume-${section}`} rows={section==='projects'?8:4} maxLength={100000} disabled={disabled}
        value={(value(section,resume[section] || []) as string[]).join('\n')} onChange={e=>set(section,e.target.value.split('\n'))}/>
      {!!resume.sectionSources?.[section]?.length && <details><summary>Original section evidence</summary>{resume.sectionSources[section].map((source,index)=><div key={index}>
        <blockquote>{source.text}</blockquote><button type="button" className="ws-text-button" onClick={()=>onSource(source)}>Show {section} source {index+1}</button>
      </div>)}</details>}
    </div>)}
    {!!resume.skillCategories && <details><summary>Printed skill categories — original readings</summary>{Object.entries(resume.skillCategories).map(([category,items])=><p key={category}><strong>{category}:</strong> {items.join(', ')}</p>)}</details>}
    <p>Calculated coverage from printed dates: {resume.experienceMonths ?? 'Not established'} months, as of {resume.experienceAsOf}. Overlaps counted once; the current incomplete month is excluded. This is not independently verified experience.</p>
    <p>Save to recalculate coverage from corrected dates. Draft data is not released as confirmed input.</p>
    <div className="button-row"><button type="button" className="ws-button secondary" disabled={disabled} onClick={onSave}>Save structured draft</button>
      <button type="button" className="ws-button" disabled={disabled} onClick={onConfirm}>Confirm structured information</button></div>
    {resume.limitations.map((text,index)=><p key={index}>{text}</p>)}
  </section>
}
