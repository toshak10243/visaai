export const DOCUMENT_TYPE_REGISTRY = [
  {
    id: 'passport',
    label: 'Passport',
    category: 'Identity',
  },
  {
    id: 'national_id',
    label: 'National identity document',
    category: 'Identity',
  },
  {
    id: 'passport_photo',
    label: 'Passport-size photograph',
    category: 'Identity',
  },
  {
    id: 'other_identity',
    label: 'Other identity evidence',
    category: 'Identity',
  },
  {
    id: 'marksheet_10',
    label: 'Secondary-school marksheet',
    category: 'Academic',
  },
  {
    id: 'marksheet_12',
    label: 'Higher-secondary marksheet',
    category: 'Academic',
  },
  {
    id: 'diploma_marksheet',
    label: 'Diploma marksheet',
    category: 'Academic',
  },
  {
    id: 'diploma_certificate',
    label: 'Diploma certificate',
    category: 'Academic',
  },
  {
    id: 'bachelor_marksheets',
    label: 'Bachelor marksheets',
    category: 'Academic',
  },
  {
    id: 'bachelor_degree',
    label: 'Bachelor degree certificate',
    category: 'Academic',
  },
  {
    id: 'master_marksheets',
    label: 'Master marksheets',
    category: 'Academic',
  },
  {
    id: 'master_degree',
    label: 'Master degree certificate',
    category: 'Academic',
  },
  {
    id: 'transcript',
    label: 'Academic transcript',
    category: 'Academic',
  },
  {
    id: 'provisional_certificate',
    label: 'Provisional certificate',
    category: 'Academic',
  },
  {
    id: 'degree',
    label: 'Degree certificate',
    category: 'Academic',
  },
  {
    id: 'other_academic',
    label: 'Other academic document',
    category: 'Academic',
  },
  {
    id: 'ielts_trf',
    label: 'IELTS result',
    category: 'English proficiency',
  },
  {
    id: 'pte_result',
    label: 'PTE Academic result',
    category: 'English proficiency',
  },
  {
    id: 'toefl_result',
    label: 'TOEFL result',
    category: 'English proficiency',
  },
  {
    id: 'duolingo_result',
    label: 'Duolingo result',
    category: 'English proficiency',
  },
  {
    id: 'other_language',
    label: 'Other language evidence',
    category: 'English proficiency',
  },
  {
    id: 'resume',
    label: 'Resume or CV',
    category: 'Employment',
  },
  {
    id: 'employment_certificate',
    label: 'Employment certificate',
    category: 'Employment',
  },
  {
    id: 'experience_letter',
    label: 'Experience letter',
    category: 'Employment',
  },
  {
    id: 'internship_certificate',
    label: 'Internship certificate',
    category: 'Employment',
  },
  {
    id: 'other_employment',
    label: 'Other employment evidence',
    category: 'Employment',
  },
  {
    id: 'bank_statement',
    label: 'Bank statement',
    category: 'Financial',
  },
  {
    id: 'sponsor_declaration',
    label: 'Sponsor declaration',
    category: 'Financial',
  },
  {
    id: 'sponsor_evidence',
    label: 'Sponsor financial evidence',
    category: 'Financial',
  },
  {
    id: 'loan_letter',
    label: 'Education loan sanction letter',
    category: 'Financial',
  },
  {
    id: 'scholarship_evidence',
    label: 'Scholarship evidence',
    category: 'Financial',
  },
  {
    id: 'other_financial',
    label: 'Other financial evidence',
    category: 'Financial',
  },
  {
    id: 'offer_letter',
    label: 'University offer letter',
    category: 'University',
  },
  {
    id: 'admission_letter',
    label: 'Admission letter',
    category: 'University',
  },
  {
    id: 'enrolment_confirmation',
    label: 'Enrolment confirmation',
    category: 'University',
  },
  {
    id: 'fee_receipt',
    label: 'Fee-payment receipt',
    category: 'University',
  },
  {
    id: 'university_correspondence',
    label: 'Other university correspondence',
    category: 'University',
  },
  {
    id: 'sop',
    label: 'Statement of Purpose',
    category: 'Application',
  },
  {
    id: 'lor',
    label: 'Letter of Recommendation',
    category: 'Application',
  },
  {
    id: 'application_form',
    label: 'Application form',
    category: 'Application',
  },
  {
    id: 'supporting_declaration',
    label: 'Supporting declaration',
    category: 'Application',
  },
  {
    id: 'previous_visa',
    label: 'Previous visa',
    category: 'Immigration',
  },
  {
    id: 'visa_refusal',
    label: 'Visa refusal letter',
    category: 'Immigration',
  },
  {
    id: 'travel_history',
    label: 'Travel history evidence',
    category: 'Immigration',
  },
  {
    id: 'immigration_correspondence',
    label: 'Immigration correspondence',
    category: 'Immigration',
  },
  {
    id: 'pcc',
    label: 'Police clearance certificate',
    category: 'Immigration',
  },
  {
    id: 'other_immigration',
    label: 'Other immigration evidence',
    category: 'Immigration',
  },
  {
    id: 'medical_examination',
    label: 'Medical examination document',
    category: 'Medical and other',
  },
  {
    id: 'health_evidence',
    label: 'Health evidence where necessary',
    category: 'Medical and other',
  },
  {
    id: 'gap_letter',
    label: 'Study gap explanation',
    category: 'Medical and other',
  },
  {
    id: 'additional_support',
    label: 'Additional supporting documents',
    category: 'Medical and other',
  },
] as const;
export const documentTypeInfo = (id: string) =>
  DOCUMENT_TYPE_REGISTRY.find((t) => t.id === id);
