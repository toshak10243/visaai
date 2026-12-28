// Disposable local integration account; never modifies the demo or real students.
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const { unlink } = require('node:fs/promises')
const { resolve, basename } = require('node:path')
const { Client } = require('pg')
const bcrypt = require('bcrypt')

async function main() {
  if (process.env.NODE_ENV !== 'development' || !['localhost', '127.0.0.1'].includes(process.env.DB_HOST || 'localhost')) throw new Error('Local development only')
  const client = new Client({ host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT || 5432), user: process.env.DB_USERNAME, password: process.env.DB_PASSWORD, database: process.env.DB_NAME })
  const id = randomUUID()
  const email = 'profile-smoke-' + id + '@example.test'
  const password = 'Synthetic settings smoke phrase 4821'
  let access = ''
  let cookie = ''
  let avatar = ''
  let checks = 0
  async function call(path, method = 'GET', body, expected = 200) {
    const response = await fetch('http://localhost:4000/api/v1' + path, {
      method, headers: { Origin: process.env.FRONTEND_URL || 'http://localhost:3001', ...(access ? { Authorization: 'Bearer ' + access } : {}), ...(cookie ? { Cookie: cookie } : {}), ...(body instanceof FormData ? {} : { 'Content-Type': 'application/json' }) },
      ...(body === undefined ? {} : { body: body instanceof FormData ? body : JSON.stringify(body) }),
    })
    const data = await response.json()
    assert.equal(response.status, expected, path + ': ' + (data.message || 'unexpected status'))
    checks++
    if (response.headers.get('set-cookie') && response.status < 400) cookie = response.headers.get('set-cookie').split(';')[0]
    return data
  }
  try {
    await client.connect()
    await client.query('INSERT INTO users (id,"firstName","lastName",email,"passwordHash",role,provider,"isEmailVerified","isPhoneVerified","isActive",plan) VALUES ($1,$2,$3,$4,$5,$6,$7,true,true,true,$8)', [id,'Smoke','Student',email,await bcrypt.hash(password,4),'student','local','free'])
    const policies = await call('/auth/policies')
    await client.query('INSERT INTO auth_account_controls(user_id,consents) VALUES($1,$2)', [id, JSON.stringify({termsVersion:policies.termsVersion,privacyVersion:policies.privacyVersion,acceptedAt:new Date().toISOString()})])
    access = (await call('/auth/login','POST',{email,password})).accessToken
    const blank = await call('/profiles/me')
    assert.equal(blank.profileCompletionPercentage,0)
    assert.equal(blank.degreeName,null)
    const partial = await call('/profiles/me','PUT',{targetCountry:'CA',onboardingStep:2})
    assert.equal(partial.targetCountry,'Canada')
    assert.equal(partial.onboardingStep,2)
    assert.equal(partial.profileCompletionPercentage,10)
    await call('/profiles/me','PUT',{userId:randomUUID()},400)
    await call('/profiles/me','PUT',{hasPriorRefusal:'false'},400)
    await call('/profiles/me','PUT',{gpaOrPercentage:11,gradingScale:'10_point'},400)
    await call('/profiles/complete','POST',{},400)
    const full = { targetCountry:'Canada',targetCourse:'MSc Computer Science',targetUniversity:'Test University',courseStartDate:'2027-09-01',courseEndDate:'2029-08-31',degreeName:'BSc',institutionName:'Test Institution',graduationYear:2025,gpaOrPercentage:8,gradingScale:'10_point',englishTestType:'IELTS',englishScore:7.5,testDate:'2026-05-01',annualBudgetInr:2000000,sourceOfFunds:'loan',careerGoals:'Develop expertise in computer science.',hasPriorRefusal:false,hasAcademicGap:false,historyReviewed:true,onboardingStep:5 }
    assert.equal((await call('/profiles/me','PUT',full)).profileCompletionPercentage,100)
    assert.ok((await call('/profiles/complete','POST',{})).onboardingCompletedAt)
    assert.equal((await call('/profiles/me')).profileCompletionPercentage,100)
    await client.query('INSERT INTO documents (id,"userId","documentType",title,status) VALUES ($1,$2,$3,$4,$5)',[randomUUID(),id,'passport','Passport checklist item','not_started'])
    const summary = await call('/profiles/dashboard')
    assert.equal(summary.stats.uploadedDocuments,0)
    assert.equal(summary.stats.checklistItems,1)
    assert.deepEqual(summary.nextSteps,[])
    assert.deepEqual(summary.deadlines,[])
    const invalidImage = new FormData(); invalidImage.append('file',new Blob(['<script>bad</script>'],{type:'image/png'}),'fake.png')
    await call('/profiles/avatar','POST',invalidImage,400)
    const image = new FormData(); image.append('file',new Blob([await require('sharp')({create:{width:64,height:64,channels:3,background:'#1B3A6B'}}).png().toBuffer()],{type:'image/png'}),'avatar.png')
    avatar = (await call('/profiles/avatar','POST',image,201)).avatarUrl
    assert.equal((await call('/profiles/me')).profileCompletionPercentage,100)
    const settings = { firstName:'Updated',lastName:'Student',phone:'+919876543210',currentPassword:password,timezone:'Europe/Berlin',notificationPreferences:{email:false,whatsapp:true,inApp:true} }
    const saved = await call('/auth/settings','PATCH',settings)
    assert.equal(saved.isPhoneVerified,false)
    assert.equal(saved.firstName,'Updated')
    assert.equal((await call('/auth/settings')).timezone,'Europe/Berlin')
    await call('/auth/settings','PATCH',{role:'admin'},400)
    await call('/auth/settings','PATCH',{notificationPreferences:{email:'false',whatsapp:false,inApp:true}},400)
    await call('/auth/settings','PATCH',{phone:null},400)
    await call('/auth/change-password','POST',{currentPassword:'Wrong123!',newPassword:'Changed synthetic settings phrase 9137'},400)
    await call('/auth/me')
    await call('/auth/change-password','POST',{currentPassword:password,newPassword:'Changed synthetic settings phrase 9137'})
    await call('/auth/me','GET',undefined,401)
    access = (await call('/auth/login','POST',{email,password:'Changed synthetic settings phrase 9137'})).accessToken
    await call('/auth/me')
    // Removing supplied data lowers completeness and invalidates completion.
    const edited = await call('/profiles/me','PUT',{careerGoals:null})
    assert.equal(edited.profileCompletionPercentage,90)
    assert.equal(edited.onboardingCompletedAt,null)
    console.log('PASS: '+checks+' local PostgreSQL/API checks (profile, resume, dashboard, avatar, settings, password revocation).')
  } finally {
    if (avatar) {
      const root = resolve('uploads/avatars')
      const target = resolve(root,basename(avatar))
      if(target.startsWith(root + require('node:path').sep)) await unlink(target).catch(() => undefined)
    }
    // Remove dependent rows first; a failure here must be reported, not hidden.
    for (const table of ['auth_sessions','auth_challenges','auth_mail_jobs','auth_account_controls']) await client.query('DELETE FROM '+table+' WHERE user_id=$1',[id])
    await client.query('DELETE FROM auth_events WHERE user_id=$1 OR actor_id=$1',[id])
    for (const key of ['destinations','personal','education','language','experience','preferences','finances','immigration']) await client.query('DELETE FROM student_profile_'+key+' WHERE "userId"=$1',[id])
    await client.query('DELETE FROM audit_logs WHERE "userId"=$1',[id])
    await client.query('DELETE FROM users WHERE id = $1',[id])
    await client.end()
  }
}
main().catch(error => {console.error(error.message);process.exitCode=1})
