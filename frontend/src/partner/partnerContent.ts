// Informational content for the partner workspace, copied from the approved partner dashboard design.

export const SCORENOW_PHONE = '+91 91141 41011'
export const SCORENOW_TEL = 'tel:+919114141011'
export const SCORENOW_WHATSAPP = 'https://wa.me/919114141011'
export const SCORENOW_EMAIL = 'info@scorenow.in'

export const SERVICE_FEES = [
  { service: 'CIBIL Analysis', detail: 'Complete report analysis and improvement roadmap', base: 2000 },
  { service: '1st Case / Problem Resolution', detail: 'One account / issue', base: 8000 },
  { service: '2nd Additional Case', detail: 'Per additional account / issue', base: 2000 },
  { service: '3rd Additional Case', detail: 'Per additional account / issue', base: 2000 },
  { service: 'RBI Complaint Registered', detail: 'Drafting and filing RBI Ombudsman complaint', base: 2000 },
  { service: 'Consumer Case Filing', detail: 'Drafting and filing Consumer Commission case', base: 2000 },
]

export const FEE_SECTIONS = [
  { title: 'RBI complaint registration: ₹2,000 + 18% GST = ₹2,360', points: [
    'RBI Ombudsman filing is free for customers.',
    'The ₹2,000 is a professional drafting, document review, preparation and filing assistance fee. It is not an RBI fee.',
  ] },
  { title: 'Consumer case filing: ₹2,000 + 18% GST = ₹2,360', points: [
    'We draft and file your complaint with the Consumer Commission.',
    'Helps in resolving unfair trade practices, deficiency in service, product issues, etc.',
  ] },
  { title: 'RBI compensation (if eligible)', points: [
    'If you are eligible and receive compensation from RBI, Scorenow will charge 50% of the compensation amount as a success fee.',
    'No guarantee of compensation, approval or any specific outcome.',
  ] },
]

export const CIBIL_ANALYSIS_INCLUDES = [
  'Complete CIBIL report review', 'Loan and credit card account analysis', 'DPD / payment history analysis',
  'Overdue, written-off and settled account check', 'Credit utilisation analysis', 'Enquiry analysis',
  'Account status discrepancies', 'Personal / financial information errors', 'Identification of disputable inaccuracies',
  'Score improvement roadmap', '3–6 month action plan', 'Loan / credit card eligibility guidance',
  'Written analysis report (PDF)', '30–45 minutes consultation', 'Follow-up guidance',
]

export const FEE_NOTES = [
  'All service fees are payable before commencement of the respective service.',
  'Analysis fee is adjustable/refundable as per the agreed policy (if you proceed with the service).',
  'RBI compensation is subject to RBI Ombudsman / Regulated Entity decision.',
  'Scorenow does not guarantee eligibility, approval, settlement or any specific compensation amount.',
]

export const PLAN_TIERS = [
  { name: 'Silver', rate: '10%', perks: ['Standard document processing', 'Monthly payouts', 'Partner dashboard'] },
  { name: 'Gold', rate: '15%', perks: ['Priority document review', 'Fortnightly payouts', 'Up to 5 agents'] },
  { name: 'Platinum', rate: '25%', perks: ['Dedicated relationship manager', 'Payouts within 2 days', 'Co-branded marketing kit', 'Unlimited agents'] },
]

export const PARTNER_DOS = [
  'Collect PAN, Aadhaar and other documents only with the customer’s consent.',
  'Check that the name matches on every document and bank record.',
  'Upload clear, full-page scans with all four corners visible.',
  'Tell the customer the real timeline, fees and next steps.',
  'Add a case note when the team needs context, such as the best time to call.',
  'Raise a ticket early if a case looks stuck.',
]

export const PARTNER_DONTS = [
  'Do not promise approval or a guaranteed score increase.',
  'Do not submit edited, fake or old documents.',
  'Do not ask for or keep a customer’s OTP, PIN, CVV or net banking password.',
  'Do not share customer details outside Scorenow.',
  'Do not take payments from customers outside the official payment links.',
  'Do not use someone else’s mobile number or bank account for the customer’s case.',
]

export type HubBlock = { p: string } | { ul: Array<string | [string, string]> }
export type HubArticle = { id: string; title: string; category: string; summary: string; minutes: number; body: HubBlock[] }

export const HUB_ARTICLES: HubArticle[] = [
  { id: 'credit-score', title: 'What is a credit score?', category: 'Credit basics', minutes: 2,
    summary: 'A three-digit number that summarises how a person has handled credit.',
    body: [
      { p: 'A credit score is a three-digit number, usually between 300 and 900, that summarises how a person has handled credit in the past. Lenders use it to decide whether to approve a loan or card and what interest rate to offer.' },
      { ul: ['Higher is better. A score of 750 or more is generally seen as good.', 'It is built from the customer’s credit report, which lists loans, cards and repayment history.', 'A customer with no credit history may have no score yet.'] },
    ] },
  { id: 'score-factors', title: 'What lowers or raises a score', category: 'Credit basics', minutes: 3,
    summary: 'The few habits that move most credit scores.',
    body: [
      { p: 'Most scores respond to the same few habits:' },
      { ul: [
        ['Payment history:', 'paying EMIs and card bills on time matters most. Missed or late payments hurt.'],
        ['Credit use:', 'using a large share of a card limit lowers the score. Staying well below the limit helps.'],
        ['Credit mix and age:', 'a long history with a healthy mix of loans and cards helps.'],
        ['New applications:', 'many loan or card enquiries in a short time can pull the score down.'],
        ['Settled or written-off accounts:', 'these stay on the report and weigh on the score until resolved.'],
      ] },
    ] },
  { id: 'report-errors', title: 'Spotting errors in a credit report', category: 'Credit basics', minutes: 3,
    summary: 'What to check first when a customer shares their report.',
    body: [
      { p: 'Ask the customer for their latest report and check these first:' },
      { ul: ['Accounts the customer does not recognise.', 'Loans that are closed but still shown as open.', 'Payments shown as late that were paid on time.', 'Wrong personal details such as PAN, address or date of birth.'] },
      { p: 'Errors are raised as a dispute with the credit bureau, backed by documents such as a closure letter or NOC. Do not promise a score outcome, because the bureau makes the final decision.' },
    ] },
  { id: 'cmr-rank', title: 'What is a CMR rank?', category: 'Business (CMR)', minutes: 2,
    summary: 'How the CIBIL MSME Rank rates business credit risk.',
    body: [
      { p: 'CMR stands for CIBIL MSME Rank. It rates the credit risk of a business on a scale of 1 to 10.' },
      { ul: ['1 is the lowest risk and 10 is the highest risk.', 'Lenders use it with other checks to assess business loan applications.', 'A business with no usable credit data may not have a rank yet.'] },
      { p: 'When you submit a business lead, enter the customer’s current rank if they have one, and tick the box if they want a new report.' },
    ] },
  { id: 'cmr-documents', title: 'Documents needed for a CMR report', category: 'Business (CMR)', minutes: 2,
    summary: 'Collect these before you submit a business case.',
    body: [
      { ul: [['1. Company or firm PAN card.', ''], ['2. GST certificate or COI', '(certificate of incorporation).'], ['3. KYC of one director or partner:', 'Aadhaar card and PAN card.'], ['4. MSME certificate,', 'only for a proprietorship firm.']] },
      { p: 'Collect all of them before you submit, so the application does not stall at the document stage.' },
    ] },
  { id: 'individual-kyc', title: 'Individual KYC checklist', category: 'KYC & documents', minutes: 2,
    summary: 'Required, optional and supporting documents for individuals.',
    body: [
      { ul: [['Required:', 'PAN card, Aadhaar card, mobile number and email ID.'], ['Optional ID:', 'voter ID card, driving licence or passport.'], ['Supporting documents:', 'bank statement, NOC, settlement letter and any other papers that help the case.']] },
      { p: 'Check that names match across documents and that the mobile number belongs to the customer.' },
    ] },
  { id: 'consent', title: 'Getting customer consent right', category: 'KYC & documents', minutes: 2,
    summary: 'Never submit an application without clear consent.',
    body: [
      { p: 'Never submit an application without the customer’s clear consent to share their details and documents.' },
      { ul: ['Tell the customer what you are collecting and why.', 'Explain that their documents are used to check and process the application.', 'Tick the consent box on the form only after the customer has agreed.'] },
      { p: 'Keep documents safe and do not share them outside the application.' },
    ] },
  { id: 'commission-wallet', title: 'How commission and the wallet work', category: 'Earnings', minutes: 2,
    summary: 'When commission is credited and how to use your wallet.',
    body: [
      { ul: ['Commission is credited to your wallet after a case is approved.', 'Your plan decides the commission rate. Upgrading in My profile raises it.', 'Use Check balance in the wallet to see your balance. It stays hidden otherwise.', 'Use Add money to top up your wallet by UPI, card or net banking. Keep your primary bank account up to date in My profile.'] },
    ] },
  { id: 'conversation', title: 'Opening a conversation about credit', category: 'Selling', minutes: 2,
    summary: 'Talking points that keep the customer’s goal first.',
    body: [
      { ul: ['Start with the customer’s goal, such as a home loan or a business limit, not with the product.', 'Explain in plain words what a credit score is and why it matters for that goal.', 'Be honest about what can be improved and how long it usually takes.', 'Never guarantee a score or an approval.', 'Finish by listing exactly which documents you need and by when.'] },
    ] },
]

export const TUTORIAL_STEPS: Array<{ title: string; section: string; steps: string[] }> = [
  { title: 'Your dashboard', section: 'crm', steps: ['See your lead figures and charts.', 'Pick the date range at the top.', 'Select the bell to read notifications.'] },
  { title: 'Refer a customer', section: 'refer', steps: ['Choose Individual or Business.', 'Fill in the customer details, address and KYC numbers. Fields marked * are required.', 'Upload the required documents.', 'Get the customer’s consent, tick the box and select Submit application.'] },
  { title: 'Find and track a customer', section: 'crm', steps: ['On the dashboard, search by case ID, PAN, name, area or mobile number.', 'Check the stage, documents and next follow-up.', 'Select the customer name to open the lead desk for the full case.'] },
  { title: 'Wallet and fees', section: 'accounts', steps: ['Select Wallet, then Show. Use Check balance to see the amount.', 'Select Add money, enter at least ₹100, choose a payment method and select Pay.', 'Read the Refund Policy before you pay.'] },
  { title: 'Price chart and profile', section: 'profile', steps: ['Open My profile to see service fees and commission rates.', 'Manage payout bank accounts and contact Scorenow.', 'View agreements and the draft Refund Policy.'] },
  { title: 'Download reports', section: 'reports', steps: ['Choose a report and a period: all dates, date range or month.', 'Search by customer name if needed.', 'Select Download Excel or Download PDF.'] },
  { title: 'Help and support', section: 'support', steps: ['Raise a ticket for payment, document or case problems.', 'Use Report an error in Feedback & Support for website problems.', 'Read guides in the Knowledge Hub.'] },
]

export const REFUND_POLICY: Array<{ title: string; points: string[] }> = [
  { title: '1. Score analysis fee', points: [
    'The fee is ₹2,000 plus 18% GST (₹2,360).',
    'If a coupon was used, any refund is based on the amount actually paid.',
    'You get a full refund, including GST, if you cancel before analysis starts or if Scorenow cannot deliver it.',
    'No refund is given once analysis has started.',
    'A low score, a poor CMR rank or a rejected application does not qualify for a refund.',
  ] },
  { title: '2. Wallet money', points: [
    'If money is debited but not added to your wallet, it is added to the wallet or returned to the original payment method.',
    'To get back unused money that you added, raise a ticket. It is returned to the original payment method where possible.',
    'Money already spent cannot be refunded under this section.',
  ] },
  { title: '3. Duplicate or failed payments', points: ['A duplicate charge, or a charge for a failed transaction, is refunded in full.'] },
  { title: '4. Automatic case closure after 90 days', points: [
    'A case is closed automatically if, within 90 days of the case being opened, the customer does not upload the required documents, or the customer does not pay any amount due to a bank.',
    'In either situation, Scorenow is not responsible for the outcome, and no money paid for that case is refunded. This applies even if another section of this policy would allow a refund. Duplicate charges and charges for failed transactions are still refunded.',
  ] },
  { title: '5. How to ask for a refund', points: [
    'Raise a ticket within 7 days of payment. Include the transaction reference, amount, date and customer name, if any.',
    'The 7-day limit does not apply to unused wallet money, money debited but not added to your wallet, or duplicate or failed payments.',
  ] },
  { title: '6. Timelines', points: [
    'We reply to your request within 3 working days.',
    'Approved refunds are started within 7 working days of approval. Your bank may take longer to show the money.',
    'Wallet payments are refunded to the wallet. Other payments go back to the original method.',
  ] },
]

export const SUPPORT_FAQ = [
  { q: 'How long does a ticket take to resolve?', a: 'Most tickets get a first reply within 1 working day. Payout and document issues may need a little longer.' },
  { q: 'When is my commission credited?', a: 'Commission is credited to your wallet after a case is approved. Check Earnings for the latest status.' },
  { q: 'Why is my application stuck at Docs?', a: 'The documents are incomplete or unclear. Open the application and upload the missing files, or raise a ticket if you are unsure.' },
  { q: 'How do I change my payout account?', a: 'Go to My profile and update your primary bank account under Bank accounts for payout.' },
]

export const TRY_THESE_FIRST = [
  'Reload the page and try again.',
  'Check your internet connection.',
  'Close extra tabs, then open the dashboard again.',
  'Use an updated Chrome, Edge, Safari or Firefox.',
  'Try a private or incognito window to rule out old saved data.',
]

export const TICKET_CATEGORIES = ['Application or lead issue', 'Payout or commission', 'Wallet or payments', 'Documents or KYC', 'Login or account', 'Technical issue', 'Other']
export const FEEDBACK_TOPICS = ['Partner Dashboard', 'Commission and payouts', 'Relationship manager', 'Knowledge Hub', 'Something else']
export const TECH_PROBLEMS = ['Error message shown', 'Page not loading or blank', 'Button or form not working', 'Wrong or missing data', 'Slow or stuck', 'Upload not working', 'Looks broken on my phone', 'Something else']
export const TECH_IMPACT = ['I cannot work', 'Partly blocked', 'Small issue']

export const RETENTION_POLICY = [
  ['KYC documents', '5 years after the relationship ends'],
  ['Credit reports', '12 months'],
  ['Chat transcripts', '6 months'],
  ['Login activity', '12 months'],
  ['Audit and document logs', '5 years'],
]

export const BILL_CATEGORIES: Array<{ icon: string; name: string; idLabel: string }> = [
  { icon: '💡', name: 'Electricity', idLabel: 'Consumer number' },
  { icon: '🚰', name: 'Water', idLabel: 'Consumer number' },
  { icon: '🔥', name: 'Piped gas', idLabel: 'Customer ID' },
  { icon: '🛢️', name: 'LPG cylinder', idLabel: 'LPG ID or registered mobile' },
  { icon: '📱', name: 'Mobile postpaid', idLabel: 'Mobile number' },
  { icon: '📲', name: 'Mobile prepaid', idLabel: 'Mobile number' },
  { icon: '☎️', name: 'Landline postpaid', idLabel: 'Landline number with STD code' },
  { icon: '🌐', name: 'Broadband postpaid', idLabel: 'Account or user ID' },
  { icon: '📡', name: 'DTH', idLabel: 'Subscriber ID' },
  { icon: '📺', name: 'Cable TV', idLabel: 'Subscriber ID' },
  { icon: '🚗', name: 'FASTag recharge', idLabel: 'Vehicle number' },
  { icon: '💳', name: 'Credit card', idLabel: 'Card number (last 4 digits and reference)' },
  { icon: '🏦', name: 'Loan repayment', idLabel: 'Loan account number' },
  { icon: '🛡️', name: 'Insurance', idLabel: 'Policy number' },
  { icon: '🎓', name: 'Education fees', idLabel: 'Student or enrolment ID' },
  { icon: '🏛️', name: 'Municipal tax', idLabel: 'Property or assessment ID' },
  { icon: '🏙️', name: 'Municipal services', idLabel: 'Connection or reference ID' },
  { icon: '🏘️', name: 'Housing society', idLabel: 'Flat or member ID' },
  { icon: '🏥', name: 'Hospital and pathology', idLabel: 'Patient or bill ID' },
  { icon: '🔁', name: 'Subscription', idLabel: 'Subscription ID' },
  { icon: '💰', name: 'Recurring deposit', idLabel: 'RD account number' },
  { icon: '👴', name: 'NPS', idLabel: 'PRAN' },
  { icon: '🎾', name: 'Clubs and associations', idLabel: 'Membership ID' },
  { icon: '🏠', name: 'Rental', idLabel: 'Agreement or property ID' },
  { icon: '🙏', name: 'Donation', idLabel: 'Reference ID' },
  { icon: '🚦', name: 'Traffic challan', idLabel: 'Challan number' },
  { icon: '🔌', name: 'Prepaid meter', idLabel: 'Meter number' },
  { icon: '⚡', name: 'EV recharge', idLabel: 'Customer or card ID' },
  { icon: '🎬', name: 'Digital TV and OTT', idLabel: 'Account ID' },
]

export const PALETTES = [
  { key: 'premium', label: 'Premium navy and gold', swatch: 'linear-gradient(135deg,#0a1f5c 55%,#d4a62a 55%)' },
  { key: 'classic', label: 'Classic logo blue', swatch: 'linear-gradient(135deg,#0a5ad0 55%,#f2b51d 55%)' },
  { key: 'graphite', label: 'Graphite and champagne', swatch: 'linear-gradient(135deg,#262a35 55%,#c8a15a 55%)' },
] as const
export type PaletteKey = (typeof PALETTES)[number]['key']

export const inr = (rupees: number) => `₹${Math.round(rupees).toLocaleString('en-IN')}`
