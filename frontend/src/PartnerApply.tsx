import { useRef, useState, type ChangeEvent } from 'react'
import { apiUrl } from './siteContent'
import './PartnerApply.css'

type FieldName =
  | 'fullName' | 'mobile' | 'email'
  | 'partnerType' | 'businessName' | 'city' | 'pinCode' | 'address'
  | 'pan' | 'aadhaarLast4'
  | 'accountHolder' | 'accountNumber' | 'accountNumberConfirm' | 'ifsc'
type FileName = 'pan_card' | 'aadhaar' | 'selfie' | 'address_proof' | 'bank_proof'

const STEP_LABELS = ['Details', 'Business', 'KYC', 'Bank', 'Review', 'Done']
const PARTNER_TYPES = ['Individual / Freelancer', 'Proprietorship', 'Company / Agency']
const MAX_FILE_BYTES = 5 * 1024 * 1024

const STEP_FIELDS: Array<Array<FieldName | FileName>> = [
  ['fullName', 'mobile', 'email'],
  ['partnerType', 'businessName', 'city', 'pinCode', 'address'],
  ['pan', 'aadhaarLast4', 'pan_card', 'aadhaar', 'selfie', 'address_proof'],
  ['accountHolder', 'accountNumber', 'accountNumberConfirm', 'ifsc', 'bank_proof'],
]

const FILES: Record<FileName, { label: string; icon: string; accept: string; required: boolean }> = {
  pan_card: { label: 'PAN card', icon: '📄', accept: '.jpg,.jpeg,.png,.pdf', required: true },
  aadhaar: { label: 'Aadhaar (front & back)', icon: '🪪', accept: '.jpg,.jpeg,.png,.pdf', required: true },
  selfie: { label: 'Live selfie / photo', icon: '🤳', accept: '.jpg,.jpeg,.png', required: true },
  address_proof: { label: 'Address proof (if business)', icon: '🏢', accept: '.jpg,.jpeg,.png,.pdf', required: false },
  bank_proof: { label: 'Cancelled cheque / passbook', icon: '🏦', accept: '.jpg,.jpeg,.png,.pdf', required: true },
}

const emptyValues: Record<FieldName, string> = {
  fullName: '', mobile: '', email: '', partnerType: '', businessName: '', city: '', pinCode: '', address: '',
  pan: '', aadhaarLast4: '', accountHolder: '', accountNumber: '', accountNumberConfirm: '', ifsc: '',
}

const isFile = (name: FieldName | FileName): name is FileName => name in FILES

const validateField = (name: FieldName, values: Record<FieldName, string>) => {
  const v = values[name].trim()
  switch (name) {
    case 'mobile': return /^[6-9]\d{9}$/.test(v) ? '' : 'Enter a valid 10-digit mobile number.'
    case 'email': return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Enter a valid email address.'
    case 'pinCode': return /^\d{6}$/.test(v) ? '' : 'Enter a 6-digit PIN code.'
    case 'pan': return /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(v.toUpperCase()) ? '' : 'PAN format: ABCDE1234F.'
    case 'aadhaarLast4': return /^\d{4}$/.test(v) ? '' : 'Enter the last 4 digits.'
    case 'accountNumber': return /^\d{9,18}$/.test(v) ? '' : 'Enter 9–18 digits.'
    case 'accountNumberConfirm': return v && v === values.accountNumber.trim() ? '' : 'Account numbers do not match.'
    case 'ifsc': return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(v.toUpperCase()) ? '' : 'IFSC format: SBIN0001234.'
    case 'address': return v.length >= 5 ? '' : v ? 'Enter your full business address.' : 'This field is required.'
    default: return v.length >= 2 ? '' : v ? 'Enter at least 2 characters.' : 'This field is required.'
  }
}

const validateFile = (name: FileName, file: File | undefined) => {
  if (!file) return FILES[name].required ? 'Please upload this document.' : ''
  if (file.size > MAX_FILE_BYTES) return 'File is larger than 5 MB.'
  const allowed = name === 'selfie' ? ['image/jpeg', 'image/png'] : ['image/jpeg', 'image/png', 'application/pdf']
  return allowed.includes(file.type) ? '' : name === 'selfie' ? 'Upload a JPG or PNG photo.' : 'Upload a JPG, PNG or PDF file.'
}

const mask = (value: string, visible: number) => '•'.repeat(Math.max(value.length - visible, 0)) + value.slice(-visible)

export function PartnerApply() {
  const [step, setStep] = useState(0)
  const [values, setValues] = useState(emptyValues)
  const [files, setFiles] = useState<Partial<Record<FileName, File>>>({})
  const [errors, setErrors] = useState<Partial<Record<FieldName | FileName, string>>>({})
  const [declarations, setDeclarations] = useState({ genuine: false, consent: false })
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [reference, setReference] = useState('')
  const topRef = useRef<HTMLDivElement | null>(null)

  const errorFor = (name: FieldName | FileName) =>
    isFile(name) ? validateFile(name, files[name]) : validateField(name, values)

  const goTo = (next: number) => {
    setStep(next)
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const update = (name: FieldName) => (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    let value = event.target.value
    if (['mobile', 'pinCode', 'aadhaarLast4', 'accountNumber', 'accountNumberConfirm'].includes(name)) value = value.replace(/\D/g, '')
    if (name === 'pan' || name === 'ifsc') value = value.toUpperCase().replace(/[^A-Z0-9]/g, '')
    const next = { ...values, [name]: value }
    setValues(next)
    if (errors[name]) setErrors((current) => ({ ...current, [name]: validateField(name, next) }))
  }

  const pickFile = (name: FileName) => (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    setFiles((current) => ({ ...current, [name]: file }))
    setErrors((current) => ({ ...current, [name]: validateFile(name, file) }))
  }

  const submit = async () => {
    setSubmitting(true)
    setSubmitError('')
    const body = new FormData()
    for (const [key, value] of Object.entries(values)) body.append(key, value.trim())
    for (const [key, file] of Object.entries(files)) if (file) body.append(key, file)
    body.append('declarationGenuine', 'on')
    body.append('declarationConsent', 'on')
    try {
      const response = await fetch(`${apiUrl}/api/partner-applications`, { method: 'POST', body })
      const result = await response.json().catch(() => ({})) as { reference?: string; message?: string }
      if (!response.ok || !result.reference) throw new Error(result.message || 'Unable to submit your application. Please try again.')
      setReference(result.reference)
      goTo(5)
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Unable to submit your application. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const next = () => {
    if (step === 4) {
      if (!declarations.genuine || !declarations.consent) {
        setSubmitError('Please accept both declarations to continue.')
        return
      }
      void submit()
      return
    }
    const found: Partial<Record<FieldName | FileName, string>> = {}
    for (const name of STEP_FIELDS[step]) found[name] = errorFor(name)
    setErrors((current) => ({ ...current, ...found }))
    if (Object.values(found).some(Boolean)) return
    goTo(step + 1)
  }

  const input = (name: FieldName, label: string, props: Record<string, unknown> = {}, wide = false) => (
    <div className={wide ? 'pa-wide' : undefined}>
      <label className="pa-label" htmlFor={`pa-${name}`}>{label}</label>
      <input id={`pa-${name}`} className={errors[name] ? 'pa-in pa-bad' : 'pa-in'} name={name} value={values[name]}
        onChange={update(name)} onBlur={() => setErrors((current) => ({ ...current, [name]: validateField(name, values) }))}
        aria-invalid={Boolean(errors[name])} aria-describedby={`pa-${name}-e`} {...props} />
      <div className="pa-e" id={`pa-${name}-e`}>{errors[name]}</div>
    </div>
  )

  const upload = (name: FileName, wide = false) => {
    const file = files[name]
    const meta = FILES[name]
    return (
      <div className={wide ? 'pa-wide' : undefined}>
        <span className="pa-label">{meta.label}</span>
        <label className={`pa-up${errors[name] ? ' pa-bad' : ''}${file && !errors[name] ? ' pa-ok' : ''}`}>
          <span><span aria-hidden="true">{meta.icon}</span> <b>Choose file</b><br /><small>{file ? file.name : meta.required ? 'No file selected' : 'Optional'}</small></span>
          <input type="file" name={name} accept={meta.accept} onChange={pickFile(name)} aria-label={meta.label} />
        </label>
        <div className="pa-e">{errors[name]}</div>
      </div>
    )
  }

  const v = (name: FieldName) => values[name].trim()
  const summary: Array<[string, string]> = [
    ['Name', v('fullName')], ['Mobile', v('mobile')], ['Email', v('email')], ['Partner type', v('partnerType')],
    ['Business', v('businessName')], ['Location', `${v('city')} – ${v('pinCode')}`], ['PAN', mask(v('pan'), 4)],
    ['Aadhaar', `•••• •••• ${v('aadhaarLast4')}`], ['Bank account', mask(v('accountNumber'), 4)], ['IFSC', v('ifsc')],
    ['Documents', `${(['pan_card', 'aadhaar', 'selfie', 'bank_proof'] as FileName[]).filter((name) => files[name]).length} of 4 required uploaded${files.address_proof ? ' + address proof' : ''}`],
  ]

  return (
    <div className="partner-apply">
      <header className="pa-header">
        <a className="pa-logo" href="/"><img src="/scorenow-logo-2026.jpg" alt="Scorenow" /></a>
        <div className="pa-hint">Already a partner? <a href="/partner">Sign in</a></div>
      </header>
      <main className="pa-main">
        <div ref={topRef} />
        <h1>Become a Scorenow partner</h1>
        <p className="pa-sub">Complete your profile and KYC in about 5 minutes. Approval usually takes 1–2 working days.</p>
        <ol className="pa-steps" aria-label="Application progress">
          {STEP_LABELS.map((label, index) => (
            <li key={label} className={`${index === step ? 'on' : ''} ${index < step ? 'done' : ''}`} aria-current={index === step ? 'step' : undefined}>
              <i>{index < step ? '✓' : index + 1}</i>{label}
            </li>
          ))}
        </ol>
        <div className="pa-card">
          <form onSubmit={(event) => { event.preventDefault(); next() }} noValidate>
            {step === 0 && <div className="pa-step">
              <h2>Your details</h2><p className="pa-d">We’ll use these to create your partner account.</p>
              <div className="pa-grid">
                {input('fullName', 'Full name', { autoComplete: 'name', maxLength: 120 })}
                {input('mobile', 'Mobile number', { inputMode: 'numeric', maxLength: 10, placeholder: '10-digit number', autoComplete: 'tel-national' })}
                {input('email', 'Email address', { type: 'email', autoComplete: 'email', maxLength: 254 }, true)}
              </div>
            </div>}

            {step === 1 && <div className="pa-step">
              <h2>Business details</h2><p className="pa-d">Tell us how you work with customers.</p>
              <div className="pa-grid">
                <div>
                  <label className="pa-label" htmlFor="pa-partnerType">Partner type</label>
                  <select id="pa-partnerType" className={errors.partnerType ? 'pa-in pa-bad' : 'pa-in'} value={values.partnerType} onChange={update('partnerType')} aria-invalid={Boolean(errors.partnerType)}>
                    <option value="">Select</option>
                    {PARTNER_TYPES.map((type) => <option key={type}>{type}</option>)}
                  </select>
                  <div className="pa-e">{errors.partnerType}</div>
                </div>
                {input('businessName', 'Business / trade name', { autoComplete: 'organization', maxLength: 160 })}
                {input('city', 'City', { autoComplete: 'address-level2', maxLength: 100 })}
                {input('pinCode', 'PIN code', { inputMode: 'numeric', maxLength: 6, autoComplete: 'postal-code' })}
                {input('address', 'Business address', { autoComplete: 'street-address', maxLength: 300 }, true)}
              </div>
            </div>}

            {step === 2 && <div className="pa-step">
              <h2>KYC verification</h2><p className="pa-d">Upload clear photos or PDFs (JPG, PNG or PDF, max 5 MB each).</p>
              <div className="pa-grid">
                {input('pan', 'PAN number', { maxLength: 10, placeholder: 'ABCDE1234F', autoComplete: 'off' })}
                {input('aadhaarLast4', 'Aadhaar (last 4 digits only)', { inputMode: 'numeric', maxLength: 4, autoComplete: 'off' })}
                {upload('pan_card')}
                {upload('aadhaar')}
                {upload('selfie')}
                {upload('address_proof')}
              </div>
              <div className="pa-note">🔒 For your privacy we ask only for the last 4 digits of Aadhaar. Documents are used only for verification.</div>
            </div>}

            {step === 3 && <div className="pa-step">
              <h2>Bank details</h2><p className="pa-d">Commissions are paid to this account. The name must match your PAN.</p>
              <div className="pa-grid">
                {input('accountHolder', 'Account holder name', { maxLength: 120, autoComplete: 'off' }, true)}
                {input('accountNumber', 'Account number', { inputMode: 'numeric', maxLength: 18, autoComplete: 'off' })}
                {input('accountNumberConfirm', 'Confirm account number', { inputMode: 'numeric', maxLength: 18, autoComplete: 'off', onPaste: (event: { preventDefault: () => void }) => event.preventDefault() })}
                {input('ifsc', 'IFSC code', { maxLength: 11, placeholder: 'e.g. SBIN0001234', autoComplete: 'off' }, true)}
                {upload('bank_proof', true)}
              </div>
            </div>}

            {step === 4 && <div className="pa-step">
              <h2>Review &amp; submit</h2><p className="pa-d">Check everything before you submit.</p>
              <div className="pa-sum">{summary.map(([label, value]) => <div key={label}><span>{label}</span>{value}</div>)}</div>
              <label className="pa-chk"><input type="checkbox" checked={declarations.genuine} onChange={(event) => { setDeclarations((d) => ({ ...d, genuine: event.target.checked })); setSubmitError('') }} /><span>I confirm the information and documents are genuine and belong to me.</span></label>
              <label className="pa-chk"><input type="checkbox" checked={declarations.consent} onChange={(event) => { setDeclarations((d) => ({ ...d, consent: event.target.checked })); setSubmitError('') }} /><span>I agree to the partner agreement, <a href="/privacy" target="_blank" rel="noreferrer">privacy policy</a> and consent to KYC verification.</span></label>
              <div className="pa-e" role="alert">{submitError}</div>
            </div>}

            {step === 5 && <div className="pa-step">
              <h2 className="pa-center">Application submitted 🎉</h2><p className="pa-d pa-center">Your reference number</p>
              <div className="pa-ref">{reference}</div>
              <ul className="pa-tl">
                <li className="d"><b>Application received</b><span>Details and documents submitted</span></li>
                <li className="c"><b>Document review</b><span>Our team checks your PAN, Aadhaar and bank proof</span></li>
                <li><b>Verification</b><span>PAN and bank name match</span></li>
                <li><b>Approved &amp; activated</b><span>You’ll get an email with a link to set up your partner sign-in</span></li>
              </ul>
              <div className="pa-note">📧 Keep this reference number handy. We’ll contact you at {values.email.trim()} once your application is reviewed.</div>
            </div>}

            {step < 5 && <div className="pa-nav">
              <button className="pa-btn pa-s" type="button" onClick={() => goTo(step - 1)} style={{ visibility: step > 0 ? 'visible' : 'hidden' }} disabled={submitting}>← Back</button>
              <button className="pa-btn pa-p" type="submit" disabled={submitting}>{step === 4 ? (submitting ? 'Submitting…' : 'Submit application') : 'Continue →'}</button>
            </div>}
          </form>
        </div>
      </main>
    </div>
  )
}
