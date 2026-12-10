import type { EligibilityRule } from '@/lib/eligibility'
export function RuleEvidence({ rule }: { rule: EligibilityRule }) {
  return (
    <div className="eligibility-evidence">
      <h3>Selected programme and rule evidence</h3>
      <p>
        <strong>
          {rule.institution} — {rule.programme}
        </strong>
      </p>
      <p>
        Intake {rule.intakeDate} · version {rule.version} · sources checked {rule.verifiedOn} · rule
        valid through {rule.validUntil}
      </p>
      <p>
        Annual planning costs in INR: tuition{' '}
        {rule.criteria.annualTuitionInr.toLocaleString('en-IN')}, living{' '}
        {rule.criteria.annualLivingInr.toLocaleString('en-IN')}, other{' '}
        {rule.criteria.otherAnnualCostsInr.toLocaleString('en-IN')}.
      </p>
      <p>{rule.criteria.budgetExplanation}</p>
      <details>
        <summary>Configured academic and language requirements</summary>
        <p>
          Qualifications: {rule.criteria.acceptedQualifications.join(', ')}. Academic minimum:{' '}
          {rule.criteria.minimumAcademicScore} on {rule.criteria.gradingScale} scale. Scores on
          other scales are not converted.
        </p>
        <ul>
          {rule.criteria.englishTests.map((test) => (
            <li key={test.type}>
              {test.type}: overall {test.minimumScore}, maximum age {test.maximumAgeMonths} months
              at assessment.{' '}
              {Object.entries(test.sections || {})
                .map(([section, minimum]) => `${section}: ${minimum}`)
                .join('; ')}
            </li>
          ))}
        </ul>
        {rule.criteria.additionalRequirements.length > 0 && (
          <>
            <h4>Additional checks requiring manual confirmation</h4>
            <ul>
              {rule.criteria.additionalRequirements.map((requirement, i) => (
                <li key={i}>{requirement}</li>
              ))}
            </ul>
          </>
        )}
      </details>
      <ul>
        {rule.sources.map((source, i) => (
          <li key={i}>
            <a href={source.url} target="_blank" rel="noopener noreferrer">
              {source.description}
            </a>
          </li>
        ))}
      </ul>
      <p>
        Sources are recorded and manually checked by the publishing administrator. The platform does
        not certify that a source or rule is complete.
      </p>
    </div>
  )
}
