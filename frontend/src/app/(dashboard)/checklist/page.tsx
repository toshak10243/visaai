'use client'
import { DocumentRequests } from '@/components/support/SupportWorkspace'
import {useCallback,useEffect,useState} from 'react'
import Link from 'next/link'
import {api} from '@/lib/axios'
import {apiErrorMessage} from '@/lib/api-error'
import {PlanningChecklist,type PlanningData} from '@/components/documents/PlanningChecklist'
export default function Page(){
 const [data,setData]=useState<PlanningData|null>(null),[error,setError]=useState('')
 const load=useCallback(()=>api.get<PlanningData>('/documents/planning-checklist').then(r=>{setData(r.data);setError('')}).catch(e=>setError(apiErrorMessage(e,'Could not load your planning checklist.'))),[])
 useEffect(()=>{void load()},[load])
 const change=(type:string,disposition:string)=>{void api.post<PlanningData>('/documents/planning-checklist/'+type,{disposition}).then(r=>setData(r.data)).catch(e=>setError(apiErrorMessage(e,'Could not save availability.')))}
 return <div className="workspace-page"><header className="workspace-title"><div><p className="ws-eyebrow">DOCUMENT PLANNING</p><h1>Your document checklist</h1><p>Use your saved destination and profile to organize relevant documents.</p></div><Link href="/documents" className="ws-button">Open private vault</Link></header>{error&&<div className="workspace-alert" role="alert"><p>{error}</p><button className="ws-button secondary" onClick={()=>void load()}>Retry</button></div>}{data?<PlanningChecklist data={data} onChange={change}/>:!error&&<p role="status">Loading your saved planning checklist...</p>}<details className="workspace-panel more-panel"><summary>Document requests and upload links</summary><DocumentRequests/></details><Link className="ws-text-button" href="/checklist/preparation">Earlier manual preparation records</Link></div>
}
