'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { api, setAccessToken } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import type { AuthUser } from '@/lib/auth.types'
import { PLAN_NAMES } from '@/lib/student-profile'
import { useAuthStore } from '@/store/auth.store'

export default function SettingsPage() {
  const [account,setAccount] = useState<AuthUser | null>(null)
  const [error,setError] = useState<string | null>(null)
  const [loading,setLoading] = useState(true)
  const [attempt,setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    api.get<AuthUser>('/auth/settings').then(({data}) => {if (active) {setAccount(data);setError(null)}}).catch(cause => {if(active) setError(apiErrorMessage(cause,'Could not load settings. Please retry.'))}).finally(() => {if(active)setLoading(false)})
    return () => {active=false}
  }, [attempt])
  if(loading) return <div className="workspace-panel skeleton-block" role="status">Loading account settings...</div>
  if(error) return <div className="workspace-panel" role="alert"><p>{error}</p><button className="ws-button secondary" onClick={() => {setLoading(true);setAttempt(attempt+1)}}>Retry</button></div>
  return account ? <SettingsForm initial={account} onSave={setAccount}/> : null
}

function SettingsForm({initial,onSave}: {initial: AuthUser; onSave: (user: AuthUser) => void}) {
  const router = useRouter()
  const [firstName,setFirstName] = useState(initial.firstName)
  const [lastName,setLastName] = useState(initial.lastName)
  const [phone,setPhone] = useState(initial.phone || '')
  const [timezone,setTimezone] = useState(initial.timezone || 'Asia/Kolkata')
  const [preferences,setPreferences] = useState(initial.notificationPreferences || {email:true,whatsapp:false,inApp:true})
  const [currentPassword,setCurrentPassword] = useState('')
  const [newPassword,setNewPassword] = useState('')
  const [confirmPassword,setConfirmPassword] = useState('')
  const [saving,setSaving] = useState(false)
  const [changing,setChanging] = useState(false)
  const [saveError,setSaveError] = useState<string | null>(null)
  const [passwordError,setPasswordError] = useState<string | null>(null)
  const [errors,setErrors] = useState<Record<string,string>>({})
  const [signingOut,setSigningOut] = useState(false)

  async function save(event: React.FormEvent) {
    event.preventDefault()
    const found: Record<string,string> = {}
    if(firstName.trim().length < 1) found.firstName='Enter your first name.'
    if(lastName.trim().length > 50) found.lastName='Use at most 50 characters.'
    if(phone && !/^\+[1-9]\d{6,14}$/.test(phone)) found.phone='Use international format with a country code.'
    if(preferences.whatsapp && !phone) found.phone='Add a phone number for WhatsApp notifications.'
    setErrors(found)
    if(Object.keys(found).length) return
    setSaving(true);setSaveError(null)
    try {
      const {data} = await api.patch<AuthUser>('/auth/settings',{firstName:firstName.trim(),lastName:lastName.trim(),phone:phone || null,...(phone!==(initial.phone||'')?{currentPassword}:{}),timezone,notificationPreferences:preferences})
      useAuthStore.getState().setUser(data);onSave(data);toast.success('Account settings saved.')
    } catch(cause) {setSaveError(apiErrorMessage(cause,'Could not save settings. Please retry.'))}
    finally {setSaving(false)}
  }
  async function changePassword(event: React.FormEvent) {
    event.preventDefault();setPasswordError(null)
    if(newPassword !== confirmPassword) {setPasswordError('The new passwords do not match.');return}
    if([...newPassword].length < 15 || [...newPassword].length > 128 || new TextEncoder().encode(newPassword).length > 512) {
      setPasswordError('Use a passphrase of 15?128 characters (maximum 512 UTF-8 bytes).');return
    }
    setChanging(true)
    try {
      await api.post('/auth/change-password',{currentPassword,newPassword})
      setAccessToken(null);useAuthStore.setState({user:null,isInitialized:true})
      setCurrentPassword('');setNewPassword('');setConfirmPassword('')
      toast.success('Password changed. Sign in with your new password.')
      router.replace('/login')
    } catch(cause) {setPasswordError(apiErrorMessage(cause,'Could not change your password. Please retry.'))}
    finally {setChanging(false)}
  }
  async function signOut() {
    setSigningOut(true)
    try {await useAuthStore.getState().logout();router.replace('/login')}
    catch(cause) {toast.error(apiErrorMessage(cause,'Could not sign out. Please retry.'))}
    finally {setSigningOut(false)}
  }
  return <div className="workspace-page">
    <header className="workspace-title"><div><p className="ws-eyebrow">YOUR ACCOUNT</p><h1>Settings</h1><p>Manage your contact details, preferences and account security.</p></div><span className="ws-tag">{PLAN_NAMES[initial.plan]}</span></header>
    <form onSubmit={save} noValidate><fieldset disabled={saving} className="ws-fieldset">
      <section className="workspace-panel"><h2>Account details</h2><p className="section-description">Use your legal name as it appears on your documents.</p><div className="ws-form-grid">
        <div className="ws-field"><label htmlFor="settings-firstName">First name</label><input id="settings-firstName" autoComplete="given-name" maxLength={50} value={firstName} aria-invalid={Boolean(errors.firstName)} onChange={e => setFirstName(e.target.value)}/>{errors.firstName && <p className="field-error">{errors.firstName}</p>}</div>
        <div className="ws-field"><label htmlFor="settings-lastName">Last name</label><input id="settings-lastName" autoComplete="family-name" maxLength={50} value={lastName} aria-invalid={Boolean(errors.lastName)} onChange={e => setLastName(e.target.value)}/>{errors.lastName && <p className="field-error">{errors.lastName}</p>}</div>
        <div className="ws-field"><label htmlFor="settings-email">Email address</label><input id="settings-email" value={initial.email} readOnly/><p className="field-hint">{initial.isEmailVerified ? 'Verified email.' : 'Email verification pending.'} Email changes require a separate verification flow.</p></div>
        <div className="ws-field"><label htmlFor="settings-phone">Mobile number (optional)</label><input id="settings-phone" type="tel" autoComplete="tel" placeholder="+919876543210" value={phone} aria-invalid={Boolean(errors.phone)} onChange={e => setPhone(e.target.value.trim())}/>{errors.phone ? <p className="field-error">{errors.phone}</p> : <p className="field-hint">Updating your number clears its previous verification status.</p>}</div>
        {phone!==(initial.phone||'') && <div className="ws-field"><label htmlFor="phone-reauth">Current password to change mobile number</label><input id="phone-reauth" type="password" autoComplete="current-password" required value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)}/></div>}
        <div className="ws-field"><label htmlFor="settings-timezone">Time zone</label><select id="settings-timezone" value={timezone} onChange={e => setTimezone(e.target.value)}>{Array.from(new Set([timezone,'Asia/Kolkata','Europe/Berlin','Europe/Dublin','America/Toronto','America/Vancouver','Europe/London','Australia/Sydney','Pacific/Auckland'])).map(zone => <option key={zone} value={zone}>{zone.replaceAll('_',' ')}</option>)}</select></div>
      </div></section>
      <section className="workspace-panel"><h2>Notification preferences</h2><p className="section-description">Save your preferred channels for journey updates. Security and payment messages may still be sent. Automated deadline delivery is a later module.</p>
        {(['email','whatsapp','inApp'] as const).map(channel => <label key={channel} className="settings-toggle"><span><strong>{({email:'Email updates',whatsapp:'WhatsApp updates',inApp:'In-app updates'})[channel]}</strong><small>{({email:'Study preparation and journey reminders.',whatsapp:'Opt in to journey updates on your mobile number.',inApp:'Updates in your DigiAbroad workspace.'})[channel]}</small></span><input type="checkbox" checked={preferences[channel]} onChange={e => setPreferences({...preferences,[channel]:e.target.checked})}/></label>)}
      </section>
      {saveError && <div role="alert" className="workspace-alert">{saveError} Your edits are still here.</div>}
      <div className="profile-actions"><span className="ws-muted">Changes are applied when you save.</span><button className="ws-button" type="submit">{saving ? 'Saving...' : 'Save account settings'}</button></div>
    </fieldset></form>
    <section className="workspace-panel"><h2>Security</h2>{initial.provider === 'google' ? <p className="section-description">You signed up with Google. Continue signing in with Google; password setup is not available for Google-only accounts.</p> : null}
      <form onSubmit={changePassword} className="security-form"><fieldset disabled={changing} className="ws-fieldset"><div className="ws-form-grid">
        <div className="ws-field"><label htmlFor="current-password">Current password</label><input id="current-password" type="password" autoComplete="current-password" required value={currentPassword} onChange={e => setCurrentPassword(e.target.value)}/></div>
        <div className="ws-field"><label htmlFor="new-password">New password</label><input id="new-password" type="password" autoComplete="new-password" required value={newPassword} onChange={e => setNewPassword(e.target.value)}/><p className="field-hint">Use a long passphrase of 15?128 characters.</p></div>
        <div className="ws-field"><label htmlFor="confirm-password">Confirm new password</label><input id="confirm-password" type="password" autoComplete="new-password" required value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}/></div>
      </div>{passwordError && <p role="alert" className="field-error">{passwordError}</p>}<button className="ws-button secondary" type="submit">{changing ? 'Changing password...' : 'Change password and sign out'}</button></fieldset></form>
    </section>
    <section className="workspace-panel section-row"><div><h2>Sessions and account security</h2><Link className="ws-text-button" href="/settings/security">Manage devices, login history and email changes</Link><p className="section-description">Sign out of this account on this browser.</p></div><button className="ws-button secondary" disabled={signingOut} onClick={() => void signOut()}>{signingOut ? 'Signing out...' : 'Sign out'}</button></section>
  </div>
}
