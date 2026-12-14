'use client'
import { useRouter } from 'next/navigation'
export function GoBack() { const router=useRouter();return <button className="ws-text-button" onClick={() => {if(window.history.length>1)router.back();else router.push('/')}}>Go back</button> }
