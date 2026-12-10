'use client'
import { useState } from 'react'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
import type {
  EligibilityCountry,
  EligibilityRule,
  EnglishCriterion,
  RuleCriteria,
} from '@/lib/eligibility'
const testLimits = { IELTS: 9, TOEFL: 120, PTE: 90, Duolingo: 160 }
type TestDraft = {
  type: string
  minimumScore: string
  maximumAgeMonths: string
  reading: string
  writing: string
  listening: string
  speaking: string
}
const blankTest = (): TestDraft => ({
  type: '',
  minimumScore: '',
  maximumAgeMonths: '',
  reading: '',
  writing: '',
  listening: '',
  speaking: '',
})
export function RuleForm({
  country,
  template,
  onSaved,
}: {
  country: EligibilityCountry
  template: EligibilityRule | null
  onSaved: (rule: EligibilityRule) => void
}) {
  const c = template?.criteria
  const [institution, setInstitution] = useState(template?.institution || ''),
    [programme, setProgramme] = useState(template?.programme || ''),
    [intakeDate, setIntakeDate] = useState(template?.intakeDate || '')
  const [qualifications, setQualifications] = useState(c?.acceptedQualifications.join('\n') || ''),
    [scale, setScale] = useState(c?.gradingScale || ''),
    [academic, setAcademic] = useState(c ? String(c.minimumAcademicScore) : '')
  const [tests, setTests] = useState<TestDraft[]>(
    c
      ? c.englishTests.map((t) => ({
          type: t.type,
          minimumScore: String(t.minimumScore),
          maximumAgeMonths: String(t.maximumAgeMonths),
          reading: t.sections?.reading === undefined ? '' : String(t.sections.reading),
          writing: t.sections?.writing === undefined ? '' : String(t.sections.writing),
          listening: t.sections?.listening === undefined ? '' : String(t.sections.listening),
          speaking: t.sections?.speaking === undefined ? '' : String(t.sections.speaking),
        }))
      : [blankTest()]
  )
  const [tuition, setTuition] = useState(c ? String(c.annualTuitionInr) : ''),
    [living, setLiving] = useState(c ? String(c.annualLivingInr) : ''),
    [other, setOther] = useState(c ? String(c.otherAnnualCostsInr) : ''),
    [budgetExplanation, setBudgetExplanation] = useState(c?.budgetExplanation || '')
  const [additional, setAdditional] = useState(c?.additionalRequirements.join('\n') || ''),
    [sources, setSources] = useState(template?.sources || [{ url: '', description: '' }]),
    [verifiedOn, setVerifiedOn] = useState(''),
    [validUntil, setValidUntil] = useState('')
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  async function save() {
    setBusy(true)
    setError('')
    try {
      const englishTests = tests.map((t) => ({
        type: t.type as EnglishCriterion['type'],
        minimumScore: Number(t.minimumScore),
        maximumAgeMonths: Number(t.maximumAgeMonths),
        sections: Object.fromEntries(
          (['reading', 'writing', 'listening', 'speaking'] as const)
            .filter((key) => t[key] !== '')
            .map((key) => [key, Number(t[key])])
        ),
      }))
      const criteria: RuleCriteria = {
        acceptedQualifications: qualifications
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        gradingScale: scale as RuleCriteria['gradingScale'],
        minimumAcademicScore: Number(academic),
        englishTests,
        annualTuitionInr: Number(tuition),
        annualLivingInr: Number(living),
        otherAnnualCostsInr: Number(other),
        budgetExplanation,
        additionalRequirements: additional
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      }
      const response = await api.post<EligibilityRule>('/eligibility/rules', {
        country,
        institution,
        programme,
        intakeDate,
        criteria,
        sources,
        verifiedOn,
        validUntil,
      })
      onSaved(response.data)
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not save this draft. Check the rule data.'))
    } finally {
      setBusy(false)
    }
  }
  function testValue(index: number, key: keyof TestDraft, value: string) {
    setTests((old) => old.map((t, i) => (i === index ? { ...t, [key]: value } : t)))
  }
  return (
    <form
      className="workspace-panel eligibility-form"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <h2>{template ? 'Create a new version from this rule' : 'Create sourced programme rules'}</h2>
      <p>
        Every save creates a new immutable draft. Administrators publish only after checking
        sources. No example thresholds are supplied. Add every programme-specific condition that
        this automatic check cannot evaluate under manual requirements.
      </p>
      {error && <p role="alert">{error}</p>}
      <fieldset disabled={busy}>
        <legend>Programme scope</legend>
        <div className="ws-form-grid">
          <label>
            Institution
            <input
              required
              maxLength={200}
              minLength={2}
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
            />
          </label>
          <label>
            Programme
            <input
              required
              maxLength={200}
              minLength={2}
              value={programme}
              onChange={(e) => setProgramme(e.target.value)}
            />
          </label>
          <label>
            Intake date
            <input
              required
              type="date"
              value={intakeDate}
              onChange={(e) => setIntakeDate(e.target.value)}
            />
          </label>
        </div>
      </fieldset>
      <fieldset disabled={busy}>
        <legend>Academic requirements</legend>
        <label>
          Accepted qualification names, one per line
          <textarea
            required
            maxLength={3000}
            rows={3}
            value={qualifications}
            onChange={(e) => setQualifications(e.target.value)}
          />
        </label>
        <p>
          Use explicit qualification labels. Equivalent qualifications and grade conversions are not
          inferred.
        </p>
        <div className="ws-form-grid">
          <label>
            Grading scale
            <select required value={scale} onChange={(e) => setScale(e.target.value)}>
              <option value="">Choose scale</option>
              <option value="percentage">Percentage (0–100)</option>
              <option value="10_point">10-point GPA</option>
              <option value="4_point">4-point GPA</option>
            </select>
          </label>
          <label>
            Minimum academic score
            <input
              required
              type="number"
              min="0"
              max={scale === '4_point' ? 4 : scale === '10_point' ? 10 : 100}
              step="0.01"
              value={academic}
              onChange={(e) => setAcademic(e.target.value)}
            />
          </label>
        </div>
      </fieldset>
      <fieldset disabled={busy}>
        <legend>Accepted English tests</legend>
        <p>
          Enter source-specific score and age limits. Age is checked at assessment time; any
          intake-date validity or waiver condition must be recorded as a manual requirement.
        </p>
        {tests.map((test, index) => (
          <div className="eligibility-test" key={index}>
            <div className="ws-form-grid">
              <label>
                Test
                <select
                  required
                  value={test.type}
                  onChange={(e) =>
                    setTests((old) =>
                      old.map((item, i) =>
                        i === index ? { ...blankTest(), type: e.target.value } : item
                      )
                    )
                  }
                >
                  <option value="">Choose test</option>
                  {Object.keys(testLimits).map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Minimum overall score
                <input
                  required
                  type="number"
                  min="0"
                  max={testLimits[test.type as keyof typeof testLimits] || 160}
                  step="0.1"
                  value={test.minimumScore}
                  onChange={(e) => testValue(index, 'minimumScore', e.target.value)}
                />
              </label>
              <label>
                Maximum test age, months
                <input
                  required
                  type="number"
                  min="1"
                  max="120"
                  step="1"
                  value={test.maximumAgeMonths}
                  onChange={(e) => testValue(index, 'maximumAgeMonths', e.target.value)}
                />
              </label>
              {(['reading', 'writing', 'listening', 'speaking'] as const).map((section) => (
                <label key={section}>
                  {section} minimum (optional)
                  <input
                    type="number"
                    min="0"
                    max={
                      test.type === 'TOEFL'
                        ? 30
                        : testLimits[test.type as keyof typeof testLimits] || 160
                    }
                    step="0.1"
                    value={test[section]}
                    onChange={(e) => testValue(index, section, e.target.value)}
                  />
                </label>
              ))}
            </div>
            {tests.length > 1 && (
              <button
                className="ws-button secondary"
                type="button"
                onClick={() => setTests((old) => old.filter((_, i) => i !== index))}
              >
                Remove test
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          className="ws-button secondary"
          disabled={tests.length >= 4}
          onClick={() => setTests((old) => [...old, blankTest()])}
        >
          Add accepted test
        </button>
      </fieldset>
      <fieldset disabled={busy}>
        <legend>Annual planning cost in INR</legend>
        <p>
          Use verified annual amounts, not total programme costs. Enter zero explicitly for a
          component that does not apply.
        </p>
        <div className="ws-form-grid">
          <label>
            Annual tuition INR
            <input
              required
              type="number"
              min="0"
              max="100000000"
              step="0.01"
              value={tuition}
              onChange={(e) => setTuition(e.target.value)}
            />
          </label>
          <label>
            Annual living costs INR
            <input
              required
              type="number"
              min="0"
              max="100000000"
              step="0.01"
              value={living}
              onChange={(e) => setLiving(e.target.value)}
            />
          </label>
          <label>
            Other annual costs INR
            <input
              required
              type="number"
              min="0"
              max="100000000"
              step="0.01"
              value={other}
              onChange={(e) => setOther(e.target.value)}
            />
          </label>
        </div>
        <label>
          Original currency, conversion rate/date and cost assumptions
          <textarea
            required
            minLength={10}
            maxLength={1500}
            value={budgetExplanation}
            onChange={(e) => setBudgetExplanation(e.target.value)}
          />
        </label>
      </fieldset>
      <fieldset disabled={busy}>
        <legend>Manual conditions and evidence</legend>
        <label>
          Additional requirements, one per line
          <textarea
            rows={3}
            maxLength={10000}
            value={additional}
            onChange={(e) => setAdditional(e.target.value)}
          />
        </label>
        <p>
          Examples of condition types: qualification equivalence, German-language requirements,
          subject prerequisites, document assessment or intake-specific English validity. These are
          not automatic acceptance rules.
        </p>
        {sources.map((source, index) => (
          <div className="eligibility-test" key={index}>
            <label>
              Official source URL
              <input
                required
                type="url"
                maxLength={1500}
                value={source.url}
                onChange={(e) =>
                  setSources((old) =>
                    old.map((item, i) => (i === index ? { ...item, url: e.target.value } : item))
                  )
                }
              />
            </label>
            <label>
              Which requirements this source supports
              <input
                required
                minLength={5}
                maxLength={500}
                value={source.description}
                onChange={(e) =>
                  setSources((old) =>
                    old.map((item, i) =>
                      i === index ? { ...item, description: e.target.value } : item
                    )
                  )
                }
              />
            </label>
            {sources.length > 1 && (
              <button
                type="button"
                className="ws-button secondary"
                onClick={() => setSources((old) => old.filter((_, i) => i !== index))}
              >
                Remove source
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          className="ws-button secondary"
          disabled={sources.length >= 10}
          onClick={() => setSources((old) => [...old, { url: '', description: '' }])}
        >
          Add source
        </button>
        <div className="ws-form-grid">
          <label>
            Sources checked on
            <input
              required
              type="date"
              value={verifiedOn}
              onChange={(e) => setVerifiedOn(e.target.value)}
            />
          </label>
          <label>
            Rule valid through
            <input
              required
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
            />
          </label>
        </div>
      </fieldset>
      <button disabled={busy} className="ws-button">
        {busy ? 'Saving…' : 'Save new draft version'}
      </button>
    </form>
  )
}
