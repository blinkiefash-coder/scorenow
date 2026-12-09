import { lazy, Suspense, useCallback, useEffect, useRef, useState, type FormEvent, type JSX, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'
import { BrandLoader } from './BrandLoader'
import {
  AlertTriangle, ChevronRight, ArrowLeft, ArrowRight, BadgeIndianRupee, BarChart3,
  Briefcase, Building2, CalendarDays, Check, ChevronDown, CircleHelp, Clock3, CreditCard, Download, ExternalLink,
  Copy, Eye, EyeOff, FileCheck2, FileSearch, Gift, Handshake, Headphones,
  Gauge, House, Landmark, Layers, Lightbulb, LockKeyhole, Mail, MapPin, Menu, MessageCircle, Pause,
  PiggyBank, Pencil, Percent, Phone, Play, RotateCcw, Search, Settings, ShieldCheck, Smartphone, Sparkles, Star,
  ArrowUpDown, ArrowUpRight, ArrowDownLeft, Bell, Info, Target, TrendingUp, Users, Volume2, VolumeX, UserRound, WalletCards, X, Zap,
} from 'lucide-react'
import type { FinancePage } from './AdminFinance'
import { PortalLogin } from './PortalLogin'
import { PartnerApply } from './PartnerApply'
import { CustomerRequests } from './CustomerRequests'
import { PartnerOnboarding } from './PartnerOnboarding'
import { PartnerWorkspace, type LegacySection } from './partner/PartnerWorkspace'
import { NotificationBell, NotificationToast } from './TaskNotifications'
import { useWorkNotifications } from './workNotifications'
import { preventPrefill } from './preventPrefill'
import { ForcePasswordReset, SharedUpdatesCard } from './CustomerShared'
import { AgentTypeSelect, AgentTypesManager, ShareReportButton } from './AgentTypes'
import { portalForPath, portalForRole, type PortalConfig } from './portalConfig'
import { CmsBlocks, findCmsPage, useCms } from './cms'
import type { TeamMember } from './AdminAccess'
import { accessSummary, roleLabel } from './adminAccessShared'
import { CustomerEditDialog } from './CustomerEditDialog'
import { AdminOpsPanel, AdminSessionExpiryBanner, CannedReplyPicker, CustomerPaymentsPanel, CustomerPrivacyPanel } from './AccountOps'
import { AdminHealthAssessmentManagement, HealthAssessmentForm, TestimonialsSection } from './WebFeatures'
import { company, LEGAL_LAST_UPDATED, legalDocumentForPath, legalDocuments, type LegalDocument } from './legalContent'
import {
  DEFAULT_REPORT_PRICE, effectiveBusinessPrices, effectiveFdPlans, effectiveServicePlans, effectiveSubscriptionPlans,
  formatRupees, formatSubscriptionDuration, useSiteContent,
} from './siteContent'
import './App.css'

// Admin screens load on demand so the public site and customer dashboard ship a much smaller bundle.
const PartnerManagement = lazy(() => import('./AdminPartners').then((module) => ({ default: module.PartnerManagement })))
const PartnerMonitor = lazy(() => import('./AdminPartners').then((module) => ({ default: module.PartnerMonitor })))
const PartnerPortal = lazy(() => import('./AdminPartners').then((module) => ({ default: module.PartnerPortal })))
const AgentWorkQueue = lazy(() => import('./AdminCrm').then((module) => ({ default: module.AgentWorkQueue })))
const CrmManagement = lazy(() => import('./AdminCrm').then((module) => ({ default: module.CrmManagement })))
const PartnerApplications = lazy(() => import('./AdminCrm').then((module) => ({ default: module.PartnerApplications })))
const FinanceModule = lazy(() => import('./AdminFinance').then((module) => ({ default: module.FinanceModule })))
const AdminSiteContent = lazy(() => import('./AdminSiteContent').then((module) => ({ default: module.AdminSiteContent })))
const AdminWebsiteEditor = lazy(() => import('./AdminWebsiteEditor').then((module) => ({ default: module.AdminWebsiteEditor })))
const AdminMobileEditor = lazy(() => import('./AdminMobileEditor').then((module) => ({ default: module.AdminMobileEditor })))
const AdminTestimonials = lazy(() => import('./AdminTestimonials').then((module) => ({ default: module.AdminTestimonials })))
const AccessEditor = lazy(() => import('./AdminAccess').then((module) => ({ default: module.AccessEditor })))
const FollowUpsPanel = lazy(() => import('./AdminAccess').then((module) => ({ default: module.FollowUpsPanel })))
const PartnerAgentsPanel = lazy(() => import('./AdminAccess').then((module) => ({ default: module.PartnerAgentsPanel })))
const StaffAssignmentPanel = lazy(() => import('./AdminAccess').then((module) => ({ default: module.StaffAssignmentPanel })))
const CrmHub = lazy(() => import('./AdminLeads').then((module) => ({ default: module.CrmHub })))
const LeadDesk = lazy(() => import('./AdminLeads').then((module) => ({ default: module.LeadDesk })))
const LegalCases = lazy(() => import('./LegalCases').then((module) => ({ default: module.LegalCases })))
const PeopleHub = lazy(() => import('./AdminHr').then((module) => ({ default: module.PeopleHub })))
const preloadAdminScreens = () => { void import('./AdminPartners'); void import('./AdminCrm'); void import('./AdminFinance'); void import('./AdminSiteContent'); void import('./AdminWebsiteEditor'); void import('./AdminMobileEditor'); void import('./AdminTestimonials'); void import('./AdminAccess'); void import('./AdminLeads'); void import('./LegalCases'); void import('./AdminHr') }

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000'

const insights = [
  { icon: FileSearch, tone: 'blue', title: 'Understand your credit score', text: "See what's helping or affecting your score." },
  { icon: BarChart3, tone: 'green', title: 'Know what to improve', text: 'Get clear insights on the key factors.' },
  { icon: Lightbulb, tone: 'violet', title: 'Learn how to increase your score', text: 'Get practical tips and expert guidance.' },
  { icon: Star, tone: 'gold', title: 'Discover the benefits', text: 'A stronger score can unlock better financial opportunities.' },
]

const businessBenefits = [
  { icon: FileSearch, tone: 'blue', title: 'Identify report errors', text: 'We review your commercial report for inaccuracies and discrepancies.' },
  { icon: Sparkles, tone: 'green', title: 'Correct inaccurate information', text: 'We guide you through corrections with the right documentation.' },
  { icon: BarChart3, tone: 'violet', title: 'Improve business credit profile', text: 'Build lender confidence with a clean and accurate report.' },
]

const creditBureaus = [
  { name: 'TransUnion CIBIL', logo: '/logo-cibil.png' },
  { name: 'Experian', logo: '/logo-experian-new.svg' },
  { name: 'Equifax', logo: '/logo-equifax.svg' },
  { name: 'CRIF High Mark', logo: '/logo-crif.png' },
]

const banks = [
  { name: 'State Bank of India', logo: '/bank-sbi.svg' },
  { name: 'HDFC Bank', logo: '/bank-hdfc.svg' },
  { name: 'ICICI Bank', logo: '/bank-icici.svg' },
  { name: 'Axis Bank', logo: '/bank-axis.svg' },
  { name: 'Kotak Mahindra Bank', logo: '/bank-kotak.svg' },
  { name: 'Bank of Baroda', logo: '/bank-bob.png' },
  { name: 'Punjab National Bank', logo: '/bank-pnb.svg' },
  { name: 'Canara Bank', logo: '/bank-canara.svg' },
  { name: 'Union Bank of India', logo: '/bank-union.svg' },
  { name: 'IDFC FIRST Bank', logo: '/bank-idfc.svg' },
]

const creditSituations = [
  {
    icon: FileSearch,
    label: 'I found issues in my report',
    title: 'Credit Report Issues',
    description: 'Incorrect accounts, payment remarks, duplicate entries, or unfamiliar enquiries need a structured review.',
    actions: ['Compare entries across your latest reports', 'Collect statements and closure documents', 'Raise accurate disputes with each bureau'],
    cta: 'Review my report',
    href: '/dashboard?ticket=report#help-support',
  },
  {
    icon: TrendingUp,
    label: 'My score needs improvement',
    title: 'Low or Stagnant Score',
    description: 'Late payments, high utilisation, or repeated enquiries may be holding your credit profile back.',
    actions: ['Prioritise overdue and high-impact accounts', 'Build an achievable utilisation plan', 'Track improvement factors month by month'],
    cta: 'Build my score plan',
    href: '/dashboard#plans-services',
  },
  {
    icon: ShieldCheck,
    label: 'I want to protect a good score',
    title: 'Healthy Credit Profile',
    description: 'A strong score still benefits from monitoring, clean reports, and careful planning before major applications.',
    actions: ['Monitor changes and new enquiries', 'Keep utilisation and payment habits healthy', 'Prepare confidently for future borrowing'],
    cta: 'Protect my score',
    href: '/dashboard',
  },
]

const planCapabilities = [
  { icon: FileSearch, title: 'Credit Report Analysis', text: 'A structured review to identify report issues and improvement opportunities.' },
  { icon: CircleHelp, title: 'Issue Resolution Guidance', text: 'Clear assistance for disputes, incorrect remarks, and documentation steps.' },
  { icon: TrendingUp, title: 'Personalised Credit Plan', text: 'Actions tailored to your current profile, priorities, and financial goals.' },
  { icon: Headphones, title: 'Expert Consultation', text: 'One-to-one explanations and guidance from a credit support specialist.' },
  { icon: BarChart3, title: 'Progress Tracking', text: 'Review important credit factors and monitor changes during the engagement.' },
  { icon: ShieldCheck, title: 'Dedicated Support', text: 'Responsive help through the support channels included in your selected plan.' },
]

const subscriptionSteps = [
  { icon: FileSearch, title: 'Choose a plan', text: 'Compare the plan options and select the support level that fits your needs.' },
  { icon: CircleHelp, title: 'Confirm your scope', text: 'Our team reviews your profile and confirms the final service scope and pricing.' },
  { icon: Headphones, title: 'Start your subscription', text: 'Once confirmed, your support period begins with the agreed plan and guidance.' },
]

const supportCategories = [
  { id: 'general', label: 'General Question', icon: CircleHelp, color: '#5b9bd5' },
  { id: 'report', label: 'Report Issue', icon: FileSearch, color: '#70ad47' },
  { id: 'score', label: 'Score Related', icon: TrendingUp, color: '#ffc000' },
  { id: 'technical', label: 'Technical Issue', icon: AlertTriangle, color: '#e74c3c' },
  { id: 'billing', label: 'Billing/Payment', icon: CreditCard, color: '#9b59b6' },
  { id: 'refund', label: 'Refund / Cancellation', icon: CreditCard, color: '#e67e22' },
  { id: 'grievance', label: 'Grievance / Complaint', icon: AlertTriangle, color: '#c0392b' },
]

const faqLinkTarget = (label: string) =>
  /improve|plan/i.test(label) ? '/guides/improve-credit-score'
    : /enquir/i.test(label) ? '/guides/credit-enquiries'
    : /factor|understand/i.test(label) ? '/guides/good-credit-score'
    : /dashboard/i.test(label) ? '/dashboard'
    : '#help-support'

const helpFaqs = [
  {
    category: 'general',
    question: 'How do I check my credit score?',
    answer: 'You can check your credit score by signing into your Scorenow dashboard. We provide access to reports from CIBIL, Experian, Equifax, and CRIF High Mark all in one place.',
    relatedLinks: ['Understand Your Report', 'View My Dashboard'],
  },
  {
    category: 'report',
    question: 'What should I do if I find errors in my credit report?',
    answer: 'If you find errors, gather supporting documents and file a formal dispute with the bureau. Our support team can guide you through the correction process step by step.',
    relatedLinks: ['Dispute an Error', 'Get Expert Help'],
  },
  {
    category: 'score',
    question: 'Why did my credit score drop?',
    answer: 'Common reasons include late payments, high credit utilisation, multiple recent credit inquiries, or negative remarks on your report. Check your report for specific factors affecting your score.',
    relatedLinks: ['Improve Your Score', 'Understand Score Factors'],
  },
  {
    category: 'score',
    question: 'How can I improve my credit score?',
    answer: 'Focus on timely payments, keeping credit utilisation below 30%, maintaining older accounts, and avoiding multiple credit applications. Consistent habits build a stronger profile over time.',
    relatedLinks: ['Score Improvement Plan', 'Expert Consultation'],
  },
  {
    category: 'technical',
    question: 'Why can\'t I see my bureau reports?',
    answer: 'Bureau access requires proper verification. Ensure your details match bureau records exactly. If issues persist, our support team can help troubleshoot the connection.',
    relatedLinks: ['Verify My Identity', 'Contact Support'],
  },
  {
    category: 'billing',
    question: 'What payment methods do you accept?',
    answer: 'We accept major credit cards, debit cards, net banking, and digital wallets like Google Pay and Apple Pay. Razorpay handles all secure transactions.',
    relatedLinks: ['View Pricing', 'Payment Help'],
  },
]

const explainerScenes = [
  {
    icon: BarChart3,
    label: 'Understand',
    title: 'Know what shapes your score',
    metric: '300–900',
    metricLabel: 'Credit score range',
    narration: 'Your credit score summarises your repayment behaviour. Payment history, credit utilisation, account age, credit mix, and recent enquiries all influence the number.',
    captions: ['Every repayment becomes part of your credit history.', 'Credit utilisation shows how much available credit you use.', 'Account age, credit mix, and enquiries also influence your score.'],
    points: ['Payment history has high impact', 'Lower utilisation supports a healthier profile', 'Older, well-managed accounts build trust'],
  },
  {
    icon: TrendingUp,
    label: 'Improve',
    title: 'Build stronger credit habits',
    metric: '<30%',
    metricLabel: 'Recommended utilisation',
    narration: 'Pay every instalment on time, keep card balances low, and avoid multiple credit applications close together. Consistent habits matter more than quick fixes.',
    captions: ['Pay every EMI and card bill before its due date.', 'Keep card balances below thirty percent of the limit.', 'Space out applications and build consistent habits over time.'],
    points: ['Never miss an EMI or card due date', 'Reduce outstanding card balances', 'Apply for new credit only when needed'],
  },
  {
    icon: BadgeIndianRupee,
    label: 'Benefit',
    title: 'Unlock better financial options',
    metric: '750+',
    metricLabel: 'Strong score target',
    narration: 'A stronger credit profile can improve loan eligibility, increase lender confidence, and help you access more competitive interest rates and credit limits.',
    captions: ['A strong profile can improve your loan eligibility.', 'Lenders may offer more competitive rates and terms.', 'Healthy credit gives you more options for important goals.'],
    points: ['Stronger loan approval prospects', 'Potentially better rates and terms', 'Greater confidence when planning goals'],
  },
  {
    icon: Headphones,
    label: 'Resolve',
    title: 'Get a clear plan with Scorenow',
    metric: '1:1',
    metricLabel: 'Expert guidance',
    narration: 'Scorenow analyses your report, identifies high-impact issues and possible errors, and gives you a practical action plan with expert support throughout the process.',
    captions: ['We analyse your reports and identify high-impact issues.', 'Our team helps you understand errors and correction steps.', 'You receive a practical roadmap with expert support.'],
    points: ['Detailed multi-bureau report review', 'Error identification and correction guidance', 'Personalised improvement roadmap'],
  },
]

type Feature = (typeof insights)[number]

function CountUp({
  value,
  active,
  prefix = '',
  suffix = '',
  format = 'standard',
}: {
  value: number
  active: boolean
  prefix?: string
  suffix?: string
  format?: 'standard' | 'indian'
}) {
  const [count, setCount] = useState(0)
  const elementRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!active) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion || document.visibilityState === 'hidden') {
      const timeoutId = window.setTimeout(() => setCount(value), 0)
      return () => window.clearTimeout(timeoutId)
    }

    const startedAt = performance.now()
    let frameId = 0
    const duration = 1700
    const update = (now: number) => {
      const progress = Math.min((now - startedAt) / duration, 1)
      const easedProgress = 1 - Math.pow(1 - progress, 3)
      setCount(Math.round(value * easedProgress))
      if (progress < 1) frameId = requestAnimationFrame(update)
    }
    frameId = requestAnimationFrame(update)
    return () => cancelAnimationFrame(frameId)
  }, [active, value])

  const formattedCount = format === 'indian'
    ? count.toLocaleString('en-IN')
    : count.toLocaleString('en-US')

  return <strong ref={elementRef}>{prefix}{formattedCount}{suffix}</strong>
}

function ImpactStats() {
  const sectionRef = useRef<HTMLElement>(null)
  const [active, setActive] = useState(false)

  useEffect(() => {
    const section = sectionRef.current
    if (!section) return

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setActive(true)
      observer.disconnect()
    }, { threshold: 0.15, rootMargin: '-15% 0px -20%' })

    observer.observe(section)
    return () => observer.disconnect()
  }, [])

  return (
    <section ref={sectionRef} className={active ? 'trust-section impact-active' : 'trust-section'} aria-label="Scorenow impact">
      <div className="container stat-grid">
        <div><span className="stat-icon pink"><Users /></span><p><CountUp value={100000} active={active} suffix="+" format="indian" />Customers Helped</p></div>
        <div><span className="stat-icon green"><Handshake /></span><p><CountUp value={2500} active={active} prefix="₹" suffix="+ Cr" format="indian" />Loans Assisted</p></div>
        <div><span className="stat-icon blue"><BarChart3 /></span><p><CountUp value={99} active={active} suffix="%" />See Improvement</p></div>
        <div><span className="stat-icon violet"><Building2 /></span><p><strong>40+</strong>Bank &amp; Lender Partners</p></div>
      </div>
      <div className="credit-network">
        <div className="container partner-row">
          <div className="partner-intro"><span><ShieldCheck /></span><p><strong>Credit Bureau Network</strong><small>Reports and insights across major Indian bureaus</small></p></div>
          <div className="bureau-list">
            {creditBureaus.map((bureau) => <span key={bureau.name}><img src={bureau.logo} alt={`${bureau.name} logo`} /></span>)}
          </div>
        </div>
        <div className="bank-band">
          <div className="container bank-label"><Building2 /><span><strong>Indian Banking Network</strong><small>Commonly used banks and lenders</small></span></div>
          <div className="bank-marquee" aria-label={`Commonly used Indian banks: ${banks.map((bank) => bank.name).join(', ')}`}>
            <div className="bank-track">
              {[...banks, ...banks].map((bank, index) => <span key={`${bank.name}-${index}`} aria-hidden={index >= banks.length}><img src={bank.logo} alt="" />{bank.name}</span>)}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function Spinner({ size = 18, active = true }: { size?: number; active?: boolean }) {
  return <img className={active ? 'brand-spinner' : 'brand-spinner brand-spinner-idle'} src="/scorenow-mark.png" alt="" width={size} height={size} aria-hidden="true" />
}

function Brand({ href = '#home' }: { href?: string }) {
  return (
    <a className="brand" href={href} aria-label="Scorenow home">
      <img src="/scorenow-logo-2026.jpg" alt="Scorenow - Improve Your Credit Score" />
    </a>
  )
}

// Footer social icons, shown in this order on a single row.
const socialLinks = [
  { label: 'WhatsApp', href: 'https://wa.me/919114141011', icon: 'whatsapp' },
  { label: 'YouTube', href: 'https://youtube.com/@scorenow_india?si=foNJLnRma08ohcVV', icon: 'youtube' },
  { label: 'Instagram', href: 'https://www.instagram.com/scorenow_india?mdxt=MTM3a2xmaWNtcTlqZg==', icon: 'instagram' },
  { label: 'Facebook', href: 'https://www.facebook.com/share/1C3ZnKmG8o/', icon: 'facebook' },
  { label: 'Twitter (X)', href: 'https://x.com/Scorenow_india', icon: 'x' },
]

function SiteFooter() {
  return (
    <footer className="site-footer">
      <style>{`
        footer.site-footer {
          background: #08358a;
          color: #c9d3f0;
          border-top: 4px solid #f2b418;
        }

        .site-footer-cols {
          max-width: 1240px;
          margin: 0 auto;
          padding: 40px 24px 24px;
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr)) minmax(240px, 1.3fr) minmax(0, 1.3fr);
          gap: 24px;
        }

        footer.site-footer h4 {
          margin: 0 0 14px;
          font-size: 14px;
          font-weight: 500;
          color: #8fa0d6;
          letter-spacing: 0.02em;
        }

        footer.site-footer ul {
          list-style: none;
          margin: 0;
          padding: 0;
          display: grid;
          gap: 10px;
        }

        footer.site-footer li a {
          color: #fff;
          font-weight: 500;
          transition: color 0.2s;
        }

        footer.site-footer li a:hover {
          color: #f2b418;
        }

        footer.site-footer address {
          font-style: normal;
          line-height: 1.6;
          font-size: 15px;
        }

        .site-footer-mail {
          border-left: 1px solid #26397a;
          padding-left: 28px;
        }

        .site-footer-reach {
          margin-top: 32px;
        }

        .site-footer-reach a {
          color: #f2b418;
          font-weight: 500;
          transition: color 0.2s;
        }

        footer.site-footer h4.site-footer-social-title {
          margin: 24px 0 12px;
        }

        .footer-social {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 38px));
          align-items: center;
          gap: 10px;
        }

        .footer-social a {
          width: 100%;
          height: auto;
          aspect-ratio: 1;
          border: 1px solid #2c428a;
          border-radius: 50%;
          display: grid;
          place-items: center;
          color: #fff;
          transition: all 0.2s;
        }

        .footer-social a:hover {
          border-color: #f2b418;
          color: #f2b418;
        }

        .footer-social svg {
          width: 45%;
          height: 45%;
          fill: currentColor;
          stroke: none;
        }

        .site-footer-apps {
          max-width: 1240px;
          margin: 0 auto;
          padding: 0 24px 28px;
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 14px 16px;
        }

        .site-footer-apps h4 {
          margin: 0 8px 0 0;
        }

        .site-app {
          display: flex;
          align-items: center;
          gap: 12px;
          border: 1px solid #2c428a;
          border-radius: 10px;
          padding: 8px 18px 8px 14px;
          color: #fff;
          background: #0d2670;
          cursor: default;
          transition: all 0.2s;
        }

        .site-app:hover {
          border-color: #f2b418;
        }

        .site-app svg {
          width: 30px;
          height: 30px;
          fill: #fff;
          flex: none;
        }

        .site-app small {
          display: block;
          font-size: 12px;
          color: #f2b418;
          font-weight: 600;
          line-height: 1.2;
        }

        .site-app b {
          display: block;
          font-size: 17px;
          font-weight: 600;
          line-height: 1.2;
        }

        .site-footer-bottom {
          border-top: 1px solid #26397a;
        }

        .site-footer-bottom div {
          max-width: 1240px;
          margin: 0 auto;
          padding: 20px 24px;
          display: flex;
          flex-wrap: wrap;
          gap: 20px 36px;
          align-items: center;
          font-size: 15px;
        }

        .site-footer-bottom a {
          display: flex;
          gap: 8px;
          align-items: center;
          color: #fff;
          transition: color 0.2s;
        }

        .site-footer-bottom a:hover {
          color: #f2b418;
        }

        .site-footer-bottom span {
          margin-left: auto;
          color: #8fa0d6;
        }

        @media (max-width: 1000px) {
          .site-footer-cols {
            grid-template-columns: repeat(2, 1fr);
          }
          .site-footer-mail {
            border-left: 0;
            padding-left: 0;
          }
        }

        @media (max-width: 520px) {
          .site-footer-cols {
            grid-template-columns: 1fr;
          }
          .site-footer-bottom span {
            margin-left: 0;
            width: 100%;
          }
        }
      `}</style>

      <div className="site-footer-cols">
        <section><h4>About</h4><ul><li><a href="/contact">Contact us</a></li><li><a href="/about">About us</a></li><li><a href="/partner/apply">Partner with us</a></li></ul></section>
        <section><h4>Services</h4><ul><li><a href="/#insights">Check credit score</a></li><li><a href="/#insights">Credit report</a></li><li><a href="/#services">Score improvement</a></li><li><a href="/#services">Dispute fixing</a></li></ul></section>
        <section><h4>Help</h4><ul><li><a href="/#plans">Plans &amp; payments</a></li><li><a href="/refund-policy">Cancellation & refunds</a></li><li><a href="/#faq">FAQ</a></li><li><a href="/dashboard?ticket=report#help-support">Report an issue</a></li></ul></section>
        <section><h4>Policies</h4><ul><li><a href="/terms">Terms &amp; conditions</a></li><li><a href="/privacy">Privacy policy</a></li><li><a href="/refund-policy">Cancellation &amp; refund policy</a></li><li><a href="/disclaimer">Disclaimer</a></li><li><a href="/security">Security</a></li><li><a href="/grievance">Grievance redressal</a></li></ul></section>
        <section className="site-footer-mail"><h4>Mail us</h4>
          <address>Tgs Consumer Services Private Limited,<br />Bapuji Nagar, Pani Tanki Lane<br />Bhubaneswar, Odisha – 751009<br />India</address>
          <h4 className="site-footer-social-title">Social</h4>
          <SocialLinks />
        </section>
        <section id="contact"><h4>Registered office</h4>
          <address>Tgs Consumer Services Private Limited,<br />Plot No-711, Near Somnath Temple,<br />Ghodaghat Chowk, Sonepur,<br />Odisha – 767017<br />India<br />CIN: U74999OR2021PTC036918</address>
          <p className="site-footer-reach">Customer care: <a href="tel:+919114141011">+91 91141 41011</a><br />Email: <a href="mailto:info@scorenow.in">info@scorenow.in</a></p>
        </section>
      </div>
      <div className="site-footer-apps"><h4>Get the app</h4>
        <div className="site-app" role="img" aria-label="Android app coming soon"><svg viewBox="0 0 24 24"><path d="M6 18c0 .55.45 1 1 1h1v3.5a1.5 1.5 0 0 0 3 0V19h2v3.5a1.5 1.5 0 0 0 3 0V19h1c.55 0 1-.45 1-1V8H6zM3.5 8A1.5 1.5 0 0 0 2 9.5v7a1.5 1.5 0 0 0 3 0v-7A1.5 1.5 0 0 0 3.5 8zm17 0A1.5 1.5 0 0 0 19 9.5v7a1.5 1.5 0 0 0 3 0v-7A1.5 1.5 0 0 0 20.5 8zm-4.97-5.84l1.3-1.3a.3.3 0 0 0-.42-.42l-1.48 1.48A5.5 5.5 0 0 0 12 1.5c-.96 0-1.86.25-2.65.72L7.87.74a.3.3 0 0 0-.42.42l1.3 1.3A5.48 5.48 0 0 0 6.5 7h11a5.48 5.48 0 0 0-1.97-4.84zM10 5H9V4h1zm5 0h-1V4h1z" fill="currentColor" /></svg><span><small>Coming soon</small><b>Android app</b></span></div>
        <div className="site-app" role="img" aria-label="iOS app coming soon"><svg viewBox="0 0 24 24"><path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" fill="currentColor" /></svg><span><small>Coming soon</small><b>iOS app</b></span></div>
      </div>
      <div className="site-footer-bottom"><div><a href="/partner/apply">Become a partner</a><a href="/advertise">Advertise</a><a href="/help">Help center</a><span>© 2026 Scorenow, a brand of Tgs Consumer Services Private Limited. All rights reserved.</span></div></div>
    </footer>
  )
}

function SocialLinks() {
  const visible = socialLinks.filter((link) => link.href)
  if (visible.length === 0) return null
  
  const renderIcon = (iconType: string) => {
    const iconMap: Record<string, JSX.Element> = {
      facebook: <svg viewBox="0 0 24 24"><path d="M13.5 22v-8h2.7l.4-3.2h-3.1V8.8c0-.9.3-1.5 1.6-1.5h1.7V4.4c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.1v2.4H7.6V14h2.8v8z"/></svg>,
      x: <svg viewBox="0 0 24 24"><path d="M17.8 3h3l-6.6 7.5L22 21h-6l-4.7-6.1L5.9 21h-3l7-8L2 3h6.1l4.2 5.6zm-1 16.2h1.7L7.3 4.7H5.5z"/></svg>,
      instagram: <svg viewBox="0 0 24 24"><path d="M12 7.400A4.600 4.600 0 1 0 12 16.600 4.600 4.600 0 0 0 12 7.400zm0 7.600a3 3 0 1 1 0-6 3 3 0 0 1 0 6zM17.200 5.800a1.100 1.100 0 1 0 0 2.200 1.100 1.100 0 0 0 0-2.200zM16 2H8a6 6 0 0 0-6 6v8a6 6 0 0 0 6 6h8a6 6 0 0 0 6-6V8a6 6 0 0 0-6-6zm4.400 14a4.400 4.400 0 0 1-4.400 4.400H8A4.400 4.400 0 0 1 3.600 16V8A4.400 4.400 0 0 1 8 3.600h8A4.400 4.400 0 0 1 20.400 8z"/></svg>,
      youtube: <svg viewBox="0 0 24 24"><path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.200 0-7.800.4A2.500 2.500 0 0 0 2.400 7.2C2 8.800 2 12 2 12s0 3.200.4 4.800a2.500 2.500 0 0 0 1.800 1.800C5.800 19 12 19 12 19s6.200 0 7.800-.4a2.500 2.500 0 0 0 1.800-1.800c.4-1.600.4-4.800.4-4.800s0-3.200-.4-4.800zM10 15V9l5.2 3z"/></svg>,
      linkedin: <svg viewBox="0 0 24 24"><path d="M20.5 2h-17A1.5 1.5 0 002 3.5v17A1.5 1.5 0 003.5 22h17a1.5 1.5 0 001.5-1.5v-17A1.5 1.5 0 0020.5 2zM8 19H5v-9h3zM6.5 8.25A1.75 1.75 0 118.3 6.5a1.78 1.78 0 01-1.8 1.75zM19 19h-3v-4.74c0-1.42-.6-1.93-1.38-1.93A1.74 1.74 0 0013 14.19a.66.66 0 000 .14V19h-3v-9h2.9v1.3a3.11 3.11 0 012.7-1.4c1.55 0 3.36.86 3.36 3.66z"/></svg>,
      whatsapp: <svg viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/></svg>,
    }
    return iconMap[iconType] || null
  }
  
  return (
    <div className="footer-social" aria-label="Follow Scorenow">
      {visible.map((link) => (
        <a key={link.label} href={link.href} target="_blank" rel="noreferrer" aria-label={`Scorenow on ${link.label}`} title={link.label}>
          {renderIcon(link.icon)}
        </a>
      ))}
    </div>
  )
}

type AuthUser = { id: string; mobile: string; email: string | null; full_name: string; token: string; mustResetPassword?: boolean }

const authHeaders = (user: AuthUser) => ({ Authorization: `Bearer ${user.token}` })

// Keeps the signed-in user in localStorage so a refresh doesn't log them out.
function readStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem('scorenow-user')
    const stored = raw ? JSON.parse(raw) as Partial<AuthUser> : null
    return stored?.id && stored.token ? stored as AuthUser : null
  } catch {
    return null
  }
}

function useAuthUser() {
  const [user, setUser] = useState<AuthUser | null>(readStoredUser)

  // Keep every open tab in sync when the customer signs in or out elsewhere.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === 'scorenow-user') setUser(readStoredUser())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // Confirm the stored session is still valid; expired sessions sign out so the login popup can return.
  const token = user?.token
  useEffect(() => {
    if (!token) return
    let cancelled = false
    fetch(`${apiUrl}/api/auth/session`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        if (cancelled) return
        if (response.status === 401) {
          localStorage.removeItem('scorenow-user')
          sessionStorage.removeItem('scorenow-auth-prompted')
          setUser(null)
          return
        }
        if (!response.ok) return
        const { user: fresh } = await response.json() as { user?: Omit<AuthUser, 'token'> }
        if (cancelled || !fresh) return
        setUser((current) => {
          const mustResetPassword = Boolean(fresh.mustResetPassword)
          if (!current || current.token !== token || (current.full_name === fresh.full_name && Boolean(current.mustResetPassword) === mustResetPassword)) return current
          const next = { ...current, full_name: fresh.full_name, mustResetPassword }
          localStorage.setItem('scorenow-user', JSON.stringify(next))
          return next
        })
      })
      .catch(() => undefined)
    return () => { cancelled = true }
  }, [token])

  const login = (nextUser: AuthUser) => {
    setUser(nextUser)
    localStorage.setItem('scorenow-user', JSON.stringify(nextUser))
  }

  const logout = () => {
    if (user) void fetch(`${apiUrl}/api/auth/logout`, { method: 'POST', headers: authHeaders(user) }).catch(() => undefined)
    setUser(null)
    localStorage.removeItem('scorenow-user')
    sessionStorage.removeItem('scorenow-auth-prompted')
  }

  return { user, login, logout }
}

// Opens the auth popup once per browser session for signed-out visitors, shortly after they start scrolling.
function useScrollAuthPrompt(enabled = true) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!enabled || readStoredUser() || sessionStorage.getItem('scorenow-auth-prompted')) return

    const onScroll = () => {
      if (window.scrollY < 220) return
      window.removeEventListener('scroll', onScroll)
      // Re-check at trigger time: the visitor may have signed in (here or in another tab) since this was armed.
      if (readStoredUser()) return
      sessionStorage.setItem('scorenow-auth-prompted', '1')
      setOpen(true)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [enabled])

  return [open, setOpen] as const
}

type RequireLogin = (notice: string, action: (user: AuthUser) => void) => void

// Runs an action immediately for signed-in users, otherwise opens the auth popup and runs it after login.
function useLoginGate({ redirectAfterLogin, promptOnScroll = true }: { redirectAfterLogin?: string; promptOnScroll?: boolean } = {}) {
  const { user, login, logout } = useAuthUser()
  const [authOpen, setAuthOpen] = useScrollAuthPrompt(promptOnScroll && !user)
  const [authNotice, setAuthNotice] = useState('')
  const pendingActionRef = useRef<((user: AuthUser) => void) | null>(null)

  // A signed-in customer should never be left looking at the login popup.
  useEffect(() => {
    if (user) setAuthOpen(false)
  }, [user, setAuthOpen])

  const requireLogin: RequireLogin = (notice, action) => {
    if (user) {
      action(user)
      return
    }
    pendingActionRef.current = action
    setAuthNotice(notice)
    setAuthOpen(true)
  }

  const openAuth = () => {
    if (user) return
    pendingActionRef.current = null
    setAuthNotice('')
    setAuthOpen(true)
  }

  const closeAuth = () => {
    pendingActionRef.current = null
    setAuthNotice('')
    setAuthOpen(false)
  }

  const handleLogin = (nextUser: AuthUser) => {
    login(nextUser)
    const action = pendingActionRef.current
    pendingActionRef.current = null
    if (action) action(nextUser)
    else if (redirectAfterLogin) window.location.href = redirectAfterLogin
  }

  const authModal = <>
    <AuthModal open={authOpen} notice={authNotice} onClose={closeAuth} onSuccess={handleLogin} />
    {user?.mustResetPassword && <ForcePasswordReset token={user.token} onDone={() => login({ ...user, mustResetPassword: false })} onLogout={logout} />}
  </>

  return { user, logout, requireLogin, openAuth, authModal }
}

function AuthAvatarButton({ user, onClick, onLogout }: { user: AuthUser | null; onClick: () => void; onLogout: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!menuOpen) return
    const onDocClick = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [menuOpen])

  if (!user) {
    return (
      <button className="auth-avatar-button" type="button" onClick={onClick} aria-label="Log in or sign up">
        <span className="avatar-icon"><UserRound /></span>
        <span className="avatar-label">Log In</span>
      </button>
    )
  }

  const fullName = customerDisplayName(user.full_name, '')
  const hasName = fullName !== 'there'
  const firstName = hasName ? fullName.split(/\s+/)[0] : 'Account'

  return (
    <div className="auth-user-menu" ref={containerRef}>
      <button className="auth-avatar-button is-logged-in" type="button" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} aria-label={`Account menu for ${hasName ? fullName : 'your account'}`}>
        <span className="avatar-icon"><UserRound /></span>
        <span className="avatar-label">{firstName}</span>
      </button>
      {menuOpen && (
        <div className="auth-user-dropdown" role="menu">
          <strong>{hasName ? fullName : 'My account'}</strong>
          <small>{user.mobile ? `+91 ${user.mobile}` : user.email}</small>
          <a role="menuitem" href="/dashboard">My Dashboard</a>
          <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onLogout() }}>Log Out</button>
        </div>
      )}
    </div>
  )
}

function OtpInputs({ digits, onChange }: { digits: string[]; onChange: (digits: string[]) => void }) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([])

  const handleChange = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1)
    const next = [...digits]
    next[index] = digit
    onChange(next)
    if (digit && index < digits.length - 1) inputRefs.current[index + 1]?.focus()
  }

  const handleKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' && !digits[index] && index > 0) inputRefs.current[index - 1]?.focus()
  }

  return (
    <div className="otp-boxes">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(element) => { inputRefs.current[index] = element }}
          value={digit}
          onChange={(event) => handleChange(index, event.target.value)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          inputMode="numeric"
          maxLength={1}
          aria-label={`Digit ${index + 1} of 6`}
        />
      ))}
    </div>
  )
}

function maskEmail(email: string) {
  const [name, domain] = email.split('@')
  if (!domain) return email
  const visible = name.slice(0, 2)
  return `${visible}${'•'.repeat(Math.max(name.length - visible.length, 3))}@${domain}`
}

function AuthModal({ open, notice, onClose, onSuccess }: { open: boolean; notice?: string; onClose: () => void; onSuccess: (user: AuthUser) => void }) {
  const [view, setView] = useState<'login' | 'signup' | 'otp'>('login')
  const [loginMethod, setLoginMethod] = useState<'mobile' | 'email'>('mobile')
  const [emailLoginMode, setEmailLoginMode] = useState<'password' | 'otp'>('otp')
  const [showPassword, setShowPassword] = useState(false)
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', ''])
  const [resendSeconds, setResendSeconds] = useState(28)
  const [otpOrigin, setOtpOrigin] = useState<'login' | 'signup'>('signup')
  const [otpContact, setOtpContact] = useState<{ type: 'mobile' | 'email'; value: string }>({ type: 'mobile', value: '' })
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const pendingFullNameRef = useRef('')
  const pendingEmailRef = useRef('')
  const pendingPasswordRef = useRef('')
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => { onCloseRef.current = onClose }, [onClose])
  useEffect(() => {
    if (!open) return
    setView('login')
    setLoginMethod('mobile')
    setEmailLoginMode('otp')
    setShowPassword(false)
    setOtpDigits(['', '', '', '', '', ''])
    setAuthError('')
  }, [open])

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const focusables = () => Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ) ?? []).filter((element) => element.offsetParent !== null)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current()
        return
      }
      // Keep keyboard focus inside the dialog while it is open.
      if (event.key !== 'Tab' || !dialogRef.current) return
      const items = focusables()
      if (!items.length) {
        event.preventDefault()
        dialogRef.current.focus()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (!dialogRef.current.contains(active)) {
        event.preventDefault()
        ;(event.shiftKey ? last : first).focus()
      } else if (event.shiftKey && (active === first || active === dialogRef.current)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.body.style.overflow = 'hidden'
    document.documentElement.classList.add('auth-open')
    const focusFrame = window.requestAnimationFrame(() => dialogRef.current?.focus())
    return () => {
      window.cancelAnimationFrame(focusFrame)
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = ''
      document.documentElement.classList.remove('auth-open')
      if (opener?.isConnected) opener.focus()
    }
  }, [open])

  useEffect(() => {
    if (view !== 'otp') return
    setResendSeconds(28)
    const intervalId = window.setInterval(() => setResendSeconds((seconds) => (seconds > 0 ? seconds - 1 : 0)), 1000)
    return () => window.clearInterval(intervalId)
  }, [view])

  if (!open) return null

  const requestOtp = async (type: 'mobile' | 'email', value: string) => {
    const response = await fetch(`${apiUrl}/api/auth/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, value }),
    })
    const result = await response.json().catch(() => ({})) as { message?: string }
    if (!response.ok) throw new Error(result.message || 'Unable to send a verification code.')
  }

  const submitLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const value = loginMethod === 'mobile' ? String(data.get('mobile') || '') : String(data.get('email') || '')
    pendingFullNameRef.current = ''
    pendingEmailRef.current = ''
    setAuthError('')
    setAuthLoading(true)
    try {
      if (loginMethod === 'email' && emailLoginMode === 'password') {
        const response = await fetch(`${apiUrl}/api/auth/email/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: value, password: String(data.get('password') || '') }),
        })
        const result = await response.json() as { message?: string; user?: Omit<AuthUser, 'token'>; token?: string }
        if (!response.ok) throw new Error(result.message || 'Unable to sign in.')
        if (result.user && result.token) onSuccess({ ...result.user, token: result.token })
        onClose()
        return
      }
      await requestOtp(loginMethod, value)
      setOtpContact({ type: loginMethod, value })
      setOtpOrigin('login')
      setOtpDigits(['', '', '', '', '', ''])
      setView('otp')
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Unable to send a verification code.')
    } finally {
      setAuthLoading(false)
    }
  }

  const submitSignup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const mobile = String(data.get('mobile') || '')
    pendingFullNameRef.current = String(data.get('name') || '')
    pendingEmailRef.current = String(data.get('email') || '')
    pendingPasswordRef.current = String(data.get('password') || '')
    setAuthError('')
    setAuthLoading(true)
    try {
      await requestOtp('mobile', mobile)
      setOtpContact({ type: 'mobile', value: mobile })
      setOtpOrigin('signup')
      setOtpDigits(['', '', '', '', '', ''])
      setView('otp')
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Unable to send a verification code.')
    } finally {
      setAuthLoading(false)
    }
  }

  const resendOtp = async () => {
    if (resendSeconds > 0 || authLoading) return
    setAuthError('')
    setAuthLoading(true)
    try {
      await requestOtp(otpContact.type, otpContact.value)
      setOtpDigits(['', '', '', '', '', ''])
      setResendSeconds(28)
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Unable to resend the code.')
    } finally {
      setAuthLoading(false)
    }
  }

  const submitOtp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const code = otpDigits.join('')
    setAuthError('')
    setAuthLoading(true)
    try {
      const response = await fetch(`${apiUrl}/api/auth/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: otpContact.type,
          value: otpContact.value,
          code,
          fullName: pendingFullNameRef.current,
          email: pendingEmailRef.current,
          password: pendingPasswordRef.current,
          intent: otpOrigin,
        }),
      })
      const result = await response.json() as { message?: string; user?: Omit<AuthUser, 'token'>; token?: string }
      if (!response.ok) throw new Error(result.message || 'Verification failed.')
      if (result.user && result.token) onSuccess({ ...result.user, token: result.token })
      onClose()
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Incorrect code. Please try again.')
    } finally {
      setAuthLoading(false)
    }
  }

  const maskedContact = otpContact.type === 'mobile'
    ? `+91 •••••${otpContact.value.slice(-4) || '4321'}`
    : (otpContact.value ? maskEmail(otpContact.value) : 'your email address')

  return (
    <div className="auth-overlay" role="presentation" onClick={onClose}>
      <div
        className="auth-modal customer-signin"
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={view === 'login' ? 'Sign in to Scorenow' : view === 'signup' ? 'Create a Scorenow account' : 'Verify your mobile number'}
        onClick={(event) => event.stopPropagation()}
      >
        <button className="auth-close" type="button" onClick={onClose} aria-label="Close"><X /></button>
        <div className="cs-brand"><span><img src="/scorenow-logo-2026-transparent.png" alt="Scorenow - Improve Your Credit Score" /></span></div>

        {view === 'login' && (
          <>
            <h2 className="cs-title">Welcome back</h2>
            <p className="cs-sub">Sign in to check and improve your credit score.</p>
            {notice && <p className="cs-notice" role="alert"><LockKeyhole /> {notice}</p>}
            <div className="cs-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={loginMethod === 'mobile'} onClick={() => { setLoginMethod('mobile'); setAuthError('') }}>Mobile number</button>
              <button type="button" role="tab" aria-selected={loginMethod === 'email'} onClick={() => { setLoginMethod('email'); setEmailLoginMode('otp'); setAuthError('') }}>Email</button>
            </div>
            <form className="cs-form" onSubmit={submitLogin} {...preventPrefill}>
              {loginMethod === 'mobile' ? (
                <>
                  <label className="cs-label" htmlFor="cs-mobile">Mobile number</label>
                  <div className="cs-field">
                    <span className="cs-cc">IN +91</span>
                    <input id="cs-mobile" data-no-prefill readOnly name="mobile" type="tel" inputMode="numeric" maxLength={10} pattern="[6-9][0-9]{9}" title="Enter a valid 10-digit mobile number" placeholder="Enter your mobile number" autoComplete="tel-national" onInput={(event) => { event.currentTarget.value = event.currentTarget.value.replace(/\D/g, '') }} required />
                  </div>
                </>
              ) : (
                <>
                  <label className="cs-label" htmlFor="cs-email">Email address</label>
                  <div className="cs-field"><input id="cs-email" data-no-prefill readOnly name="email" type="email" maxLength={80} placeholder="Enter your email address" autoComplete="email" required /></div>
                  {emailLoginMode === 'password' && <>
                    <label className="cs-label cs-label-gap" htmlFor="cs-password">Password</label>
                    <div className="cs-field">
                      <input id="cs-password" data-no-prefill readOnly name="password" type={showPassword ? 'text' : 'password'} maxLength={128} required placeholder="Enter your password" autoComplete="current-password" />
                      <button type="button" className="cs-eye" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff /> : <Eye />}</button>
                    </div>
                  </>}
                </>
              )}
              <div className={authError ? 'cs-hint err' : 'cs-hint'} role={authError ? 'alert' : undefined}>
                {authError || (loginMethod === 'email' && emailLoginMode === 'password' ? '' : 'We’ll send a one-time code to verify it’s you.')}
              </div>
              <div className="cs-row">
                <label><input type="checkbox" name="remember" defaultChecked /> Remember me</label>
                {loginMethod === 'email' && <button type="button" className="cs-link" onClick={() => { setEmailLoginMode((mode) => mode === 'password' ? 'otp' : 'password'); setAuthError('') }}>{emailLoginMode === 'password' ? 'Use a one-time code' : 'Use password'}</button>}
              </div>
              <button className="cs-btn" type="submit" disabled={authLoading}>
                {loginMethod === 'email' && emailLoginMode === 'password'
                  ? (authLoading ? 'Signing in…' : 'Sign in')
                  : (authLoading ? 'Sending…' : 'Send OTP')}
              </button>
            </form>
            <div className="cs-or">or</div>
            <button className="cs-gbtn" type="button" onClick={() => setAuthError('Google sign-in is coming soon. Please use your mobile number or email.')}>
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 010-9.4l-7.9-6.1a24 24 0 000 21.6l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>
              Continue with Google
            </button>
            <p className="cs-foot">New to Scorenow? <button type="button" className="cs-link" onClick={() => { setAuthError(''); setView('signup') }}>Create account</button></p>
          </>
        )}

        {view === 'otp' && (
          <>
            <h2 className="cs-title">Enter the code</h2>
            <p className="cs-sub">We sent a 6-digit code to {maskedContact}.</p>
            <form className="cs-form" onSubmit={submitOtp}>
              <OtpInputs digits={otpDigits} onChange={setOtpDigits} />
              <div className={authError ? 'cs-hint err' : 'cs-hint'} style={{ textAlign: 'center' }} role={authError ? 'alert' : undefined}>{authError}</div>
              <button className="cs-btn" type="submit" disabled={authLoading || otpDigits.some((digit) => !digit)}>{authLoading ? 'Verifying…' : 'Verify and sign in'}</button>
            </form>
            <p className="cs-foot">
              <button type="button" className="cs-link" onClick={() => { setAuthError(''); setView(otpOrigin) }}>Change {otpContact.type === 'mobile' ? 'number' : 'email'}</button>
              {' · '}
              <button type="button" className="cs-link" disabled={resendSeconds > 0 || authLoading} onClick={resendOtp}>{resendSeconds > 0 ? `Resend code in 00:${String(resendSeconds).padStart(2, '0')}` : 'Resend code'}</button>
            </p>
          </>
        )}

        {view === 'signup' && (
          <>
            <h3>Create Your Account</h3>
            <p>Start improving your credit profile in just a few steps.</p>
            {notice && <p className="auth-notice" role="alert"><LockKeyhole /> {notice}</p>}
            {authError && <p className="auth-error">{authError}</p>}
              <form className="auth-form" onSubmit={submitSignup}>
                <label><span>Full Name</span><div className="auth-input-icon"><UserRound /><input name="name" required placeholder="Enter your full name" autoComplete="name" /></div></label>
                <label><span>Mobile Number</span><div className="auth-phone-input"><span className="country-code">🇮🇳 +91<ChevronDown /></span><input name="mobile" type="tel" inputMode="numeric" pattern="[0-9]{10}" placeholder="Enter 10 digits" required /></div></label>
                <label><span>Email Address</span><div className="auth-input-icon"><Mail /><input name="email" type="email" placeholder="Enter your email address" autoComplete="email" required /></div></label>
                <label><span>Create Password</span><div className="auth-password-input"><LockKeyhole /><input name="password" type={showPassword ? 'text' : 'password'} minLength={8} maxLength={128} required placeholder="Minimum 8 characters" autoComplete="new-password" /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff /> : <Eye />}</button></div></label>
                <label className="auth-terms"><input type="checkbox" required /><span>I agree to the <a href="/terms" target="_blank" rel="noreferrer">Terms &amp; Conditions</a> and <a href="/privacy" target="_blank" rel="noreferrer">Privacy Policy</a></span></label>
                <button className="button button-primary" type="submit" disabled={authLoading}>{authLoading ? 'Sending…' : <>Create Account <ArrowRight /></>}</button>
              </form>
            <p className="auth-switch">Already registered? <button type="button" onClick={() => { setAuthError(''); setView('login') }}>Sign In</button></p>
          </>
        )}

        {view !== 'signup' && <>
          <div className="cs-secure"><ShieldCheck />Your data stays private and encrypted.</div>
          <p className="cs-legal">By logging in, you agree to the following<br /><a href="/terms" target="_blank" rel="noreferrer">Credit Report Terms of Use</a>, <a href="/terms" target="_blank" rel="noreferrer">Terms of Use</a> and <a href="/privacy" target="_blank" rel="noreferrer">Privacy Policy</a></p>
        </>}
      </div>
    </div>
  )
}

const scoreBands = [
  { label: 'Poor', tone: 'poor', min: 300, max: 550, color: '#e3262b' },
  { label: 'Average', tone: 'average', min: 550, max: 650, color: '#f08c1c' },
  { label: 'Good', tone: 'good', min: 650, max: 750, color: '#b2b21e' },
  { label: 'Excellent', tone: 'excellent', min: 750, max: 900, color: '#2e9b3a' },
]

function scoreBandInfo(score: number) {
  return scoreBands.find((band) => score < band.max) ?? scoreBands[scoreBands.length - 1]
}

function scoreBand(score: number) {
  return scoreBandInfo(score).label
}

function scorePoint(fraction: number, radius: number) {
  const angle = Math.PI + Math.PI * fraction
  return { x: 120 + radius * Math.cos(angle), y: 120 + radius * Math.sin(angle) }
}

function scoreArc(start: number, end: number, radius: number) {
  const from = scorePoint(start, radius)
  const to = scorePoint(end, radius)
  return `M ${from.x} ${from.y} A ${radius} ${radius} 0 0 1 ${to.x} ${to.y}`
}

function ScoreGauge({ score = 831, dark = false }: { score?: number; dark?: boolean }) {
  const boundedScore = Math.min(900, Math.max(300, score))
  const scoreProgress = (boundedScore - 300) / 600
  const angle = Math.PI + Math.PI * scoreProgress
  const tip = { x: 120 + 88 * Math.cos(angle), y: 120 + 88 * Math.sin(angle) }
  const side = { x: 8 * Math.sin(angle), y: -8 * Math.cos(angle) }
  const needle = `M ${120 + side.x} ${120 + side.y} L ${tip.x} ${tip.y} L ${120 - side.x} ${120 - side.y} Z`

  return (
    <div
      className={`score-gauge${dark ? ' dark' : ''}`}
      role="img"
      aria-label={`Credit score ${score}, ${scoreBand(boundedScore)}`}
    >
      <svg viewBox="0 0 240 132" aria-hidden="true">
        {scoreBands.map((band) => {
          const start = (band.min - 300) / 600
          const end = (band.max - 300) / 600
          return (
            <path
              key={band.label}
              d={scoreArc(start + 0.006, end - 0.006, 101)}
              fill="none"
              stroke={band.color}
              strokeWidth="22"
            />
          )
        })}
        <path d={needle} fill="#303238" />
        <circle cx="120" cy="120" r="15" fill="#fff" stroke="#303238" strokeWidth="5" />
        <circle cx="120" cy="120" r="9" fill="#303238" />
      </svg>
      <div className="gauge-value"><strong>{score}</strong><span className={`sc-band-${scoreBandInfo(boundedScore).tone}`}>{scoreBand(boundedScore)}</span></div>
      <span className="gauge-min">300</span><span className="gauge-max">900</span>
    </div>
  )
}

function CmrRiskScale({ rank = 3 }: { rank?: number }) {
  const boundedRank = Math.min(10, Math.max(1, Math.round(rank)))

  return (
    <div className="cmr-scale" role="img" aria-label={`Illustrative CMR rank ${boundedRank} of 10, ${boundedRank <= 3 ? 'low risk' : boundedRank <= 7 ? 'medium risk' : 'high risk'}`}>
      <div className="cmr-rank-row">
        {Array.from({ length: 10 }, (_, index) => (
          <span className={index + 1 === boundedRank ? 'active' : ''} key={index + 1}>{index + 1}</span>
        ))}
      </div>
      <div className="cmr-risk-labels"><span>Low Risk</span><span>Medium Risk</span><span>High Risk</span></div>
      <small>Illustrative CMR scale · Lower ranks indicate lower risk</small>
    </div>
  )
}

function FeatureRow({ icon: Icon, tone, title, text }: Feature) {
  return (
    <div className="feature-row">
      <span className={`feature-icon ${tone}`}><Icon aria-hidden="true" /></span>
      <div><h3>{title}</h3><p>{text}</p></div>
    </div>
  )
}

function AssessmentForm({ business = false, user, requireLogin }: { business?: boolean; user: AuthUser | null; requireLogin: RequireLogin }) {
  const [fileName, setFileName] = useState('')
  const [fileError, setFileError] = useState('')
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle')
  const [submitMessage, setSubmitMessage] = useState('')

  const submitAssessment = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    data.set('assessmentType', business ? 'business' : 'individual')
    requireLogin('Please log in or sign up to submit your assessment.', (currentUser) => {
      void sendAssessment(form, data, currentUser)
    })
  }

  const sendAssessment = async (form: HTMLFormElement, data: FormData, currentUser: AuthUser) => {
    setSubmitStatus('sending')
    setSubmitMessage('')

    try {
      const response = await fetch(`${apiUrl}/api/assessments`, { method: 'POST', headers: authHeaders(currentUser), body: data })
      const result = await response.json() as { message?: string }
      if (!response.ok) throw new Error(result.message || 'Unable to send the assessment.')
      setSubmitStatus('success')
      setSubmitMessage(result.message || 'Your assessment was saved successfully. We will contact you shortly.')
      form.reset()
      setFileName('')
    } catch (error) {
      setSubmitStatus('error')
      setSubmitMessage(error instanceof Error ? error.message : 'Unable to send the assessment. Please try again.')
    }
  }

  return (
    <section className="details-section section" id={business ? 'business-assessment' : 'personal-assessment'}>
      <div className="container details-heading"><p className="section-kicker">Free Assessment</p><h2>{business ? <>Check Your <span>Business Credit Health</span></> : <>Get Your Personal <span>Credit Health Assessment</span></>}</h2><p>{business ? 'Share your business credit goals and receive a clear starting point for your CMR profile.' : 'Share a few details so our team can understand what may be holding your credit profile back.'}</p></div>
      <div className="container details-layout">
        <div className="details-visual">
          <span>{business ? <Building2 /> : <UserRound />}</span>
          <h3>{business ? 'Build lender confidence' : 'Know where you stand'}</h3>
          <p>{business ? 'Review commercial credit exposure, payment behaviour, trade lines, and reported issues.' : 'Understand your report, identify important issues, and choose the right improvement path.'}</p>
          <ul><li><ShieldCheck /> Privacy-conscious handling</li><li><FileSearch /> Structured report review</li><li><Headphones /> Expert-guided next steps</li></ul>
        </div>
        <form className="assessment-form" onSubmit={submitAssessment} key={user?.id ?? 'guest'}>
          {business && <label className="field-wide"><span>Business name *</span><input name="businessName" required placeholder="Enter registered business name" autoComplete="organization" /></label>}
          <label><span>Full name *</span><input name="fullName" required defaultValue={user?.full_name ?? ''} placeholder="Enter your full name" autoComplete="name" /></label>
          <label><span>Mobile number *</span><input name="mobile" required defaultValue={user?.mobile ?? ''} pattern="[0-9]{10}" inputMode="numeric" placeholder="10-digit mobile number" autoComplete="tel-national" /></label>
          <label><span>Email address *</span><input name="email" required defaultValue={user?.email ?? ''} type="email" placeholder="you@example.com" autoComplete="email" /></label>
          {business ? <>
            <label><span>Business type *</span><select name="businessType" required defaultValue=""><option value="" disabled>Select business type</option><option>Proprietorship</option><option>Partnership</option><option>Private Limited</option><option>LLP</option><option>Other</option></select></label>
            <label><span>Current CMR rank</span><input name="cmr" placeholder="If known" /></label>
            <label className="field-wide"><span>Funding requirement</span><select name="funding" defaultValue=""><option value="">Select a range</option><option>Below ₹25 lakh</option><option>₹25 lakh – ₹1 crore</option><option>₹1 crore – ₹5 crore</option><option>Above ₹5 crore</option></select></label>
          </> : <>
            <label><span>City *</span><input name="city" required placeholder="Enter your city" autoComplete="address-level2" /></label>
            <label><span>Current credit score</span><input name="score" inputMode="numeric" placeholder="If known" /></label>
            <label><span>What would you like to improve? *</span><select name="goal" required defaultValue=""><option value="" disabled>Select a goal</option><option>Correct report errors</option><option>Improve a low score</option><option>Prepare for a loan</option><option>Maintain a healthy score</option></select></label>
          </>}
          <label className="file-field field-wide"><span>Upload credit report (optional)</span><input name="report" type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(event) => { const file = event.target.files?.[0]; if (file && file.size > 10 * 1024 * 1024) { event.target.value = ''; setFileName(''); setFileError('The selected file exceeds 10 MB.'); return } setFileError(''); setFileName(file?.name || '') }} /><span className="file-control"><FileCheck2 />{fileName || 'Choose PDF, JPG, or PNG (max 10 MB)'}</span></label>
          {fileError && <p className="file-error field-wide">{fileError}</p>}
          <p className="attachment-note field-wide"><Mail /> Your details and optional report are saved securely for our team to review.</p>
          {!user && <p className="attachment-note field-wide"><LockKeyhole /> You need to log in or sign up before submitting.</p>}
          {submitMessage && <p className={`submit-message ${submitStatus} field-wide`} role="status">{submitMessage}</p>}
          <button className="button button-primary field-wide" type="submit" disabled={submitStatus === 'sending'}>{submitStatus === 'sending' ? 'Sending Assessment…' : 'Send Assessment Securely'} <ArrowRight /></button>
        </form>
      </div>
    </section>
  )
}

function AssessmentPathways() {
  const [selectedSituation, setSelectedSituation] = useState(0)
  const situation = creditSituations[selectedSituation]
  const SituationIcon = situation.icon

  return (
    <>
      <section className="assessment-section section reveal-section" id="assessment" data-reveal>
        <div className="container assessment-panel">
          <div className="assessment-copy"><p className="section-kicker">Free Initial Assessment</p><h2>Understand Your Credit Profile <span>In Five Clear Steps</span></h2><p>Start with a guided conversation. We review the information you choose to share and help you understand which action deserves attention first.</p><div className="assessment-badges"><span><ShieldCheck /> Secure conversation</span><span><Clock3 /> Quick first review</span></div><a className="button button-light" href="#personal-assessment"><FileCheck2 /> Start Free Assessment <ArrowRight /></a></div>
          <ol className="assessment-steps">
            <li><span>1</span><div><strong>Tell us your goal</strong><small>Share the concern you want to solve.</small></div></li>
            <li><span>2</span><div><strong>Confirm your details</strong><small>Provide only the information needed.</small></div></li>
            <li><span>3</span><div><strong>Review your profile</strong><small>Understand accounts, remarks, and enquiries.</small></div></li>
            <li><span>4</span><div><strong>Identify priorities</strong><small>See what may have the greatest impact.</small></div></li>
            <li><span>5</span><div><strong>Get an action roadmap</strong><small>Move forward with practical next steps.</small></div></li>
          </ol>
        </div>
      </section>

      <section className="situations-section section reveal-section" id="situations" data-reveal>
        <div className="container situations-heading"><p className="section-kicker">Where Do You Stand?</p><h2>Choose Your <span>Credit Situation</span></h2><p>Select the closest match to see a practical route forward.</p></div>
        <div className="container situation-layout">
          <div className="situation-tabs" role="tablist" aria-label="Credit situations">
            {creditSituations.map((item, index) => { const Icon = item.icon; return <button type="button" role="tab" aria-selected={selectedSituation === index} className={selectedSituation === index ? 'active' : ''} onClick={() => setSelectedSituation(index)} key={item.title}><span><Icon /></span><small>{item.label}</small><strong>{item.title}</strong><ArrowRight /></button> })}
          </div>
          <div className="situation-result" role="tabpanel" key={situation.title}>
            <span className="situation-result-icon"><SituationIcon /></span><div><small>Your recommended path</small><h3>{situation.title}</h3><p>{situation.description}</p><ul>{situation.actions.map((action) => <li key={action}><Check />{action}</li>)}</ul><a className="button button-primary" href={situation.href}>{situation.cta}<ArrowRight /></a> <a className="text-link" href="/contact">Talk to an expert first</a></div>
          </div>
        </div>
      </section>
    </>
  )
}

function PlansSection() {
  const content = useSiteContent()
  const servicePlans = effectiveServicePlans(content)
  const subscriptionPlans = effectiveSubscriptionPlans(content)
  return (
    <section className="plans-section section reveal-section" id="plans" data-reveal>
      <div className="container plans-heading"><p className="section-kicker">35% Launch Offer</p><h2>Choose the Support That <span>Fits Your Profile</span></h2><p>Limited-period pricing across all plans. The final service scope is confirmed after reviewing your credit profile.</p></div>
      <div className="container plans-grid">
        {servicePlans.map((plan) => {
          return <article className={plan.featured ? 'featured' : ''} key={plan.name}>{plan.featured && <span className="popular-label"><Star /> Most Popular</span>}<span className="discount-badge">35% OFF</span><p>Best for</p><h3>{plan.name}</h3><span className="plan-audience">{plan.audience}</span><ul>{plan.features.map((feature) => <li key={feature}><Check />{feature}</li>)}</ul><div className="plan-footer"><small>{plan.duration}</small><span className="original-price">{plan.originalPrice} + GST</span><strong>{plan.offerPrice} <small>+ GST</small></strong><a className="button button-primary" href={`/dashboard?service=${encodeURIComponent(plan.name)}#plans-services`}>Choose {plan.name}<ArrowRight /></a></div></article>
        })}
      </div>
      <div className="container subscription-panel" id="subscription">
        <div className="subscription-heading"><p className="section-kicker">Subscription</p><h3>A plan is an option. A subscription is your <span>active support engagement.</span></h3><p>Selecting a plan does not start a subscription. We confirm your scope, pricing, and start date with you first.</p></div>
        <div className="subscription-pricing" aria-label="Scorenow subscription plans">
          {subscriptionPlans.map((plan) => {
            const price = formatRupees(plan.price)
            return <article className={plan.featured ? 'featured' : ''} key={plan.id}>{plan.featured && <span className="subscription-popular">Most Popular</span>}<small>{formatSubscriptionDuration(plan.months)}</small><h4>{plan.name}</h4><strong>{price}</strong><span>{plan.note}</span><a className="button button-primary" href={`/dashboard?plan=${encodeURIComponent(plan.id)}#plans-services`}><Check /> Subscribe</a></article>
          })}
        </div>
        <div className="subscription-steps">
          {subscriptionSteps.map((step, index) => { const Icon = step.icon; return <article key={step.title}><span><Icon /></span><small>Step {index + 1}</small><strong>{step.title}</strong><p>{step.text}</p></article> })}
        </div>
        <a className="button button-primary subscription-cta" href="/dashboard#plans-services">Start a subscription <ArrowRight /></a>
      </div>
      <p className="plans-note container"><ShieldCheck /> No score outcome is guaranteed. Recommendations depend on your report, repayment behaviour, and bureau updates.</p>
      <div className="container inclusions-heading"><p className="section-kicker">Included Support</p><h3>What Our Plans Can Include</h3><p>Service tenure and included support vary by selected plan.</p></div>
      <div className="container inclusions-grid">
        {planCapabilities.map((item) => { const Icon = item.icon; return <article key={item.title}><span><Icon /></span><h4>{item.title}</h4><p>{item.text}</p></article> })}
      </div>
    </section>
  )
}

function CreditJourney() {
  const [activeScene, setActiveScene] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const elapsedRef = useRef(0)
  const sceneDuration = 15000
  const scene = explainerScenes[activeScene]
  const SceneIcon = scene.icon
  const activeCaption = Math.min(Math.floor(elapsed / (sceneDuration / scene.captions.length)), scene.captions.length - 1)

  useEffect(() => {
    if (!isPlaying) return

    const startedAt = performance.now() - elapsedRef.current
    let frameId = 0
    const tick = (now: number) => {
      const nextElapsed = now - startedAt
      if (nextElapsed >= sceneDuration) {
        if (activeScene < explainerScenes.length - 1) {
          elapsedRef.current = 0
          setActiveScene((current) => current + 1)
          setElapsed(0)
        } else {
          elapsedRef.current = sceneDuration
          setElapsed(sceneDuration)
          setIsPlaying(false)
        }
        return
      }
      elapsedRef.current = nextElapsed
      setElapsed(nextElapsed)
      frameId = requestAnimationFrame(tick)
    }
    frameId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameId)
  }, [activeScene, isPlaying])

  useEffect(() => {
    window.speechSynthesis?.cancel()
    if (!isPlaying || isMuted || !('speechSynthesis' in window)) return

    const utterance = new SpeechSynthesisUtterance(scene.narration)
    utterance.rate = 0.86
    utterance.pitch = 1
    utterance.lang = 'en-IN'
    const preferredVoice = window.speechSynthesis.getVoices().find((voice) => voice.lang === 'en-IN')
    if (preferredVoice) utterance.voice = preferredVoice
    window.speechSynthesis.speak(utterance)
    return () => window.speechSynthesis.cancel()
  }, [activeScene, isMuted, isPlaying, scene.narration])

  const selectScene = (index: number) => {
    elapsedRef.current = 0
    setActiveScene(index)
    setElapsed(0)
  }

  const replay = () => {
    elapsedRef.current = 0
    setActiveScene(0)
    setElapsed(0)
    setIsPlaying(true)
  }

  return (
    <section className="journey-section section reveal-section" id="how-it-works" data-reveal>
      <div className="container journey-heading">
        <p className="section-kicker">A 60-Second Credit Guide</p>
        <h2>See How Better Credit <span>Changes What’s Possible</span></h2>
        <p>Press play for a narrated guide, or choose any chapter to explore at your own pace.</p>
      </div>
      <div className="container journey-player">
        <div className={`journey-stage scene-${activeScene + 1} ${isPlaying ? 'playing' : ''}`} key={activeScene}>
          <div className="presentation-top"><span>Scorenow Guide</span><span>{String(activeScene + 1).padStart(2, '0')} / {String(explainerScenes.length).padStart(2, '0')}</span></div>
          <div className="presentation-title"><span className="scene-icon"><SceneIcon /></span><div><p>{scene.label}</p><h3>{scene.title}</h3></div></div>
          <div className="presentation-body">
            <div className="presentation-metric"><strong>{scene.metric}</strong><small>{scene.metricLabel}</small></div>
            <div className="presentation-flow">
              {scene.captions.map((caption, index) => <div className={index <= activeCaption ? 'active' : ''} key={caption}><span>{index + 1}</span><p>{caption}</p></div>)}
            </div>
          </div>
          <div className="scene-caption" key={`${activeScene}-${activeCaption}`}><span>CC</span><p>{scene.captions[activeCaption]}</p></div>
          <div className="journey-mobile-controls">
            <button className="player-primary" type="button" onClick={() => setIsPlaying((playing) => !playing)}>{isPlaying ? <Pause /> : <Play />} {isPlaying ? 'Pause' : elapsed > 0 ? 'Continue' : 'Play with audio'}</button>
            <button type="button" onClick={replay} aria-label="Replay from beginning" title="Replay"><RotateCcw /></button>
            <button type="button" onClick={() => setIsMuted((muted) => !muted)} aria-label={isMuted ? 'Turn narration on' : 'Mute narration'} title={isMuted ? 'Unmute' : 'Mute'}>{isMuted ? <VolumeX /> : <Volume2 />}</button>
          </div>
        </div>
        <div className="journey-content">
          <div className="journey-chapter"><span>Chapter {activeScene + 1} of {explainerScenes.length}</span><span>{Math.round(elapsed / 1000)} sec</span></div>
          <h3>{scene.title}</h3>
          <p className="journey-caption"><Volume2 /> {scene.narration}</p>
          <ul>{scene.points.map((point) => <li key={point}><Check /> {point}</li>)}</ul>
          <div className="journey-controls">
            <button className="player-primary" type="button" onClick={() => setIsPlaying((playing) => !playing)}>{isPlaying ? <Pause /> : <Play />} {isPlaying ? 'Pause' : elapsed > 0 ? 'Continue' : 'Play with audio'}</button>
            <button type="button" onClick={replay} aria-label="Replay from beginning" title="Replay"><RotateCcw /></button>
            <button type="button" onClick={() => setIsMuted((muted) => !muted)} aria-label={isMuted ? 'Turn narration on' : 'Mute narration'} title={isMuted ? 'Unmute' : 'Mute'}>{isMuted ? <VolumeX /> : <Volume2 />}</button>
          </div>
        </div>
        <div className="journey-timeline" role="tablist" aria-label="Credit guide chapters">
          {explainerScenes.map((item, index) => (
            <button className={index === activeScene ? 'active' : ''} type="button" role="tab" aria-selected={index === activeScene} key={item.label} onClick={() => selectScene(index)}>
              <span>{index + 1}</span>{item.label}
            </button>
          ))}
          <div className="journey-progress"><span style={{ width: `${(elapsed / sceneDuration) * 100}%` }} /></div>
        </div>
      </div>
    </section>
  )
}

const chatConcerns = [
  'Improve my credit score',
  'Fix a report error',
  'Loan application rejected',
  'Business CMR support',
]

const scoreRanges = ['Below 600', '600 - 699', '700 - 749', '750+', "I don't know"]

const estimatorQuestions = [
  {
    icon: CalendarDays,
    title: 'How have you managed payments over the last 12 months?',
    factor: 'Payment history',
    context: 'Payment consistency is one of the strongest signals lenders look at. Choose the answer that best reflects your recent repayment pattern.',
    options: [
      { label: 'Paid every bill on time', points: 100, tip: 'Keep every EMI and card payment on time; payment history has a strong influence on credit health.' },
      { label: 'One late payment, over a year ago', points: 40, tip: 'Maintain a clean recent payment record so older late payments have less influence over time.' },
      { label: 'One late payment in the last year', points: -35, tip: 'Bring all accounts current and set reminders or autopay for upcoming due dates.' },
      { label: 'Several late or missed payments', points: -100, tip: 'Prioritise bringing overdue accounts current and avoid missing any future due dates.' },
    ],
  },
  {
    icon: BarChart3,
    title: 'About how much of your available card limit do you use?',
    factor: 'Credit utilisation',
    context: 'Utilisation compares card balances with your total available limit. Lower reported balances are generally healthier.',
    options: [
      { label: 'Less than 10%', points: 50, tip: 'Your reported utilisation is low; keep balances modest before statement dates.' },
      { label: '10% to 30%', points: 35, tip: 'This is a healthy range for many profiles; keep paying balances on time.' },
      { label: '31% to 50%', points: 5, tip: 'Gradually reducing card balances may improve your utilisation profile.' },
      { label: 'More than 50%', points: -55, tip: 'Focus on reducing outstanding card balances and avoid using most of your available limit.' },
    ],
  },
  {
    icon: Clock3,
    title: 'How long have you had your oldest active credit account?',
    factor: 'Credit age',
    context: 'A longer history of well-managed accounts gives lenders more information about how you handle credit.',
    options: [
      { label: '7 years or more', points: 35, tip: 'Keep well-managed older accounts active where practical; account age can support your profile.' },
      { label: '3 to 7 years', points: 25, tip: 'Continue building a consistent repayment history on your established accounts.' },
      { label: '1 to 3 years', points: 10, tip: 'Time and consistent account management can strengthen your credit history.' },
      { label: 'Less than 1 year or new to credit', points: -10, tip: 'Build history slowly with manageable credit and reliable on-time payments.' },
    ],
  },
  {
    icon: WalletCards,
    title: 'Which best describes the types of credit you use?',
    factor: 'Credit mix',
    context: 'Your profile may include revolving credit, such as cards, and instalment loans. Do not take new credit just to change this mix.',
    options: [
      { label: 'Cards and loans, all managed well', points: 25, tip: 'Maintain your existing mix responsibly; avoid borrowing just to change your credit mix.' },
      { label: 'Credit cards only', points: 10, tip: 'A single credit type is not automatically a problem; focus first on payment history and balances.' },
      { label: 'Loans only', points: 10, tip: 'Keep loan repayments on schedule and avoid unnecessary new credit.' },
      { label: 'I am new to credit or not sure', points: 0, tip: 'A current report can help confirm which accounts are contributing to your credit profile.' },
    ],
  },
  {
    icon: Search,
    title: 'How many credit applications have you made recently?',
    factor: 'Recent applications',
    context: 'Recent lender enquiries can affect how your profile is viewed. Checking your own report is different from applying for credit.',
    options: [
      { label: 'Zero or one in the last 6 months', points: 15, tip: 'Apply only when needed and compare options before making another application.' },
      { label: 'Two or three in the last 6 months', points: -15, tip: 'Pause non-essential applications for a while and review your report enquiries.' },
      { label: 'Four or more in the last 6 months', points: -35, tip: 'Avoid repeated applications and allow time between necessary credit requests.' },
      { label: 'I am not sure', points: 0, tip: 'Check the enquiries section of your latest credit report to see recent applications.' },
    ],
  },
  {
    icon: FileSearch,
    title: 'Do you know of any overdue, settled, or written-off accounts?',
    factor: 'Negative account remarks',
    context: 'Account status and repayment remarks matter. If you are unsure, your latest bureau report can help confirm what is recorded.',
    options: [
      { label: 'No, my accounts are up to date', points: 25, tip: 'Continue monitoring your reports for accuracy and keep current accounts up to date.' },
      { label: 'An account is currently overdue', points: -100, tip: 'Contact the lender to understand the overdue amount and discuss a manageable resolution.' },
      { label: 'A settled or written-off account appears', points: -70, tip: 'Review the account details and supporting documents; dispute any inaccurate reporting.' },
      { label: 'I do not know', points: -5, tip: 'Review your latest bureau report for account status, payment remarks, and possible errors.' },
    ],
  },
]

function getChatSuggestion(concern: string, scoreRange: string) {
  if (concern === 'Fix a report error') {
    return 'Start with your latest bureau report. Note the account name, disputed entry, and supporting proof before raising a correction. Our expert can help you organise the right documents.'
  }
  if (concern === 'Loan application rejected') {
    return 'Avoid making several new applications immediately. First review recent enquiries, overdue accounts, utilisation, and lender remarks to identify the likely reason for rejection.'
  }
  if (concern === 'Business CMR support') {
    return 'Review payment behaviour, credit exposure, trade lines, and lender-reported errors in your Commercial CIBIL report. A focused CMR review is the right next step.'
  }
  if (scoreRange === 'Below 600') {
    return 'Prioritise overdue payments, settled or written-off accounts, and report errors. Keep every current payment on time while working through the highest-impact issues first.'
  }
  if (scoreRange === '600 - 699') {
    return 'Focus on on-time payments and bringing credit utilisation below 30%. Avoid unnecessary enquiries while older positive payment history builds.'
  }
  if (scoreRange === '700 - 749') {
    return 'You are close to a strong lending profile. Keep utilisation low, preserve older accounts, and check your report for small errors before applying for new credit.'
  }
  if (scoreRange === '750+') {
    return 'Your score is already strong. Protect it with timely payments, low utilisation, and limited hard enquiries, and review your report periodically for unexpected changes.'
  }
  return 'Begin with a current credit report from a recognised bureau. Once you know your score and key factors, an expert can help prioritise the actions with the most impact.'
}

function CreditScoreEstimator({ onGetReportReview }: { onGetReportReview?: (event: ReactMouseEvent<HTMLAnchorElement>) => void } = {}) {
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<number[]>([])
  const complete = answers.length === estimatorQuestions.length
  const question = estimatorQuestions[step]
  const QuestionIcon = question?.icon
  const rawScore = 600 + answers.reduce((total, answer, index) => total + estimatorQuestions[index].options[answer].points, 0)
  const estimatedScore = Math.max(300, Math.min(900, Math.round(rawScore / 10) * 10))
  const rangeLow = Math.max(300, estimatedScore - 30)
  const rangeHigh = Math.min(900, estimatedScore + 30)
  const scoreLabel = estimatedScore >= 750 ? 'Strong credit habits' : estimatedScore >= 680 ? 'Encouraging signals' : estimatedScore >= 600 ? 'Progress is within reach' : 'A fresh start is possible'
  const encouragement = estimatedScore >= 750
    ? 'You have a strong foundation. Keep your positive habits consistent.'
    : estimatedScore >= 600
      ? 'You have a base to build on. Small, steady steps can make a difference.'
      : 'This is only a starting point. There are practical steps to help strengthen your profile.'
  const focusAreas = answers.map((answer, index) => ({
    factor: estimatorQuestions[index].factor,
    points: estimatorQuestions[index].options[answer].points,
    tip: estimatorQuestions[index].options[answer].tip,
  })).sort((first, second) => first.points - second.points).slice(0, 2)

  const chooseAnswer = (answerIndex: number) => {
    setAnswers((current) => [...current.slice(0, step), answerIndex])
    setStep((current) => current + 1)
  }

  const goBack = () => {
    setStep((current) => Math.max(0, current - 1))
    setAnswers((current) => current.slice(0, -1))
  }

  const restart = () => {
    setAnswers([])
    setStep(0)
  }

  return (
    <section className="estimator-section section reveal-section" id="score-estimator" data-reveal>
      <div className="container estimator-heading"><p className="section-kicker">Free Educational Tool</p><h2>Estimate Your <span>Credit Score Range</span></h2><p>Six quick questions for a clearer starting point. No personal details needed.</p></div>
      <div className="container estimator-panel">
        {!complete ? <div className="estimator-quiz">
          <div className="estimator-toolbar"><span className="estimator-tool-icon"><BarChart3 /></span><span className="estimator-tool-title"><strong>Credit Score Snapshot</strong><small>About 1 minute · No personal information</small></span><span className="estimator-private"><LockKeyhole /> Private by design</span></div>
          <div className="estimator-progress-label"><span>Question {step + 1} <i>of {estimatorQuestions.length}</i></span><span>{Math.round(((step + 1) / estimatorQuestions.length) * 100)}%</span></div>
          <div className="estimator-progress"><span style={{ width: `${((step + 1) / estimatorQuestions.length) * 100}%` }} /></div>
          <div className="estimator-step-dots" aria-hidden="true">{estimatorQuestions.map((item, index) => <span className={index < step ? 'complete' : index === step ? 'current' : ''} key={item.factor} />)}</div>
          <div className="estimator-question-meta"><span><QuestionIcon /></span><div><small>FACTOR {String(step + 1).padStart(2, '0')}</small><strong>{question.factor}</strong></div></div>
          <h3>{question.title}</h3>
          <p className="estimator-question-context">{question.context}</p>
          <div className="estimator-options">{question.options.map((option, index) => <button type="button" key={option.label} onClick={() => chooseAnswer(index)}><span>{String.fromCharCode(65 + index)}</span>{option.label}<ArrowRight /></button>)}</div>
          {step > 0 && <button className="estimator-back" type="button" onClick={goBack}><ArrowLeft /> Previous question</button>}
        </div> : <div className="estimator-result">
          <div className="estimator-score"><p>Your indicative score range</p><ScoreGauge score={estimatedScore} dark /><strong>{rangeLow}–{rangeHigh}</strong><span>{scoreLabel}</span><small>Approximate estimate only</small></div>
          <div className="estimator-advice"><span className="estimator-complete"><Check /> Your snapshot is ready</span><h3>Your next best steps</h3><p className="estimator-encouragement"><Sparkles />{encouragement}</p><div>{focusAreas.map((area) => <article key={area.factor}><strong>{area.factor}</strong><span>{area.tip}</span></article>)}</div><div className="estimator-actions"><button className="button button-outline" type="button" onClick={restart}><RotateCcw /> Try again</button><a className="button button-primary" href={onGetReportReview ? '#health-assessment' : '#personal-assessment'} onClick={onGetReportReview}>Get a report review <ArrowRight /></a></div></div>
        </div>}
        <p className="estimator-disclaimer"><ShieldCheck /> This estimate uses general educational rules, not bureau data or a lender model. It is not an official score, financial advice, or a guarantee of credit eligibility.</p>
      </div>
    </section>
  )
}

const openChatEvent = 'scorenow:open-chat'

function ChatAssistant({ requireLogin, isDashboard = false }: { requireLogin: RequireLogin; isDashboard?: boolean }) {
  const [isOpen, setIsOpen] = useState(false)
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const [concern, setConcern] = useState('')
  const [scoreRange, setScoreRange] = useState('')
  const [phone, setPhone] = useState('')
  const [phoneError, setPhoneError] = useState('')
  const [isSavingInquiry, setIsSavingInquiry] = useState(false)
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Array<{ id: string; sender: string; senderType: string; message: string; createdAt: string }>>([])
  const [messageInput, setMessageInput] = useState('')
  const [isSendingMessage, setIsSendingMessage] = useState(false)
  const chatBodyRef = useRef<HTMLDivElement>(null)

  const suggestion = getChatSuggestion(concern, scoreRange)
  const phoneDigits = phone.replace(/\D/g, '')
  const contactPhone = phoneDigits.length === 10 ? phoneDigits : 'not provided'
  const whatsappMessage = encodeURIComponent(
    `Hello Scorenow, I am ${name}. I need help with: ${concern}. My credit score range is: ${scoreRange}. My phone number is: ${contactPhone}.`,
  )

  const submitName = (event: FormEvent) => {
    event.preventDefault()
    if (name.trim().length < 2) return
    setName(name.trim())
    setStep(2)
  }

  const submitPhone = (event: FormEvent) => {
    event.preventDefault()
    if (phoneDigits.length !== 10) {
      setPhoneError('Enter a valid 10-digit mobile number.')
      return
    }
    setPhoneError('')
    requireLogin('Please log in or sign up to request a callback.', (currentUser) => { void saveInquiry(currentUser) })
  }

  const saveInquiry = async (currentUser: AuthUser) => {
    setIsSavingInquiry(true)
    try {
      // Save inquiry
      const inquiryResponse = await fetch(`${apiUrl}/api/inquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders(currentUser) },
        body: JSON.stringify({ fullName: name, mobile: phoneDigits, concern, scoreRange }),
      })
      const inquiryResult = await inquiryResponse.json() as { message?: string }
      if (!inquiryResponse.ok) throw new Error(inquiryResult.message || 'Unable to save your callback request.')

      // Start Neha conversation
      const conversationResponse = await fetch(`${apiUrl}/api/neha/start-conversation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders(currentUser) },
      })
      const conversationResult = await conversationResponse.json() as { conversation?: { id: string } }
      if (!conversationResponse.ok) throw new Error(conversationResult.conversation?.id ? 'Conversation started' : 'Could not start conversation')
      
      if (conversationResult.conversation?.id) {
        setConversationId(conversationResult.conversation.id)
        setMessages([])
      }
      
      setStep(4)
    } catch (error) {
      setPhoneError(error instanceof Error ? error.message : 'Unable to save your callback request. Please try again.')
    } finally {
      setIsSavingInquiry(false)
    }
  }

  const sendMessage = async (currentUser: AuthUser) => {
    if (!messageInput.trim() || !conversationId) return
    
    setIsSendingMessage(true)
    try {
      const response = await fetch(`${apiUrl}/api/neha/send-message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders(currentUser) },
        body: JSON.stringify({ conversationId, message: messageInput.trim() }),
      })
      const result = await response.json() as { message?: { id: string; message: string; sender_name: string; sender_type: string; created_at: string } }
      if (!response.ok) throw new Error(result.message?.message || 'Could not send message')
      
      // Add sent message to list
      if (result.message) {
        setMessages(prev => [...prev, {
          id: result.message!.id,
          sender: result.message!.sender_name,
          senderType: result.message!.sender_type,
          message: result.message!.message,
          createdAt: result.message!.created_at,
        }])
      }
      setMessageInput('')
    } catch (error) {
      setPhoneError(error instanceof Error ? error.message : 'Could not send message. Please try again.')
    } finally {
      setIsSendingMessage(false)
    }
  }


  const resetChat = () => {
    setStep(0)
    setName('')
    setConcern('')
    setScoreRange('')
    setPhone('')
    setPhoneError('')
    setConversationId(null)
    setMessages([])
    setMessageInput('')
  }

  const goBack = () => {
    setPhoneError('')
    setStep((currentStep) => Math.max(0, currentStep - 1))
  }

  useEffect(() => {
    const open = () => setIsOpen(true)
    window.addEventListener(openChatEvent, open)
    return () => window.removeEventListener(openChatEvent, open)
  }, [])

  useEffect(() => {
    if (!isOpen) return
    const timeoutId = window.setTimeout(() => {
      chatBodyRef.current?.scrollTo({ top: chatBodyRef.current.scrollHeight, behavior: 'smooth' })
    }, 80)
    return () => window.clearTimeout(timeoutId)
  }, [isOpen, step, messages])

  // Subscribe to real-time messages when conversation is active
  useEffect(() => {
    if (!conversationId || step !== 4) return

    const eventSource = new EventSource(`${apiUrl}/api/neha/stream/${conversationId}`)

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        if (data.type === 'agent-status') {
          // Handle agent status update (online/away/offline)
        } else if (data.id && !messages.some(m => m.id === data.id)) {
          // New message from agent/partner
          setMessages(prev => [...prev, {
            id: data.id,
            sender: data.sender_name,
            senderType: data.sender_type,
            message: data.message,
            createdAt: data.created_at,
          }])
        }
      } catch (e) {
        console.error('Failed to parse message', e)
      }
    }

    eventSource.onerror = () => {
      console.error('Stream connection failed')
      eventSource.close()
    }

    return () => eventSource.close()
  }, [conversationId, step, messages])

  return (
    <aside className={`chat-assistant${isOpen ? ' open' : ''}${isDashboard ? ' dashboard-assistant' : ''}`} aria-label="Scorenow chat assistant">
      {isOpen && (
        <div className="chat-panel">
          <div className="chat-header">
            <span className="chat-avatar"><img src="/neha-avatar.svg" alt="" /></span>
            <div><strong>Neha · Credit Assistant</strong><small><i /> Online · Usually replies instantly</small></div>
            <div className="chat-header-actions">
              {step > 0 && <button type="button" onClick={goBack} aria-label="Go back one step" title="Back"><ArrowLeft /></button>}
              <button type="button" onClick={() => setIsOpen(false)} aria-label="Close chat" title="Close"><X /></button>
            </div>
          </div>
          <div className="chat-progress" aria-label={`Chat progress: step ${Math.min(step + 1, 4)} of 4`}><span style={{ width: `${Math.min((step + 1) * 25, 100)}%` }} /></div>
          <div className="chat-body" ref={chatBodyRef} aria-live="polite">
            <div className="chat-bubble bot-message">Hi, I'm Neha. I'll ask three quick questions and suggest a practical next step for your credit profile.</div>
            {step === 0 && <div className="chat-direct"><a href="https://wa.me/919114141011" target="_blank" rel="noreferrer"><MessageCircle /> WhatsApp</a><a href="tel:+919114141011"><Phone /> Call now</a></div>}

            {step === 0 && <div className="chat-choices">{chatConcerns.map((option) => <button type="button" key={option} onClick={() => { setConcern(option); setStep(1) }}>{option}</button>)}</div>}

            {step >= 1 && <div className="chat-bubble user-message">{concern}</div>}
            {step === 1 && (
              <form className="chat-form" onSubmit={submitName}>
                <div className="chat-bubble bot-message">Thanks. What should I call you?</div>
                <label><span>Your name</span><input value={name} onChange={(event) => setName(event.target.value)} placeholder="Enter your name" autoComplete="name" required minLength={2} /></label>
                <button type="submit">Continue <ArrowRight /></button>
              </form>
            )}

            {step >= 2 && <><div className="chat-bubble user-message">I'm {name}.</div><div className="chat-bubble bot-message">Nice to meet you, {name}. Do you know your current credit score range?</div></>}
            {step === 2 && <div className="chat-choices score-choices">{scoreRanges.map((option) => <button type="button" key={option} onClick={() => { setScoreRange(option); setStep(3) }}>{option}</button>)}</div>}

            {step >= 3 && <><div className="chat-bubble user-message">{scoreRange}</div><div className="chat-bubble bot-message recommendation"><strong>Suggested next step</strong>{suggestion}</div></>}
            {step === 3 && (
              <form className="chat-form phone-form" onSubmit={submitPhone}>
                <div className="chat-bubble bot-message">Would you like an expert to follow up? Share your mobile number, or continue directly on WhatsApp.</div>
                <label><span>Mobile number</span><div className="phone-input"><b>+91</b><input inputMode="numeric" value={phone} onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="10-digit number" autoComplete="tel-national" /></div></label>
                {phoneError && <p className="chat-error">{phoneError}</p>}
                <button type="submit" disabled={isSavingInquiry}>{isSavingInquiry ? 'Saving request…' : 'Request a callback'} <ArrowRight /></button>
                <a className="chat-whatsapp" href={`https://wa.me/919114141011?text=${whatsappMessage}`} target="_blank" rel="noreferrer"><MessageCircle /> Continue on WhatsApp</a>
                <small className="chat-privacy"><ShieldCheck /> Requesting a callback saves your name, number, and credit concern so our team can follow up.</small>
              </form>
            )}

            {step === 4 && (
              <div className="chat-complete">
                <div className="chat-bubble bot-message"><strong>Thank you, {name}.</strong>Your details are saved. An expert will follow up shortly. You can continue chatting here.</div>
                {messages.length > 0 && (
                  <div className="chat-messages">
                    {messages.map((msg) => (
                      <div key={msg.id} className={`chat-bubble ${msg.senderType === 'customer' ? 'user-message' : 'bot-message'}`}>
                        <small>{msg.sender}</small>
                        <div>{msg.message}</div>
                        <small className="chat-time">{new Date(msg.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</small>
                      </div>
                    ))}
                  </div>
                )}
                <form className="chat-form" onSubmit={(e) => { e.preventDefault(); if (conversationId) requireLogin('', (user) => { void sendMessage(user) }) }}>
                  <label className="message-input">
                    <input 
                      value={messageInput} 
                      onChange={(event) => setMessageInput(event.target.value)} 
                      placeholder="Type your message..." 
                      disabled={isSendingMessage}
                    />
                    <button type="submit" disabled={!messageInput.trim() || isSendingMessage}>{isSendingMessage ? '...' : 'Send'}</button>
                  </label>
                </form>
                <div className="chat-actions">
                  <a className="chat-whatsapp" href={`https://wa.me/919114141011?text=${whatsappMessage}`} target="_blank" rel="noreferrer"><MessageCircle /> WhatsApp our expert</a>
                  <button className="chat-restart" type="button" onClick={resetChat}>Start over</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      <button className="chat-launcher" type="button" onClick={() => setIsOpen((open) => !open)} aria-label={isOpen ? 'Close Scorenow assistant' : 'Open Scorenow assistant'} title={isOpen ? 'Close assistant' : 'Chat with our assistant'} aria-expanded={isOpen}>
        {isOpen ? <X /> : <MessageCircle />}
      </button>
    </aside>
  )
}

type BureauId = 'cibil' | 'equifax' | 'experian' | 'crif'
const dashboardBureauOrder: BureauId[] = ['cibil', 'crif', 'experian', 'equifax']
const bureauTabLabel = (bureau: BureauId) => ({
  cibil: 'CIBIL',
  crif: 'CRIF',
  experian: 'EXPERIAN',
  equifax: 'EQUIFAX',
}[bureau])

type BureauReport = {
  request_id: string
  bureau: BureauId
  status: 'processing' | 'completed' | 'failed' | string
  failure_reason: string | null
  requested_at: string
  credit_score: number | null
  score_band: string | null
  report_date: string | null
  report_url: string | null
  total_accounts: number | null
  active_accounts: number | null
  overdue_accounts: number | null
  enquiries_last_6_months: number | null
  total_outstanding: string | null
  is_demo: boolean
}

type ProviderDiagnostics = {
  request: Record<string, unknown>
  response: { httpStatus: number | null; body: Record<string, unknown> | null }
}

type ReportDetail = {
  bureau: BureauId
  score: number | null
  reportDate: string | null
  reportUrl: string | null
  isDemo: boolean
  pdfAvailable: boolean
  personal: { name: string | null; pan: string | null; dateOfBirth: string | null; gender: string | null; phones: string[]; emails: string[]; addresses: string[] }
  summary: { totalAccounts: number; activeAccounts: number; closedAccounts: number; overdueAccounts: number; totalSanctioned: number; totalBalance: number; totalOverdue: number; enquiriesLast6Months: number; writtenOffAccounts?: number }
  scoreFactors?: { impact: 'positive' | 'negative'; text: string; tip: string | null }[]
  accounts: {
    lender: string; type: string; accountNumber: string | null; status: 'active' | 'closed'; openedOn: string | null; closedOn: string | null
    sanctionedAmount: number | null; creditLimit: number | null; currentBalance: number | null; overdueAmount: number | null; lastPaymentOn: string | null
    emiAmount?: number | null; interestRate?: number | null; writtenOffAmount?: number | null; settlementAmount?: number | null
    paymentHistory: { month: string; daysPastDue: number | null }[]
  }[]
  enquiries: { lender: string; purpose: string | null; date: string | null; amount: number | null }[]
}

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const formatMoney = (value: number | null | undefined) => (value === null || value === undefined ? '—' : rupees.format(value))
const formatDate = (value: string | null | undefined) => (value ? new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')
const formatMonth = (value: string) => new Date(`${value}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })

type ReportAccount = ReportDetail['accounts'][number]
type AccountFilter = 'all' | 'attention' | 'active' | 'closed'

const accountKey = (account: ReportAccount, index: number) => `${account.lender}-${account.accountNumber ?? 'unknown'}-${index}`

const needsAttention = (account: ReportAccount) =>
  (account.overdueAmount ?? 0) > 0 || (account.writtenOffAmount ?? 0) > 0 || (account.settlementAmount ?? 0) > 0

const accountFlag = (account: ReportAccount) => {
  if ((account.writtenOffAmount ?? 0) > 0) return { label: 'Written off', tone: 'overdue' }
  if ((account.settlementAmount ?? 0) > 0) return { label: 'Settled', tone: 'overdue' }
  if ((account.overdueAmount ?? 0) > 0) return { label: 'Overdue', tone: 'overdue' }
  return account.status === 'active' ? { label: 'Active', tone: 'active' } : { label: 'Closed', tone: 'closed' }
}

const accountFilters: { id: AccountFilter; label: string; matches: (account: ReportAccount) => boolean }[] = [
  { id: 'all', label: 'All', matches: () => true },
  { id: 'attention', label: 'Needs attention', matches: needsAttention },
  { id: 'active', label: 'Active', matches: (account) => account.status === 'active' },
  { id: 'closed', label: 'Closed', matches: (account) => account.status === 'closed' },
]

type LoanFilter = 'all' | 'defaulted' | 'running' | 'closed'

const isDefaulted = (account: ReportAccount) => needsAttention(account)
const isRunning = (account: ReportAccount) => account.status === 'active' && !isDefaulted(account)
const loanFilters: { id: LoanFilter; label: string; matches: (account: ReportAccount) => boolean }[] = [
  { id: 'all', label: 'All loans', matches: () => true },
  { id: 'defaulted', label: 'Defaulted', matches: isDefaulted },
  { id: 'running', label: 'Running', matches: isRunning },
  { id: 'closed', label: 'Closed', matches: (account) => account.status === 'closed' && !isDefaulted(account) },
]

function LoanPaymentPage({ user, report, onGetReport }: { user: AuthUser; report: BureauReport | undefined; onGetReport: () => void }) {
  const requestId = report?.request_id
  const [accounts, setAccounts] = useState<ReportAccount[] | null>(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<LoanFilter>('all')
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState('')
  const [copied, setCopied] = useState<string | null>(null)

  useEffect(() => {
    if (!requestId) return
    let cancelled = false
    fetch(`${apiUrl}/api/reports/${requestId}`, { headers: authHeaders(user) })
      .then(async (response) => {
        const result = await response.json() as ReportDetail & { message?: string }
        if (!response.ok) throw new Error(result.message || 'Unable to load your loans.')
        if (!cancelled) setAccounts(result.accounts)
      })
      .catch((loadError: unknown) => { if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Unable to load your loans.') })
    return () => { cancelled = true }
  }, [requestId, user])

  const comingSoon = () => setNotice('Online loan payments are coming soon. Please contact the lender directly to make a payment.')
  const copyNumber = (value: string) => {
    void navigator.clipboard?.writeText(value).then(() => {
      setCopied(value)
      window.setTimeout(() => setCopied(null), 1500)
    }).catch(() => undefined)
  }

  const loans = accounts ?? []
  const defaulted = loans.filter(isDefaulted)
  const running = loans.filter(isRunning)
  const totalEmi = running.concat(defaulted.filter((account) => account.status === 'active')).reduce((sum, account) => sum + (account.emiAmount ?? 0), 0)
  const totalOverdue = defaulted.reduce((sum, account) => sum + (account.overdueAmount ?? 0), 0)
  const query = search.trim().toLowerCase()
  const activeFilter = loanFilters.find((item) => item.id === tab)!
  const visible = loans
    .filter((account) => activeFilter.matches(account) && (!query || account.lender.toLowerCase().includes(query) || (account.accountNumber ?? '').toLowerCase().includes(query)))
    .sort((a, b) => Number(isDefaulted(b)) - Number(isDefaulted(a)))

  const stats = [
    { tone: 'blue', icon: WalletCards, label: 'Total loans', value: String(loans.length), note: 'Across all lenders' },
    { tone: 'green', icon: Check, label: 'Running loans', value: String(running.length), note: 'Paid on track' },
    { tone: 'gold', icon: BadgeIndianRupee, label: 'Total monthly EMI', value: formatMoney(totalEmi), note: 'Across active loans' },
    { tone: 'red', icon: Clock3, label: 'Defaulted / overdue', value: formatMoney(totalOverdue), note: `${defaulted.length} loan${defaulted.length === 1 ? '' : 's'} need payment` },
  ]

  return (
    <section className="loan-payment" id="loan-payment">
      <div className="loan-hero">
        <div className="loan-hero-title"><span><CreditCard /></span><div><h2>Loan Payment</h2><p>Track and manage all your loan repayments in one place.</p></div></div>
        <div className="loan-hero-tip"><Lightbulb /><div><strong>Why timely payments matter?</strong><p>Paying your EMIs on time helps maintain a good credit score and improves your chances of getting better loan offers in the future.</p><a href="#credit-learning" onClick={onGetReport}>Learn more <ArrowRight /></a></div></div>
      </div>

      {!report && <article className="dashboard-card empty-report-card"><div className="empty-dashboard-state"><FileSearch /><strong>Get a credit report to see your loans</strong><span>Your running and defaulted loans appear here once you have a credit report.</span><a className="dashboard-score-cta" href="#credit-reports" onClick={onGetReport}>Get a credit report <ArrowRight /></a></div></article>}
      {error && <p className="dashboard-notice error">{error}</p>}
      {report && !accounts && !error && <BrandLoader label="Loading your loans…" />}
      {accounts && <>
        <div className="loan-stats">{stats.map(({ tone, icon: Icon, label, value, note }) => (
          <article className={`loan-stat ${tone}`} key={label}><span className="loan-stat-icon"><Icon /></span><div><small>{label}</small><strong>{value}</strong><span>{note}</span></div></article>
        ))}</div>

        <div className="dashboard-card loan-table-card">
          <div className="loan-toolbar">
            <div className="loan-tabs" role="tablist" aria-label="Filter loans">
              {loanFilters.map((filter) => <button type="button" role="tab" aria-selected={tab === filter.id} className={tab === filter.id ? 'active' : ''} key={filter.id} onClick={() => setTab(filter.id)}>{filter.label} <b>{loans.filter(filter.matches).length}</b></button>)}
            </div>
            <label className="loan-search"><Search aria-hidden="true" /><span className="sr-only">Search loans</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by lender or account number…" /></label>
          </div>
          {notice && <div className="credit-account-pay-notice" role="status"><CircleHelp /><span>{notice}</span><button type="button" onClick={() => setNotice('')} aria-label="Dismiss message"><X /></button></div>}
          {visible.length ? <div className="loan-table-scroll"><table className="loan-table">
            <thead><tr><th>Lender</th><th>Loan type</th><th>Account no.</th><th>EMI amount</th><th>Last payment</th><th>Status</th><th>Outstanding</th><th>Overdue</th><th>Action</th></tr></thead>
            <tbody>{visible.map((account, index) => {
              const flag = accountFlag(account)
              const defaultedLoan = isDefaulted(account)
              const number = account.accountNumber
              return <tr key={accountKey(account, index)}>
                <td><div className="credit-account-lender"><span className={`credit-account-avatar tone-${index % 4}`}>{account.lender.trim().charAt(0).toUpperCase() || '?'}</span><span><strong>{account.lender}</strong></span></div></td>
                <td>{account.type}</td>
                <td>{number ? <span className="loan-account-number">•••• {number.slice(-4)}<button type="button" onClick={() => copyNumber(number)} aria-label={`Copy account number for ${account.lender}`}>{copied === number ? <Check /> : <Copy />}</button></span> : '—'}</td>
                <td>{formatMoney(account.emiAmount)}</td>
                <td>{formatDate(account.lastPaymentOn)}</td>
                <td><span className={`account-chip ${flag.tone}`}>{flag.label}</span></td>
                <td>{formatMoney(account.currentBalance)}</td>
                <td className={(account.overdueAmount ?? 0) > 0 ? 'is-bad' : ''}>{formatMoney(account.overdueAmount)}</td>
                <td>{defaultedLoan || account.status === 'active' ? <button type="button" className={`loan-pay-button${defaultedLoan ? ' primary' : ''}`} onClick={comingSoon}>Pay now</button> : '—'}</td>
              </tr>
            })}</tbody>
          </table></div> : <p className="report-empty">{loans.length ? 'No loans match your filters.' : 'No loan accounts were found on your report.'}</p>}
        </div>

        <div className="loan-footer-cards">
          <article className="tone-blue"><span className="loan-footer-icon"><CalendarDays /></span><div><strong>Set up auto-pay</strong><small>Never miss a payment. Set up automatic EMI payments for your loans.</small></div><button type="button" onClick={comingSoon}>Enable auto-pay <ArrowRight /></button></article>
          <article className="tone-green"><span className="loan-footer-icon"><BarChart3 /></span><div><strong>Payment history</strong><small>View your past payments and on-time record for each account.</small></div><a href="#payment-history" onClick={onGetReport}>View history <ArrowRight /></a></article>
          <article className="tone-violet"><span className="loan-footer-icon"><Headphones /></span><div><strong>Need help with payments?</strong><small>Contact our support team for any loan payment related queries.</small></div><a href="#help-support" onClick={onGetReport}>Get support <ArrowRight /></a></article>
        </div>
      </>}
    </section>
  )
}

const fdTenures = [
  { label: '6 Months', months: 6 }, { label: '1 Year', months: 12 }, { label: '2 Years', months: 24 },
  { label: '3 Years', months: 36 }, { label: '5 Years', months: 60 }, { label: '10 Years', months: 120 },
]

function PlansServicesPage() {
  const content = useSiteContent()
  const subscriptionPlans = effectiveSubscriptionPlans(content)
  const servicePlans = effectiveServicePlans(content)
  const businessPrices = effectiveBusinessPrices(content)
  const reportPrice = content?.report_price.amount ?? DEFAULT_REPORT_PRICE

  return (
    <section className="loan-payment plans-services-page" id="plans-services">
      <div className="loan-hero">
        <div className="loan-hero-title"><span><Layers /></span><div><h2>Plans &amp; services</h2><p>Every plan and service we offer, in one place.</p></div></div>
      </div>

      <article className="dashboard-card">
        <div className="dashboard-card-heading"><strong>Subscription plans</strong><small>Ongoing score tracking and guidance</small></div>
        <div className="dash-plans-grid">{subscriptionPlans.map((plan) => (
          <article className={`dash-plan${plan.featured ? ' featured' : ''}`} key={plan.id}>
            {plan.featured && <span className="dash-plan-badge">Most popular</span>}
            <h3>{plan.name}</h3>
            <small>{plan.note}</small>
            <strong>{formatRupees(plan.price)} <span>/ {formatSubscriptionDuration(plan.months)}</span></strong>
            <ul>{plan.features.map((feature) => <li key={feature}><Check />{feature}</li>)}</ul>
          </article>
        ))}</div>
      </article>

      <article className="dashboard-card">
        <div className="dashboard-card-heading"><strong>Credit report</strong><small>Pay per report when you need it</small></div>
        <div className="dash-plan-single">
          <span><FileCheck2 /></span>
          <div><strong>Single credit report</strong><small>Full bureau report with score and account details</small></div>
          <b>{formatRupees(reportPrice)} <small>per report</small></b>
        </div>
      </article>

      <article className="dashboard-card">
        <div className="dashboard-card-heading"><strong>Credit improvement services</strong><small>Expert-led plans to rebuild your score</small></div>
        <div className="dash-plans-grid">{servicePlans.map((plan) => (
          <article className={`dash-plan${plan.featured ? ' featured' : ''}`} key={plan.name}>
            {plan.featured && <span className="dash-plan-badge">Most popular</span>}
            <h3>{plan.name}</h3>
            <small>{plan.duration}</small>
            <p className="dash-plan-audience">{plan.audience}</p>
            <del>{plan.originalPrice}</del>
            <strong>{plan.offerPrice}</strong>
            <ul>{plan.features.map((feature) => <li key={feature}><Check />{feature}</li>)}</ul>
          </article>
        ))}</div>
      </article>

      <article className="dashboard-card">
        <div className="dashboard-card-heading"><strong>Business programmes</strong><small>For companies and promoters</small></div>
        <div className="dash-plans-grid">
          <article className="dash-plan">
            <h3>Business CMR Improvement</h3>
            <small>Six-month programme</small>
            <del>{businessPrices.cmr.original} {businessPrices.cmr.suffix}</del>
            <strong>{businessPrices.cmr.offer} <span>{businessPrices.cmr.suffix}</span></strong>
          </article>
          <article className="dash-plan">
            <h3>Credit Shield 360°</h3>
            <small>12-month membership</small>
            <del>{businessPrices.shield.original} {businessPrices.shield.suffix}</del>
            <strong>{businessPrices.shield.offer} <span>{businessPrices.shield.suffix}</span></strong>
          </article>
        </div>
      </article>
    </section>
  )
}

function FixedDepositsPage() {
  const fdPlans = effectiveFdPlans(useSiteContent())
  const [tenure, setTenure] = useState(12)
  const [descending, setDescending] = useState(true)
  const [notice, setNotice] = useState('')

  const visible = fdPlans
    .filter((plan) => tenure >= plan.minMonths && tenure <= plan.maxMonths)
    .sort((a, b) => (descending ? b.rate - a.rate : a.rate - b.rate))
  const topRate = Math.max(...fdPlans.map((plan) => plan.rate))
  const minInvestment = Math.min(...fdPlans.map((plan) => plan.min))

  const stats = [
    { tone: 'blue', icon: Percent, label: 'Top interest rate', value: `${topRate.toFixed(2)}% p.a.`, note: 'Across partner banks' },
    { tone: 'green', icon: Landmark, label: 'Partner banks', value: String(fdPlans.length), note: 'RBI regulated banks' },
    { tone: 'gold', icon: Clock3, label: 'Tenure options', value: '6 months – 10 years', note: 'Flexible plans' },
    { tone: 'violet', icon: ShieldCheck, label: 'Minimum investment', value: formatMoney(minInvestment), note: 'Start investing easily' },
  ]

  return (
    <section className="loan-payment fd-page" id="fixed-deposits">
      <div className="loan-hero fd-hero">
        <div className="fd-hero-main">
          <div className="loan-hero-title"><span><PiggyBank /></span><div><h2>Fixed Deposits</h2><p>Invest safely and grow your savings with trusted bank FDs.</p></div></div>
          <ul className="fd-perks">
            <li><ShieldCheck /><span><strong>Safe &amp; Secure</strong><small>Invest with trusted banks</small></span></li>
            <li><Percent /><span><strong>Attractive Returns</strong><small>Higher than savings account</small></span></li>
            <li><CalendarDays /><span><strong>Flexible Tenures</strong><small>Choose what suits your goals</small></span></li>
          </ul>
        </div>
        <div className="loan-hero-tip fd-hero-tip"><Gift /><div><strong>Secure your future with Fixed Deposits</strong><ul><li><Check /> Predictable returns</li><li><Check /> Multiple tenure options</li><li><Check /> Invest with leading banks</li></ul></div></div>
      </div>

      <div className="loan-stats">{stats.map(({ tone, icon: Icon, label, value, note }) => (
        <article className={`loan-stat ${tone}`} key={label}><span className="loan-stat-icon"><Icon /></span><div><small>{label}</small><strong>{value}</strong><span>{note}</span></div></article>
      ))}</div>

      <div className="dashboard-card loan-table-card">
        <div className="loan-toolbar">
          <div className="fd-table-title"><span><WalletCards /></span><div><strong>Compare Fixed Deposit Plans</strong><small>Check and compare FD interest rates from leading banks.</small></div></div>
          <div className="fd-controls">
            <label className="fd-select"><small>Select tenure</small><select value={tenure} onChange={(event) => setTenure(Number(event.target.value))}>{fdTenures.map((item) => <option value={item.months} key={item.months}>{item.label}</option>)}</select></label>
            <button type="button" className="fd-sort" onClick={() => setDescending(!descending)}><ArrowUpDown /> Sort by interest rate {descending ? '↓' : '↑'}</button>
          </div>
        </div>
        {notice && <div className="credit-account-pay-notice" role="status"><CircleHelp /><span>{notice}</span><button type="button" onClick={() => setNotice('')} aria-label="Dismiss message"><X /></button></div>}
        {visible.length ? <div className="loan-table-scroll"><table className="loan-table">
          <thead><tr><th>Bank</th><th>Interest rate (p.a.)</th><th>Minimum investment</th><th>Maximum investment</th><th>Tenure</th><th>Payout frequency</th><th>Action</th></tr></thead>
          <tbody>{visible.map((plan, index) => <tr key={plan.bank}>
            <td><div className="credit-account-lender"><span className={`credit-account-avatar tone-${index % 4}`}>{plan.bank.charAt(0)}</span><span><strong>{plan.bank}</strong></span></div></td>
            <td><strong>{plan.rate.toFixed(2)}%</strong></td>
            <td>{formatMoney(plan.min)}</td>
            <td>{plan.max}</td>
            <td>{plan.tenure}</td>
            <td>{plan.payout}</td>
            <td><button type="button" className="loan-pay-button primary" onClick={() => setNotice(`Online FD booking with ${plan.bank} is coming soon. Please contact the bank directly to invest.`)}>Invest now <ArrowRight /></button></td>
          </tr>)}</tbody>
        </table></div> : <p className="report-empty">No banks offer the selected tenure.</p>}
        <p className="fd-disclaimer">Interest rates are indicative and may change. Please confirm the latest rate and terms with the bank before investing.</p>
      </div>
    </section>
  )
}

type CardCategory = 'all' | 'rupay' | 'free' | 'fd'
type CardOffer = { bank: string; name: string; network: 'Visa' | 'Mastercard' | 'RuPay'; perk: string; tags: string[]; blurb: string; categories: CardCategory[]; gradient: string }

// Sample catalogue for display only; fees, rewards and eligibility are set by each issuer.
const cardOffers: CardOffer[] = [
  { bank: 'HDFC Bank', name: 'HDFC Millennia Credit Card', network: 'Visa', perk: '5% Cashback', tags: ['Lifestyle'], blurb: '5% cashback on top brands, dining, travel and more.', categories: ['all'], gradient: 'linear-gradient(135deg,#0d2a5c,#2d6bbd)' },
  { bank: 'SBI', name: 'SBI Cashback Card', network: 'Visa', perk: '5% Cashback', tags: ['Online Shopping'], blurb: '5% cashback on online spends, no annual fee.', categories: ['all'], gradient: 'linear-gradient(135deg,#3b1a6e,#8a3fb8)' },
  { bank: 'Axis Bank', name: 'Axis ACE Credit Card', network: 'Visa', perk: '2% Cashback', tags: ['Fuel & Utilities'], blurb: '2% cashback on fuel, utilities and Google Pay bill payments.', categories: ['all'], gradient: 'linear-gradient(135deg,#8a1538,#d63a63)' },
  { bank: 'ICICI Bank', name: 'ICICI Coral Credit Card', network: 'Visa', perk: '4X Rewards', tags: ['Dining & Travel'], blurb: 'Get 4X rewards on dining, travel and entertainment.', categories: ['all'], gradient: 'linear-gradient(135deg,#a3201b,#e4572e)' },
  { bank: 'Utkarsh SFB', name: 'Utkarsh SuperMoney RuPay Credit Card', network: 'RuPay', perk: 'UPI Enabled', tags: ['RuPay'], blurb: 'Link to UPI and earn rewards on everyday payments.', categories: ['rupay'], gradient: 'linear-gradient(135deg,#2a2370,#5b4bd6)' },
  { bank: 'Kotak Mahindra Bank', name: 'Kotak 811 #DreamDifferent Card', network: 'Visa', perk: 'Lifetime Free', tags: ['No annual fee'], blurb: 'No joining or annual fee, with rewards on everyday spends.', categories: ['free'], gradient: 'linear-gradient(135deg,#7a1020,#c8283f)' },
  { bank: 'IDFC FIRST Bank', name: 'IDFC FIRST Wow! Credit Card', network: 'Visa', perk: 'Against FD', tags: ['FD-backed'], blurb: 'Get a credit card against your fixed deposit, no income proof needed.', categories: ['fd'], gradient: 'linear-gradient(135deg,#6b1230,#b8264f)' },
]

const cardCategories: { id: CardCategory; icon: typeof CreditCard; title: string; sub: string; tone: string }[] = [
  { id: 'all', icon: CreditCard, title: 'Credit Cards', sub: 'Rewards, travel, lifestyle & more', tone: 'blue' },
  { id: 'rupay', icon: Landmark, title: 'RuPay Credit Cards', sub: 'Safe. Secure. Made for India.', tone: 'green' },
  { id: 'free', icon: Percent, title: 'Lifetime Free Cards', sub: 'No joining or annual fees', tone: 'red' },
  { id: 'fd', icon: PiggyBank, title: 'FD Credit Cards', sub: 'Get a credit card against FD', tone: 'violet' },
]

function CreditCardsPage() {
  const [category, setCategory] = useState<CardCategory>('all')
  const [openDetails, setOpenDetails] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [applications, setApplications] = useState<{ name: string; gradient: string; network: string }[]>([
    { name: 'Utkarsh SuperMoney RuPay Credit Card', gradient: 'linear-gradient(135deg,#2a2370,#5b4bd6)', network: 'RuPay' },
  ])
  const [spendAccount, setSpendAccount] = useState('all')
  const [hideAmounts, setHideAmounts] = useState(false)
  const applyFor = (card: CardOffer) => {
    setApplications((current) => (current.some((item) => item.name === card.name) ? current : [...current, { name: card.name, gradient: card.gradient, network: card.network }]))
    setNotice(`Your application for ${card.name} is saved under Action needed. Online submission is coming soon, so please finish it on ${card.bank}’s website.`)
  }
  const [yesterday] = useState(() => new Date(Date.now() - 86400000).toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' }))
  const money = (value: number) => (hideAmounts ? '₹ ••••' : formatMoney(value))
  const cards = cardOffers.filter((card) => category === 'all' || card.categories.includes(category))

  return (
    <section className="loan-payment cards-page" id="credit-cards">
      <div className="loan-hero cards-hero">
        <div className="fd-hero-main">
          <div className="loan-hero-title"><span><CreditCard /></span><div><h2>Credit Cards</h2><p>Compare and apply for the best credit cards for your lifestyle.</p></div></div>
          <ul className="fd-perks">
            <li><Gift /><span><strong>Exclusive offers</strong><small>Get the best deals &amp; rewards</small></span></li>
            <li><Zap /><span><strong>Zero hassle</strong><small>100% online application</small></span></li>
            <li><Target /><span><strong>Personalised picks</strong><small>Cards based on your profile</small></span></li>
          </ul>
        </div>
        <div className="cards-hero-art" aria-hidden="true"><i className="back"><b>HDFC BANK</b></i><i className="front"><b>VISA</b></i></div>
        <div className="cards-featured-banner">
          <div className="cards-banner-art" aria-hidden="true"><i /><u /><u /></div>
          <span className="cards-featured-tag"><Star /> Featured</span>
          <strong>Lifetime Free Credit Cards</strong>
          <p>No joining fees, no annual fees. More savings for you.</p>
          <button type="button" onClick={() => { setCategory('free'); document.getElementById('featured-cards')?.scrollIntoView({ behavior: 'smooth' }) }}>Explore cards <ArrowRight /></button>
        </div>
      </div>

      <div className="cards-categories" role="tablist" aria-label="Card categories">
        {cardCategories.map(({ id, icon: Icon, title, sub, tone }) => (
          <button type="button" role="tab" aria-selected={category === id} className={`cards-category ${tone}${category === id ? ' active' : ''}`} key={id} onClick={() => setCategory(id)}>
            <span className="loan-stat-icon"><Icon /></span><span className="cards-category-text"><strong>{title}</strong><small>{sub}</small></span><ArrowRight />
          </button>
        ))}
      </div>

      <div className="dashboard-card cards-featured" id="featured-cards">
        <div className="cards-featured-head">
          <div className="fd-table-title"><span className="gold-icon"><Star /></span><div><strong>{category === 'all' ? 'Featured Credit Cards' : cardCategories.find((item) => item.id === category)!.title}</strong><small>Handpicked cards with great rewards and benefits.</small></div></div>
          {category !== 'all' && <button type="button" className="cards-view-all" onClick={() => setCategory('all')}>View all cards <ArrowRight /></button>}
        </div>
        {notice && <div className="credit-account-pay-notice" role="status"><CircleHelp /><span>{notice}</span><button type="button" onClick={() => setNotice('')} aria-label="Dismiss message"><X /></button></div>}
        {cards.length ? <div className="cards-grid">{cards.map((card) => (
          <article className="credit-offer" key={card.name}>
            <div className="credit-offer-top">
              <div className="credit-offer-visual" style={{ background: card.gradient }}><small>{card.bank}</small><i className="chip" /><b>{card.network}</b></div>
              <div className="credit-offer-head"><small>{card.bank}</small><strong>{card.name}</strong><div className="credit-offer-tags"><span className="perk">{card.perk}</span>{card.tags.map((tag) => <span key={tag}>{tag}</span>)}</div></div>
            </div>
            <p>{card.blurb}</p>
            {openDetails === card.name && <p className="credit-offer-details">Joining fee, annual fee, reward rates and eligibility are decided by {card.bank} and may change. Check the issuer’s latest terms before applying.</p>}
            <div className="credit-offer-actions">
              <button type="button" className="loan-pay-button" onClick={() => applyFor(card)}>Apply Now <ArrowRight /></button>
              <button type="button" className="credit-offer-link" aria-expanded={openDetails === card.name} onClick={() => setOpenDetails(openDetails === card.name ? null : card.name)}>{openDetails === card.name ? 'Hide Details' : 'View Details'}</button>
            </div>
          </article>
        ))}</div> : <p className="report-empty">No cards in this category yet.</p>}
      </div>

      <div className="cards-bottom">
        <div className="dashboard-card cards-action">
          <div className="cards-section-head"><div className="cards-section-title"><Bell /><strong>Action needed</strong>{applications.length > 0 && <span className="cards-count">{applications.length}</span>}</div></div>
          {applications.length ? <div className="cards-action-list">{applications.map((item) => (
            <div className="cards-action-item" key={item.name}>
              <span className="cards-action-card" style={{ background: item.gradient }} />
              <div><span className="cards-pending-tag">APPLICATION PENDING</span><strong>{item.name}</strong><small>Complete your application to get your card.</small></div>
              <button type="button" onClick={() => setNotice(`Continuing ${item.name} online is coming soon. Please finish the application on the bank’s website.`)}>Continue <ArrowRight /></button>
            </div>
          ))}</div> : <p className="report-empty">Nothing needs your attention right now.</p>}
        </div>
        <div className="dashboard-card cards-spend">
          <div className="cards-section-head">
            <div className="cards-section-title"><BarChart3 /><div><strong>Spend Summary</strong><small>{yesterday}</small></div></div>
            <div className="cards-spend-tools">
              <select value={spendAccount} onChange={(event) => setSpendAccount(event.target.value)} aria-label="Account"><option value="all">All accounts</option><option value="savings">Savings account</option></select>
              <button type="button" onClick={() => setHideAmounts(!hideAmounts)} aria-label={hideAmounts ? 'Show amounts' : 'Hide amounts'}>{hideAmounts ? <EyeOff /> : <Eye />}</button>
            </div>
          </div>
          <div className="cards-spend-grid">
            <div className="money-in"><span><ArrowDownLeft /></span><div><small>Money In</small><strong>{money(40000)}</strong><em>2 Credit transactions</em></div></div>
            <div className="money-out"><span><ArrowUpRight /></span><div><small>Money Out</small><strong>{money(0)}</strong><em>0 Debit transactions</em></div></div>
          </div>
          <p className="cards-spend-note"><Info /> Sample figures for preview. Connect your accounts to see your real spending insights.</p>
        </div>
      </div>
    </section>
  )
}

const isCreditCard = (account: ReportAccount) => /credit\s*card/i.test(account.type)

const dpdTone = (days: number) => (days === 0 ? 'c0' : days <= 30 ? 'c1' : days <= 60 ? 'c2' : days <= 90 ? 'c3' : 'c4')

function ReportInsightSections({ detail, onOpenPredictor }: { detail: ReportDetail; onOpenPredictor: (event: ReactMouseEvent<HTMLAnchorElement>) => void }) {
  const openCards = detail.accounts.filter((account) => isCreditCard(account) && account.status === 'active' && (account.creditLimit ?? 0) > 0)
  const cardLimit = openCards.reduce((sum, account) => sum + (account.creditLimit ?? 0), 0)
  const cardBalance = openCards.reduce((sum, account) => sum + Math.max(0, account.currentBalance ?? 0), 0)
  const utilisation = cardLimit > 0 ? Math.round((cardBalance / cardLimit) * 100) : null

  const asOf = detail.reportDate ? new Date(`${detail.reportDate}T00:00:00`) : new Date()
  const openedDates = detail.accounts
    .map((account) => account.openedOn)
    .filter((value): value is string => Boolean(value))
    .map((value) => new Date(`${value}T00:00:00`))
    .filter((date) => !Number.isNaN(date.getTime()) && date <= asOf)
  const oldest = openedDates.length ? new Date(Math.min(...openedDates.map((date) => date.getTime()))) : null
  const ageMonths = oldest ? (asOf.getFullYear() - oldest.getFullYear()) * 12 + asOf.getMonth() - oldest.getMonth() : null

  const enquiries = detail.summary.enquiriesLast6Months
  const overdue = detail.summary.overdueAccounts

  const months = [...new Set(detail.accounts.flatMap((account) => account.paymentHistory.map((entry) => entry.month)))].sort().slice(-12)
  const dpdRows = detail.accounts
    .map((account, index) => ({ account, index, byMonth: new Map(account.paymentHistory.map((entry) => [entry.month, entry.daysPastDue])) }))
    .filter(({ byMonth }) => months.some((month) => byMonth.has(month)))
  const reported = dpdRows.flatMap(({ byMonth }) => months.map((month) => byMonth.get(month)).filter((value): value is number => value !== null && value !== undefined))
  const late = reported.filter((days) => days > 0).length
  const over30 = reported.filter((days) => days > 30).length
  const onTimeShare = reported.length ? Math.round(((reported.length - late) / reported.length) * 100) : null

  const predictions: [string, string][] = []
  if (overdue > 0) predictions.push(['Clear your overdue accounts', '+25 to +40'])
  if (utilisation !== null && utilisation > 30) predictions.push(['Cut card use below 30%', '+15 to +25'])
  if (enquiries > 0) predictions.push(['No new enquiries for 90 days', '+5 to +10'])
  if (overdue === 0) predictions.push(['Keep paying every EMI on time', 'Protects your score'])
  predictions.push(['Keep your oldest account open', '+5 to +15'])

  return (
    <>
      <section className="dashboard-card sn-card" id="predictor">
        <h3>Score predictor</h3>
        <p className="sn-muted">See how one action could move your score. Indicative estimates based on your report — not a bureau calculation.</p>
        <div className="sn-grid4">
          {predictions.map(([action, impact]) => <div className="sn-stat" key={action}><small>{action}</small><b>{impact}{impact.startsWith('+') ? ' pts' : ''}</b></div>)}
        </div>
        <a className="sn-btn sn-btn-ghost sn-predictor-link" href="#score-predictor" onClick={onOpenPredictor}>Try the full score predictor</a>
      </section>

      <section className="dashboard-card sn-card" id="all-accounts">
        <h3>All accounts</h3>
        {detail.accounts.length ? <div className="sn-table"><table>
          <thead><tr><th scope="col">Lender</th><th scope="col">Type</th><th scope="col">Balance</th><th scope="col">Status</th></tr></thead>
          <tbody>{detail.accounts.map((account, index) => {
            const flag = accountFlag(account)
            return <tr key={accountKey(account, index)}><td>{account.lender}</td><td>{account.type}</td><td>{formatMoney(account.currentBalance)}</td><td><span className={`sn-tag${needsAttention(account) ? ' warn' : ''}`}>{flag.label}</span></td></tr>
          })}</tbody>
        </table></div> : <p className="sn-muted">No accounts were returned by the bureau.</p>}
      </section>

      <section className="sn-grid4 sn-factor-grid">
        <div className="dashboard-card sn-card" id="utilisation">
          <h3>Card utilisation</h3>
          <b className="sn-figure">{utilisation === null ? '—' : `${utilisation}%`}</b>
          {utilisation !== null && <div className="sn-bar"><i style={{ width: `${Math.min(100, utilisation)}%` }} /></div>}
          <p className="sn-muted">{utilisation === null ? 'No open credit card with a reported limit.' : utilisation > 100 ? 'Your card balance is above its limit — paying it down will help most.' : utilisation > 30 ? 'Keep this under 30% for a score boost.' : 'Nice — you are under the 30% guideline.'}</p>
        </div>
        <div className="dashboard-card sn-card" id="enquiries">
          <h3>Credit enquiries</h3>
          <b className="sn-figure">{enquiries} <small>in 6 months</small></b>
          <p className="sn-muted">{enquiries > 0 ? 'Avoid new applications for 90 days.' : 'No recent enquiries — keep it that way.'}</p>
        </div>
        <div className="dashboard-card sn-card" id="age">
          <h3>Credit age</h3>
          <b className="sn-figure">{ageMonths === null ? '—' : `${Math.floor(ageMonths / 12)} yrs ${ageMonths % 12} mo`}</b>
          {ageMonths !== null && <div className="sn-bar"><i style={{ width: `${Math.min(100, Math.round((ageMonths / 120) * 100))}%` }} /></div>}
          <p className="sn-muted">{ageMonths === null ? 'Account opening dates were not reported.' : 'Keep your oldest account open.'}</p>
        </div>
        <div className="dashboard-card sn-card sn-span" id="payments">
          <h3>Payment history by DPD</h3>
          {dpdRows.length && months.length ? <>
            <div className="sn-dsum">
              <div><b>{onTimeShare === null ? '—' : `${onTimeShare}%`}</b><small>paid on time</small></div>
              <div><b>{late}</b><small>late payment{late === 1 ? '' : 's'}</small></div>
              <div><b>{over30}</b><small>payments over 30 DPD</small></div>
            </div>
            <div className="sn-legend"><span><i className="c0" />0 days (on time)</span><span><i className="c1" />1–30</span><span><i className="c2" />31–60</span><span><i className="c3" />61–90</span><span><i className="c4" />90+</span><span><i className="cna" />Not reported</span></div>
            <div className="sn-dpd"><table>
              <thead><tr><th scope="col">Account ({formatMonth(months[0])} to {formatMonth(months[months.length - 1])})</th>{months.map((month) => <th scope="col" key={month}>{formatMonth(month).split(' ')[0]}</th>)}</tr></thead>
              <tbody>{dpdRows.map(({ account, index, byMonth }) => (
                <tr key={accountKey(account, index)}><th scope="row">{account.lender} <small>{account.type}</small></th>{months.map((month) => {
                  const days = byMonth.get(month)
                  return <td key={month}>{days === null || days === undefined
                    ? <span className="sn-dv cna" title="Not reported">–</span>
                    : <span className={`sn-dv ${dpdTone(days)}`} title={`${days} days past due`}>{days}</span>}</td>
                })}</tr>
              ))}</tbody>
            </table></div>
          </> : <p className="sn-muted">Your bureau report did not include month-by-month payment history.</p>}
        </div>
      </section>
    </>
  )
}

function ReportDetailView({ user, requestId, onOpenPredictor }: { user: AuthUser; requestId: string; onOpenPredictor: (event: ReactMouseEvent<HTMLAnchorElement>) => void }) {
  const [detail, setDetail] = useState<ReportDetail | null>(null)
  const [error, setError] = useState('')
  const [accountFilter, setAccountFilter] = useState<AccountFilter>('all')
  const [accountSearch, setAccountSearch] = useState('')
  const [expandedAccount, setExpandedAccount] = useState<string | null>(null)
  const [paySoonAccount, setPaySoonAccount] = useState<string | null>(null)
  const [downloading, setDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState('')

  useEffect(() => {
    let cancelled = false
    fetch(`${apiUrl}/api/reports/${requestId}`, { headers: authHeaders(user) })
      .then(async (response) => {
        const result = await response.json() as ReportDetail & { message?: string }
        if (!response.ok) throw new Error(result.message || 'Unable to load this report.')
        if (!cancelled) {
          setDetail(result)
          setExpandedAccount(result.accounts.length ? accountKey(result.accounts[0], 0) : null)
        }
      })
      .catch((loadError: unknown) => { if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Unable to load this report.') })
    return () => { cancelled = true }
  }, [requestId, user])

  if (error) return <p className="dashboard-notice error">{error}</p>
  if (!detail) return <BrandLoader label="Loading full report…" />

  const { summary, personal } = detail
  const bureauLabel = bureauCatalog.find((item) => item.id === detail.bureau)?.name ?? detail.bureau
  const visibleAccounts = detail.accounts
    .map((account, index) => ({ account, index }))
    .filter(({ account }) => accountFilters.find((item) => item.id === accountFilter)!.matches(account))
    .filter(({ account }) => {
      const query = accountSearch.trim().toLowerCase()
      return !query || account.lender.toLowerCase().includes(query) || (account.accountNumber ?? '').toLowerCase().includes(query) || account.type.toLowerCase().includes(query)
    })

  const downloadPdf = async () => {
    setDownloading(true)
    setDownloadError('')
    try {
      const response = await fetch(`${apiUrl}/api/reports/${requestId}/pdf`, { headers: authHeaders(user) })
      if (!response.ok) {
        const result = await response.json().catch(() => null) as { message?: string } | null
        throw new Error(result?.message || 'Unable to download the PDF.')
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `ScoreNow-${detail.bureau}-report-${detail.reportDate ?? 'latest'}.${blob.type.includes('html') ? 'html' : 'pdf'}`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (downloadFailure) {
      setDownloadError(downloadFailure instanceof Error ? downloadFailure.message : 'Unable to download the PDF.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <section className="report-detail">
      {detail.isDemo && <p className="dashboard-notice info">Demo report with sample data — not a real bureau report.</p>}
      <ReportInsightSections detail={detail} onOpenPredictor={onOpenPredictor} />
      <article className="dashboard-card report-toolbar">
        <div className="report-toolbar-title">
          <span><FileCheck2 /></span>
          <div><strong>{bureauLabel} credit report</strong><small>Generated {formatDate(detail.reportDate)}{personal.name ? ` · ${personal.name}` : ''}</small></div>
        </div>
        <div className="report-toolbar-actions">
          {detail.reportUrl && <a className="button button-outline" href={detail.reportUrl} target="_blank" rel="noreferrer"><ExternalLink /> View online</a>}
          {detail.pdfAvailable && <button type="button" className="button button-primary" disabled={downloading} onClick={() => void downloadPdf()}><Download /> {downloading ? 'Preparing…' : 'Download PDF'}</button>}
        </div>
      </article>
      <p className="dashboard-notice info">The download is the report generated by the bureau when it was fetched.</p>
      {downloadError && <p className="dashboard-notice error" role="alert">{downloadError}</p>}
      <div className="report-summary-strip">
        <div><small>Total accounts</small><strong>{summary.totalAccounts}</strong></div>
        <div><small>Active</small><strong>{summary.activeAccounts}</strong></div>
        <div><small>Closed</small><strong>{summary.closedAccounts}</strong></div>
        <div className={summary.overdueAccounts ? 'is-bad' : ''}><small>Overdue accounts</small><strong>{summary.overdueAccounts}</strong></div>
        <div><small>Outstanding</small><strong>{formatMoney(summary.totalBalance)}</strong></div>
        <div className={summary.totalOverdue ? 'is-bad' : ''}><small>Overdue amount</small><strong>{formatMoney(summary.totalOverdue)}</strong></div>
        <div><small>Enquiries (6 months)</small><strong>{summary.enquiriesLast6Months}</strong></div>
        {(summary.writtenOffAccounts ?? 0) > 0 && <div className="is-bad"><small>Written off / settled</small><strong>{summary.writtenOffAccounts}</strong></div>}
      </div>

      <div className="report-detail-grid">
        <article className="dashboard-card report-personal" id="personal-details">
          <div className="dashboard-card-heading"><strong><UserRound /> Personal Details</strong></div>
          <dl>
            <dt>Name</dt><dd>{personal.name || '—'}</dd>
            <dt>PAN</dt><dd>{personal.pan || '—'}</dd>
            <dt>Date of birth</dt><dd>{formatDate(personal.dateOfBirth)}</dd>
            <dt>Gender</dt><dd>{personal.gender || '—'}</dd>
            <dt>Phone</dt><dd>{personal.phones.join(', ') || '—'}</dd>
            <dt>Email</dt><dd>{personal.emails.join(', ') || '—'}</dd>
            <dt>Address</dt><dd>{personal.addresses[0] || '—'}</dd>
            <dt>Report date</dt><dd>{formatDate(detail.reportDate)}</dd>
          </dl>
        </article>

        <article className="dashboard-card report-enquiries" id="credit-enquiries">
          <div className="dashboard-card-heading"><strong><img className="dash-3d-icon" src="/icons-3d/image-f81d610aca38a64f.png" alt="" /> Credit Enquiries</strong><small>{detail.enquiries.length} total</small></div>
          {detail.enquiries.length ? <ul>{detail.enquiries.map((enquiry, index) => <li key={`${enquiry.lender}-${index}`}><div><strong>{enquiry.lender}</strong><small>{enquiry.purpose || 'Credit enquiry'}{enquiry.amount ? ` · ${formatMoney(enquiry.amount)}` : ''}</small></div><time>{formatDate(enquiry.date)}</time></li>)}</ul> : <p className="report-empty">No enquiries reported.</p>}
        </article>
      </div>

      <article className="dashboard-card report-accounts" id="credit-accounts">
        <div className="dashboard-card-heading">
          <div className="report-accounts-title">
            <strong><WalletCards /> Credit Accounts</strong>
            <small>View and manage all your credit accounts reported by different lenders.</small>
          </div>
          <span className="report-account-total">{detail.accounts.length} accounts</span>
        </div>
        <div className="report-account-toolbar">
          <div className="report-account-filters" role="tablist" aria-label="Filter accounts">{accountFilters.map((filter) => {
            const count = detail.accounts.filter(filter.matches).length
            return <button type="button" role="tab" aria-selected={accountFilter === filter.id} className={accountFilter === filter.id ? 'active' : ''} key={filter.id} onClick={() => setAccountFilter(filter.id)}>{filter.label} <b>{count}</b></button>
          })}</div>
          <label className="report-account-search">
            <Search aria-hidden="true" />
            <span className="sr-only">Search credit accounts</span>
            <input value={accountSearch} onChange={(event) => setAccountSearch(event.target.value)} placeholder="Search by lender or account number…" />
          </label>
          <div className="payment-legend" aria-label="Payment history legend"><span><i className="ontime" /> On time</span><span><i className="late" /> Days late</span><span><i className="unknown" /> Not reported</span></div>
        </div>
        {visibleAccounts.length ? <div className="credit-account-list" id="payment-history">
          {visibleAccounts.map(({ account, index }) => {
            const key = accountKey(account, index)
            const expanded = expandedAccount === key
            const flag = accountFlag(account)
            const alertText = (account.writtenOffAmount ?? 0) > 0
              ? `Lender wrote off ${formatMoney(account.writtenOffAmount)}. Review this item in your report.`
              : (account.settlementAmount ?? 0) > 0
                ? `This account was settled for ${formatMoney(account.settlementAmount)}. Review the details in your report.`
                : (account.overdueAmount ?? 0) > 0
                  ? `${formatMoney(account.overdueAmount)} is reported overdue on this account. Review the payment details in your report.`
                  : ''
            return (
              <article className={`credit-account-card${needsAttention(account) ? ' needs-attention' : ''}`} key={key}>
                <div className="credit-account-summary">
                  <div className="credit-account-lender">
                    <span className={`credit-account-avatar tone-${index % 4}`}>{account.lender.trim().charAt(0).toUpperCase() || '?'}</span>
                    <span><strong>{account.lender}</strong><small>{account.type}</small></span>
                  </div>
                  <div className="credit-account-field account-number-field"><small>Account no.</small><strong>{account.accountNumber ? `•••• ${account.accountNumber.slice(-4)}` : '—'}</strong></div>
                  <div className="credit-account-field"><small>Status</small><span className={`account-chip ${flag.tone}`}>{flag.label}</span></div>
                  <div className="credit-account-field"><small>Outstanding</small><strong>{formatMoney(account.currentBalance)}</strong></div>
                  <div className="credit-account-field overdue-account-field"><small>Overdue</small><strong className={(account.overdueAmount ?? 0) > 0 ? 'is-bad' : 'is-good'}>{formatMoney(account.overdueAmount)}</strong>
                    {(account.overdueAmount ?? 0) > 0 && <button className="credit-account-pay-now" type="button" onClick={() => setPaySoonAccount(paySoonAccount === key ? null : key)}>Pay now <ArrowRight /></button>}
                  </div>
                  <div className="credit-account-field"><small>Last payment</small><strong>{formatDate(account.lastPaymentOn)}</strong></div>
                  <button
                    className="credit-account-toggle"
                    type="button"
                    aria-label={`${expanded ? 'Collapse' : 'Expand'} ${account.lender} account details`}
                    aria-expanded={expanded}
                    onClick={() => setExpandedAccount(expanded ? null : key)}
                  ><ChevronDown /></button>
                </div>
                  {paySoonAccount === key && <div className="credit-account-pay-notice" role="status"><CircleHelp /><span>Online loan payments are coming soon. Please contact the lender directly to make a payment.</span><button type="button" onClick={() => setPaySoonAccount(null)} aria-label="Dismiss payment availability message"><X /></button></div>}
                  {expanded && <div className="credit-account-details">
                  {alertText && <div className="credit-account-alert"><AlertTriangle /><span>{alertText}</span></div>}
                  <dl className="credit-account-extra">
                    <div><dt>Outstanding</dt><dd>{formatMoney(account.currentBalance)}</dd></div>
                    <div><dt>Overdue</dt><dd className={(account.overdueAmount ?? 0) > 0 ? 'is-bad' : 'is-good'}>{formatMoney(account.overdueAmount)}</dd></div>
                    <div><dt>Last payment</dt><dd>{formatDate(account.lastPaymentOn)}</dd></div>
                  </dl>
                  <div className="credit-account-payment-heading"><strong>Payment history</strong><span>Most recent first</span></div>
                  {account.paymentHistory.length ? <div className="credit-account-payment-history" aria-label={`${account.lender} payment history, most recent first`}>
                    {account.paymentHistory.map((entry) => {
                      const late = (entry.daysPastDue ?? 0) > 0
                      const paymentTone = entry.daysPastDue === null ? 'unknown' : late ? 'late' : 'ontime'
                      const paymentText = entry.daysPastDue === null ? 'Not reported' : late ? `${entry.daysPastDue} days late` : 'On time'
                      return <div className="credit-account-payment" key={entry.month} title={`${formatMonth(entry.month)}: ${paymentText}`}><small>{formatMonth(entry.month)}</small><span className={paymentTone}>{late ? entry.daysPastDue : entry.daysPastDue === null ? '—' : <Check />}</span></div>
                    })}
                  </div> : <p className="report-empty credit-account-no-history">No payment history was included for this account.</p>}
                </div>}
              </article>
            )
          })}
        </div> : <p className="report-empty">{detail.accounts.length ? 'No accounts match your filters.' : 'No accounts found in this report.'}</p>}
      </article>
    </section>
  )
}

type DashboardStatus = {
  profile: { id: string; name_as_per_pan: string; date_of_birth: string; city: string | null; state?: string | null; pan_last4?: string | null; kyc_status: string } | null
  reports: BureauReport[]
}

type SupportTicketComment = {
  id: string
  author_type: 'customer' | 'admin'
  author_id: string
  author_name: string
  message: string
  created_at: string
}

type SupportTicket = {
  id: string
  requester_name: string
  requester_mobile: string
  subject: string
  message: string
  status: 'open' | 'in_progress' | 'resolved' | 'closed'
  priority: 'low' | 'normal' | 'high' | 'urgent'
  assigned_to: string | null
  created_by: string
  created_at: string
  updated_at: string
  comments: SupportTicketComment[]
}

type ReportOptions = { price: number; paymentsEnabled: boolean; demoMode: boolean; bureaus: { id: BureauId; name: string; available: boolean }[] }

const bureauCatalog: { id: BureauId; name: string; logo: string }[] = [
  { id: 'cibil', name: 'TransUnion CIBIL', logo: '/logo-cibil.png' },
  { id: 'equifax', name: 'Equifax', logo: '/logo-equifax.svg' },
  { id: 'experian', name: 'Experian', logo: '/logo-experian-new.svg' },
  { id: 'crif', name: 'CRIF', logo: '/logo-crif.png' },
]

const indianStates = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli', 'Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
]

type RazorpayCheckout = { open: () => void; on: (event: 'payment.failed', callback: (response: { error?: { description?: string } }) => void) => void }
type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayCheckout
type RazorpaySuccess = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }

type SimulatedCheckoutState = { bureau?: BureauId; label?: string; orderId: string; amount: number; bureauName: string; prefill: Record<string, string>; done: () => void }

// Stand-in for Razorpay checkout while the website is under Razorpay review; payments auto-approve server-side.
function SimulatedCheckout({ checkout, onApprove, onDismiss }: { checkout: SimulatedCheckoutState; onApprove: () => void; onDismiss: () => void }) {
  const [method, setMethod] = useState<'upi' | 'card' | 'netbanking'>('upi')
  const [stage, setStage] = useState<'select' | 'processing' | 'approved'>('select')

  const pay = () => {
    setStage('processing')
    window.setTimeout(() => {
      setStage('approved')
      window.setTimeout(onApprove, 900)
    }, 1200)
  }

  return (
    <div className="auth-overlay" role="presentation" onClick={stage === 'select' ? onDismiss : undefined}>
      <div className="sim-checkout" role="dialog" aria-modal="true" aria-label="Payment" onClick={(event) => event.stopPropagation()}>
        <header>
          <img src="/scorenow-logo-hd.png" alt="Scorenow" />
          <div><strong>Scorenow</strong><small>{checkout.label ?? `${checkout.bureauName} credit report`}</small></div>
          <b>₹{(checkout.amount / 100).toFixed(2)}</b>
          {stage === 'select' && <button type="button" onClick={onDismiss} aria-label="Close"><X /></button>}
        </header>
        {stage === 'select' && <>
          <p className="sim-contact">{checkout.prefill.contact}{checkout.prefill.email ? ` · ${checkout.prefill.email}` : ''}</p>
          <div className="sim-methods" role="radiogroup" aria-label="Payment method">
            {([['upi', 'UPI', 'Google Pay, PhonePe, Paytm & more'], ['card', 'Card', 'Visa, Mastercard, RuPay'], ['netbanking', 'Netbanking', 'All major banks']] as const).map(([id, label, hint]) => (
              <button type="button" role="radio" aria-checked={method === id} className={method === id ? 'active' : ''} key={id} onClick={() => setMethod(id)}>
                <span><strong>{label}</strong><small>{hint}</small></span>{method === id && <Check />}
              </button>
            ))}
          </div>
          <button type="button" className="button button-primary sim-pay" onClick={pay}>Pay ₹{(checkout.amount / 100).toFixed(2)}</button>
          <p className="sim-note"><ShieldCheck /> Payments are auto-approved while our payment gateway is being activated. You will not be charged.</p>
        </>}
        {stage === 'processing' && <BrandLoader label="Processing payment…" />}
        {stage === 'approved' && <div className="sim-status approved"><span><Check /></span><strong>Payment approved</strong><small>{checkout.label ? 'Activating your plan…' : 'Fetching your report…'}</small></div>}
      </div>
    </div>
  )
}

type PlanOption = { id: string; name: string; months: number; price: number; note: string; featured?: boolean; features: string[] }
type PlanPurchase = { id: string; planName: string; months: number; amount: number; startsAt: string; expiresAt: string; status: 'active' | 'upcoming' | 'expired' }
type SubscriptionState = { plans: PlanOption[]; current: PlanPurchase | null; validUntil: string | null; history: PlanPurchase[] }

const planDate = (value: string) => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

function PlansPanel({ user, onLogout, selectedPlanId }: { user: AuthUser; onLogout: () => void; selectedPlanId?: string }) {
  const [state, setState] = useState<SubscriptionState | null>(null)
  const [busyPlan, setBusyPlan] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const [sim, setSim] = useState<SimulatedCheckoutState | null>(null)

  const load = useCallback(async () => {
    const response = await fetch(`${apiUrl}/api/subscription`, { headers: authHeaders(user) })
    if (response.status === 401) { onLogout(); return }
    if (response.ok) setState(await response.json() as SubscriptionState)
  }, [user, onLogout])

  useEffect(() => { void load().catch(() => undefined) }, [load])

  const verify = async (payment: RazorpaySuccess, planName: string) => {
    const response = await fetch(`${apiUrl}/api/subscription/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders(user) },
      body: JSON.stringify({ orderId: payment.razorpay_order_id, paymentId: payment.razorpay_payment_id, signature: payment.razorpay_signature }),
    })
    const result = await response.json() as SubscriptionState & { message?: string }
    if (!response.ok) throw new Error(result.message || 'Unable to activate your plan.')
    setState(result)
    setNotice({ tone: 'success', text: `${planName} plan is active.` })
  }

  const subscribe = async (plan: PlanOption) => {
    setBusyPlan(plan.id)
    setNotice(null)
    try {
      const response = await fetch(`${apiUrl}/api/subscription/order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders(user) },
        body: JSON.stringify({ planId: plan.id }),
      })
      const order = await response.json() as { message?: string; simulated?: boolean; orderId: string; amount: number; currency: string; keyId: string; planName: string; prefill: Record<string, string> }
      if (response.status === 401) { onLogout(); return }
      if (!response.ok) throw new Error(order.message || 'Unable to start the payment.')
      if (order.simulated) {
        await new Promise<void>((resolve) => setSim({ label: `${order.planName} plan`, orderId: order.orderId, amount: order.amount, bureauName: order.planName, prefill: order.prefill, done: resolve }))
        return
      }
      const Razorpay = await loadRazorpayCheckout()
      if (!Razorpay) throw new Error('Unable to load Razorpay checkout. Check your connection and try again.')
      await new Promise<void>((resolve) => {
        const checkout = new Razorpay({
          key: order.keyId, amount: order.amount, currency: order.currency, order_id: order.orderId,
          name: 'Scorenow', description: `${order.planName} plan`, image: '/scorenow-logo-hd.png', prefill: order.prefill,
          theme: { color: '#08358a' },
          handler: (payment: RazorpaySuccess) => { void verify(payment, plan.name).catch((error) => setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to activate your plan.' })).finally(resolve) },
          modal: { ondismiss: () => resolve() },
        })
        checkout.on('payment.failed', (failure) => setNotice({ tone: 'error', text: failure.error?.description || 'Payment failed. You have not been charged.' }))
        checkout.open()
      })
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to start the payment.' })
    } finally {
      setBusyPlan(null)
    }
  }

  if (!state) return null
  const current = state.current
  const selected = selectedPlanId ? state.plans.find((plan) => plan.id === selectedPlanId) : undefined
  return (
    <section className="dashboard-card plans-panel" id="my-plan">
      <div className="dashboard-card-heading"><strong>Your plan</strong><small><LockKeyhole /> Secure payment by Razorpay</small></div>
      {current
        ? <div className="plan-active"><span className="plan-badge"><Star /> Active</span><h3>{current.planName} plan</h3><p>Valid until <b>{planDate(state.validUntil ?? current.expiresAt)}</b> · started {planDate(current.startsAt)}</p></div>
        : <p className="plan-empty">You do not have an active plan. Choose one below to unlock ongoing score support.</p>}
      {notice && <p className={`dashboard-notice ${notice.tone === 'error' ? 'error' : 'info'}`} role="status">{notice.text}</p>}
      {selected && <div className="plan-selected" role="region" aria-label="Your selected plan">
        <span className="plan-selected-kicker">Your selected plan</span>
        <div className="plan-selected-head"><div><h3>{selected.name}</h3><small>{formatSubscriptionDuration(selected.months)} · {selected.note}</small></div><strong>{formatRupees(selected.price)}</strong></div>
        <ul>{selected.features.map((feature) => <li key={feature}><Check />{feature}</li>)}</ul>
        <p className="plan-selected-note"><ShieldCheck /> {current ? `Your current plan runs until ${planDate(state.validUntil ?? current.expiresAt)}; this plan is queued after it.` : 'Your plan starts as soon as the payment is confirmed.'} No score outcome is guaranteed.</p>
        <button type="button" className="button button-primary" disabled={busyPlan !== null} onClick={() => void subscribe(selected)}>{busyPlan === selected.id ? 'Starting…' : `Pay ${formatRupees(selected.price)} & activate`}</button>
      </div>}
      <div className="plan-options">
        {state.plans.map((plan) => (
          <article className={plan.featured ? 'featured' : ''} key={plan.id}>
            {plan.featured && <span className="plan-popular">Most popular</span>}
            <small>{plan.months === 1 ? '1 month' : `${plan.months} months`}</small>
            <h4>{plan.name}</h4>
            <strong>₹{plan.price}</strong>
            <span>{plan.note}</span>
            <ul>{plan.features.map((feature) => <li key={feature}><Check />{feature}</li>)}</ul>
            <button type="button" className="button button-primary" disabled={busyPlan !== null} onClick={() => void subscribe(plan)}>{busyPlan === plan.id ? 'Starting…' : current ? 'Extend with this plan' : 'Subscribe'}</button>
          </article>
        ))}
      </div>
      {state.history.length > 0 && <div className="plan-history"><strong>Plan history</strong>{state.history.map((item) => <div key={item.id}><span>{item.planName}</span><small>{planDate(item.startsAt)} – {planDate(item.expiresAt)}</small><b className={item.status}>{item.status === 'upcoming' ? 'Queued' : item.status === 'active' ? 'Active' : 'Expired'}</b></div>)}</div>}
      {sim && <SimulatedCheckout
        checkout={sim}
        onDismiss={() => { sim.done(); setSim(null) }}
        onApprove={() => {
          const current = sim
          setSim(null)
          void verify({ razorpay_order_id: current.orderId, razorpay_payment_id: '', razorpay_signature: '' }, current.bureauName)
            .catch((error) => setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to activate your plan.' }))
            .finally(current.done)
        }}
      />}
    </section>
  )
}

function PlanSelection({ user, onLogout, planId, serviceName, business }: { user: AuthUser; onLogout: () => void; planId: string; serviceName: string; business: string }) {
  const content = useSiteContent()
  const businessPrices = effectiveBusinessPrices(content)
  const businessPlans = {
    cmr: { name: 'Business CMR Improvement', duration: 'Six-month programme', audience: 'For businesses fixing their commercial credit report', originalPrice: `${businessPrices.cmr.original} ${businessPrices.cmr.suffix}`, offerPrice: businessPrices.cmr.offer, features: ['12 credit counselling sessions', '6 report reviews during the programme', 'Commercial report analysis', 'Error identification guidance', 'Issue-resolution roadmap', 'Senior credit expert access'] },
    shield: { name: 'Credit Shield 360°', duration: '12-month membership', audience: 'For companies and promoters who want continuous monitoring', originalPrice: `${businessPrices.shield.original} ${businessPrices.shield.suffix}`, offerPrice: businessPrices.shield.offer, features: ['Commercial credit monitoring', 'Monthly CMR tracking and alerts', 'Director and partner credit monitoring', 'Quarterly credit health reviews', 'Dedicated senior credit expert', 'Funding readiness assessment'] },
  } as const
  const service = business in businessPlans ? businessPlans[business as keyof typeof businessPlans] : serviceName ? effectiveServicePlans(content).find((plan) => plan.name === serviceName) : undefined
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [notice, setNotice] = useState('')
  if (planId) return <PlansPanel user={user} onLogout={onLogout} selectedPlanId={planId} />
  if (!service) return null
  const request = async () => {
    setState('sending')
    setNotice('')
    try {
      const response = await fetch(`${apiUrl}/api/product-enquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders(user) },
        body: JSON.stringify({ category: 'service_plan', provider: service.duration, name: business ? service.name : `${service.name} plan` }),
      })
      if (response.status === 401) { onLogout(); return }
      const result = await response.json() as { message?: string }
      if (!response.ok) throw new Error(result.message || 'Unable to send your request.')
      setNotice(result.message || 'Request sent.')
      setState('sent')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Unable to send your request.')
      setState('idle')
    }
  }
  return (
    <section className="dashboard-card plans-panel" id="selected-service">
      <div className="plan-selected" role="region" aria-label="Your selected plan">
        <span className="plan-selected-kicker">Your selected plan</span>
        <div className="plan-selected-head"><div><h3>{service.name}</h3><small>{service.duration} · {service.audience}</small></div><div><del>{service.originalPrice}</del> <strong>{service.offerPrice}</strong>{!business && <small> + GST</small>}</div></div>
        <ul>{service.features.map((feature) => <li key={feature}><Check />{feature}</li>)}</ul>
        <p className="plan-selected-note"><ShieldCheck /> An expert reviews your credit profile, confirms the final scope and price, and shares a payment link before any work starts. No score outcome is guaranteed.</p>
        {notice && <p className={`dashboard-notice ${state === 'sent' ? 'info' : 'error'}`} role="status">{notice}</p>}
        <button type="button" className="button button-primary" disabled={state !== 'idle'} onClick={() => void request()}>{state === 'sending' ? 'Sending…' : state === 'sent' ? 'Request sent' : `Request ${service.name}`}</button>
        {state === 'sent' && <a className="button button-outline" href="/dashboard#help-support">Need help? Contact support</a>}
      </div>
    </section>
  )
}

const loadRazorpayCheckout = () => new Promise<RazorpayConstructor | null>((resolve) => {
  const existing = (window as unknown as { Razorpay?: RazorpayConstructor }).Razorpay
  if (existing) {
    resolve(existing)
    return
  }
  const script = document.createElement('script')
  script.src = 'https://checkout.razorpay.com/v1/checkout.js'
  script.onload = () => resolve((window as unknown as { Razorpay?: RazorpayConstructor }).Razorpay ?? null)
  script.onerror = () => resolve(null)
  document.body.appendChild(script)
})

function ProfileOnboarding({ user, onComplete, onLogout }: { user: AuthUser; onComplete: () => void; onLogout: () => void }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const submitProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    const data = new FormData(event.currentTarget)
    try {
      const response = await fetch(`${apiUrl}/api/profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders(user) },
        body: JSON.stringify(Object.fromEntries(data.entries())),
      })
      const result = await response.json() as { message?: string }
      if (!response.ok) throw new Error(result.message || 'Unable to save your profile.')
      onComplete()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to save your profile.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="dashboard-shell onboarding-shell">
      <aside className="dashboard-sidebar"><Brand href="/dashboard" /><div className="dashboard-support"><span><ShieldCheck /></span><strong>Your details stay protected</strong><p>PAN is stored encrypted and only shared with the credit bureau you choose.</p><button type="button" onClick={onLogout}>Log Out <ArrowRight /></button></div></aside>
      <main className="dashboard-main"><div className="onboarding-wrap"><div className="onboarding-intro"><span className="onboarding-kicker"><Sparkles /> Almost there</span><h1>Complete your credit profile</h1><p>We need these details to fetch your credit report from CIBIL, Equifax, or Experian.</p><div className="onboarding-steps"><span className="active"><b>1</b>Profile details</span><span><b>2</b>Choose bureau &amp; pay</span><span><b>3</b>Credit dashboard</span></div></div><form className="onboarding-form" onSubmit={submitProfile}><div className="onboarding-form-heading"><span><FileCheck2 /></span><div><h2>Verify your identity</h2><p>Use the details exactly as they appear on your PAN card.</p></div></div><div className="onboarding-form-grid"><label><span>Name as per PAN *</span><input name="nameAsPerPan" required minLength={2} placeholder="Enter your full name" autoComplete="name" /></label><label><span>PAN number *</span><input name="pan" required pattern="[A-Za-z]{5}[0-9]{4}[A-Za-z]" placeholder="ABCDE1234F" autoCapitalize="characters" /></label><label><span>Date of birth *</span><input name="dateOfBirth" type="date" required /></label><label><span>Gender *</span><select name="gender" required defaultValue=""><option value="" disabled>Select gender</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></select></label><label className="field-wide"><span>Address *</span><input name="addressLine1" required placeholder="House number and street" autoComplete="street-address" /></label><label><span>City *</span><input name="city" required placeholder="Your city" autoComplete="address-level2" /></label><label><span>State *</span><select name="state" required defaultValue=""><option value="" disabled>Select state</option>{indianStates.map((state) => <option key={state}>{state}</option>)}</select></label><label><span>PIN code *</span><input name="pincode" required inputMode="numeric" pattern="[0-9]{6}" placeholder="6-digit PIN" autoComplete="postal-code" /></label>{!user.email && <label className="field-wide"><span>Email address *</span><input name="email" type="email" required placeholder="you@example.com" autoComplete="email" /></label>}</div><label className="onboarding-consent"><input type="checkbox" required /><span>I agree to let Scorenow share these details with the credit bureau I choose to fetch my credit report.</span></label>{error && <p className="auth-error">{error}</p>}<button className="button button-primary onboarding-submit" type="submit" disabled={saving}>{saving ? 'Saving profile…' : <>Save Profile &amp; Continue <ArrowRight /></>}</button></form></div></main>
    </div>
  )
}

type CreditGuideSlug = 'improve-credit-score' | 'good-credit-score' | 'credit-enquiries'
type CreditGuide = {
  title: string
  description: string
  readTime: string
  icon: typeof TrendingUp
  sections: { title: string; paragraphs: string[]; points?: string[] }[]
}

const creditGuides: Record<CreditGuideSlug, CreditGuide> = {
  'improve-credit-score': {
    title: '5 Ways to Improve Your Credit Score',
    description: 'Build healthy credit habits over time, understand the options available, and choose borrowing only when it fits your needs.',
    readTime: '5 min read',
    icon: TrendingUp,
    sections: [
      {
        title: 'Start with the habits that matter',
        paragraphs: ['Improving a credit profile is usually a gradual process. Focus on accurate reporting and steady repayment habits rather than quick fixes or promises of a particular score.'],
        points: [
          'Pay every loan and card instalment by its due date.',
          'Keep card balances manageable and avoid using all available credit.',
          'Check your report for accounts, balances, or enquiries you do not recognise.',
          'Apply for new credit only when you have a clear need.',
          'Keep well-managed accounts open unless there is a good reason to close them.',
        ],
      },
      {
        title: 'Choose credit carefully',
        paragraphs: ['A new credit product is not required for everyone. Consider the total cost, repayment commitment, and whether the lender reports account activity to the credit bureaus before applying.'],
      },
    ],
  },
  'good-credit-score': {
    title: 'What is a Good Credit Score?',
    description: 'Learn how to read your score in context and why lenders look at more than one number.',
    readTime: '4 min read',
    icon: Gauge,
    sections: [
      {
        title: 'A score is a snapshot, not a guarantee',
        paragraphs: ['Credit bureaus generally show a score on a 300–900 scale, but score bands and lender criteria can differ. A higher score is often viewed positively, but it does not guarantee loan or card approval.'],
        points: [
          'Lenders may also consider income, existing obligations, employment, and their own policies.',
          'Different bureaus can show different scores because their report data or scoring models may vary.',
          'Use the score together with the report details to understand your credit health.',
        ],
      },
      {
        title: 'Look beyond the score',
        paragraphs: ['Review the payment history, balances, account status, and recent enquiries shown on the report. Correct any inaccurate details with the bureau or lender that supplied them.'],
      },
    ],
  },
  'credit-enquiries': {
    title: 'How Credit Enquiries Affect Your Score',
    description: 'Understand what happens when you apply for credit and how to keep track of applications on your report.',
    readTime: '6 min read',
    icon: FileSearch,
    sections: [
      {
        title: 'What is a credit enquiry?',
        paragraphs: ['When a lender checks your credit report as part of a credit application, that check may appear as an enquiry. The exact score impact depends on bureau methods and lender context. Checking your own report is different from applying for new credit.'],
      },
      {
        title: 'Manage applications thoughtfully',
        paragraphs: ['Several applications in a short period can signal increased borrowing activity. Before applying, compare the product terms and check whether you meet the provider’s stated criteria.'],
        points: [
          'Avoid submitting multiple applications just to compare offers.',
          'Ask a lender whether an initial eligibility check is a soft enquiry or a full credit application.',
          'Review enquiry entries and contact the lender or bureau if you see one you do not recognise.',
          'Keep records of applications and consent you provide.',
        ],
      },
    ],
  },
}

const guideProductOptions = [
  {
    icon: CreditCard,
    title: 'FD-backed secured card',
    description: 'Some providers offer a credit card secured against a fixed deposit. The deposit may be held as collateral while the card is active.',
    checks: 'Ask about the deposit lock-in, fees, interest, bureau reporting, and what happens if a payment is missed.',
    message: 'Hello Scorenow, I would like to ask about FD-backed secured credit card options.',
  },
  {
    icon: WalletCards,
    title: 'Existing or standard credit card',
    description: 'If you already have a card, regular on-time payments and sensible balances may help build a positive repayment record.',
    checks: 'Compare annual charges and repayment terms. Avoid applying for a card solely to chase a score increase.',
    message: 'Hello Scorenow, I would like guidance on choosing and managing a credit card responsibly.',
  },
]

function HelpCenterPage() {
  const topics = [
    { title: 'Raise a support ticket', text: 'Sign in and tell us about your issue. Track replies in your dashboard.', href: '/dashboard?ticket=general#help-support' },
    { title: 'Report or dispute an error', text: 'Found a wrong entry on your credit report? Raise it with our team.', href: '/dashboard?ticket=report#help-support' },
    { title: 'Billing & payments', text: 'Questions about a payment, invoice or plan activation.', href: '/dashboard?ticket=billing#help-support' },
    { title: 'Refunds & cancellation', text: 'Read the policy, or raise a refund request.', href: '/refund-policy' },
    { title: 'Complaints', text: 'Escalate through our grievance redressal process.', href: '/grievance' },
    { title: 'Security & privacy', text: 'How we protect your data and what you can do.', href: '/security' },
  ]
  return (
    <div className="site-shell legal-page">
      <header className="site-header">
        <div className="nav-wrap">
          <Brand href="/" />
          <a className="guide-back-link" href="/"><ArrowLeft /> Back to home</a>
        </div>
      </header>
      <main className="legal-main">
        <div className="legal-wrap">
          <article className="legal-article">
            <header className="legal-title">
              <p className="section-kicker">Help center</p>
              <h1>How can we help you?</h1>
              <p>Find quick answers, or reach our team. We are available Mon–Sat, 10 AM – 7 PM.</p>
            </header>
            <section className="legal-section" id="topics"><h2>Get help</h2><div className="help-topics">{topics.map((topic) => <a className="help-topic" href={topic.href} key={topic.title}><strong>{topic.title}</strong><span>{topic.text}</span></a>)}</div></section>
            <section className="legal-section" id="faq"><h2>Frequently asked questions</h2><div className="home-faq-list">{helpFaqs.map((faq) => <details key={faq.question}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}</div></section>
            <section className="legal-section" id="contact-us"><h2>Still need help?</h2><ul><li>Call <a href={company.phoneHref}>{company.phone}</a> or message us on <a href="https://wa.me/919114141011" target="_blank" rel="noreferrer">WhatsApp</a>.</li><li>Email <a href={`mailto:${company.email}`}>{company.email}</a>.</li><li>See all options on our <a href="/contact">Contact page</a>.</li></ul></section>
          </article>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}

function AdvertisePage() {
  const subject = encodeURIComponent('Advertise with Scorenow')
  const body = encodeURIComponent('Hello Scorenow,\n\nCompany / brand:\nWebsite:\nWhat would you like to promote:\nPreferred budget and timeline:\nContact name and number:\n')
  return (
    <div className="site-shell legal-page">
      <header className="site-header">
        <div className="nav-wrap">
          <Brand href="/" />
          <a className="guide-back-link" href="/"><ArrowLeft /> Back to home</a>
        </div>
      </header>
      <main className="legal-main">
        <div className="legal-wrap">
          <article className="legal-article">
            <header className="legal-title">
              <p className="section-kicker">Advertise</p>
              <h1>Advertise with Scorenow</h1>
              <p>Reach people who are actively working on their credit health, from first-time borrowers to businesses planning their next loan.</p>
            </header>
            <section className="legal-section" id="why"><h2>Why advertise with us</h2><ul><li>An audience that is interested in credit scores, loans and cards.</li><li>Relevant placements next to guides, reports and tools, with clear sponsored labelling.</li><li>Responsible, transparent advertising only. We do not promote misleading credit claims.</li></ul></section>
            <section className="legal-section" id="formats"><h2>Ways to work with us</h2><ul><li><strong>Sponsored content:</strong> guides and articles for your products.</li><li><strong>Website placements:</strong> banners and featured listings.</li><li><strong>Partnerships:</strong> co-branded offers and campaigns for lenders, card issuers and financial services.</li></ul></section>
            <section className="legal-section" id="guidelines"><h2>Advertising guidelines</h2><ul><li>All advertising must be lawful and clearly identify the advertiser.</li><li>No guaranteed approvals or guaranteed score outcomes.</li><li>We may decline or remove any advertisement at our discretion.</li></ul></section>
            <section className="legal-section" id="enquire"><h2>Send an enquiry</h2><p>Tell us about your brand and goals and our team will get back to you.</p><p><a className="button button-primary" href={`mailto:${company.email}?subject=${subject}&body=${body}`}>Email our team</a></p><p>Prefer to talk? Call <a href={company.phoneHref}>{company.phone}</a> (Mon–Sat, 10 AM – 7 PM) or visit our <a href="/contact">Contact page</a>. Looking to sell Scorenow in your city instead? <a href="/partner/apply">Become a partner</a>.</p></section>
          </article>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}

function SecurityPage() {
  return (
    <div className="site-shell legal-page">
      <header className="site-header">
        <div className="nav-wrap">
          <Brand href="/" />
          <a className="guide-back-link" href="/"><ArrowLeft /> Back to home</a>
        </div>
      </header>
      <main className="legal-main">
        <div className="legal-wrap">
          <article className="legal-article">
            <header className="legal-title">
              <p className="section-kicker">Security</p>
              <h1>How we keep your data safe</h1>
              <p>Your credit and identity information is sensitive. This page explains the safeguards we use and how you can help protect your account.</p>
            </header>
            <section className="legal-section" id="data-protection"><h2>Data protection</h2><ul><li>Data is encrypted in transit between your device and our servers.</li><li>Your PAN is encrypted at rest.</li><li>PAN details are shared only with the credit bureau you choose to fetch your report.</li><li>Internal review notes are kept separate from what partners can see.</li></ul></section>
            <section className="legal-section" id="access-control"><h2>Access control</h2><ul><li>Only authorised staff can access customer data, on a need-to-know basis.</li><li>Staff and partner portals use role-based access and sign-in checks.</li><li>Administrative actions are recorded in audit logs.</li></ul></section>
            <section className="legal-section" id="payments"><h2>Payments</h2><p>Payments are processed by Razorpay. We do not store your card, UPI or net-banking credentials.</p></section>
            <section className="legal-section" id="your-account"><h2>Protecting your account</h2><ul><li>Sign in only with your own mobile number and never share your OTP with anyone, including people claiming to be from Scorenow.</li><li>Sign out on shared devices.</li><li>We will never ask for your OTP, card PIN or password over a call or message.</li></ul></section>
            <section className="legal-section" id="report-security"><h2>Report a security concern</h2><p>If you notice suspicious activity or believe you have found a vulnerability, email <a href={`mailto:${company.email}?subject=Security%20concern`}>{company.email}</a> or <a href="/dashboard?ticket=grievance#help-support">raise a ticket</a> after signing in. In case of a personal data breach, we will notify you and the authorities as required by law.</p><p>See also our <a href="/privacy">Privacy policy</a> and <a href="/grievance">Grievance redressal</a>.</p></section>
            <footer className="legal-contact">
              <strong>{company.legalName}</strong>
              <span>Email: <a href={`mailto:${company.email}`}>{company.email}</a> · Phone: <a href={company.phoneHref}>{company.phone}</a></span>
            </footer>
          </article>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}

function InfoPage({ kind }: { kind: 'about' | 'contact' }) {
  const isAbout = kind === 'about'
  return (
    <div className="site-shell legal-page">
      <header className="site-header">
        <div className="nav-wrap">
          <Brand href="/" />
          <a className="guide-back-link" href="/"><ArrowLeft /> Back to home</a>
        </div>
      </header>
      <main className="legal-main">
        <div className="legal-wrap">
          <nav className="legal-tabs" aria-label="Company">
            <a href="/about" className={isAbout ? 'active' : ''} aria-current={isAbout ? 'page' : undefined}>About us</a>
            <a href="/contact" className={!isAbout ? 'active' : ''} aria-current={!isAbout ? 'page' : undefined}>Contact us</a>
          </nav>
          <article className="legal-article">
            {isAbout ? <>
              <header className="legal-title">
                <p className="section-kicker">About Scorenow</p>
                <h1>Credit guidance that stays clear and practical.</h1>
                <p>Scorenow helps individuals and businesses understand credit reports, spot what needs attention and take informed steps toward a healthier credit profile.</p>
              </header>
              <section className="legal-section" id="who-we-are"><h2>Who we are</h2><p>Scorenow is a brand of <strong>{company.legalName}</strong>, a company registered in Odisha, India (CIN {company.cin}). Our correspondence office is in Bhubaneswar and our registered office is in Sonepur, Odisha. We are a customer-first credit guidance team that serves individuals and businesses across India.</p></section>
              <section className="legal-section" id="mission"><h2>Our mission</h2><p>Credit shapes access to home loans, vehicle loans, credit cards and business finance, yet most people never see what is on their report. Our mission is to make credit reports easy to understand and to give every customer practical, honest steps to improve them.</p></section>
              <section className="legal-section" id="what-we-do"><h2>What we do</h2><ul><li><strong>Credit report review:</strong> check your report from CIBIL, Experian, Equifax and CRIF High Mark and understand every account, enquiry and repayment entry.</li><li><strong>Dispute fixing:</strong> find errors and outdated entries and guide you through getting them corrected.</li><li><strong>Score improvement:</strong> a personal action plan covering repayments, credit utilisation and credit age, with progress checkpoints.</li><li><strong>Expert consultation:</strong> one-to-one answers and next-step recommendations from our team.</li><li><strong>Loan and card readiness:</strong> check your eligibility for credit cards, loans and fixed deposits, with requests handled by our team.</li><li><strong>Business credit (CMR):</strong> commercial credit report analysis and correction, and Credit Shield 360° monitoring for companies and promoters.</li></ul></section>
              <section className="legal-section" id="how-it-works"><h2>How it works</h2><ol><li><strong>Sign up</strong> with your mobile number and complete your profile.</li><li><strong>Check your score and report</strong> from the bureau you choose.</li><li><strong>Pick a plan or service</strong> that fits your goal, and pay securely online.</li><li><strong>Work with our team</strong> through your dashboard: raise requests, chat with an expert and track every ticket until it is resolved.</li></ol></section>
              <section className="legal-section" id="where-you-find-us"><h2>Where you can use Scorenow</h2><ul><li>The website at scorenow.in for individuals and <a href="/business">businesses</a>.</li><li>Our Android and iOS apps are coming soon, with the same dashboard, Build Score with live chat and request tracking.</li><li>Our partner network, where local partners help customers in their own city.</li></ul></section>
              <section className="legal-section" id="values"><h2>What we stand for</h2><ul><li><strong>Transparency:</strong> clear plans, prices and what is included, before you pay.</li><li><strong>Honesty:</strong> credit outcomes depend on your report and financial behaviour, so we never promise instant or guaranteed score changes.</li><li><strong>Privacy:</strong> PAN details are stored encrypted and shared only with the credit bureau you choose. See our <a href="/privacy">Privacy policy</a> and <a href="/security">Security</a> page.</li><li><strong>Accountability:</strong> every request becomes a ticket you can follow, and complaints go through our <a href="/grievance">Grievance redressal</a> process.</li></ul></section>
              <section className="legal-section" id="support"><h2>Support when you need it</h2><p>Our team is available Mon–Sat, 10 AM – 7 PM on <a href={company.phoneHref}>{company.phone}</a>, on <a href="https://wa.me/919114141011">WhatsApp</a> and at <a href={`mailto:${company.email}`}>{company.email}</a>. Signed-in customers can raise a ticket from <a href="/dashboard#help-support">Help &amp; support</a> and read the <a href="/#faq">FAQs</a>.</p></section>
              <section className="legal-section" id="partner"><h2>Work with us</h2><p>Want to grow with Scorenow in your city? <a href="/partner/apply">Become a partner</a> and bring credit guidance closer to your community, or <a href="/contact">talk to our team</a>.</p></section>
              <section className="legal-section" id="legal"><h2>Company and legal</h2><ul><li>Company: {company.legalName}</li><li>CIN: {company.cin}</li><li>Registered office: {company.registeredOffice}</li><li>Correspondence address: {company.correspondenceAddress}</li><li>Read our <a href="/terms">Terms</a>, <a href="/refund-policy">Cancellation &amp; refund policy</a> and <a href="/disclaimer">Disclaimer</a>.</li></ul><p>Scorenow provides guidance and support services. Credit scores and reports are issued by the credit bureaus, and decisions to lend are made by lenders.</p></section>
            </> : <>
              <header className="legal-title">
                <p className="section-kicker">Contact</p>
                <h1>Contact us</h1>
                <p>Reach our team for help with your report, plans or payments. We are available Mon–Sat, 10 AM – 7 PM.</p>
              </header>
              <section className="legal-section"><h2>Talk to us</h2><ul>
                <li>Call: <a href={company.phoneHref}>{company.phone}</a></li>
                <li>WhatsApp: <a href="https://wa.me/919114141011" target="_blank" rel="noreferrer">{company.phone}</a></li>
                <li>Email: <a href={`mailto:${company.email}`}>{company.email}</a></li>
                <li>Already a customer? Open a ticket from <a href="/dashboard#help-support">Help &amp; support</a> in your dashboard.</li>
              </ul></section>
              <section className="legal-section"><h2>Correspondence address</h2><p>{company.legalName}, {company.correspondenceAddress}</p></section>
              <section className="legal-section"><h2>Registered office</h2><p>{company.registeredOffice}</p><p>CIN: {company.cin}</p></section>
              <section className="legal-section"><h2>Complaints</h2><p>To report an issue, use our <a href="/grievance">Grievance redressal</a> page.</p></section>
            </>}
          </article>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}

function LegalPage({ document: legal }: { document: LegalDocument }) {
  return (
    <div className="site-shell legal-page">
      <header className="site-header">
        <div className="nav-wrap">
          <Brand href="/" />
          <a className="guide-back-link" href="/"><ArrowLeft /> Back to home</a>
        </div>
      </header>
      <main className="legal-main">
        <div className="legal-wrap">
          <nav className="legal-tabs" aria-label="Legal documents">
            {Object.values(legalDocuments).map((item) => (
              <a key={item.slug} href={item.path} aria-current={item.slug === legal.slug ? 'page' : undefined} className={item.slug === legal.slug ? 'active' : ''}>{item.title}</a>
            ))}
          </nav>
          <article className="legal-article">
            <header className="legal-title">
              <p className="section-kicker">Legal</p>
              <h1>{legal.title}</h1>
              <p>{legal.summary}</p>
              <small>Last updated: {LEGAL_LAST_UPDATED}</small>
            </header>
            <nav className="legal-toc" aria-label="On this page">
              <strong>On this page</strong>
              <ol>{legal.sections.map((section) => <li key={section.id}><a href={`#${section.id}`}>{section.heading.replace(/^\d+\.\s*/, '')}</a></li>)}</ol>
            </nav>
            {legal.sections.map((section) => (
              <section key={section.id} id={section.id} className="legal-section">
                <h2>{section.heading}</h2>
                {section.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                {section.bullets && <ul>{section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>}
              </section>
            ))}
            {(legal.slug === 'refund-policy' || legal.slug === 'grievance') && <aside className="legal-ticket-cta">
              <div>
                <strong>{legal.slug === 'refund-policy' ? 'Need a refund or want to cancel?' : 'Want to raise a complaint?'}</strong>
                <span>Sign in and raise a ticket. Our team replies in your dashboard, where you can track it.</span>
              </div>
              <a className="button button-primary" href={`/dashboard?ticket=${legal.slug === 'refund-policy' ? 'refund' : 'grievance'}#help-support`}>Raise a ticket</a>
            </aside>}
            <footer className="legal-contact">
              <strong>{company.legalName}</strong>
              <span>CIN: {company.cin}</span>
              <span>Registered office: {company.registeredOffice}</span>
              <span>Email: <a href={`mailto:${company.email}`}>{company.email}</a> · Phone: <a href={company.phoneHref}>{company.phone}</a></span>
            </footer>
          </article>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}

function CreditGuidePage({ slug }: { slug: string }) {
  const guideSlug = Object.keys(creditGuides).find((key) => key === slug) as CreditGuideSlug | undefined
  const guide = guideSlug ? creditGuides[guideSlug] : undefined
  if (!guide) {
    return (
      <main className="guide-not-found">
        <Brand href="/" />
        <h1>Guide not found</h1>
        <p>That credit guide may have moved. You can return to your dashboard to browse the available guides.</p>
        <a className="button button-primary" href="/dashboard#credit-learning">Back to credit guides <ArrowRight /></a>
      </main>
    )
  }

  const GuideIcon = guide.icon
  const otherGuides = (Object.entries(creditGuides) as [CreditGuideSlug, CreditGuide][])
    .filter(([otherSlug]) => otherSlug !== guideSlug)

  return (
    <div className="site-shell credit-guide-page">
      <header className="site-header">
        <div className="nav-wrap">
          <Brand href="/" />
          <a className="guide-back-link" href="/dashboard#credit-learning"><ArrowLeft /> Back to dashboard</a>
        </div>
      </header>
      <main className="credit-guide-main">
        <div className="credit-guide-wrap">
          <a className="guide-breadcrumb" href="/dashboard#credit-learning">Credit workspace <ArrowRight /> Guides</a>
          <article className="credit-guide-article">
            <header className="credit-guide-title">
              <span className="credit-guide-title-icon"><GuideIcon /></span>
              <span className="credit-guide-read-time"><Clock3 /> {guide.readTime}</span>
              <h1>{guide.title}</h1>
              <p>{guide.description}</p>
            </header>

            {guide.sections.map((section) => (
              <section className="credit-guide-section" key={section.title}>
                <h2>{section.title}</h2>
                {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                {section.points && <ul>{section.points.map((point) => <li key={point}><Check /> <span>{point}</span></li>)}</ul>}
              </section>
            ))}

            {guideSlug === 'improve-credit-score' && (
              <section className="guide-options">
                <div className="guide-options-heading">
                  <span><CreditCard /></span>
                  <div><h2>Credit options to explore</h2><p>These are general examples, not specific product offers or a recommendation to borrow.</p></div>
                </div>
                <div className="guide-option-grid">
                  {guideProductOptions.map((option) => {
                    const OptionIcon = option.icon
                    return (
                      <article className="guide-option-card" key={option.title}>
                        <span className="guide-option-icon"><OptionIcon /></span>
                        <h3>{option.title}</h3>
                        <p>{option.description}</p>
                        <small>{option.checks}</small>
                        <a href={`https://wa.me/919114141011?text=${encodeURIComponent(option.message)}`} target="_blank" rel="noreferrer">
                          Ask about this option <ArrowRight />
                        </a>
                      </article>
                    )
                  })}
                </div>
                <p className="guide-disclaimer"><ShieldCheck /> A fixed deposit by itself does not build a credit history. An FD-backed card may report repayment activity, but terms and bureau reporting vary by provider. No product can guarantee a score increase.</p>
              </section>
            )}

            <aside className="guide-help-callout">
              <span><MessageCircle /></span>
              <div><strong>Need help understanding your report?</strong><p>Ask our team about your report or general credit options.</p></div>
              <a href={`https://wa.me/919114141011?text=${encodeURIComponent(`Hello Scorenow, I have a question about: ${guide.title}`)}`} target="_blank" rel="noreferrer">Talk to our team <ArrowRight /></a>
            </aside>
          </article>

          <section className="related-guides">
            <div className="related-guides-heading"><h2>Explore more guides</h2><a href="/dashboard#credit-learning">All guides <ArrowRight /></a></div>
            <div className="related-guide-grid">
              {otherGuides.map(([otherSlug, otherGuide]) => {
                const OtherIcon = otherGuide.icon
                return <a className="related-guide-card" href={`/guides/${otherSlug}`} key={otherSlug}><span><OtherIcon /></span><strong>{otherGuide.title}</strong><small>{otherGuide.readTime} <ArrowRight /></small></a>
              })}
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}

// PAN names arrive in capitals; show them as "Satyam Kumar" and never fall back to the placeholder account name.
const placeholderAccountNames = new Set(['scorenow user', 'score now user'])
const toNameCase = (value: string) => value.trim().toLowerCase().replace(/(^|[\s.'-])\p{L}/gu, (match) => match.toUpperCase())
const customerDisplayName = (verifiedName: string | null | undefined, accountName: string) => {
  if (verifiedName?.trim() && !placeholderAccountNames.has(verifiedName.trim().toLowerCase())) return toNameCase(verifiedName)
  if (accountName.trim() && !placeholderAccountNames.has(accountName.trim().toLowerCase())) return accountName.trim()
  return 'there'
}

function DashboardUserChip({ user, displayName, onProfile, onLogout }: { user: AuthUser; displayName: string; onProfile: (event: ReactMouseEvent<HTMLAnchorElement>) => void; onLogout: () => void }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const onDocClick = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [open])

  const firstName = displayName.trim().split(/\s+/)[0] || 'Account'
  return (
    <div className="sn-chip-menu" ref={containerRef}>
      <button className="sn-chip" type="button" onClick={() => setOpen((current) => !current)} aria-expanded={open} aria-haspopup="menu" aria-label={`Account menu for ${displayName}`}>{firstName.toUpperCase()}</button>
      {open && <div className="auth-user-dropdown" role="menu">
        <strong>{displayName}</strong>
        <small>{user.mobile ? `+91 ${user.mobile}` : user.email}</small>
        <a role="menuitem" href="#settings" onClick={(event) => { setOpen(false); onProfile(event) }}>My profile</a>
        <button type="button" role="menuitem" onClick={() => { setOpen(false); onLogout() }}>Log Out</button>
      </div>}
    </div>
  )
}

function DashboardPage({ user, onLogout }: { user: AuthUser; onLogout: () => void }) {
  const [status, setStatus] = useState<DashboardStatus | null>(null)
  const [options, setOptions] = useState<ReportOptions | null>(null)
  const [providerDiagnostics, setProviderDiagnostics] = useState<Partial<Record<BureauId, ProviderDiagnostics>>>({})
  const [loading, setLoading] = useState(true)
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([])
  const [supportLoading, setSupportLoading] = useState(true)
  const [supportRefresh, setSupportRefresh] = useState(0)
  const [supportSubmitting, setSupportSubmitting] = useState(false)
  const [supportReplying, setSupportReplying] = useState<string | null>(null)
  const [supportError, setSupportError] = useState('')
  const [supportNotice, setSupportNotice] = useState('')
  const [supportCategory, setSupportCategory] = useState(() => {
    const requested = new URLSearchParams(window.location.search).get('ticket') || ''
    return supportCategories.some((cat) => cat.id === requested) ? requested : 'general'
  })
  const [expandedFaqs, setExpandedFaqs] = useState<Set<number>>(new Set())
  const [showFaqs, setShowFaqs] = useState(false)
  const [busyBureau, setBusyBureau] = useState<BureauId | null>(null)
  const [downloadingReport, setDownloadingReport] = useState(false)
  const [downloadReportError, setDownloadReportError] = useState('')
  const [selectedBureau, setSelectedBureau] = useState<BureauId | null>(null)
  type DashboardPage = 'overview' | 'predictor' | 'loans' | 'fd' | 'cards' | 'payments' | 'plans' | 'health' | 'settings'
  const standalonePages: Record<string, DashboardPage> = { '#score-predictor': 'predictor', '#loan-payment': 'loans', '#fixed-deposits': 'fd', '#credit-cards': 'cards', '#payments-invoices': 'payments', '#plans-services': 'plans', '#health-assessment': 'health', '#settings': 'settings' }
  const initialHash = standalonePages[window.location.hash] ? window.location.hash : '#dashboard-overview'
  const [activeNav, setActiveNav] = useState(initialHash)
  const planParam = new URLSearchParams(window.location.search).get('plan') ?? ''
  const serviceParam = new URLSearchParams(window.location.search).get('service') ?? ''
  const businessParam = new URLSearchParams(window.location.search).get('business') ?? ''
  const [page, setPage] = useState<DashboardPage>(standalonePages[initialHash] ?? 'overview')
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (localStorage.getItem('scorenow-dashboard-theme') === 'dark' ? 'dark' : 'light'))
  const toggleTheme = () => setTheme((current) => {
    const next = current === 'dark' ? 'light' : 'dark'
    localStorage.setItem('scorenow-dashboard-theme', next)
    return next
  })
  const openNav = (event: ReactMouseEvent<HTMLAnchorElement>, href: string) => {
    setMobileMoreOpen(false)
    setActiveNav(href)
    const standalone = standalonePages[href]
    if (standalone) {
      event.preventDefault()
      window.history.replaceState(null, '', href)
      setPage(standalone)
      window.scrollTo({ top: 0 })
    } else if (page !== 'overview' && href.startsWith('#')) {
      event.preventDefault()
      window.history.replaceState(null, '', href)
      setPage('overview')
      // Report sections mount after the report detail loads, so retry briefly until the target exists.
      let attempts = 0
      const scrollWhenReady = () => {
        const target = document.getElementById(href.slice(1))
        if (target) target.scrollIntoView()
        else if (attempts++ < 100) window.setTimeout(scrollWhenReady, 100)
      }
      window.setTimeout(scrollWhenReady, 0)
    } else if (href.startsWith('#')) {
      setPage('overview')
    }
  }
  const [notice, setNotice] = useState<{ tone: 'info' | 'success' | 'error'; text: string } | null>(null)
  const [simCheckout, setSimCheckout] = useState<SimulatedCheckoutState | null>(null)
  const displayName = customerDisplayName(status?.profile?.name_as_per_pan, user.full_name)
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const loadStatus = async () => {
    setLoading(true)
    try {
      const [statusResponse, optionsResponse] = await Promise.all([
        fetch(`${apiUrl}/api/dashboard`, { headers: authHeaders(user) }),
        fetch(`${apiUrl}/api/reports/options`),
      ])
      if (statusResponse.status === 401) {
        onLogout()
        return
      }
      if (!statusResponse.ok) throw new Error('Unable to load dashboard')
      setStatus(await statusResponse.json() as DashboardStatus)
      if (optionsResponse.ok) setOptions(await optionsResponse.json() as ReportOptions)
    } catch {
      setStatus({ profile: null, reports: [] })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadStatus() }, [user.id])

  useEffect(() => {
    let cancelled = false
    fetch(`${apiUrl}/api/support/tickets`, { headers: authHeaders(user) })
      .then(async (response) => {
        const result = await response.json() as { tickets?: SupportTicket[]; message?: string }
        if (!response.ok) throw new Error(result.message || 'Unable to load your support tickets.')
        if (!cancelled) setSupportTickets(result.tickets || [])
      })
      .catch((error: unknown) => {
        if (!cancelled) setSupportError(error instanceof Error ? error.message : 'Unable to load your support tickets.')
      })
      .finally(() => { if (!cancelled) setSupportLoading(false) })
    return () => { cancelled = true }
  }, [user, supportRefresh])

  const submitSupportTicket = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formElement = event.currentTarget
    setSupportSubmitting(true)
    setSupportError('')
    setSupportNotice('')
    const form = new FormData(formElement)
    try {
      const response = await fetch(`${apiUrl}/api/support/tickets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders(user) },
        body: JSON.stringify({
          ...Object.fromEntries(form.entries()),
          subject: `[${supportCategories.find((cat) => cat.id === supportCategory)?.label || 'General'}] ${String(form.get('subject') || '')}`.slice(0, 180),
        }),
      })
      const result = await response.json() as { message?: string }
      if (!response.ok) throw new Error(result.message || 'Unable to submit your support ticket.')
      formElement.reset()
      setSupportNotice(result.message || 'Your support ticket was sent to our team.')
      setSupportLoading(true)
      setSupportRefresh((refresh) => refresh + 1)
    } catch (error) {
      setSupportError(error instanceof Error ? error.message : 'Unable to submit your support ticket.')
    } finally {
      setSupportSubmitting(false)
    }
  }

  const replyToSupportTicket = async (event: FormEvent<HTMLFormElement>, ticketId: string) => {
    event.preventDefault()
    const formElement = event.currentTarget
    const message = String(new FormData(formElement).get('message') || '').trim()
    setSupportReplying(ticketId)
    setSupportError('')
    try {
      const response = await fetch(`${apiUrl}/api/support/tickets/${ticketId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders(user) },
        body: JSON.stringify({ message }),
      })
      const result = await response.json() as { message?: string }
      if (!response.ok) throw new Error(result.message || 'Unable to send your reply.')
      formElement.reset()
      setSupportLoading(true)
      setSupportRefresh((refresh) => refresh + 1)
    } catch (error) {
      setSupportError(error instanceof Error ? error.message : 'Unable to send your reply.')
    } finally {
      setSupportReplying(null)
    }
  }

  if (loading) return <BrandLoader label="Loading your credit workspace…" />
  if (!status?.profile) return <ProfileOnboarding user={user} onComplete={() => void loadStatus()} onLogout={onLogout} />

  const reportFor = (bureau: BureauId) => status.reports.find((report) => report.bureau === bureau)
  const bureauName = (bureau: BureauId) => bureauCatalog.find((item) => item.id === bureau)?.name ?? bureau
  const completedReports = status.reports.filter((report) => report.status === 'completed')
  const activeBureau = selectedBureau && reportFor(selectedBureau)?.status === 'completed' ? selectedBureau : completedReports[0]?.bureau ?? null
  const activeReport = activeBureau ? reportFor(activeBureau) : undefined
  const price = options?.price ?? DEFAULT_REPORT_PRICE
  const downloadActiveReport = async () => {
    if (!activeReport || downloadingReport) return
    setDownloadingReport(true)
    setDownloadReportError('')
    try {
      const response = await fetch(`${apiUrl}/api/reports/${activeReport.request_id}/pdf`, { headers: authHeaders(user) })
      if (!response.ok) {
        const result = await response.json().catch(() => null) as { message?: string } | null
        throw new Error(result?.message || 'Unable to download your report.')
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `ScoreNow-${activeReport.bureau}-report-${activeReport.report_date ?? 'latest'}.${blob.type.includes('html') ? 'html' : 'pdf'}`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      setDownloadReportError(error instanceof Error ? error.message : 'Unable to download your report.')
    } finally {
      setDownloadingReport(false)
    }
  }
  // Report-only sections fall back to the bureau purchase section until a report exists.
  const reportLink = (target: string) => (activeReport ? target : '#credit-reports')
  const navItems: { label: string; href: string; sub?: boolean; icon?: string }[] = [
    { label: 'Credit score', href: '#dashboard-overview', icon: '/icons-3d/image-953d8caf7b33e789.png' },
    { label: 'Score predictor', href: reportLink('#predictor') },
    { label: 'Download report', href: reportLink('#my-report'), icon: '/icons-3d/image-595dc8b28b982a37.png' },
    { label: 'Report insights', href: reportLink('#all-accounts') },
    { label: 'All accounts', href: reportLink('#all-accounts'), sub: true },
    { label: 'Credit card utilisation', href: reportLink('#utilisation'), sub: true },
    { label: 'Credit enquiries', href: reportLink('#enquiries'), sub: true },
    { label: 'Payment history', href: reportLink('#payments'), sub: true },
    { label: 'Credit age', href: reportLink('#age'), sub: true },
    { label: 'Personal details', href: reportLink('#personal-details'), icon: '/icons-3d/image-323f6902b5183bba.png' },
    { label: 'Offers', href: '#credit-cards', icon: '/icons-3d/image-1d4a9bf1ec71ab79.png' },
    { label: 'My plan', href: '#my-plan' },
    { label: 'Improve score', href: '#credit-learning', icon: '/icons-3d/image-8fb4f1c790ba8c5a.png' },
    { label: 'Loan payment', href: '#loan-payment' },
    { label: 'Fixed deposits', href: '#fixed-deposits' },
    { label: 'Payments & invoices', href: '#payments-invoices' },
    { label: 'Plans & services', href: '#plans-services' },
    { label: 'Health assessment', href: '#health-assessment' },
    { label: 'My profile', href: '#settings' },
    { label: 'FAQs', href: '#help-support', icon: '/icons-3d/image-7e7a446b84557e61.png' },
    { label: 'Contact us', href: '#help-support' },
  ]
  const mobileNavItems = [
    { label: 'Home', href: '#dashboard-overview', icon: '/icons-3d/image-953d8caf7b33e789.png' },
    { label: 'Reports', href: '#credit-reports', icon: '/icons-3d/image-595dc8b28b982a37.png' },
    { label: 'Offers', href: '#credit-cards', icon: '/icons-3d/image-1d4a9bf1ec71ab79.png' },
    { label: 'Help', href: '#help-support', icon: '/icons-3d/image-7e7a446b84557e61.png' },
  ]

  const applyReportResult = (result: DashboardStatus, bureau: BureauId) => {
    setStatus(result)
    const report = result.reports.find((item) => item.bureau === bureau)
    if (report?.status === 'completed') {
      setSelectedBureau(bureau)
      setNotice({ tone: 'success', text: `Your ${bureauName(bureau)} report is ready.` })
    } else {
      setNotice({ tone: 'error', text: `${report?.failure_reason || 'We could not fetch the report.'} Use Retry — you won't be charged again.` })
    }
  }

  const verifyPayment = async (bureau: BureauId, payment: RazorpaySuccess) => {
    setNotice({ tone: 'info', text: `Payment received. Fetching your ${bureauName(bureau)} report…` })
    try {
      const response = await fetch(`${apiUrl}/api/reports/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders(user) },
        body: JSON.stringify({ orderId: payment.razorpay_order_id, paymentId: payment.razorpay_payment_id, signature: payment.razorpay_signature }),
      })
      const result = await response.json() as DashboardStatus & { message?: string; providerDiagnostics?: ProviderDiagnostics | null }
      if (!response.ok) throw new Error(result.message || 'Payment verification failed.')
      if (result.providerDiagnostics) {
        setProviderDiagnostics((previous) => ({ ...previous, [bureau]: result.providerDiagnostics! }))
      }
      applyReportResult(result, bureau)
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Payment verification failed.' })
    }
  }

  const recordPaymentFailure = async (orderId: string, failureMessage: string) => {
    try {
      const response = await fetch(`${apiUrl}/api/reports/fail`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders(user) },
        body: JSON.stringify({ orderId }),
      })
      const result = await response.json() as { message?: string }
      if (response.status === 401) {
        onLogout()
        throw new Error('Your session expired before the failed payment could be recorded.')
      }
      if (!response.ok) throw new Error(result.message || 'Unable to record the failed payment.')
    } catch (error) {
      console.error('Payment failure history update failed', error)
      setNotice({
        tone: 'error',
        text: `${failureMessage} We could not update the payment history. Please refresh or contact support.`,
      })
    }
  }

  const buyReport = async (bureau: BureauId) => {
    setBusyBureau(bureau)
    setNotice(null)
    try {
      const response = await fetch(`${apiUrl}/api/reports/order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders(user) },
        body: JSON.stringify({ bureau }),
      })
      const order = await response.json() as { message?: string; simulated?: boolean; orderId: string; amount: number; currency: string; keyId: string; bureauName: string; prefill: Record<string, string> }
      if (response.status === 401) {
        onLogout()
        return
      }
      if (!response.ok) throw new Error(order.message || 'Unable to start the payment.')
      if (order.simulated) {
        await new Promise<void>((resolve) => setSimCheckout({ bureau, orderId: order.orderId, amount: order.amount, bureauName: order.bureauName, prefill: order.prefill, done: resolve }))
        return
      }
      const Razorpay = await loadRazorpayCheckout()
      if (!Razorpay) throw new Error('Unable to load Razorpay checkout. Check your connection and try again.')

      await new Promise<void>((resolve) => {
        const checkout = new Razorpay({
          key: order.keyId,
          amount: order.amount,
          currency: order.currency,
          order_id: order.orderId,
          name: 'Scorenow',
          description: `${order.bureauName} credit report`,
          image: '/scorenow-logo-hd.png',
          prefill: order.prefill,
          theme: { color: '#08358a' },
          handler: (payment: RazorpaySuccess) => { void verifyPayment(bureau, payment).finally(resolve) },
          modal: { ondismiss: () => resolve() },
        })
        checkout.on('payment.failed', (failure) => {
          const message = failure.error?.description || 'Payment failed. You have not been charged.'
          setNotice({ tone: 'error', text: message })
          void recordPaymentFailure(order.orderId, message)
        })
        checkout.open()
      })
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to start the payment.' })
    } finally {
      setBusyBureau(null)
    }
  }

  const retryReport = async (report: BureauReport) => {
    setBusyBureau(report.bureau)
    setNotice({ tone: 'info', text: `Fetching your ${bureauName(report.bureau)} report…` })
    try {
      const response = await fetch(`${apiUrl}/api/reports/${report.request_id}/retry`, { method: 'POST', headers: authHeaders(user) })
      const result = await response.json() as DashboardStatus & { message?: string; providerDiagnostics?: ProviderDiagnostics | null }
      if (!response.ok) throw new Error(result.message || 'Unable to fetch the report.')
      if (result.providerDiagnostics) {
        setProviderDiagnostics((previous) => ({ ...previous, [report.bureau]: result.providerDiagnostics! }))
      }
      applyReportResult(result, report.bureau)
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to fetch the report.' })
    } finally {
      setBusyBureau(null)
    }
  }

  const scoreProgress = activeReport?.credit_score === null || activeReport?.credit_score === undefined
    ? 0
    : Math.max(0, Math.min(1, (activeReport.credit_score - 300) / 600))
  const gaugePoint = (progress: number) => {
    const angle = Math.PI * (1 - progress)
    return { x: 150 + 120 * Math.cos(angle), y: 150 - 120 * Math.sin(angle) }
  }
  const gaugeArc = (from: number, to: number) => {
    const start = gaugePoint(from)
    const end = gaugePoint(to)
    return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A 120 120 0 0 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`
  }
  const gaugeMarker = gaugePoint(scoreProgress)

  const reportInsights: { tone: 'good' | 'warn' | 'info'; text: string }[] = []
  if (activeReport) {
    const { overdue_accounts: overdue, active_accounts: active, total_accounts: total, enquiries_last_6_months: enquiries, credit_score: score } = activeReport
    if (overdue) reportInsights.push({ tone: 'warn', text: `${overdue} of your ${active ?? total ?? 'reported'} accounts ${overdue === 1 ? 'is' : 'are'} overdue. Clearing ${overdue === 1 ? 'it' : 'them'} first is the fastest way to lift your score.` })
    else if (total) reportInsights.push({ tone: 'good', text: 'No overdue accounts on your report. Keep paying on time to stay on track.' })
    if (enquiries !== null && enquiries !== undefined) reportInsights.push(enquiries >= 3
      ? { tone: 'warn', text: `${enquiries} recent enquiries can hurt your score. Avoid new credit applications for a few months.` }
      : { tone: 'good', text: enquiries === 0 ? 'No recent enquiries, which is good for your score.' : `Only ${enquiries} recent enquir${enquiries === 1 ? 'y' : 'ies'}, which is within a healthy range.` })
    if (active && total && total - active > active) reportInsights.push({ tone: 'info', text: `${total - active} of your ${total} accounts are closed. Older closed accounts still add to your credit history.` })
    if (score !== null && score !== undefined && score < 750) reportInsights.push({ tone: 'info', text: `A score of 750+ unlocks better loan and card offers. You are ${750 - score} points away.` })
  }

  return (
    <div className="dashboard-shell sn-shell" data-theme={theme}>
      <a className="dashboard-skip-link" href="#dashboard-main">Skip to dashboard content</a>
      <header className="sn-header">
        <a className="sn-logo-box" href="#dashboard-overview" onClick={(event) => openNav(event, '#dashboard-overview')}><img src="/scorenow-logo-hd.png" alt="Scorenow – Improve your credit score" /></a>
        <div className="sn-user">
          <button className="sn-theme" type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>Theme</button>
          <DashboardUserChip user={user} displayName={displayName} onProfile={(event) => openNav(event, '#settings')} onLogout={onLogout} />
        </div>
      </header>

      <div className="sn-wrap">
        {mobileMoreOpen && <button className="sn-nav-backdrop" type="button" aria-label="Close all sections menu" onClick={() => setMobileMoreOpen(false)} />}
        <nav id="mobile-dashboard-sections" className={`sn-nav${mobileMoreOpen ? ' is-open' : ''}`} aria-label="Dashboard">
          {navItems.map(({ label, href, sub, icon }) => (
            <a key={label} href={href} className={`${sub ? 'sub' : ''}${activeNav === href && !sub ? ' active' : ''}`} aria-current={activeNav === href ? 'page' : undefined} onClick={(event) => openNav(event, href)}>{icon && <img className="sn-nav-icon" src={icon} alt="" aria-hidden="true" />}{label}</a>
          ))}
        </nav>

        <main className="sn-main" id="dashboard-main">
          {page === 'predictor' ? <div className="dashboard-score-predictor"><CreditScoreEstimator onGetReportReview={(event) => openNav(event, '#health-assessment')} /></div> : page === 'loans' ? <LoanPaymentPage user={user} report={activeReport} onGetReport={() => setPage('overview')} /> : page === 'fd' ? <FixedDepositsPage /> : page === 'cards' ? <CreditCardsPage /> : page === 'payments' ? <section className="dashboard-card" id="payments-invoices">
            <div className="dashboard-card-heading"><strong>Payments and invoices</strong><small>Your past orders and receipts</small></div>
            <CustomerPaymentsPanel token={user.token} onBrowsePlans={() => { setActiveNav('#plans-services'); window.history.replaceState(null, '', '#plans-services'); setPage('plans'); window.scrollTo({ top: 0 }) }} />
          </section> : page === 'plans' ? <>{(planParam || serviceParam || businessParam) && <PlanSelection user={user} onLogout={onLogout} planId={planParam} serviceName={serviceParam} business={businessParam} />}<PlansServicesPage /></> : page === 'health' ? <section className="dashboard-card" id="health-assessment">
            <div className="dashboard-card-heading"><strong>Request a health assessment</strong><small>Our team reviews every request</small></div>
            <HealthAssessmentForm user={{ id: user.id, fullName: user.full_name, mobile: user.mobile, email: user.email ?? undefined }} token={user.token} />
          </section> : page === 'settings' ? <article className="dashboard-card account-card" id="settings">
            <div className="dashboard-card-heading"><strong><Settings /> Settings</strong></div>
            <ul className="settings-list">
              <li><span><Smartphone /></span><div><strong>Sign-in method</strong><small>{user.mobile ? `Mobile OTP · +91 ${user.mobile}` : user.email ? `Email · ${user.email}` : 'Scorenow account'}</small></div></li>
              <li><span><FileCheck2 /></span><div><strong>Update profile details</strong><small>To correct your PAN, name, or date of birth, contact our support team so the change can be verified.</small></div><a href="mailto:info@scorenow.in?subject=Profile%20update%20request">Request <ArrowRight /></a></li>
              <li><span><img className="dash-3d-icon" src="/icons-3d/image-323f6902b5183bba.png" alt="" /></span><div><strong>Data &amp; privacy</strong><small>Your details are shared only with the credit bureau you choose when fetching a report.</small></div></li>
            </ul>
            <div className="settings-privacy" id="privacy-notifications">
              <h3>Notifications, consent and privacy</h3>
              <p className="settings-privacy-note">Control your data and alerts</p>
              <CustomerPrivacyPanel token={user.token} onAccountDeleted={onLogout} />
            </div>
            <button type="button" className="button button-outline account-logout" onClick={onLogout}>Log out <ArrowRight /></button>
          </article> : <>
          {!activeReport && <div className="dashboard-welcome">
            <div><span className="dashboard-kicker">YOUR CREDIT WORKSPACE</span><h1>{greeting}, {displayName}! <span>👋</span></h1><p>{completedReports.length ? 'Your credit picture, with Scorenow here to help you understand what comes next.' : 'Start with a report. We’ll help you understand it and guide you through what to do next.'}</p></div>
          </div>}

          {notice && <p className={`dashboard-notice ${notice.tone}`} role="status">{notice.text}</p>}

          {!activeReport && <SharedUpdatesCard token={user.token} />}

          <section className="dashboard-grid dashboard-overview-grid" id="dashboard-overview">
            {activeReport
              ? <article className="dashboard-card sc-card">
                  <div className="sc-tabs" role="tablist" aria-label="Choose a credit bureau">
                    {dashboardBureauOrder.map((bureau) => {
                      const report = reportFor(bureau)
                      const completed = report?.status === 'completed'
                      return <button key={bureau} type="button" role="tab" aria-selected={bureau === activeBureau} aria-disabled={!completed} disabled={!completed} title={completed ? bureauTabLabel(bureau) : 'Get this bureau report below'} className={bureau === activeBureau ? 'active' : ''} onClick={() => setSelectedBureau(bureau)}>{bureauTabLabel(bureau)}</button>
                    })}
                  </div>
                  <div className="sc-head">
                    <h2 className="sr-only">Your Credit Score</h2>
                    <strong className="sc-greeting">{greeting}, {displayName}! Your credit score as of {formatDate(activeReport.report_date)}{activeReport.is_demo ? ' · Sample' : ''}</strong>
                    <span className="sc-date">{bureauTabLabel(activeReport.bureau)} report</span>
                  </div>
                  <div className="sc-body">
                    <div className="sc-gauge-container">
                      <div className="sc-gauge" role="img" aria-label={`Credit score ${activeReport.credit_score ?? 'unavailable'} out of 900`}>
                        <svg viewBox="0 0 300 175" aria-hidden="true">
                          <defs>
                            <linearGradient id={`dashboard-score-gradient-${activeReport.request_id}`} x1="0" x2="1">
                              <stop offset="0" stopColor="#ef4444" />
                              <stop offset=".5" stopColor="#f59e0b" />
                              <stop offset="1" stopColor="#22c55e" />
                            </linearGradient>
                          </defs>
                          <path d={gaugeArc(0, 1)} className="sc-gauge-base" />
                          <path d={gaugeArc(0, 1)} className="sc-gauge-progress" pathLength={100} strokeDasharray={`${scoreProgress * 100} 100`} stroke={`url(#dashboard-score-gradient-${activeReport.request_id})`} />
                          {activeReport.credit_score !== null && <circle cx={gaugeMarker.x} cy={gaugeMarker.y} r="9" className="sc-gauge-dot" />}
                        </svg>
                        <div className="sc-gauge-value">
                          <strong>{activeReport.credit_score ?? '—'}</strong>
                          {activeReport.credit_score
                            ? <span className={`sc-band sc-band-${scoreBandInfo(activeReport.credit_score).tone}`}>{scoreBand(activeReport.credit_score)}</span>
                            : <span className="sc-band sc-band-neutral">No score</span>}
                        </div>
                      </div>
                      <div className="sc-gauge-ends"><span>300</span><span>900</span></div>
                    </div>
                    <div className="sc-copy">
                      <strong>{activeReport.overdue_accounts
                        ? `${activeReport.overdue_accounts} account${activeReport.overdue_accounts === 1 ? '' : 's'} need attention`
                        : activeReport.score_band?.toLowerCase().includes('needs attention')
                          ? 'Your score needs attention'
                          : 'Your credit score is ready'}</strong>
                      <p>{activeReport.overdue_accounts
                        ? 'Review your account details and payment history to see what may need action.'
                        : `Explore your ${bureauName(activeReport.bureau)} report and account details.`}</p>
                      <div className="sc-copy-actions">
                        <button className="sc-download" type="button" onClick={() => void downloadActiveReport()} disabled={downloadingReport}>
                          <Download /> {downloadingReport ? 'Preparing report…' : 'Download report'}
                        </button>
                        <a className="sc-link" href="#predictor" onClick={(event) => openNav(event, '#predictor')}>Score predictor <ArrowRight /></a>
                      </div>
                      <a className="sc-report-link" href="#my-report">Understand my report</a>
                      {downloadReportError && <p className="dashboard-notice error score-download-error" role="alert">{downloadReportError}</p>}
                    </div>
                  </div>
                </article>
              : <article className="dashboard-card empty-report-card">
                  <div className="empty-dashboard-state"><FileSearch /><strong>Your credit picture starts here</strong><span>Choose a bureau to securely request your report. We'll help you understand the information and decide what to focus on.</span></div>
                </article>}
          </section>

          <section className="dashboard-card bureau-comparison" id="bureau-comparison">
            <div className="dashboard-card-heading">
              <strong><BarChart3 /> Compare your credit report across 4 bureaus</strong>
            </div>
            <div className="bureau-comparison-banner">All your bureau reports, side by side</div>
            <div className="bureau-comparison-scroll">
              <table>
                <thead><tr><th scope="col"><span>Bureau</span><small>Last refresh date</small></th>{dashboardBureauOrder.map((bureau) => {
                  const report = reportFor(bureau)
                  return <th scope="col" key={bureau}><span>{bureauTabLabel(bureau)}</span><small>{report?.status === 'completed' ? formatDate(report.report_date) : '—'}</small></th>
                })}</tr></thead>
                <tbody>
                  <tr><th scope="row">Latest score</th>{dashboardBureauOrder.map((bureau) => {
                    const report = reportFor(bureau)
                    return <td key={bureau}>{report?.status === 'completed' ? <button type="button" onClick={() => { setSelectedBureau(bureau); document.getElementById('dashboard-overview')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}>{report.credit_score ?? '—'}</button> : <span>{report?.status === 'processing' ? 'Updating…' : '—'}</span>}</td>
                  })}</tr>
                  <tr><th scope="row">Accounts</th>{dashboardBureauOrder.map((bureau) => {
                    const report = reportFor(bureau)
                    return <td key={bureau}>{report?.status === 'completed' ? report.total_accounts ?? '—' : '—'}</td>
                  })}</tr>
                  <tr><th scope="row">Report status</th>{dashboardBureauOrder.map((bureau) => {
                    const report = reportFor(bureau)
                    return <td key={bureau}><span className={`comparison-status ${report?.status === 'completed' ? 'ready' : report?.status === 'processing' ? 'pending' : report?.status === 'failed' ? 'failed' : ''}`}>{report?.status === 'completed' ? 'Ready' : report?.status === 'processing' ? 'Processing' : report?.status === 'failed' ? 'Unavailable' : 'Not requested'}</span></td>
                  })}</tr>
                </tbody>
              </table>
            </div>
            <a className="bureau-comparison-link" href="#credit-reports">Manage credit reports <ArrowRight /></a>
          </section>

          <section className="sn-pro" aria-label="Scorenow Pro">
            <div className="sn-pro-label">Scorenow<br />Pro</div>
            <div>
              <h3>Monitor your credit like a pro</h3>
              <ul><li>Download detailed credit report</li><li>Get latest score every day</li></ul>
            </div>
            <div className="sn-pro-go">
              <a className="sn-btn sn-btn-purple" href="#my-plan">Unlock Pro</a>
              <small>See plans and pricing</small>
            </div>
          </section>

          {activeReport && <div id="my-report" className="dashboard-report-anchor"><ReportDetailView key={activeReport.request_id} user={user} requestId={activeReport.request_id} onOpenPredictor={(event) => openNav(event, '#score-predictor')} /></div>}

          {activeReport && <section className="dashboard-card quick-overview" id="score-insights" aria-label="Credit report highlights">
            <div className="dashboard-card-heading"><strong>Quick Overview</strong></div>
            <div className="quick-overview-grid">
              <div><span className="dashboard-metric-icon blue"><WalletCards /></span><strong>{activeReport.active_accounts ?? '—'}</strong><small>Active Accounts</small></div>
              <div><span className={`dashboard-metric-icon ${activeReport.overdue_accounts ? 'red' : 'green'}`}><AlertTriangle /></span><strong>{activeReport.overdue_accounts ?? '—'}</strong><small>Overdue Accounts</small></div>
              <div><span className="dashboard-metric-icon blue"><Search /></span><strong>{activeReport.enquiries_last_6_months ?? '—'}</strong><small>Recent Enquiries</small></div>
              <div><span className="dashboard-metric-icon gold"><BadgeIndianRupee /></span><strong>{activeReport.total_outstanding === null ? '—' : formatMoney(Number(activeReport.total_outstanding))}</strong><small>Outstanding</small></div>
            </div>
            {reportInsights.length > 0 && <div className="qo-insights">
              <strong><Lightbulb /> Key insights</strong>
              <ul>
                {reportInsights.slice(0, 3).map(({ tone, text }) => (
                  <li key={text} className={`qo-${tone}`}>{tone === 'warn' ? <AlertTriangle /> : tone === 'good' ? <Check /> : <Info />}<span>{text}</span></li>
                ))}
              </ul>
            </div>}
          </section>}

          <PlansPanel user={user} onLogout={onLogout} />

          <section className="dashboard-card bureau-section" id="credit-reports">
            <div className="dashboard-card-heading"><strong><img className="dash-3d-icon" src="/icons-3d/image-d2cf65475ec75a74.png" alt="" />Your Credit Reports</strong><small><LockKeyhole /> ₹{price} per report · secure payment by Razorpay</small></div>
            <div className="bureau-grid">
              {bureauCatalog.map((bureau) => {
                const report = reportFor(bureau.id)
                const diagnostics = providerDiagnostics[bureau.id]
                const available = options?.bureaus.find((item) => item.id === bureau.id)?.available ?? false
                const busy = busyBureau === bureau.id
                const canBuy = available && Boolean(options?.paymentsEnabled) && !busyBureau && report?.status !== 'processing'
                return (
                  <article className={`bureau-card${activeBureau === bureau.id ? ' selected' : ''}`} key={bureau.id}>
                    <div className="bureau-card-heading">
                      <img src={bureau.logo} alt="" />
                      <strong>{bureau.name}</strong>
                      {activeBureau === bureau.id && <span className="bureau-selected-tag"><Check /> Selected</span>}
                    </div>
                    {report?.status === 'completed' ? <span className="bureau-status ready"><Check /> Report ready · {formatDate(report.report_date)}</span>
                      : report?.status === 'processing' ? <span className="bureau-status pending"><Clock3 /> Fetching report…</span>
                        : report?.status === 'failed' ? <span className="bureau-status failed"><AlertTriangle /> Report unavailable · retry at no extra charge</span>
                          : <span className="bureau-status">{available ? 'Not fetched yet' : 'Coming soon'}</span>}
                    <div className="bureau-actions">
                      {report?.status === 'completed' && <button type="button" className="button button-outline" onClick={() => { setSelectedBureau(bureau.id); document.getElementById('dashboard-overview')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}>View score</button>}
                      {report?.status === 'failed'
                        ? <button type="button" className="button button-primary" disabled={Boolean(busyBureau)} onClick={() => void retryReport(report)}>{busy ? 'Fetching…' : <>Retry free <RotateCcw /></>}</button>
                        : <button type="button" className="button button-primary" disabled={!canBuy} onClick={() => void buyReport(bureau.id)}>{busy ? 'Processing…' : report?.status === 'completed' ? `Refresh · ₹${price}` : `Get report · ₹${price}`}</button>}
                    </div>
                    {diagnostics && <details className="bureau-diagnostics">
                      <summary>View API request and response</summary>
                      <p>Provider token is excluded. The request shows your report details.</p>
                      <strong>Request sent</strong>
                      <pre>{JSON.stringify(diagnostics.request, null, 2)}</pre>
                      <strong>Provider response</strong>
                      <pre>{JSON.stringify(diagnostics.response, null, 2)}</pre>
                    </details>}
                  </article>
                )
              })}
            </div>
            {options && !options.paymentsEnabled && <p className="bureau-note">Online payments are being set up. Please check back shortly.</p>}
          </section>


          <section className="dashboard-card learning-card" id="credit-learning">
            <div className="learning-heading">
              <div>
                <h2><img className="dash-3d-icon" src="/icons-3d/image-8fb4f1c790ba8c5a.png" alt="" /> Improve your credit</h2>
                <p>Explore quick guides to understand your credit better and take control of your financial future.</p>
              </div>
              <span className="learning-count">3 quick guides</span>
            </div>
            <div className="learning-guides">
              <article className="learning-guide blue">
                <div className="learning-guide-top"><span className="learning-guide-icon"><TrendingUp /></span><span className="learning-guide-time">5 min</span></div>
                <h3>5 Ways to Improve Your Credit Score</h3>
                <p>Simple tips to build a stronger credit profile.</p>
                <a href="/guides/improve-credit-score">Read guide <ArrowRight /></a>
                <TrendingUp className="learning-guide-art" aria-hidden="true" />
              </article>
              <article className="learning-guide green">
                <div className="learning-guide-top"><span className="learning-guide-icon"><Gauge /></span><span className="learning-guide-time">4 min</span></div>
                <h3>What is a Good Credit Score?</h3>
                <p>Understand score ranges and what they mean.</p>
                <a href="/guides/good-credit-score">Read guide <ArrowRight /></a>
                <Gauge className="learning-guide-art" aria-hidden="true" />
              </article>
              <article className="learning-guide amber">
                <div className="learning-guide-top"><span className="learning-guide-icon"><FileSearch /></span><span className="learning-guide-time">6 min</span></div>
                <h3>How Credit Enquiries Affect Your Score</h3>
                <p>Learn how to manage credit applications.</p>
                <a href="/guides/credit-enquiries">Read guide <ArrowRight /></a>
                <FileSearch className="learning-guide-art" aria-hidden="true" />
              </article>
            </div>
          </section>


          <section className="dashboard-card help-card" id="help-support">
            <div className="dashboard-card-heading"><strong><img className="dash-3d-icon" src="/icons-3d/image-b62083721987aca5.png" alt="" /> Help &amp; support</strong><small>Mon–Sat · 10 AM – 7 PM</small></div>
            
            
            <div className="help-tabs-section">
              <button className="help-tab-toggle" onClick={() => setShowFaqs(!showFaqs)} type="button">
                <Lightbulb size={16} />
                <span>Quick answers & FAQs</span>
                <ChevronDown className={showFaqs ? 'rotated' : ''} size={16} />
              </button>
              
              {showFaqs && (
                <div className="help-faqs-container">
                  <div className="faq-categories-filter">
                    <p className="faq-filter-label">Filter by category:</p>
                    <div className="faq-category-buttons">
                      {supportCategories.map((cat) => {
                        const IconComponent = cat.icon
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            className={`faq-category-btn ${supportCategory === cat.id ? 'active' : ''}`}
                            onClick={() => setSupportCategory(cat.id)}
                            style={{ ['--category-color' as string]: cat.color }}
                          >
                            <IconComponent size={14} />
                            {cat.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                  
                  <div className="faq-list">
                    {helpFaqs
                      .filter((faq) => faq.category === supportCategory)
                      .map((faq, index) => {
                        const isExpanded = expandedFaqs.has(index)
                        return (
                          <div key={index} className={`faq-item ${isExpanded ? 'expanded' : ''}`}>
                            <button
                              type="button"
                              className="faq-question"
                              onClick={() => {
                                const newSet = new Set(expandedFaqs)
                                if (isExpanded) newSet.delete(index)
                                else newSet.add(index)
                                setExpandedFaqs(newSet)
                              }}
                            >
                              <span className="faq-icon">?</span>
                              <span className="faq-text">{faq.question}</span>
                              <ChevronDown className="faq-chevron" size={16} />
                            </button>
                            {isExpanded && (
                              <div className="faq-answer">
                                <p>{faq.answer}</p>
                                {faq.relatedLinks.length > 0 && (
                                  <div className="faq-links">
                                    <small>Related:</small>
                                    <div className="faq-link-buttons">
                                      {faq.relatedLinks.map((link) => (
                                        <a href={faqLinkTarget(link)} key={link} className="faq-link-btn">{link} <ArrowRight size={12} /></a>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )
                      })}
                  </div>
                </div>
              )}
            </div>
            
            <form className="customer-ticket-form" onSubmit={(event) => void submitSupportTicket(event)}>
              <h3>Send a message to our support team</h3>
              <label className="form-group">
                <span className="label-text">Issue category</span>
                <select name="category" value={supportCategory} onChange={(e) => setSupportCategory(e.target.value)} className="category-select">
                  {supportCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>{cat.label}</option>
                  ))}
                </select>
              </label>
              <label className="form-group">
                <span className="label-text">What do you need help with?</span>
                <input name="subject" minLength={3} maxLength={180} placeholder="Briefly describe your issue" required />
              </label>
              <label className="form-group">
                <span className="label-text">Message</span>
                <textarea name="message" rows={4} minLength={3} maxLength={4000} placeholder="Include details that will help us resolve this for you." required />
              </label>
              {supportError && <p className="dashboard-notice error" role="alert">{supportError}</p>}
              {supportNotice && <p className="dashboard-notice info" role="status">{supportNotice}</p>}
              <button type="submit" className="button button-primary" disabled={supportSubmitting}>{supportSubmitting ? <><Spinner size={16} /> Sending…</> : <>Submit support ticket <ArrowRight /></>}</button>
            </form>
            <div className="customer-ticket-section">
              <div className="customer-ticket-heading"><h3>Your support tickets</h3><button type="button" className="button button-outline" onClick={() => { setSupportLoading(true); setSupportRefresh((refresh) => refresh + 1) }} disabled={supportLoading}><Spinner size={16} active={supportLoading} /> Refresh</button></div>
              {supportLoading && <BrandLoader label="Loading your tickets…" />}
              {!supportLoading && supportTickets.length === 0 && <p className="customer-ticket-empty">Your submitted support requests will appear here.</p>}
              <div className="customer-ticket-list">
                {supportTickets.map((ticket) => <article className="customer-ticket" key={ticket.id}>
                  <div className="customer-ticket-top"><div><strong>{ticket.subject}</strong><span className={`admin-status ${ticket.status === 'resolved' || ticket.status === 'closed' ? 'completed' : 'pending'}`}>{ticket.status.replace('_', ' ')}</span></div><time>{formatAdminTimestamp(ticket.updated_at)}</time></div>
                  <p className="customer-ticket-original">{ticket.message}</p>
                  {ticket.comments.length > 0 && <div className="customer-ticket-comments" aria-label="Ticket conversation">
                    {ticket.comments.map((comment) => <div className={`customer-ticket-comment ${comment.author_type}`} key={comment.id}><div><strong>{comment.author_type === 'admin' ? 'Scorenow support' : 'You'}</strong><time>{formatAdminTimestamp(comment.created_at)}</time></div><p>{comment.message}</p></div>)}
                  </div>}
                  {ticket.status !== 'closed' && <form className="customer-ticket-reply" onSubmit={(event) => void replyToSupportTicket(event, ticket.id)}>
                    <label className="sr-only" htmlFor={`customer-ticket-reply-${ticket.id}`}>Reply to {ticket.subject}</label>
                    <input id={`customer-ticket-reply-${ticket.id}`} name="message" maxLength={4000} placeholder="Add a reply…" required />
                    <button className="button button-outline" type="submit" disabled={supportReplying === ticket.id}>{supportReplying === ticket.id ? 'Sending…' : 'Reply'}</button>
                  </form>}
                </article>)}
              </div>
            </div>
            <div className="help-options">
              <button type="button" className="help-option" onClick={() => window.dispatchEvent(new Event(openChatEvent))}><MessageCircle /><span><strong>Chat with Neha</strong><small>Get a quick suggested next step</small></span><ArrowRight /></button>
              <a className="help-option" href="https://wa.me/919114141011?text=Hello%20Score%20Now%2C%20I%20need%20help%20with%20my%20credit%20report." target="_blank" rel="noreferrer"><MessageCircle /><span><strong>WhatsApp</strong><small>+91 91141 41011</small></span><ArrowRight /></a>
              <a className="help-option" href="tel:+919114141011"><Phone /><span><strong>Call an expert</strong><small>+91 91141 41011</small></span><ArrowRight /></a>
              <a className="help-option" href="mailto:info@scorenow.in"><Mail /><span><strong>Email us</strong><small>info@scorenow.in</small></span><ArrowRight /></a>
            </div>
          </section>
          </>}
        </main>
      </div>
      <nav className="sn-mobile-nav" aria-label="Mobile dashboard navigation">
        {mobileNavItems.map(({ label, href, icon }) => (
          <a key={label} href={href} className={activeNav === href ? 'active' : ''} aria-current={activeNav === href ? 'page' : undefined} onClick={(event) => openNav(event, href)}>
            <img src={icon} alt="" aria-hidden="true" />
            <span>{label}</span>
          </a>
        ))}
        <button type="button" className={mobileMoreOpen ? 'active' : ''} aria-expanded={mobileMoreOpen} aria-controls="mobile-dashboard-sections" onClick={() => setMobileMoreOpen((open) => !open)}>
          <img src="/icons-3d/image-595dc8b28b982a37.png" alt="" aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>
      {simCheckout && <SimulatedCheckout
        checkout={simCheckout}
        onDismiss={() => { simCheckout.done(); setSimCheckout(null) }}
        onApprove={() => {
          const current = simCheckout
          setSimCheckout(null)
          void verifyPayment(current.bureau!, { razorpay_order_id: current.orderId, razorpay_payment_id: '', razorpay_signature: '' }).finally(current.done)
        }}
      />}
    </div>
  )
}

function HomePage() {
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)
  const { user, logout, requireLogin, openAuth, authModal } = useLoginGate({ redirectAfterLogin: '/dashboard' })

  useEffect(() => {
    const elements = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'))
    if (document.visibilityState === 'hidden') {
      elements.forEach((element) => element.classList.add('is-revealed'))
      return
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        entry.target.classList.add('is-revealed')
        observer.unobserve(entry.target)
      })
    }, { threshold: 0.12, rootMargin: '0px 0px -55px' })

    elements.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [])

  return (
    <div className="site-shell">
      <header className="site-header">
        <div className="nav-wrap">
          <Brand href="/" />
          <div className="nav-right">
            <nav className={menuOpen ? 'nav-links open' : 'nav-links'} aria-label="Main navigation">
              <a className="active" href="#home" onClick={closeMenu}>Home</a>
              <a href="#insights" onClick={closeMenu}>Credit Score</a>
              <a href="#services" onClick={closeMenu}>Services <ChevronDown /></a>
              <a href="#plans" onClick={closeMenu}>Plans</a>
              <a href="#subscription" onClick={closeMenu}>Subscription</a>
              <a href="/business" onClick={closeMenu}>For Businesses</a>
              <a href="/about" onClick={closeMenu}>About Us</a>
              <a href="/contact" onClick={closeMenu}>Contact</a>
              <a className="button button-primary nav-cta" href="#personal-assessment" onClick={closeMenu}>Free Assessment <ArrowRight /></a>
            </nav>
            <AuthAvatarButton user={user} onClick={openAuth} onLogout={logout} />
            <button className="menu-button" type="button" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
              {menuOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>

      <main>
        <section className="hero-section" id="home">
          <div className="hero-pattern" aria-hidden="true" />
          <div className="container hero-grid">
            <div className="hero-copy">
              <div className="eyebrow-pill"><ShieldCheck /> India's Credit Score Improvement Platform</div>
              <h1>Your Better <span>Credit Score</span> Starts Here.</h1>
              <p className="hero-lede">Check, understand and improve your credit with expert guidance. Take control of your financial future.</p>
              <div className="benefit-grid">
                <div><span className="mini-icon green"><LockKeyhole /></span><strong>Secure &amp;<br />Private</strong></div>
                <div><span className="mini-icon gold"><Zap /></span><strong>Fast &amp;<br />Simple</strong></div>
                <div><span className="mini-icon violet"><FileCheck2 /></span><strong>Detailed<br />Report</strong></div>
                <div><span className="mini-icon blue"><Users /></span><strong>Expert<br />Guidance</strong></div>
              </div>
              <div className="hero-actions">
                <a className="button button-outline" href="/contact"><Headphones /> Talk to an Expert <ArrowRight /></a>
                <a className="text-link" href="#how-it-works">View How It Works <ArrowRight /></a>
                <a className="text-link" href="#score-estimator">Estimate My Score <ArrowRight /></a>
              </div>
              <p className="safe-note"><ShieldCheck /> Your data is 100% safe &amp; confidential</p>
            </div>

            <div className="hero-visual" id="score" aria-label="Example Scorenow mobile dashboard">
              <div className="floating-card growth-card"><BarChart3 /><span><strong>+42 points</strong> in 6 months</span></div>
              <div className="floating-card approval-card"><BadgeIndianRupee /><span><strong>Better loan</strong> approval chances</span></div>
              <div className="phone">
                <div className="phone-top" />
                <div className="phone-screen">
                  <div className="phone-brand"><ShieldCheck /><strong>Scorenow</strong><Menu /></div>
                  <p>Your Credit Score</p><ScoreGauge /><small>Last updated: 10 Apr, 2024</small>
                  <button type="button">Improve Your Score</button>
                  <div className="score-list">
                    <div><span className="list-icon green"><Check /></span><p><strong>Payment History</strong><small>100% on-time payments</small></p><b>Excellent</b></div>
                    <div><span className="list-icon gold"><BarChart3 /></span><p><strong>Credit Usage</strong><small>42% of credit limit</small></p><b>Good</b></div>
                    <div><span className="list-icon blue"><Clock3 /></span><p><strong>Credit Age</strong><small>6 years 4 months</small></p><b>Good</b></div>
                    <div><span className="list-icon green"><WalletCards /></span><p><strong>Account Mix</strong><small>8 active accounts</small></p><b>Good</b></div>
                  </div>
                </div>
              </div>
              <div className="loan-card"><strong>Multiple Loan Options</strong><span><House /> Home Loan</span><span><CreditCard /> Credit Card</span><span><BadgeIndianRupee /> Personal Loan</span></div>
            </div>
          </div>
        </section>

        <ImpactStats />

        <AssessmentPathways />

        <AssessmentForm user={user} requireLogin={requireLogin} />

        <section className="insights-section section reveal-section" id="insights" data-reveal>
          <div className="container split-grid">
            <div className="section-copy">
              <p className="section-kicker">Your Credit Insights</p><h2>We Analyse Your <span>Credit Report</span></h2>
              <div className="feature-list">{insights.map((item) => <FeatureRow key={item.title} {...item} />)}</div>
              <a className="button button-primary insights-cta" href="/dashboard">Check my credit score <ArrowRight /></a>
            </div>
            <div className="report-card-wrap">
              <div className="report-card">
                <div className="report-heading"><h3>Your Credit Score</h3><small>Updated: 10 Apr, 2024</small></div>
                <ScoreGauge score={728} />
                <div className="factor-panel">
                  <div className="factor-title"><strong>Key Factors</strong><a href="/dashboard">View Full Report <ArrowRight /></a></div>
                  <div className="factor-grid">
                    <div><CreditCard /><strong>100%</strong><span>Payment History</span></div>
                    <div><BarChart3 /><strong>62%</strong><span>Credit Utilisation</span></div>
                    <div><CalendarDays /><strong>4 yrs</strong><span>Credit Age</span></div>
                    <div><FileCheck2 /><strong>3</strong><span>Recent Enquiries</span></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <CreditJourney />

        <CreditScoreEstimator />

        <section className="services-section section reveal-section" id="services" data-reveal>
          <div className="container service-heading"><p className="section-kicker">Everything In One Place</p><h2>Build Better Credit With <span>Expert Support</span></h2><p>Simple tools, actionable insights, and human guidance at every step.</p></div>
          <div className="container service-grid">
            <article><span className="service-icon blue"><FileSearch /></span><h3>Credit Report Review</h3><p>Understand every part of your report and identify what needs attention.</p><details><summary>What's included <ChevronDown /></summary><ul><li>Credit account summary</li><li>Enquiry and repayment review</li><li>Error and discrepancy identification</li></ul></details><a className="service-cta" href="/dashboard">Check my report <ArrowRight /></a></article>
            <article><span className="service-icon green"><TrendingUp /></span><h3>Score Improvement</h3><p>Follow a focused action plan designed around your unique credit profile.</p><details><summary>What's included <ChevronDown /></summary><ul><li>Personal improvement roadmap</li><li>Credit utilisation guidance</li><li>Progress checkpoints</li></ul></details><a className="service-cta" href="/#plans">See improvement plans <ArrowRight /></a></article>
            <article><span className="service-icon gold"><CircleHelp /></span><h3>Expert Consultation</h3><p>Get clear answers and personal support from experienced credit experts.</p><details><summary>What's included <ChevronDown /></summary><ul><li>One-to-one consultation</li><li>Clear answers to report questions</li><li>Next-step recommendations</li></ul></details><a className="service-cta" href="/contact">Talk to an expert <ArrowRight /></a></article>
            <article><span className="service-icon blue"><ShieldCheck /></span><h3>Dispute Fixing</h3><p>Get wrong or outdated entries on your credit report challenged and corrected.</p><details><summary>What's included <ChevronDown /></summary><ul><li>Error and discrepancy review</li><li>Dispute guidance with the bureau</li><li>Status tracking from your dashboard</li></ul></details><a className="service-cta" href="/dashboard?ticket=report#help-support">Raise a dispute <ArrowRight /></a></article>
          </div>
        </section>

        <PlansSection />

        <section className="business-section section reveal-section" id="resources" data-reveal>
          <div className="container split-grid business-grid">
            <div className="business-visual">
              <div className="business-report">
                <div className="report-heading"><div><h3>Commercial CIBIL Report</h3><small>Your Business Credit Health</small></div><span>CMR</span></div>
                <CmrRiskScale rank={3} />
                <div className="business-status"><div><CreditCard /><span>Payment Behaviour</span><b>Good</b></div><div><BarChart3 /><span>Credit Exposure</span><b>Moderate</b></div><div><ShieldCheck /><span>Lender Confidence</span><b>High</b></div></div>
                <div className="business-factors"><div><Building2 /><strong>Business Details</strong><small>Verified</small></div><div><FileCheck2 /><strong>Trade Lines</strong><small>12 Accounts</small></div><div><Clock3 /><strong>Payment History</strong><small>On Time</small></div></div>
              </div>
            </div>
            <div className="section-copy business-copy">
              <p className="section-kicker">For Businesses</p><h2>Commercial CIBIL Report <span>Correction (CMR)</span></h2>
              <p className="section-lede">We analyse your commercial CIBIL report, identify errors and help get them corrected so your business credit profile reflects your financial standing.</p>
              <div className="feature-list compact">{businessBenefits.map((item) => <FeatureRow key={item.title} {...item} />)}</div>
              <a className="button button-primary" href="/business#business-assessment">Check Your CMR <ArrowRight /></a>
            </div>
          </div>
        </section>

        <section className="section" id="faq">
          <div className="container home-faq">
            <p className="section-kicker">Help centre</p><h2>Frequently asked <span>questions</span></h2>
            <div className="home-faq-list">{helpFaqs.map((faq) => <details key={faq.question}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}</div>
            <p className="home-faq-more">Still need help? Write to <a href="mailto:info@scorenow.in">info@scorenow.in</a> or call <a href="tel:+919114141011">+91 91141 41011</a>.</p>
          </div>
        </section>

        <section className="about-section section reveal-section" id="about" data-reveal>
          <div className="container about-grid">
            <div><p className="section-kicker">About Scorenow</p><h2>Credit guidance that stays <span>clear and practical.</span></h2></div>
            <div className="about-copy"><p>Scorenow helps individuals and businesses understand credit reports, identify areas that need attention, and take informed steps toward a healthier credit profile.</p><p>We focus on transparent guidance, data privacy, and practical actions. Credit outcomes depend on each person's report and financial behaviour, so we never promise instant or guaranteed score changes.</p><a className="text-link" href="/about">Learn more about us <ArrowRight /></a></div>
          </div>
        </section>

        <TestimonialsSection />

        <section className="partner-opportunity section reveal-section" id="partner-opportunity" data-reveal>
          <div className="container">
            <div className="partner-opportunity-heading">
              <p className="section-kicker">Grow with Scorenow</p>
              <h2>Want to become our <span>partner?</span></h2>
              <p>Bring credit guidance closer to people in your city. Talk with us about a franchise-style partnership and how we could work together in your area.</p>
            </div>
            <div className="partner-opportunity-grid">
              <article><span><MapPin /></span><h3>Make it local</h3><p>Build relationships and connect with customers in your community.</p></article>
              <article><span><Users /></span><h3>Help more people</h3><p>Introduce individuals and businesses to practical credit support.</p></article>
              <article><span><Handshake /></span><h3>Explore partnership</h3><p>Discuss the opportunity, local fit, and possible next steps with our team.</p></article>
            </div>
            <div className="partner-opportunity-actions">
              <a className="button button-primary" href="/partner/apply">Apply to Become a Partner <ArrowRight /></a>
              <a className="button button-outline" href={`https://wa.me/919114141011?text=${encodeURIComponent('Hello Scorenow, I am interested in becoming a partner in my city. Please share more about the franchise-style partnership opportunity.')}`} target="_blank" rel="noreferrer">
                <MessageCircle /> Discuss a Partnership
              </a>
            </div>
          </div>
        </section>

      </main>

      <SiteFooter />
      <ChatAssistant requireLogin={requireLogin} />
      {authModal}
    </div>
  )
}

function BusinessPage() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { user, logout, requireLogin, openAuth, authModal } = useLoginGate()
  const businessPrices = effectiveBusinessPrices(useSiteContent())
  const businessMessage = encodeURIComponent('Hello Scorenow, I would like to discuss the Business CMR Improvement Programme.')

  return (
    <div className="site-shell business-page">
      <header className="site-header">
        <div className="nav-wrap">
          <Brand href="/" />
          <div className="nav-right">
            <nav className={menuOpen ? 'nav-links open' : 'nav-links'} aria-label="Business navigation">
              <a href="/">Home</a><a href="/#personal-assessment">For Individuals</a><a className="active" href="/business">For Businesses</a><a href="#business-plans">Business Plans</a><a href="/about">About Us</a><a href="/contact">Contact</a><a className="button button-primary nav-cta" href="#business-assessment">Free Assessment <ArrowRight /></a>
            </nav>
            <AuthAvatarButton user={user} onClick={openAuth} onLogout={logout} />
            <button className="menu-button" type="button" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>{menuOpen ? <X /> : <Menu />}</button>
          </div>
        </div>
      </header>
      <main>
        <section className="business-page-hero">
          <div className="container business-page-grid">
            <div><p className="section-kicker">Commercial Credit Guidance</p><h1>Build a Stronger <span>Business Credit Profile</span></h1><p>Understand your CMR, identify lender-reported issues, and prepare your business for healthier funding conversations.</p><div className="hero-actions"><a className="button button-primary" href="#business-assessment">Check CMR Health <ArrowRight /></a><a className="button button-outline" href={`https://wa.me/919114141011?text=${businessMessage}`} target="_blank" rel="noreferrer"><MessageCircle /> Talk to an Expert</a></div><div className="business-trust"><span><ShieldCheck /> Secure handling</span><span><FileSearch /> Detailed CMR review</span><span><Headphones /> Expert support</span></div></div>
            <div className="business-hero-visual"><div className="business-dashboard"><div><Building2 /><span><small>Illustrative business credit health</small><strong>CMR 3</strong></span></div><CmrRiskScale rank={3} /><ul><li><span>Payment behaviour</span><b>Strong</b></li><li><span>Credit exposure</span><b>Review</b></li><li><span>Trade lines</span><b>12 active</b></li><li><span>Lender confidence</span><b>Improving</b></li></ul><div className="business-rise"><BarChart3 /><span>Clearer profile. Better funding readiness.</span></div></div></div>
          </div>
        </section>

        <AssessmentForm business user={user} requireLogin={requireLogin} />

        <section className="business-plans-section section" id="business-plans">
          <div className="container plans-heading"><p className="section-kicker">Business Credit Plans</p><h2>CMR Support Built for <span>Growing Businesses</span></h2><p>Choose a structured improvement programme or request a custom advisory scope for complex profiles.</p></div>
          <div className="container business-plan-grid">
            <article className="business-plan-featured"><span className="popular-label"><Star /> CMR Programme</span><span className="business-discount">35% OFF</span><div className="business-plan-heading"><div><small>Six-month programme</small><h3>Business CMR Improvement</h3><p>Credit counselling, issue-resolution guidance, and CMR improvement support for funding readiness.</p></div><div><span>Launch offer</span><del>{businessPrices.cmr.original} {businessPrices.cmr.suffix}</del><strong>{businessPrices.cmr.offer} <small>{businessPrices.cmr.suffix}</small></strong><a className="button button-primary" href="/dashboard?business=cmr#plans-services">Choose CMR Plan <ArrowRight /></a></div></div><div className="business-plan-details"><div><h4>What’s included</h4><ul><li><Check />12 credit counselling sessions</li><li><Check />6 report reviews during programme</li><li><Check />Commercial report analysis</li><li><Check />Error identification guidance</li></ul></div><div><h4>Dedicated support</h4><ul><li><Check />Issue-resolution roadmap</li><li><Check />Senior credit expert access</li><li><Check />CMR improvement programme</li><li><Check />Financial health check</li></ul></div></div></article>
            <article className="enterprise-plan"><span className="business-discount">35% OFF</span><span><ShieldCheck /></span><small>12-month membership</small><h3>Credit Shield 360°</h3><p>Continuous business and promoter credit monitoring designed to keep your company funding-ready throughout the year.</p><ul><li><Check />Commercial credit monitoring</li><li><Check />Monthly CMR tracking and alerts</li><li><Check />Director and partner credit monitoring</li><li><Check />Quarterly credit health reviews</li><li><Check />Dedicated senior credit expert</li><li><Check />Funding readiness assessment</li></ul><div className="enterprise-price"><del>{businessPrices.shield.original} {businessPrices.shield.suffix}</del><strong>{businessPrices.shield.offer} <small>{businessPrices.shield.suffix}</small></strong></div><a className="button button-outline" href="/dashboard?business=shield#plans-services">Choose Credit Shield <ArrowRight /></a></article>
          </div>
        </section>

        <section className="business-confidence section">
          <div className="container"><p className="section-kicker">Why Scorenow</p><h2>Practical Support for <span>Commercial Credit</span></h2><div className="confidence-grid"><div><ShieldCheck /><strong>Privacy first</strong><span>Business and report details are handled carefully.</span></div><div><FileSearch /><strong>Thorough review</strong><span>We examine payment behaviour, exposure, and trade lines.</span></div><div><Users /><strong>Human guidance</strong><span>Understand each issue with clear expert support.</span></div><div><TrendingUp /><strong>Actionable roadmap</strong><span>Prioritised next steps aligned to funding readiness.</span></div></div></div>
        </section>
      </main>
      <SiteFooter />
      <ChatAssistant requireLogin={requireLogin} />
      {authModal}
    </div>
  )
}

function DashboardRoute() {
  const { user, logout, requireLogin, openAuth, authModal } = useLoginGate({ promptOnScroll: false })
  const promptedRef = useRef(false)
  const wasSignedInRef = useRef(false)
  // Signed-out visitors stay on /dashboard and are asked to sign in, so the dashboard opens right after login.
  // Logging out from the dashboard still returns to the homepage.
  useEffect(() => {
    if (user) {
      wasSignedInRef.current = true
      return
    }
    if (wasSignedInRef.current) {
      window.location.replace('/')
      return
    }
    if (promptedRef.current) return
    promptedRef.current = true
    requireLogin('Please sign in to view your dashboard.', () => undefined)
  }, [user, requireLogin])
  if (!user) return <>
    <main className="guide-not-found">
      <Brand href="/dashboard" />
      <h1>Sign in required</h1>
      <p>Your dashboard is private. Sign in to see your credit reports and account details.</p>
      <div className="not-found-actions">
        <button className="button button-primary" type="button" onClick={openAuth}>Sign in <ArrowRight /></button>
        <a className="button button-outline" href="/">Go to homepage</a>
      </div>
    </main>
    {authModal}
  </>
  return <>
    <DashboardPage user={user} onLogout={logout} />
    <ChatAssistant requireLogin={requireLogin} isDashboard />
    {authModal}
  </>
}

type CibilReportResponse = {
  status?: boolean
  txn_id?: string
  txn_status?: string
  message?: string
  data?: { data?: { htmlUrl?: string; cibilData?: unknown } }
}

function CreditScorePage() {
  const { requireLogin, authModal } = useLoginGate({ promptOnScroll: false })
  const [pin, setPin] = useState('')
  const [unlocked, setUnlocked] = useState(false)
  const [accessError, setAccessError] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [report, setReport] = useState<CibilReportResponse | null>(null)
  const [reportHttpOk, setReportHttpOk] = useState<boolean | null>(null)

  const unlockPage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true)
    setAccessError('')
    try {
      const response = await fetch(`${apiUrl}/api/cibil-report/access`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      })
      const result = await response.json() as { message?: string; access?: boolean }
      if (!response.ok) throw new Error(result.message || 'Unable to verify the PIN.')
      setUnlocked(Boolean(result.access))
    } catch (unlockError) {
      setAccessError(unlockError instanceof Error ? unlockError.message : 'Unable to verify the PIN.')
    } finally {
      setLoading(false)
    }
  }

  const requestReport = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    setReport(null)
    setReportHttpOk(null)
    const data = new FormData(event.currentTarget)
    try {
      const response = await fetch(`${apiUrl}/api/cibil-report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pin,
          first_name: data.get('first_name'),
          last_name: data.get('last_name'),
          id_number: data.get('id_number'),
          street_address: data.get('street_address'),
          city: data.get('city'),
          postal_code: data.get('postal_code'),
          region: data.get('region'),
          email: data.get('email'),
          phone: data.get('phone'),
          dob: data.get('dob'),
          gender: data.get('gender'),
          user_consent_data_share: data.get('consent') === 'on',
        }),
      })
      const result = await response.json() as CibilReportResponse
      setReport(result)
      setReportHttpOk(response.ok)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'The report request could not be completed.')
    } finally {
      setLoading(false)
    }
  }

  const reportFailed = reportHttpOk === false || report?.status === false || /failed|error|declin/i.test(report?.txn_status || '')

  return (
    <main className="cibil-page">
      <header className="cibil-header"><Brand href="/" /><a href="/" aria-label="Return to Scorenow"><ArrowLeft /> Home</a></header>
      <div className="cibil-layout">
        <section className="cibil-intro">
          <span className="cibil-kicker"><ShieldCheck /> Secure credit report request</span>
          <h1>Get your <span>CIBIL report</span></h1>
          <p>Enter the report details as they appear on your identity and address records. Your consent is required before data is shared with the report provider.</p>
          <div className="cibil-note"><LockKeyhole /><span><strong>Protected access</strong><small>Personal and identity details are sent securely to the provider.</small></span></div>
        </section>

        {!unlocked ? (
          <form className="cibil-panel cibil-pin-panel" onSubmit={unlockPage}>
            <span className="cibil-panel-icon"><LockKeyhole /></span>
            <h2>Enter access PIN</h2>
            <p>This page is restricted to authorised use.</p>
            <label><span>PIN</span><input type="password" inputMode="numeric" autoComplete="new-password" value={pin} onChange={(event) => setPin(event.target.value)} required aria-label="Access PIN" /></label>
            {accessError && <p className="cibil-error" role="alert">{accessError}</p>}
            <button className="cibil-submit" type="submit" disabled={loading}>{loading ? 'Checking…' : <>Unlock page <ArrowRight /></>}</button>
          </form>
        ) : (
          <form className="cibil-panel cibil-request-form" onSubmit={requestReport}>
            <div className="cibil-form-heading"><div><span className="cibil-kicker">PERSONAL DETAILS</span><h2>Request a report</h2></div><button className="cibil-lock-button" type="button" onClick={() => { setUnlocked(false); setPin(''); setReport(null) }} aria-label="Lock this page"><LockKeyhole /></button></div>
            <div className="cibil-fields">
              <label><span>First name *</span><input name="first_name" required autoComplete="given-name" /></label>
              <label><span>Last name *</span><input name="last_name" required autoComplete="family-name" /></label>
              <label><span>PAN number *</span><input name="id_number" required pattern="[A-Za-z]{5}[0-9]{4}[A-Za-z]" maxLength={10} placeholder="ABCDE1234F" autoCapitalize="characters" /></label>
              <label><span>Date of birth *</span><input name="dob" type="date" required /></label>
              <label><span>Gender *</span><select name="gender" defaultValue="" required><option value="" disabled>Select gender</option><option>Male</option><option>Female</option></select></label>
              <label><span>Email *</span><input name="email" type="email" required autoComplete="email" /></label>
              <label><span>Phone *</span><input name="phone" type="tel" inputMode="numeric" pattern="[0-9]{10}" maxLength={10} required autoComplete="tel-national" /></label>
              <label className="cibil-wide"><span>Street address *</span><input name="street_address" required autoComplete="street-address" /></label>
              <label><span>City *</span><input name="city" required autoComplete="address-level2" /></label>
              <label><span>Postal code *</span><input name="postal_code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required autoComplete="postal-code" /></label>
              <label className="cibil-wide"><span>Region code *</span><input name="region" inputMode="numeric" pattern="[0-9]+" placeholder="For example: 28" required /></label>
            </div>
            <label className="cibil-consent"><input type="checkbox" name="consent" required /><span>I consent to sharing these details with the CIBIL report provider to generate my credit report.</span></label>
            {error && <p className="cibil-error" role="alert">{error}</p>}
            <button className="cibil-submit" type="submit" disabled={loading}>{loading ? 'Requesting report…' : <>Generate CIBIL report <ArrowRight /></>}</button>
          </form>
        )}

        {report && <section className="cibil-result" aria-live="polite">
          <div className="cibil-result-heading"><span className={reportFailed ? 'is-error' : ''}>{reportFailed ? <AlertTriangle /> : <Check />}</span><div><small>PROVIDER RESPONSE</small><h2>{report.message || (reportFailed ? 'Report request failed' : 'Report request received')}</h2></div></div>
          <dl><div><dt>Transaction ID</dt><dd>{report.txn_id || 'Not provided'}</dd></div><div><dt>Status</dt><dd>{report.txn_status || (reportFailed ? 'Failed' : report.status ? 'Success' : 'Received')}</dd></div></dl>
          {!reportFailed && report.data?.data?.htmlUrl && <a className="cibil-report-link" href={report.data.data.htmlUrl} target="_blank" rel="noreferrer"><FileCheck2 /> Open CIBIL report <ArrowRight /></a>}
          <details className="cibil-raw-response"><summary>View full API response</summary><pre>{JSON.stringify(report, null, 2)}</pre></details>
        </section>}
      </div>
      <footer className="cibil-footer">Scorenow <span>·</span> Handle credit and identity data responsibly.</footer>
      <ChatAssistant requireLogin={requireLogin} />
      {authModal}
    </main>
  )
}

type AdminRole = 'owner' | 'manager' | 'support' | 'analyst' | 'partner' | 'agent' | 'legal_team'

type AdminActivity = {
  summary: {
    totalUsers: number
    paidPayments: number
    paymentRevenue: number
    failedPayments: number
    reportRequests: number
    failedReportRequests: number
  }
  payments: {
    id: string
    full_name: string
    mobile_last4: string
    bureau: BureauId | null
    amount: string | number
    gst_amount: string | number
    gateway: string
    status: string
    failure_reason: string | null
    created_at: string
    paid_at: string | null
    failure_at: string | null
    report_request_id: string | null
    report_status: string | null
    report_failure_reason: string | null
  }[]
  adminReports: {
    id: string
    full_name: string | null
    mobile_last4: string
    bureau: BureauId
    status: string
    credit_score: number | null
    failure_reason: string | null
    admin_id: string
    created_at: string
    completed_at: string | null
  }[]
  pagination: {
    page: number
    pageSize: number
    totalPayments: number
    totalAdminReports: number
  }
}

type AdminCustomer = {
  id: string
  full_name: string
  mobile: string
  email: string | null
  status: string
  created_at: string
  pan_last4: string | null
  kyc_status: string | null
  total_payments: string
  paid_payments: string
  latest_report_status: string | null
  last_login: string | null
  journey_stage: string
  profile_complete?: boolean
}

type AdminTicket = SupportTicket & { sla?: { targetHours: number; ageHours: number; breached: boolean; remainingHours: number } | null }

type AdminAnalytics = {
  summary: Record<string, number>
  trend: { day: string; signups: number; paid_orders: number; revenue: number; failed_attempts: number; reports_completed: number; reports_failed: number }[]
  funnel: { step: string; count: number }[]
  days: number
  bureaus: { bureau: string; paid_orders: number; revenue: number; completed: number; failed: number }[]
}

type AdminSectionId = 'leads' | 'agentTypes' | 'overview' | 'customers' | 'reports' | 'analytics' | 'tickets' | 'journey' | 'team' | 'failed' | 'health' | 'audit' | 'partners' | 'portal' | 'applications' | 'earnings' | 'monitor' | 'crm' | 'partnerApplications' | 'work' | 'content' | 'website' | 'mobileApp' | 'testimonials' | 'assessments' | 'ops' | 'neha' | 'agents' | 'followups' | 'hr' | 'legalCases' | 'partnerOnboarding' | 'customerRequests' | FinancePage
const defaultAdminSection = (role?: AdminRole): AdminSectionId => role === 'legal_team' ? 'legalCases' : role === 'support' ? 'customers' : role === 'analyst' ? 'analytics' : role === 'agent' ? 'crm' : role === 'partner' ? 'portal' : 'overview'
// Falls back to the first page a narrowed staff account can still open.
const firstAllowedSection = (role: AdminRole | undefined, modules: string[] | null): AdminSectionId => {
  const preferred = defaultAdminSection(role)
  if (!modules) return preferred
  const byModule: [AdminSectionId, string][] = [['overview', 'overview'], ['customers', 'customers'], ['crm', 'crm'], ['tickets', 'tickets'], ['analytics', 'analytics'], ['reports', 'reports'], ['assessments', 'assessments'], ['ops', 'ops'], ['monitor', 'monitor'], ['content', 'content'], ['audit', 'audit'], ['health', 'health'], ['failed', 'failed']]
  const preferredModule = byModule.find(([section]) => section === preferred)?.[1]
  if (preferredModule && modules.includes(preferredModule)) return preferred
  return byModule.find(([, module]) => modules.includes(module))?.[0] ?? 'neha'
}
type PartnerAccountOption = { email: string; full_name: string; role: AdminRole; status: string }

type AdminAttention = {
  failed_reports: number; stuck_reports: number; stuck_payments: number
  open_tickets: number; unassigned_tickets: number; failed_admin_checks: number
}

type AdminCustomerDetail = {
  customer: {
    id: string; full_name: string; account_name: string; mobile: string; email: string | null; status: string; created_at: string
    mobile_verified: boolean; email_verified: boolean; pan_last4: string | null; kyc_status: string | null
    city: string | null; state: string | null; profile_complete: boolean; profile_updated_at: string | null
  }
  payments: { id: string; bureau: string | null; amount: string; status: string; gateway: string; failure_reason: string | null; created_at: string; paid_at: string | null }[]
  reports: { id: string; bureau: string; status: string; failure_reason: string | null; requested_at: string; completed_at: string | null; credit_score: number | null; is_paid: boolean }[]
  tickets: { id: string; subject: string; status: string; priority: string; created_at: string }[]
  sessions: { created_at: string; expires_at: string; revoked_at: string | null; ip_address: string | null; user_agent: string | null }[]
  adminActions: { admin_id: string; action: string; details: Record<string, unknown> | null; created_at: string }[]
}

type AdminFailedOperations = {
  reports: { id: string; user_id: string; customer: string; mobile_last4: string; bureau: string; status: string; failure_reason: string | null; requested_at: string }[]
  payments: { id: string; user_id: string; customer: string; mobile_last4: string; bureau: string | null; amount: string; gateway: string; failure_reason: string | null; created_at: string }[]
  adminChecks: { id: string; full_name: string | null; mobile_last4: string; bureau: string; failure_reason: string | null; admin_id: string; created_at: string }[]
}

type AdminHealth = {
  databaseLatencyMs: number
  environment: string
  uptimeSeconds: number
  payments: { mode: string; razorpayConfigured: boolean }
  reportsDemoMode: boolean
  emailConfigured: boolean
  bureauConfig: { bureau: string; name: string; configured: boolean }[]
  recent: { failedReports24h: number; completedReports24h: number; failedPayments24h: number; paidPayments24h: number; lastSignup: string | null; lastPayment: string | null }
  bureaus: { bureau: string; last_success: string | null; last_failure: string | null; last_failure_reason: string | null; failures_7d: number; successes_7d: number }[]
}

type AdminAuditLog = {
  entries: { id: string; admin_id: string; action: string; target_type: string | null; target_id: string | null; details: Record<string, unknown> | null; ip_address: string | null; created_at: string }[]
  actions: string[]
  pagination: { page: number; pageSize: number; total: number }
}

const adminAuditLabels: Record<string, string> = {
  login: 'Signed in', login_failed: 'Failed sign-in', logout: 'Signed out',
  customer_blocked: 'Blocked customer', customer_profile_updated: 'Edited customer details', customer_enabled: 'Enabled customer', customer_invited: 'Invited customer',
  customer_invitation_cancelled: 'Cancelled customer invite', customer_follow_up: 'Created follow-up',
  report_retried: 'Retried report fetch', manual_bureau_check: 'Manual bureau check', activity_exported: 'Exported activity CSV',
  ticket_updated: 'Updated ticket', ticket_replied: 'Replied to ticket',
  admin_invited: 'Invited admin', admin_disabled: 'Disabled admin', admin_enabled: 'Enabled admin',
}

const adminAuditDetails = (details: Record<string, unknown> | null) => details
  ? Object.entries(details).filter(([, value]) => value !== null && value !== undefined && value !== '').map(([key, value]) => `${key}: ${String(value)}`).join(' · ')
  : ''

const maskAdminMobile = (mobile: string) => mobile.length > 4 && !mobile.includes('•') ? `••••••${mobile.slice(-4)}` : mobile

const adminBureauName = (bureau: string | null) => bureauCatalog.find((entry) => entry.id === bureau)?.name ?? bureau ?? '—'

const formatAdminUptime = (seconds: number) => {
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  return days ? `${days}d ${hours}h` : hours ? `${hours}h ${minutes}m` : `${minutes}m`
}

function AdminTrendChart({ trend }: { trend: AdminAnalytics['trend'] }) {
  const width = 1200
  const height = 190
  const gap = trend.length > 30 ? 2 : 5
  const max = Math.max(1, ...trend.map((day) => day.revenue))
  const barWidth = (width - gap * (trend.length - 1)) / Math.max(1, trend.length)
  const labelEvery = Math.ceil(trend.length / 8)
  return (
    <svg className="admin-trend-chart" viewBox={`0 0 ${width} ${height + 24}`} role="img" aria-label="Daily paid revenue">
      {[0.25, 0.5, 0.75, 1].map((fraction) => <line key={fraction} x1="0" x2={width} y1={height - fraction * (height - 10)} y2={height - fraction * (height - 10)} />)}
      {trend.map((day, index) => {
        const barHeight = day.revenue ? Math.max(3, (day.revenue / max) * (height - 10)) : 0
        const x = index * (barWidth + gap)
        return <g key={day.day}>
          <rect x={x} y={height - barHeight} width={barWidth} height={barHeight} rx="3"><title>{`${formatDate(day.day)}: ${formatMoney(day.revenue)} · ${day.paid_orders} paid orders · ${day.signups} signups`}</title></rect>
          {index % labelEvery === 0 && <text x={index === 0 ? x : x + barWidth / 2} y={height + 17} textAnchor={index === 0 ? 'start' : 'middle'}>{new Date(day.day).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</text>}
        </g>
      })}
      <text x="0" y="10" className="admin-trend-max">{formatMoney(max)}</text>
    </svg>
  )
}

type AdminTeamMember = TeamMember

type AdminCustomerInvitation = { id: string; full_name: string; mobile: string; email: string | null; status: string; created_at: string }

const formatAdminTimestamp = (value: string | null) => value
  ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
  : '—'

function AdminPage({ portal }: { portal: PortalConfig }) {
  useEffect(() => { preloadAdminScreens() }, [])
  const [token, setToken] = useState(() => sessionStorage.getItem('scorenow-admin-token') || '')
  const [adminId, setAdminId] = useState('')
  const [adminRole, setAdminRole] = useState<AdminRole>('owner')
  const [agentAccess, setAgentAccess] = useState<{ label: string | null; canCheckBureau: boolean }>({ label: null, canCheckBureau: false })
  // 'admin' for Superadmin/Admin, 'self' for company employees; partners and partner agents have no HR access.
  const [hrAccess, setHrAccess] = useState<'admin' | 'self' | null>(null)
  const [partnerOptions, setPartnerOptions] = useState<PartnerAccountOption[]>([])
  const [partnerPages, setPartnerPages] = useState<string[]>([])
  const [agentLeadsTab, setAgentLeadsTab] = useState(false)
  const [inviteRole, setInviteRole] = useState<AdminRole>('support')
  const isPartnerRole = adminRole === 'partner' || adminRole === 'agent'
  // Module list from the server for Admin/Support/Analyst accounts; null means no per-account narrowing applies.
  const [adminModules, setAdminModules] = useState<string[] | null>(null)
  const [accessTarget, setAccessTarget] = useState<AdminTeamMember | null>(null)
  const [activeSection, setActiveSection] = useState<AdminSectionId>('overview')
  const [financeOpen, setFinanceOpen] = useState(false)
  const [mobileAdminMenuOpen, setMobileAdminMenuOpen] = useState(false)
  const [authState, setAuthState] = useState<'checking' | 'signed-out' | 'signed-in'>(token ? 'checking' : 'signed-out')
  const [loginError, setLoginError] = useState('')
  const [reportError, setReportError] = useState('')
  const [reportPdfError, setReportPdfError] = useState('')
  const [loading, setLoading] = useState(false)
  const [reportPdfLoadingId, setReportPdfLoadingId] = useState('')
  const [bureau, setBureau] = useState<BureauId>('cibil')
  const [report, setReport] = useState<ReportDetail | null>(null)
  const [reportAuditId, setReportAuditId] = useState('')
  const [activity, setActivity] = useState<AdminActivity | null>(null)
  const [activityError, setActivityError] = useState('')
  const [activityLoading, setActivityLoading] = useState(true)
  const [activitySearch, setActivitySearch] = useState('')
  const [activityRefresh, setActivityRefresh] = useState(0)
  const [activityPage, setActivityPage] = useState(1)
  const [customerSearch, setCustomerSearch] = useState('')
  const [customerPage, setCustomerPage] = useState(1)
  const [customers, setCustomers] = useState<AdminCustomer[]>([])
  const [customerTotal, setCustomerTotal] = useState(0)
  const [manualChecks, setManualChecks] = useState<AdminActivity['adminReports']>([])
  const [customerInvitations, setCustomerInvitations] = useState<AdminCustomerInvitation[]>([])
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null)
  const [tickets, setTickets] = useState<AdminTicket[]>([])
  const [team, setTeam] = useState<AdminTeamMember[]>([])
  const [primaryAdmin, setPrimaryAdmin] = useState<string | null>(null)
  const [sectionError, setSectionError] = useState('')
  const [sectionRefresh, setSectionRefresh] = useState(0)
  const [ticketStatus, setTicketStatus] = useState('open')
  const [inviteUrl, setInviteUrl] = useState('')
  const [inviteNotice, setInviteNotice] = useState('')
  const [credentialTarget, setCredentialTarget] = useState<{ email: string; isPrimary: boolean } | null>(null)
  const [teamInviteToken, setTeamInviteToken] = useState(() => new URLSearchParams(window.location.search).get('invite') || '')
  const [teamNotice, setTeamNotice] = useState('')
  const [sectionLoading, setSectionLoading] = useState(true)
  const [activityFilters, setActivityFilters] = useState({ paymentStatus: '', reportStatus: '', bureau: '', from: '', to: '' })
  const [activityQuery, setActivityQuery] = useState('')
  const [exportingActivity, setExportingActivity] = useState(false)
  const [retryingId, setRetryingId] = useState('')
  const [actionNotice, setActionNotice] = useState<{ tone: 'info' | 'error'; text: string } | null>(null)
  const [attention, setAttention] = useState<AdminAttention | null>(null)
  const [serviceMode, setServiceMode] = useState<{ paymentsMode: string; demoMode: boolean } | null>(null)
  const [customerDetailId, setCustomerDetailId] = useState('')
  const [customerDetail, setCustomerDetail] = useState<AdminCustomerDetail | null>(null)
  const [customerDetailError, setCustomerDetailError] = useState('')
  
  // Neha conversations state
  const [nehaConversations, setNehaConversations] = useState<Array<{ id: string; customer_id: string; assigned_to_id: string | null; assigned_to_role: string | null; status: string; created_at: string }>>([])
  const [nehaSelectedConversation, setNehaSelectedConversation] = useState<string | null>(null)
  const [nehaMessages, setNehaMessages] = useState<Array<{ id: string; sender_name: string; sender_type: string; message: string; created_at: string }>>([])
  const [nehaMessageInput, setNehaMessageInput] = useState('')
  const [nehaSendingMessage, setNehaSendingMessage] = useState(false)
  const [nehaLoading, setNehaLoading] = useState(false)
  const [customerDetailRefresh, setCustomerDetailRefresh] = useState(0)
  const [editingCustomerId, setEditingCustomerId] = useState('')
  const [statusDialog, setStatusDialog] = useState<{ id: string; name: string; status: string } | null>(null)
  const [followUpTarget, setFollowUpTarget] = useState<{ id: string; name: string; stage: string } | null>(null)
  const [dialogBusy, setDialogBusy] = useState(false)
  const [dialogError, setDialogError] = useState('')
  const [analyticsDays, setAnalyticsDays] = useState(14)
  const [journeyCustomers, setJourneyCustomers] = useState<AdminCustomer[]>([])
  const [journeyStage, setJourneyStage] = useState('')
  const [ticketAssignee, setTicketAssignee] = useState('')
  const [ticketSearch, setTicketSearch] = useState('')
  const [failedOps, setFailedOps] = useState<AdminFailedOperations | null>(null)
  const [health, setHealth] = useState<AdminHealth | null>(null)
  const [auditLog, setAuditLog] = useState<AdminAuditLog | null>(null)
  const [auditAction, setAuditAction] = useState('')
  const [auditAdminFilter, setAuditAdminFilter] = useState('')
  const [auditPage, setAuditPage] = useState(1)

  const refreshActivity = () => {
    setActivityLoading(true)
    setActivityError('')
    setActivityRefresh((refresh) => refresh + 1)
  }

  useEffect(() => {
    if (!token) return
    let cancelled = false
    fetch(`${apiUrl}/api/admin/session`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        const result = await response.json() as { adminId?: string; role?: AdminRole; modules?: string[] | null; agentTypeLabel?: string | null; canCheckBureau?: boolean; hrAccess?: 'admin' | 'self' | null }
        if (!response.ok) throw new Error('Admin session expired. Sign in again.')
        if (!portal.roles.includes(result.role || 'owner')) throw new Error('Session belongs to another portal.')
        if (!cancelled) {
          setAdminId(result.adminId || 'Admin')
          setAdminRole(result.role || 'owner')
          setAdminModules(result.modules ?? null)
          setAgentAccess({ label: result.agentTypeLabel ?? null, canCheckBureau: Boolean(result.canCheckBureau) })
          setHrAccess(result.hrAccess ?? null)
          setActiveSection(firstAllowedSection(result.role, result.modules ?? null))
          setAuthState('signed-in')
        }
      })
      .catch(() => {
        sessionStorage.removeItem('scorenow-admin-token')
        if (!cancelled) {
          setToken('')
          setAuthState('signed-out')
        }
      })
    return () => { cancelled = true }
  }, [token])

  useEffect(() => {
    if (authState !== 'signed-in' || !token || !['owner', 'manager'].includes(adminRole)) return
    let cancelled = false
    const params = new URLSearchParams({ page: String(activityPage), q: activityQuery, ...activityFilters })
    fetch(`${apiUrl}/api/admin/activity?${params}`, { headers: { Authorization: 'Bearer ' + token } })
      .then(async (response) => {
        const result = await response.json() as AdminActivity & { message?: string }
        if (response.status === 401) {
          sessionStorage.removeItem('scorenow-admin-token')
          if (!cancelled) {
            setToken('')
            setAuthState('signed-out')
          }
          throw new Error('Admin session expired. Sign in again.')
        }
        if (!response.ok) throw new Error(result.message || 'Unable to load admin activity.')
        if (!cancelled) setActivity(result)
      })
      .catch((error: unknown) => {
        if (!cancelled) setActivityError(error instanceof Error ? error.message : 'Unable to load admin activity.')
      })
      .finally(() => {
        if (!cancelled) setActivityLoading(false)
      })
    return () => { cancelled = true }
  }, [authState, token, activityRefresh, activityPage, adminRole, activityQuery, activityFilters])

  useEffect(() => {
    const next = activitySearch.trim()
    if (next === activityQuery) return
    const timer = window.setTimeout(() => {
      setActivityLoading(true)
      setActivityPage(1)
      setActivityQuery(next)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [activitySearch, activityQuery])

  useEffect(() => {
    if (authState !== 'signed-in' || !token || !isPartnerRole) return
    let cancelled = false
    fetch(`${apiUrl}/api/admin/partner-access`, { headers: { Authorization: 'Bearer ' + token } })
      .then(async (response) => {
        if (!response.ok) return
        const result = await response.json() as { pages?: string[] }
        if (!cancelled) setPartnerPages(result.pages || [])
      })
      .catch(() => undefined)
    return () => { cancelled = true }
  }, [authState, token, isPartnerRole])

  useEffect(() => {
    if (authState !== 'signed-in' || !token || isPartnerRole || adminRole === 'legal_team') return
    let cancelled = false
    fetch(`${apiUrl}/api/admin/attention`, { headers: { Authorization: 'Bearer ' + token } })
      .then(async (response) => {
        if (!response.ok) return
        const result = await response.json() as AdminAttention
        if (!cancelled) setAttention(result)
      })
      .catch(() => undefined)
    return () => { cancelled = true }
  }, [authState, token, activityRefresh, sectionRefresh, activeSection, isPartnerRole, adminRole])

  const workNotifications = useWorkNotifications(apiUrl, token, authState === 'signed-in' && adminRole !== 'partner')

  useEffect(() => {
    if (authState !== 'signed-in') return
    let cancelled = false
    fetch(`${apiUrl}/api/reports/options`)
      .then(async (response) => {
        const result = await response.json() as { paymentsMode?: string; demoMode?: boolean }
        if (!cancelled && response.ok) setServiceMode({ paymentsMode: result.paymentsMode || 'razorpay', demoMode: Boolean(result.demoMode) })
      })
      .catch(() => undefined)
    return () => { cancelled = true }
  }, [authState])

  useEffect(() => {
    if (!customerDetailId || !token) return
    let cancelled = false
    fetch(`${apiUrl}/api/admin/customers/${customerDetailId}`, { headers: { Authorization: 'Bearer ' + token } })
      .then(async (response) => {
        const result = await response.json() as AdminCustomerDetail & { message?: string }
        if (!response.ok) throw new Error(result.message || 'Unable to load this customer.')
        if (!cancelled) setCustomerDetail(result)
      })
      .catch((error: unknown) => {
        if (!cancelled) setCustomerDetailError(error instanceof Error ? error.message : 'Unable to load this customer.')
      })
    return () => { cancelled = true }
  }, [customerDetailId, token, customerDetailRefresh])

  useEffect(() => {
    if (!customerDetailId && !statusDialog && !followUpTarget) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (statusDialog || followUpTarget) {
        setStatusDialog(null)
        setFollowUpTarget(null)
        setDialogError('')
      } else setCustomerDetailId('')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [customerDetailId, statusDialog, followUpTarget])

  useEffect(() => {
    if (authState !== 'signed-in' || !token || activeSection === 'overview' || activeSection === 'reports') return
    let cancelled = false
    const headers = { Authorization: `Bearer ${token}` }
    const load = async () => {
      if (activeSection === 'customers') {
        const response = await fetch(`${apiUrl}/api/admin/customers?q=${encodeURIComponent(customerSearch)}&page=${customerPage}`, { headers })
        const result = await response.json() as { customers?: AdminCustomer[]; pagination?: { total: number }; manualChecks?: AdminActivity['adminReports']; message?: string }
        if (!response.ok) throw new Error(result.message || 'Unable to load customers.')
        if (!cancelled) {
          setCustomers(result.customers || [])
          setCustomerTotal(result.pagination?.total || 0)
          setManualChecks(result.manualChecks || [])
        }
        if (adminRole === 'owner' || adminRole === 'manager') {
          const accountsResponse = await fetch(`${apiUrl}/api/admin/customer-accounts`, { headers })
          const accounts = await accountsResponse.json() as { invitations?: AdminCustomerInvitation[]; message?: string }
          if (!accountsResponse.ok) throw new Error(accounts.message || 'Unable to load customer accounts.')
          if (!cancelled) setCustomerInvitations(accounts.invitations || [])
        }
      } else if (activeSection === 'analytics' || activeSection === 'journey') {
        const response = await fetch(`${apiUrl}/api/admin/analytics?days=${analyticsDays}`, { headers })
        const result = await response.json() as AdminAnalytics & { message?: string }
        if (!response.ok) throw new Error(result.message || 'Unable to load analytics.')
        if (!cancelled) setAnalytics(result)
        if (activeSection === 'journey') {
          const customersResponse = await fetch(`${apiUrl}/api/admin/customers?page=1`, { headers })
          const customerResult = await customersResponse.json() as { customers?: AdminCustomer[]; message?: string }
          if (!customersResponse.ok) throw new Error(customerResult.message || 'Unable to load customer journey.')
          if (!cancelled) setJourneyCustomers(customerResult.customers || [])
        }
      } else if (activeSection === 'tickets') {
        const response = await fetch(`${apiUrl}/api/admin/tickets?status=${encodeURIComponent(ticketStatus)}`, { headers })
        const result = await response.json() as { tickets?: AdminTicket[]; message?: string }
        if (!response.ok) throw new Error(result.message || 'Unable to load tickets.')
        if (!cancelled) setTickets(result.tickets || [])
      } else if (activeSection === 'team') {
        const response = await fetch(`${apiUrl}/api/admin/team`, { headers })
        const result = await response.json() as { admins?: AdminTeamMember[]; primaryAdmin?: string | null; message?: string }
        if (!response.ok) throw new Error(result.message || 'Unable to load admin team.')
        if (!cancelled) {
          setTeam(result.admins || [])
          setPrimaryAdmin(result.primaryAdmin || null)
        }
        const partnersResponse = await fetch(`${apiUrl}/api/admin/partners`, { headers })
        const partnerResult = await partnersResponse.json() as { accounts?: PartnerAccountOption[] }
        if (partnersResponse.ok && !cancelled) setPartnerOptions((partnerResult.accounts || []).filter((account) => account.role === 'partner' && account.status === 'active'))
      } else if (activeSection === 'failed') {
        const response = await fetch(`${apiUrl}/api/admin/failed-operations`, { headers })
        const result = await response.json() as AdminFailedOperations & { message?: string }
        if (!response.ok) throw new Error(result.message || 'Unable to load failed operations.')
        if (!cancelled) setFailedOps(result)
      } else if (activeSection === 'health') {
        const response = await fetch(`${apiUrl}/api/admin/health`, { headers })
        const result = await response.json() as AdminHealth & { message?: string }
        if (!response.ok) throw new Error(result.message || 'Unable to load system health.')
        if (!cancelled) setHealth(result)
      } else if (activeSection === 'audit') {
        const params = new URLSearchParams({ page: String(auditPage), action: auditAction, admin: auditAdminFilter })
        const response = await fetch(`${apiUrl}/api/admin/audit?${params}`, { headers })
        const result = await response.json() as AdminAuditLog & { message?: string }
        if (!response.ok) throw new Error(result.message || 'Unable to load the audit log.')
        if (!cancelled) setAuditLog(result)
      }
    }
    void load().catch((error: unknown) => {
      if (!cancelled) setSectionError(error instanceof Error ? error.message : 'Unable to load this section.')
    }).finally(() => {
      if (!cancelled) setSectionLoading(false)
    })
    return () => { cancelled = true }
  }, [authState, token, activeSection, customerSearch, customerPage, ticketStatus, sectionRefresh, adminRole, analyticsDays, auditPage, auditAction, auditAdminFilter])

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoginError('')
    setLoading(true)
    const data = new FormData(event.currentTarget)
    try {
      const response = await fetch(`${apiUrl}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: data.get('id'), password: data.get('password'), pin: data.get('pin') }),
      })
      const result = await response.json() as { token?: string; adminId?: string; role?: AdminRole; message?: string }
      if (!response.ok || !result.token) throw new Error(result.message || 'Unable to sign in.')
      if (!portal.roles.includes(result.role || 'owner')) {
        void fetch(`${apiUrl}/api/admin/logout`, { method: 'POST', headers: { Authorization: `Bearer ${result.token}` } }).catch(() => undefined)
        throw new Error(`This account signs in at ${window.location.origin}${portalForRole(result.role).path}`)
      }
      sessionStorage.setItem('scorenow-admin-token', result.token)
      setAdminId(result.adminId || 'Admin')
      setAdminRole(result.role || 'owner')
      setActiveSection(defaultAdminSection(result.role))
      setToken(result.token)
      setAuthState('signed-in')
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : 'Unable to sign in.')
    } finally {
      setLoading(false)
    }
  }

  const signOut = async () => {
    if (token) await fetch(`${apiUrl}/api/admin/logout`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } }).catch(() => undefined)
    sessionStorage.removeItem('scorenow-admin-token')
    setToken('')
    setAdminId('')
    setAdminRole('owner')
    setReport(null)
    setReportAuditId('')
    setActivity(null)
    setAuthState('signed-out')
  }

  const fetchReport = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setReport(null)
    setReportAuditId('')
    setReportError('')
    setReportPdfError('')
    setLoading(true)
    const data = new FormData(event.currentTarget)
    try {
      const response = await fetch(`${apiUrl}/api/admin/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          bureau,
          fullName: data.get('fullName'),
          pan: data.get('pan'),
          dateOfBirth: data.get('dateOfBirth'),
          gender: data.get('gender'),
          mobile: data.get('mobile'),
          email: data.get('email'),
          addressLine1: data.get('addressLine1'),
          city: data.get('city'),
          state: data.get('state'),
          pincode: data.get('pincode'),
          consent: data.get('clientConsent') === 'on',
        }),
      })
      const result = await response.json() as { report?: ReportDetail; auditId?: string; message?: string }
      if (response.status === 401) {
        await signOut()
        throw new Error('Admin session expired. Sign in again.')
      }
      if (!response.ok || !result.report) throw new Error(result.message || 'Unable to fetch this report.')
      setReport(result.report)
      setReportAuditId(result.auditId || '')
    } catch (error) {
      setReportError(error instanceof Error ? error.message : 'Unable to fetch this report.')
    } finally {
      setLoading(false)
      refreshActivity()
    }
  }

  const downloadAdminReportPdf = async (reportId: string, reportBureau: BureauId | string, source: 'admin' | 'customer' = 'admin') => {
    if (!reportId || !token) return
    setReportPdfLoadingId(reportId)
    setReportPdfError('')
    try {
      const path = source === 'customer' ? `customer-reports/${reportId}/pdf` : `reports/${reportId}/pdf`
      const response = await fetch(`${apiUrl}/api/admin/${path}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!response.ok) {
        const result = await response.json().catch(() => null) as { message?: string } | null
        throw new Error(result?.message || 'Unable to download this report.')
      }
      const blob = await response.blob()
      const summary = response.headers.get('X-Report-Source') === 'scorenow-summary'
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `ScoreNow-${reportBureau}-report${summary ? '-scorenow-summary' : ''}.${blob.type.includes('html') ? 'html' : 'pdf'}`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      if (summary) setReportPdfError('The original bureau report is no longer available for this check, so a Scorenow summary was downloaded instead.')
    } catch (error) {
      setReportPdfError(error instanceof Error ? error.message : 'Unable to download this report.')
    } finally {
      setReportPdfLoadingId('')
    }
  }

  const acceptTeamInvitation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true)
    setTeamNotice('')
    const form = new FormData(event.currentTarget)
    try {
      const response = await fetch(`${apiUrl}/api/admin/team/invitations/accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: teamInviteToken, password: form.get('password'), pin: form.get('pin') }),
      })
      const result = await response.json() as { token?: string; adminId?: string; role?: AdminRole; message?: string }
      if (!response.ok || !result.token) throw new Error(result.message || 'Unable to accept this invitation.')
      sessionStorage.setItem('scorenow-admin-token', result.token)
      // Older invite links point at /admin; send the new account to the sign-in portal for its role.
      const rolePortal = portalForRole(result.role || 'support')
      if (rolePortal.path !== portal.path) {
        window.location.replace(rolePortal.path)
        return
      }
      setAdminId(result.adminId || 'Admin')
      setAdminRole(result.role || 'support')
      setActiveSection(defaultAdminSection(result.role))
      setToken(result.token)
      setTeamInviteToken('')
      window.history.replaceState(null, '', portal.path)
      setAuthState('signed-in')
    } catch (error) {
      setTeamNotice(error instanceof Error ? error.message : 'Unable to accept this invitation.')
    } finally {
      setLoading(false)
    }
  }

  const createCustomerInvite = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formElement = event.currentTarget
    setSectionLoading(true)
    setSectionError('')
    const form = new FormData(event.currentTarget)
    try {
      const response = await fetch(`${apiUrl}/api/admin/customer-invitations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ fullName: form.get('fullName'), mobile: form.get('mobile'), email: form.get('email') }),
      })
      const result = await response.json() as { message?: string }
      if (!response.ok) throw new Error(result.message || 'Unable to create the customer invitation.')
      setTeamNotice(result.message || 'Customer invitation recorded.')
      formElement.reset()
      setSectionRefresh((refresh) => refresh + 1)
    } catch (error) {
      setSectionError(error instanceof Error ? error.message : 'Unable to create the customer invitation.')
    } finally {
      setSectionLoading(false)
    }
  }

  const openCustomerDetail = (customerId: string) => {
    setCustomerDetail(null)
    setCustomerDetailError('')
    setCustomerDetailId(customerId)
  }

  const closeDialogs = () => {
    setStatusDialog(null)
    setFollowUpTarget(null)
    setDialogError('')
  }

  const submitCustomerStatus = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!statusDialog) return
    const reason = String(new FormData(event.currentTarget).get('reason') || '').trim()
    const nextStatus = statusDialog.status === 'blocked' ? 'active' : 'blocked'
    setDialogBusy(true)
    setDialogError('')
    try {
      const response = await fetch(`${apiUrl}/api/admin/customers/${statusDialog.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ status: nextStatus, reason }),
      })
      const result = await response.json() as { message?: string }
      if (!response.ok) throw new Error(result.message || 'Unable to update this customer.')
      setActionNotice({ tone: 'info', text: `${statusDialog.name} is now ${nextStatus === 'blocked' ? 'blocked' : 'active'}.` })
      closeDialogs()
      setSectionRefresh((refresh) => refresh + 1)
      setCustomerDetailRefresh((refresh) => refresh + 1)
    } catch (error) {
      setDialogError(error instanceof Error ? error.message : 'Unable to update this customer.')
    } finally {
      setDialogBusy(false)
    }
  }

  const submitFollowUp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!followUpTarget) return
    const note = String(new FormData(event.currentTarget).get('note') || '').trim()
    setDialogBusy(true)
    setDialogError('')
    try {
      const response = await fetch(`${apiUrl}/api/admin/customers/${followUpTarget.id}/follow-up`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ note, stage: followUpTarget.stage }),
      })
      const result = await response.json() as { message?: string }
      if (!response.ok) throw new Error(result.message || 'Unable to create the follow-up.')
      setActionNotice({ tone: 'info', text: result.message || 'Follow-up created.' })
      closeDialogs()
      setCustomerDetailRefresh((refresh) => refresh + 1)
      setSectionRefresh((refresh) => refresh + 1)
    } catch (error) {
      setDialogError(error instanceof Error ? error.message : 'Unable to create the follow-up.')
    } finally {
      setDialogBusy(false)
    }
  }

  const retryReportRequest = async (requestId: string) => {
    setRetryingId(requestId)
    setActionNotice(null)
    try {
      const response = await fetch(`${apiUrl}/api/admin/report-requests/${requestId}/retry`, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token },
      })
      const result = await response.json() as { ok?: boolean; message?: string }
      if (!response.ok) throw new Error(result.message || 'Unable to retry this report.')
      setActionNotice({ tone: result.ok ? 'info' : 'error', text: result.message || 'Retry finished.' })
    } catch (error) {
      setActionNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to retry this report.' })
    } finally {
      setRetryingId('')
      refreshActivity()
      setSectionRefresh((refresh) => refresh + 1)
      setCustomerDetailRefresh((refresh) => refresh + 1)
    }
  }

  const exportActivity = async () => {
    setExportingActivity(true)
    setActivityError('')
    try {
      const params = new URLSearchParams({ q: activityQuery, ...activityFilters })
      const response = await fetch(`${apiUrl}/api/admin/activity/export?${params}`, { headers: { Authorization: 'Bearer ' + token } })
      if (!response.ok) {
        const result = await response.json().catch(() => null) as { message?: string } | null
        throw new Error(result?.message || 'Unable to export activity.')
      }
      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = url
      link.download = `scorenow-activity-${new Date().toISOString().slice(0, 10)}.csv`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      setActivityError(error instanceof Error ? error.message : 'Unable to export activity.')
    } finally {
      setExportingActivity(false)
    }
  }

  const updateActivityFilter = (key: keyof typeof activityFilters, value: string) => {
    if (activityFilters[key] === value) return
    setActivityLoading(true)
    setActivityPage(1)
    setActivityFilters((filters) => ({ ...filters, [key]: value }))
  }

  const clearActivityFilters = () => {
    setActivityLoading(true)
    setActivityPage(1)
    setActivitySearch('')
    setActivityQuery('')
    setActivityFilters({ paymentStatus: '', reportStatus: '', bureau: '', from: '', to: '' })
  }

  const updateTicket = async (ticket: AdminTicket, status: AdminTicket['status'], assignedTo: string | null = ticket.assigned_to) => {
    setSectionLoading(true)
    setSectionError('')
    try {
      const response = await fetch(`${apiUrl}/api/admin/tickets/${ticket.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status, assignedTo }),
      })
      const result = await response.json() as { message?: string }
      if (!response.ok) throw new Error(result.message || 'Unable to update ticket.')
      setSectionRefresh((refresh) => refresh + 1)
    } catch (error) {
      setSectionError(error instanceof Error ? error.message : 'Unable to update ticket.')
    } finally {
      setSectionLoading(false)
    }
  }

  const replyToAdminTicket = async (event: FormEvent<HTMLFormElement>, ticketId: string) => {
    event.preventDefault()
    const formElement = event.currentTarget
    const message = String(new FormData(formElement).get('message') || '').trim()
    setSectionLoading(true)
    setSectionError('')
    try {
      const response = await fetch(`${apiUrl}/api/admin/tickets/${ticketId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ message }),
      })
      const result = await response.json() as { message?: string }
      if (!response.ok) throw new Error(result.message || 'Unable to send ticket reply.')
      formElement.reset()
      setSectionRefresh((refresh) => refresh + 1)
    } catch (error) {
      setSectionError(error instanceof Error ? error.message : 'Unable to send ticket reply.')
    } finally {
      setSectionLoading(false)
    }
  }

  const inviteAdmin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formElement = event.currentTarget
    setSectionLoading(true)
    setSectionError('')
    setInviteNotice('')
    const form = new FormData(event.currentTarget)
    try {
      const response = await fetch(`${apiUrl}/api/admin/team/invitations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify(Object.fromEntries(form.entries())),
      })
      const result = await response.json() as { invitationUrl?: string; active?: boolean; message?: string }
      if (!response.ok || (!result.invitationUrl && !result.active)) throw new Error(result.message || 'Unable to add this admin.')
      setInviteUrl(result.invitationUrl ?? '')
      setInviteNotice(result.active ? 'Admin account created. They can sign in now with the email, password and PIN you set.' : '')
      setSectionRefresh((refresh) => refresh + 1)
      formElement.reset()
    } catch (error) {
      setSectionError(error instanceof Error ? error.message : 'Unable to add this admin.')
    } finally {
      setSectionLoading(false)
    }
  }

  const setTeamMemberStatus = async (member: AdminTeamMember) => {
    setSectionLoading(true)
    setSectionError('')
    try {
      const response = await fetch(`${apiUrl}/api/admin/team/${encodeURIComponent(member.email)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: member.status === 'disabled' ? 'active' : 'disabled' }),
      })
      const result = await response.json() as { message?: string }
      if (!response.ok) throw new Error(result.message || 'Unable to update admin status.')
      setSectionRefresh((refresh) => refresh + 1)
    } catch (error) {
      setSectionError(error instanceof Error ? error.message : 'Unable to update admin status.')
    } finally {
      setSectionLoading(false)
    }
  }

  const updateTeamCredentials = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!credentialTarget) return
    const form = new FormData(event.currentTarget)
    const field = (name: string) => String(form.get(name) ?? '').trim()
    const body = {
      email: field('email') || undefined,
      password: field('password') || undefined,
      pin: field('pin') || undefined,
    }
    setSectionLoading(true)
    setSectionError('')
    try {
      const response = await fetch(`${apiUrl}/api/admin/team/${encodeURIComponent(credentialTarget.email)}/credentials`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      })
      const result = await response.json() as { message?: string }
      if (!response.ok) throw new Error(result.message || 'Unable to update admin credentials.')
      setCredentialTarget(null)
      setSectionRefresh((refresh) => refresh + 1)
    } catch (error) {
      setSectionError(error instanceof Error ? error.message : 'Unable to update admin credentials.')
    } finally {
      setSectionLoading(false)
    }
  }

  const searchTerm = activitySearch.trim().toLowerCase()
  const activityTotalPages = activity
    ? Math.max(1, Math.ceil(Math.max(activity.pagination.totalPayments, activity.pagination.totalAdminReports) / activity.pagination.pageSize))
    : 1
  const matchingPayments = activity?.payments ?? []
  const matchingAdminReports = (activity?.adminReports ?? []).filter((item) =>
    `${item.full_name ?? ''} ${item.mobile_last4} ${item.bureau} ${item.status} ${item.admin_id}`
      .toLowerCase().includes(searchTerm))

  useEffect(() => {
    if (activeSection !== 'neha' || authState !== 'signed-in' || !token) return
    setNehaLoading(true)
    fetch(`${apiUrl}/api/neha/conversations?role=${adminRole}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Could not load conversations')
        const result = await response.json() as { conversations?: Array<{ id: string; customer_id: string; assigned_to_id: string | null; assigned_to_role: string | null; status: string; created_at: string }> }
        setNehaConversations(result.conversations || [])
      })
      .catch((error) => {
        console.error('Failed to load Neha conversations', error)
        setActionNotice({ tone: 'error', text: 'Could not load conversations' })
      })
      .finally(() => setNehaLoading(false))
  }, [activeSection, authState, token, adminRole])

  useEffect(() => {
    if (!nehaSelectedConversation || authState !== 'signed-in' || !token) return
    fetch(`${apiUrl}/api/neha/messages/${nehaSelectedConversation}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Could not load messages')
        const result = await response.json() as { messages?: Array<{ id: string; sender_name: string; sender_type: string; message: string; created_at: string }> }
        setNehaMessages(result.messages || [])
      })
      .catch((error) => {
        console.error('Failed to load messages', error)
        setActionNotice({ tone: 'error', text: 'Could not load messages' })
      })
  }, [nehaSelectedConversation, authState, token])

  const failedOpsCount = attention ? attention.failed_reports + attention.stuck_reports + attention.stuck_payments : 0
  const baseAdminSections: {
    id: AdminSectionId
    label: string
    icon: typeof House
    roles: AdminRole[]
    badge?: number
  }[] = [
    { id: 'overview', label: 'Overview', icon: House, roles: ['owner', 'manager'] },
    { id: 'customers', label: 'Customers', icon: Users, roles: ['owner', 'manager', 'support'] },
    { id: 'reports', label: 'Credit score checker', icon: FileSearch, roles: agentAccess.canCheckBureau ? ['owner', 'manager', 'agent'] : ['owner', 'manager'] },
    { id: 'analytics', label: 'Analytics', icon: BarChart3, roles: ['owner', 'manager', 'analyst'] },
    { id: 'tickets', label: 'Helpline tickets', icon: MessageCircle, roles: ['owner', 'manager', 'support'], badge: attention?.open_tickets },
    { id: 'neha', label: 'Neha Assistant', icon: MessageCircle, roles: ['owner', 'manager', 'support', 'agent'] },
    { id: 'customerRequests', label: 'Customer requests', icon: Headphones, roles: ['owner', 'manager', 'support'] },
    { id: 'journey', label: 'Signup journey', icon: TrendingUp, roles: ['owner', 'manager', 'analyst'] },
    { id: 'failed', label: 'Failed operations', icon: AlertTriangle, roles: ['owner', 'manager'], badge: failedOpsCount },
    { id: 'health', label: 'System health', icon: Gauge, roles: ['owner', 'manager'] },
    { id: 'audit', label: 'Audit log', icon: ShieldCheck, roles: ['owner', 'manager'] },
    { id: 'team', label: 'Manage admins', icon: LockKeyhole, roles: ['owner'] },
    { id: 'agentTypes', label: 'Agent types', icon: Users, roles: ['owner', 'manager'] },
    { id: 'crm', label: 'CRM', icon: Users, roles: ['owner', 'manager', 'support', 'agent', 'partner'] },
    { id: 'hr', label: hrAccess === 'admin' ? 'People & HR' : 'My HR', icon: Briefcase, roles: hrAccess ? ['owner', 'manager', 'support', 'analyst', 'agent'] : [] },
    { id: 'finOverview', label: 'Finance Overview', icon: BadgeIndianRupee, roles: ['owner'] },
    { id: 'finCustomers', label: 'Customer Ledger', icon: BadgeIndianRupee, roles: ['owner'] },
    { id: 'finTransactions', label: 'Transactions', icon: BadgeIndianRupee, roles: ['owner'] },
    { id: 'finDues', label: 'Outstanding Dues', icon: BadgeIndianRupee, roles: ['owner'] },
    { id: 'finInvoices', label: 'Invoices & Tax', icon: BadgeIndianRupee, roles: ['owner'] },
    { id: 'finPayroll', label: 'Payroll & Salaries', icon: BadgeIndianRupee, roles: ['owner'] },
    { id: 'finCommissions', label: 'Commissions', icon: BadgeIndianRupee, roles: ['owner'] },
    { id: 'finExpenses', label: 'Expenses', icon: BadgeIndianRupee, roles: ['owner'] },
    { id: 'finVendors', label: 'Vendor Payments', icon: BadgeIndianRupee, roles: ['owner'] },
    { id: 'finReconciliation', label: 'Reconciliation', icon: BadgeIndianRupee, roles: ['owner'] },
    { id: 'finReports', label: 'Financial Reports', icon: BadgeIndianRupee, roles: ['owner'] },
    { id: 'finBudgets', label: 'Budget Management', icon: BadgeIndianRupee, roles: ['owner'] },
    { id: 'finSettings', label: 'Finance Settings', icon: BadgeIndianRupee, roles: ['owner'] },
    { id: 'partnerApplications', label: 'Partner Application Review', icon: FileCheck2, roles: ['owner', 'manager'] },
    { id: 'work', label: 'My verification tasks', icon: FileCheck2, roles: ['agent', 'legal_team'] },
    { id: 'content', label: 'Site content', icon: Settings, roles: ['owner', 'manager'] },
    { id: 'website', label: 'Website editor', icon: Settings, roles: ['owner'] },
    { id: 'mobileApp', label: 'Mobile app', icon: Smartphone, roles: ['owner'] },
    { id: 'testimonials', label: 'Testimonials', icon: Star, roles: ['owner'] },
    { id: 'partners', label: 'Partners & agents', icon: Handshake, roles: ['owner'] },
    { id: 'partnerOnboarding', label: 'Partner onboarding', icon: FileCheck2, roles: ['owner'] },
    { id: 'monitor', label: 'Partner monitor', icon: ShieldCheck, roles: ['owner', 'manager'] },
    { id: 'assessments', label: 'Health assessments', icon: ShieldCheck, roles: ['owner', 'manager', 'support'] },
    { id: 'ops', label: 'Operations', icon: Settings, roles: ['owner', 'manager', 'support', 'analyst'] },
    { id: 'legalCases', label: 'Legal cases', icon: FileCheck2, roles: ['owner', 'manager', 'legal_team'] },
    { id: 'portal', label: adminRole === 'partner' ? 'Refer a customer' : 'My referrals', icon: Handshake, roles: ['partner', 'agent'] },
    { id: 'applications', label: 'Application progress', icon: Clock3, roles: ['partner'] },
    { id: 'earnings', label: 'Earnings', icon: BadgeIndianRupee, roles: ['partner'] },
    { id: 'agents', label: 'My agents', icon: Users, roles: ['partner'] },
    { id: 'followups', label: 'Follow-ups', icon: CalendarDays, roles: ['partner', 'agent'] },
  ]
  const adminSections = baseAdminSections.map((section) => section.badge ? section : { ...section, badge: workNotifications.countsBySection[section.id] })
  // Sections that need a module the Super Admin has not granted this account are hidden; the API enforces the same rule.
  const sectionModules: Partial<Record<AdminSectionId, string[]>> = {
    overview: ['overview'], customers: ['customers'], reports: ['reports'], analytics: ['analytics'], tickets: ['tickets'],
    journey: ['customers', 'analytics'], failed: ['failed'], health: ['health'], audit: ['audit'], crm: ['crm'], leads: ['crm'],
    content: ['content'], website: ['content'], monitor: ['monitor'], customerRequests: ['crm'], partnerApplications: ['crm'], assessments: ['assessments'], ops: ['ops'],
  }
  const sectionAllowedByModules = (id: AdminSectionId) => !adminModules || (sectionModules[id] ?? []).every((module) => adminModules.includes(module))
  const filteredAdminSections = adminSections.filter((section) => (section.roles.includes(adminRole) && sectionAllowedByModules(section.id)) || (isPartnerRole && partnerPages.includes(section.id)))
  // Super Admin sees CRM right after Overview and Partner Application Review right after Analytics.
  const visibleAdminSections = (() => {
    if (adminRole !== 'owner') return filteredAdminSections
    const rest = filteredAdminSections.filter((section) => section.id !== 'crm' && section.id !== 'partnerApplications')
    const placeAfter = (list: typeof rest, afterId: AdminSectionId, id: AdminSectionId) => {
      const moved = filteredAdminSections.find((section) => section.id === id)
      const index = list.findIndex((section) => section.id === afterId)
      if (!moved) return list
      return index < 0 ? [...list, moved] : [...list.slice(0, index + 1), moved, ...list.slice(index + 1)]
    }
    return placeAfter(placeAfter(rest, 'overview', 'crm'), 'analytics', 'partnerApplications')
  })()
  const mobileAdminPriority: AdminSectionId[] = ['overview', 'customers', 'reports', 'tickets', 'legalCases', 'portal', 'applications', 'earnings', 'work', 'crm', 'followups']
  const mobileAdminSections = [
    ...mobileAdminPriority.map((id) => visibleAdminSections.find((section) => section.id === id))
      .filter((section): section is (typeof visibleAdminSections)[number] => Boolean(section)),
    ...visibleAdminSections.filter((section) => !mobileAdminPriority.includes(section.id)),
  ].slice(0, 4)
  const mobileAdminIcons: Partial<Record<AdminSectionId, string>> = {
    overview: '/icons-3d/image-953d8caf7b33e789.png',
    customers: '/icons-3d/image-323f6902b5183bba.png',
    reports: '/icons-3d/image-595dc8b28b982a37.png',
    tickets: '/icons-3d/image-7e7a446b84557e61.png',
    legalCases: '/icons-3d/image-595dc8b28b982a37.png',
    portal: '/icons-3d/image-1d4a9bf1ec71ab79.png',
  }
  const openNotificationSection = (section: string) => {
    if (visibleAdminSections.some((item) => item.id === section)) changeAdminSection(section as AdminSectionId)
  }
  const changeAdminSection = (section: AdminSectionId) => {
    setMobileAdminMenuOpen(false)
    setSectionError('')
    setActionNotice(null)
    // Re-selecting the current section triggers a refresh instead of a loading state that never resolves.
    if (section === activeSection) {
      if (section === 'overview') refreshActivity()
      else if (section !== 'reports') {
        setSectionLoading(true)
        setSectionRefresh((refresh) => refresh + 1)
      }
      return
    }
    setActiveSection(section)
    if (window.matchMedia('(max-width: 800px)').matches) window.scrollTo({ top: 0 })
    if (section !== 'overview' && section !== 'reports') setSectionLoading(true)
  }
  const sectionHasData: Record<AdminSectionId, boolean> = {
    overview: Boolean(activity), reports: Boolean(report), customers: customers.length > 0, analytics: Boolean(analytics),
    journey: Boolean(analytics) && journeyCustomers.length > 0, tickets: tickets.length > 0, team: team.length > 0 || Boolean(primaryAdmin), neha: nehaConversations.length > 0, legalCases: true, customerRequests: true, website: true, mobileApp: true,
    failed: Boolean(failedOps), health: Boolean(health), audit: Boolean(auditLog), partners: true, partnerOnboarding: true, portal: true, applications: true, earnings: true, monitor: true, crm: true, leads: true, partnerApplications: true, agentTypes: true, work: true, content: true, agents: true, followups: true, testimonials: true, assessments: true, ops: true, hr: true, finOverview: true, finCustomers: true, finTransactions: true, finDues: true, finInvoices: true, finPayroll: true, finCommissions: true, finExpenses: true, finVendors: true, finReconciliation: true, finReports: true, finBudgets: true, finSettings: true,
  }
  const sectionIsLoading = activeSection === 'overview' ? activityLoading : activeSection === 'reports' ? loading : sectionLoading
  const canManageCustomers = adminRole === 'owner' || adminRole === 'manager'
  const hasActivityFilters = Boolean(activityQuery || Object.values(activityFilters).some(Boolean))
  const journeyStageCounts = journeyCustomers.reduce<Record<string, number>>((counts, customer) => ({ ...counts, [customer.journey_stage]: (counts[customer.journey_stage] || 0) + 1 }), {})
  const visibleJourneyCustomers = journeyStage ? journeyCustomers.filter((customer) => customer.journey_stage === journeyStage) : journeyCustomers
  const ticketQuery = ticketSearch.trim().toLowerCase()
  const visibleTickets = tickets.filter((ticket) =>
    (ticketAssignee === '' || (ticketAssignee === 'me' ? ticket.assigned_to === adminId : ticketAssignee === 'unassigned' ? !ticket.assigned_to : ticket.assigned_to === ticketAssignee)) &&
    (!ticketQuery || `${ticket.subject} ${ticket.requester_name} ${ticket.requester_mobile} ${ticket.message}`.toLowerCase().includes(ticketQuery)))
  const ticketAssignees = [...new Set(tickets.map((ticket) => ticket.assigned_to).filter((value): value is string => Boolean(value) && value !== adminId))]
  const analyticsRevenue = analytics ? analytics.trend.reduce((sum, day) => sum + day.revenue, 0) : 0
  const analyticsOrders = analytics ? analytics.trend.reduce((sum, day) => sum + day.paid_orders, 0) : 0
  const analyticsReportsDone = analytics ? analytics.trend.reduce((sum, day) => sum + day.reports_completed, 0) : 0
  const analyticsReportsFailed = analytics ? analytics.trend.reduce((sum, day) => sum + day.reports_failed, 0) : 0
  const funnelStart = analytics?.funnel[0]?.count || 0
  const funnelPaid = analytics?.funnel[3]?.count || 0
  const auditTotalPages = auditLog ? Math.max(1, Math.ceil(auditLog.pagination.total / auditLog.pagination.pageSize)) : 1
  const customerTotalPages = Math.max(1, Math.ceil(customerTotal / 50))

  const sendNehaMessage = async () => {
    if (!nehaSelectedConversation || !nehaMessageInput.trim()) return
    setNehaSendingMessage(true)
    try {
      const response = await fetch(`${apiUrl}/api/neha/send-message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ conversationId: nehaSelectedConversation, message: nehaMessageInput.trim() }),
      })
      const result = await response.json() as { message?: { id: string; message: string; sender_name: string; sender_type: string; created_at: string } }
      if (!response.ok) throw new Error(result.message?.message || 'Could not send message')
      
      if (result.message) {
        setNehaMessages(prev => [...prev, {
          id: result.message!.id,
          sender_name: result.message!.sender_name,
          sender_type: result.message!.sender_type,
          message: result.message!.message,
          created_at: result.message!.created_at,
        }])
      }
      setNehaMessageInput('')
      setActionNotice({ tone: 'info', text: 'Message sent successfully.' })
    } catch (error) {
      setActionNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Could not send message. Please try again.' })
    } finally {
      setNehaSendingMessage(false)
    }
  }

  if (authState === 'checking') return <BrandLoader label="Opening your secure workspace…" />
  const isAgentShell = authState === 'signed-in' && adminRole === 'agent'
  const agentPills = isAgentShell ? [
    ...(visibleAdminSections.some((section) => section.id === 'crm') ? [
      { key: 'dash', label: 'Dashboard', badge: 0, active: activeSection === 'crm' && !agentLeadsTab, onClick: () => { setAgentLeadsTab(false); changeAdminSection('crm'); window.scrollTo({ top: 0, behavior: 'smooth' }) } },
      { key: 'leads', label: 'Leads', badge: 0, active: activeSection === 'crm' && agentLeadsTab, onClick: () => { setAgentLeadsTab(true); changeAdminSection('crm'); window.setTimeout(() => document.getElementById('ld-leads')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80) } },
    ] : []),
    ...visibleAdminSections.filter((section) => section.id !== 'crm').map((section) => ({
      key: section.id, label: section.id === 'work' ? 'Verification tasks' : section.label, badge: section.badge ?? 0,
      active: activeSection === section.id, onClick: () => { setAgentLeadsTab(false); changeAdminSection(section.id) },
    })),
  ] : []

  if (authState === 'signed-in' && adminRole === 'partner') {
    const enabled = new Set(visibleAdminSections.map((section) => section.id))
    const legacy: Partial<Record<LegacySection, ReactNode>> = {
      ...(enabled.has('crm') || enabled.has('leads') ? { leads: <CrmHub token={token} refreshKey={sectionRefresh} role={adminRole} who={adminId} /> } : {}),
      ...(enabled.has('portal') ? { refer: <PartnerPortal token={token} role="partner" page="refer" refreshKey={sectionRefresh} /> } : {}),
      ...(enabled.has('applications') ? { progress: <PartnerPortal token={token} role="partner" page="applications" refreshKey={sectionRefresh} /> } : {}),
      ...(enabled.has('earnings') ? { earn: <PartnerPortal token={token} role="partner" page="earnings" refreshKey={sectionRefresh} /> } : {}),
      ...(enabled.has('agents') ? { agents: <PartnerAgentsPanel token={token} refreshKey={sectionRefresh} /> } : {}),
      ...(enabled.has('followups') ? { follow: <FollowUpsPanel token={token} refreshKey={sectionRefresh} role="partner" /> } : {}),
    }
    return <Suspense fallback={<BrandLoader label="Loading your workspace" />}><PartnerWorkspace token={token} adminId={adminId} legacy={legacy} onSignOut={() => void signOut()} banner={<AdminSessionExpiryBanner token={token} onExpired={signOut} />} /></Suspense>
  }

  return (
    <Suspense fallback={<BrandLoader label="Loading" />}>
    <main className={`admin-shell${isAgentShell ? ' agent-shell' : ''}`}>
      <NotificationToast toast={workNotifications.toast} onOpen={openNotificationSection} onDismiss={workNotifications.dismissToast} />
      {isAgentShell ? <header className="agent-top">
        <a className="agent-brand" href={window.location.pathname}><img src="/scorenow-logo-2026-transparent.png" alt="Scorenow – Improve Your Credit Score" /></a>
        <nav className="agent-pills" aria-label="Agent sections">
          {agentPills.map((pill) => <button key={pill.key} type="button" className={pill.active ? 'on' : ''} aria-current={pill.active ? 'page' : undefined} onClick={pill.onClick}>{pill.label}{Boolean(pill.badge) && <em>{pill.badge}</em>}</button>)}
        </nav>
        <div className="agent-desk"><b>Agent desk</b><span>{agentAccess.label || adminId}</span></div>
        <NotificationBell items={workNotifications.items} total={workNotifications.total} onOpenSection={openNotificationSection} />
        <button className="agent-signout" type="button" onClick={() => void signOut()}><LockKeyhole /> Sign out</button>
      </header> : <header className="admin-header"><Brand href={window.location.pathname} />{authState === 'signed-in' && serviceMode && (serviceMode.paymentsMode === 'simulated' || serviceMode.demoMode) && <span className="admin-mode-badge" title="Payments or reports are not live. Revenue and reports shown may be test data."><AlertTriangle /> Test mode{serviceMode.paymentsMode === 'simulated' ? ' · simulated payments' : ''}{serviceMode.demoMode ? ' · demo reports' : ''}</span>}<div><span>SECURE OPERATIONS</span><strong>{authState === 'signed-in' ? adminId : 'Administrator access'}</strong></div>{authState === 'signed-in' && <NotificationBell items={workNotifications.items} total={workNotifications.total} onOpenSection={openNotificationSection} />}{authState === 'signed-in' && <button className="button button-outline" type="button" onClick={() => void signOut()}><LockKeyhole /> Sign out</button>}</header>}
      {authState === 'signed-out' ? <section className="admin-login-wrap">
        {teamInviteToken ? <>
          <div className="admin-heading"><span>ADMIN INVITATION</span><h1>Set up your admin account</h1><p>Create your private password and 6-digit PIN to accept this one-time invitation.</p></div>
          <form className="dashboard-card admin-login-form" onSubmit={(event) => void acceptTeamInvitation(event)}>
            <label>Password<input name="password" type="password" minLength={12} autoComplete="new-password" required /></label>
            <label>6-digit security PIN<input name="pin" type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="new-password" required /></label>
            {teamNotice && <p className="dashboard-notice error" role="alert">{teamNotice}</p>}
            <button className="button button-primary" type="submit" disabled={loading}>{loading ? 'Activating account…' : <>Accept invitation <ArrowRight /></>}</button>
          </form>
        </> : <PortalLogin portal={portal} loading={loading} error={loginError} onSubmit={signIn} />}
      </section> : <div className="admin-layout">
        {mobileAdminMenuOpen && <button className="admin-mobile-backdrop" type="button" aria-label="Close all sections menu" onClick={() => setMobileAdminMenuOpen(false)} />}
        <aside className={`admin-sidebar${mobileAdminMenuOpen ? ' is-mobile-menu-open' : ''}`}>
          <div className="admin-sidebar-identity"><span>ADMINISTRATOR</span><strong>{adminId}</strong><small>{adminRole}{adminRole === 'agent' && agentAccess.label ? ` · ${agentAccess.label}` : ''}</small></div>
          <AdminSessionExpiryBanner token={token} onExpired={signOut} />
          <nav id="admin-mobile-sections" aria-label="Admin sections">{visibleAdminSections.map((section) => {
            const Icon = section.icon
            if (section.id.startsWith('fin')) {
              if (section.id !== 'finOverview') return null
              const open = financeOpen
              return <div key="finance-group" className="admin-nav-group">
                <button type="button" className={activeSection.startsWith('fin') ? 'active' : ''} aria-expanded={open} onClick={() => { if (open) setFinanceOpen(false); else { setFinanceOpen(true); changeAdminSection('finOverview') } }}><Icon /><span>Finance</span><ChevronRight className={open ? 'admin-nav-chevron open' : 'admin-nav-chevron'} /></button>
                {open && <ul className="admin-nav-sub">{visibleAdminSections.filter((item) => item.id.startsWith('fin')).map((item) => <li key={item.id}><button type="button" className={activeSection === item.id ? 'active' : ''} onClick={() => changeAdminSection(item.id)}>{item.label}</button></li>)}</ul>}
              </div>
            }
            return <button key={section.id} type="button" className={activeSection === section.id ? 'active' : ''} onClick={() => changeAdminSection(section.id)}><Icon /><span>{section.label}</span>{Boolean(section.badge) && <em className="admin-nav-badge" aria-label={`${section.badge} need attention`}>{section.badge}</em>}</button>
          })}</nav>
          <p>Private operations workspace</p>
        </aside>
        <div className="admin-content">
        {sectionIsLoading && !sectionHasData[activeSection] && <BrandLoader label={`Loading ${({ overview: 'activity', reports: 'the credit report', tickets: 'support tickets', customers: 'customer records', team: 'admin team', analytics: 'analytics', journey: 'the signup journey', failed: 'failed operations', health: 'system health', audit: 'the audit log', neha: 'conversations' } as Record<AdminSectionId, string>)[activeSection] ?? 'your workspace'}…`} />}
        {actionNotice && <p className={`dashboard-notice ${actionNotice.tone} admin-action-notice`} role="status">{actionNotice.text}<button type="button" aria-label="Dismiss" onClick={() => setActionNotice(null)}><X /></button></p>}
        {sectionError && activeSection !== 'overview' && <p className="dashboard-notice error" role="alert">{sectionError}</p>}
        {activeSection !== 'overview' && <div className="admin-section-actions"><button className="button button-outline" type="button" onClick={() => { setSectionLoading(true); setSectionRefresh((refresh) => refresh + 1) }} disabled={sectionLoading}><Spinner size={16} active={sectionLoading} /> {sectionLoading ? 'Refreshing…' : 'Refresh section'}</button></div>}
        {activeSection === 'overview' ? <>
        <div className="admin-heading"><span>SECURE OPERATIONS</span><h1>Admin overview</h1><p>Review customer activity, payment outcomes, and bureau report requests.</p></div>
        <section className="admin-activity" aria-label="Admin activity">
          {attention && <div className="admin-attention" aria-label="Needs attention">
            {attention.failed_reports + attention.stuck_reports > 0 && <button type="button" className="admin-attention-item danger" onClick={() => changeAdminSection('failed')}><AlertTriangle /><span><strong>{attention.failed_reports + attention.stuck_reports}</strong> paid report{attention.failed_reports + attention.stuck_reports === 1 ? '' : 's'} failed or stuck</span><ArrowRight /></button>}
            {attention.stuck_payments > 0 && <button type="button" className="admin-attention-item warn" onClick={() => changeAdminSection('failed')}><Clock3 /><span><strong>{attention.stuck_payments}</strong> payment{attention.stuck_payments === 1 ? '' : 's'} pending over 30 min</span><ArrowRight /></button>}
            {attention.open_tickets > 0 && <button type="button" className="admin-attention-item info" onClick={() => changeAdminSection('tickets')}><MessageCircle /><span><strong>{attention.open_tickets}</strong> open ticket{attention.open_tickets === 1 ? '' : 's'}{attention.unassigned_tickets ? ` · ${attention.unassigned_tickets} unassigned` : ''}</span><ArrowRight /></button>}
            {attention.failed_admin_checks > 0 && <button type="button" className="admin-attention-item warn" onClick={() => changeAdminSection('failed')}><FileSearch /><span><strong>{attention.failed_admin_checks}</strong> manual bureau check{attention.failed_admin_checks === 1 ? '' : 's'} failed this week</span><ArrowRight /></button>}
            {attention.failed_reports + attention.stuck_reports + attention.stuck_payments + attention.open_tickets + attention.failed_admin_checks === 0 && <span className="admin-attention-item ok"><Check /> All clear: nothing needs attention right now</span>}
          </div>}
          <div className="admin-activity-toolbar">
            <label className="admin-activity-search"><Search /><input aria-label="Search customer payments" type="search" value={activitySearch} onChange={(event) => setActivitySearch(event.target.value)} placeholder="Search by customer name, mobile, or email" /></label>
            <div className="admin-toolbar-actions">
              <button className="button button-outline" type="button" onClick={() => void exportActivity()} disabled={exportingActivity}><Download /> {exportingActivity ? 'Exporting…' : 'Export CSV'}</button>
              <button className="button button-outline" type="button" onClick={refreshActivity} disabled={activityLoading}><Spinner size={16} active={activityLoading} /> {activityLoading ? 'Refreshing…' : 'Refresh'}</button>
            </div>
          </div>
          <div className="admin-filter-bar" aria-label="Filter customer payments">
            <label>Payment<select value={activityFilters.paymentStatus} onChange={(event) => updateActivityFilter('paymentStatus', event.target.value)}><option value="">All</option><option value="paid">Paid</option><option value="pending">Pending</option><option value="failed">Failed</option></select></label>
            <label>Report<select value={activityFilters.reportStatus} onChange={(event) => updateActivityFilter('reportStatus', event.target.value)}><option value="">All</option><option value="completed">Completed</option><option value="processing">Processing</option><option value="failed">Failed</option><option value="none">Not requested</option></select></label>
            <label>Bureau<select value={activityFilters.bureau} onChange={(event) => updateActivityFilter('bureau', event.target.value)}><option value="">All</option>{bureauCatalog.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
            <label>From<input type="date" value={activityFilters.from} max={activityFilters.to || undefined} onChange={(event) => updateActivityFilter('from', event.target.value)} /></label>
            <label>To<input type="date" value={activityFilters.to} min={activityFilters.from || undefined} onChange={(event) => updateActivityFilter('to', event.target.value)} /></label>
            {hasActivityFilters && <button className="button button-outline admin-small-button" type="button" onClick={clearActivityFilters}><X /> Clear filters</button>}
          </div>
          {activityError && <p className="dashboard-notice error" role="alert">{activityError}</p>}
          {reportPdfError && <p className="dashboard-notice error" role="alert">{reportPdfError}</p>}
          {activity && <div className="admin-stat-grid">
            <article className="dashboard-card admin-stat"><Users /><span>Total users</span><strong>{activity.summary.totalUsers.toLocaleString('en-IN')}</strong></article>
            <article className="dashboard-card admin-stat"><BadgeIndianRupee /><span>Payments received</span><strong>{activity.summary.paidPayments.toLocaleString('en-IN')}</strong><small>{formatMoney(activity.summary.paymentRevenue)} including GST</small></article>
            <article className="dashboard-card admin-stat"><AlertTriangle /><span>Failed payment attempts</span><strong>{activity.summary.failedPayments.toLocaleString('en-IN')}</strong></article>
            <article className="dashboard-card admin-stat"><FileCheck2 /><span>Paid report requests</span><strong>{activity.summary.reportRequests.toLocaleString('en-IN')}</strong><small>{activity.summary.failedReportRequests.toLocaleString('en-IN')} report fetches failed</small></article>
          </div>}
          <article className="dashboard-card admin-activity-card">
            <div className="dashboard-card-heading"><strong>Customer payments &amp; reports</strong><small>{activity ? `${activity.pagination.totalPayments.toLocaleString('en-IN')} ${hasActivityFilters ? 'matching' : 'total'} · 50 per page` : '50 per page'}</small></div>
            {!activity && !activityError ? <p className="admin-activity-empty">Loading customer activity…</p> : matchingPayments.length ? <div className="admin-table-wrap"><table className="admin-activity-table">
              <thead><tr><th>Customer</th><th>Bureau</th><th>Payment</th><th>Report</th><th>Amount</th><th>Date</th><th>Action</th></tr></thead>
              <tbody>{matchingPayments.map((item) => {
                const bureauName = bureauCatalog.find((entry) => entry.id === item.bureau)?.name ?? item.bureau ?? '—'
                const reportErrorMessage = item.report_failure_reason
                const hasFailedAttempt = item.status === 'created' && Boolean(item.failure_reason)
                const paymentStatus = hasFailedAttempt ? 'failed attempt' : item.status === 'created' ? 'pending' : item.status
                const paymentStatusClass = hasFailedAttempt ? 'failed' : item.status
                return <tr key={item.id}>
                  <td><strong>{item.full_name || 'Customer'}</strong><small>+91 ••••••{item.mobile_last4}</small></td>
                  <td>{bureauName}</td>
                  <td><span className={`admin-status ${paymentStatusClass}`}>{paymentStatus}</span><small>{item.gateway}</small>{item.failure_reason && <small className="admin-activity-error" title={item.failure_reason}>{item.failure_reason}</small>}</td>
                  <td><span className={`admin-status ${item.report_status || 'pending'}`}>{item.report_status || 'Not requested'}</span>{reportErrorMessage && <small className="admin-activity-error" title={reportErrorMessage}>{reportErrorMessage}</small>}</td>
                  <td>{formatMoney(Number(item.amount) + Number(item.gst_amount))}</td>
                  <td>{formatAdminTimestamp(item.paid_at ?? item.failure_at ?? item.created_at)}</td>
                  <td>{item.report_status === 'failed' && item.report_request_id ? <button className="button button-outline admin-small-button" type="button" disabled={retryingId === item.report_request_id} onClick={() => void retryReportRequest(item.report_request_id!)}><RotateCcw /> {retryingId === item.report_request_id ? 'Retrying…' : 'Retry report'}</button> : <span className="admin-muted">—</span>}</td>
                </tr>
              })}</tbody>
            </table></div> : <p className="admin-activity-empty">{activity ? 'No matching payment activity found.' : 'Customer activity is not available yet.'}</p>}
          </article>
          <article className="dashboard-card admin-activity-card">
            <div className="dashboard-card-heading"><strong>Admin-initiated bureau checks</strong><small>50 per page</small></div>
            {!activity && !activityError ? <p className="admin-activity-empty">Loading report history…</p> : matchingAdminReports.length ? <div className="admin-table-wrap"><table className="admin-activity-table">
              <thead><tr><th>Client</th><th>Bureau</th><th>Status</th><th>Score</th><th>Checked by</th><th>Date</th><th>PDF</th></tr></thead>
              <tbody>{matchingAdminReports.map((item) => <tr key={item.id}>
                <td><strong>{item.full_name || 'Client'}</strong><small>•••• {item.mobile_last4}</small></td>
                <td>{bureauCatalog.find((entry) => entry.id === item.bureau)?.name ?? item.bureau}</td>
                <td><span className={`admin-status ${item.status}`}>{item.status}</span>{item.failure_reason && <small className="admin-activity-error" title={item.failure_reason}>{item.failure_reason}</small>}</td>
                <td>{item.credit_score ?? '—'}</td>
                <td>{item.admin_id}</td>
                <td>{formatAdminTimestamp(item.completed_at ?? item.created_at)}</td>
                <td>{item.status === 'completed' && <button className="button button-outline admin-small-button" type="button" onClick={() => void downloadAdminReportPdf(item.id, item.bureau)} disabled={reportPdfLoadingId === item.id}><Download /> {reportPdfLoadingId === item.id ? 'Preparing…' : 'Download'}</button>}</td>
              </tr>)}</tbody>
            </table></div> : <p className="admin-activity-empty">{activity ? 'No matching admin report checks found.' : 'Report history is not available yet.'}</p>}
          </article>
          {activity && <nav className="admin-activity-pagination" aria-label="Activity pages">
            <button className="button button-outline" type="button" onClick={() => { setActivityLoading(true); setActivityPage((page) => page - 1) }} disabled={activityLoading || activity.pagination.page <= 1}><ArrowLeft /> Previous</button>
            <span>Page {activity.pagination.page} of {activityTotalPages}</span>
            <button className="button button-outline" type="button" onClick={() => { setActivityLoading(true); setActivityPage((page) => page + 1) }} disabled={activityLoading || activity.pagination.page >= activityTotalPages}>Next <ArrowRight /></button>
          </nav>}
        </section>
        </> : activeSection === 'reports' ? <>
        <div className="admin-heading admin-report-heading"><span>CLIENT REPORTS</span><h1>Credit score checker</h1><p>Fetch a client’s bureau report with their informed authorization. Bureau requests may incur provider charges.</p></div>
        <form className="dashboard-card admin-report-form" onSubmit={(event) => void fetchReport(event)}>
          <div className="admin-form-grid">
            <label>Bureau<select value={bureau} onChange={(event) => setBureau(event.target.value as BureauId)}>{bureauCatalog.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            <label>Full name<input name="fullName" autoComplete="name" required /></label>
            <label>PAN<input name="pan" autoCapitalize="characters" pattern="[A-Za-z]{5}[0-9]{4}[A-Za-z]" maxLength={10} required /></label>
            <label>Date of birth<input name="dateOfBirth" type="date" required /></label>
            <label>Mobile number<input name="mobile" type="tel" inputMode="numeric" pattern="[0-9]{10}" maxLength={10} autoComplete="tel-national" required /></label>
            <label>Email<input name="email" type="email" autoComplete="email" /></label>
            <label className="admin-field-wide">Address<input name="addressLine1" autoComplete="street-address" required /></label>
            <label>City<input name="city" autoComplete="address-level2" required /></label>
            <label>State<select name="state" required defaultValue=""><option value="" disabled>Select state</option>{indianStates.map((state) => <option key={state}>{state}</option>)}</select></label>
            <label>PIN code<input name="pincode" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="postal-code" required /></label>
            <label>Gender<select name="gender" required defaultValue=""><option value="" disabled>Select</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></select></label>
          </div>
          <label className="admin-consent"><input type="checkbox" name="clientConsent" required /><span>I confirm the client has authorized Scorenow to submit these details to the selected credit bureau for this report request.</span></label>
          {reportError && <p className="dashboard-notice error" role="alert">{reportError}</p>}
          <button className="button button-primary" type="submit" disabled={loading}>{loading ? 'Requesting report…' : <>Fetch {bureauCatalog.find((item) => item.id === bureau)?.name} report <ArrowRight /></>}</button>
        </form>
        {report && <section className="admin-report-result" aria-live="polite">
          <div className="report-toolbar-actions"><button className="button button-primary" type="button" onClick={() => void downloadAdminReportPdf(reportAuditId, report.bureau)} disabled={reportPdfLoadingId === reportAuditId || !reportAuditId}><Download /> {reportPdfLoadingId === reportAuditId ? 'Preparing report…' : 'Download report'}</button>{reportAuditId && <ShareReportButton key={reportAuditId} token={token} auditId={reportAuditId} />}</div>
          <p className="dashboard-notice info">The download is the original bureau report (for CIBIL, the bureau's own report saved at the time of the check).</p>
          {reportPdfError && <p className="dashboard-notice error" role="alert">{reportPdfError}</p>}
          <div className="admin-result-heading"><div><span>{bureauCatalog.find((item) => item.id === report.bureau)?.name} REPORT</span><h2>{report.personal.name || 'Client report'}</h2></div><strong>{report.score ?? '—'}<small>{report.score ? 'Credit score' : 'Score unavailable'}</small></strong></div>
          <div className="report-summary-strip">
            <div><small>Total accounts</small><strong>{report.summary.totalAccounts}</strong></div>
            <div><small>Active</small><strong>{report.summary.activeAccounts}</strong></div>
            <div><small>Closed</small><strong>{report.summary.closedAccounts}</strong></div>
            <div><small>Overdue accounts</small><strong>{report.summary.overdueAccounts}</strong></div>
            <div><small>Outstanding</small><strong>{formatMoney(report.summary.totalBalance)}</strong></div>
            <div><small>Overdue amount</small><strong>{formatMoney(report.summary.totalOverdue)}</strong></div>
            <div><small>Enquiries (6 months)</small><strong>{report.summary.enquiriesLast6Months}</strong></div>
          </div>
          <article className="dashboard-card admin-report-personal"><div className="dashboard-card-heading"><strong>Client details</strong></div><dl><dt>PAN</dt><dd>{report.personal.pan || '—'}</dd><dt>Date of birth</dt><dd>{formatDate(report.personal.dateOfBirth)}</dd><dt>Phone</dt><dd>{report.personal.phones.join(', ') || '—'}</dd><dt>Email</dt><dd>{report.personal.emails.join(', ') || '—'}</dd><dt>Address</dt><dd>{report.personal.addresses.join('; ') || '—'}</dd></dl></article>
          <article className="dashboard-card report-enquiries"><div className="dashboard-card-heading"><strong>Credit enquiries</strong><small>{report.enquiries.length} total</small></div>{report.enquiries.length ? <ul>{report.enquiries.map((item, index) => <li key={`${item.lender}-${index}`}><div><strong>{item.lender}</strong><small>{item.purpose || 'Credit enquiry'}{item.amount ? ` · ${formatMoney(item.amount)}` : ''}</small></div><time>{formatDate(item.date)}</time></li>)}</ul> : <p className="report-empty">No enquiries reported.</p>}</article>
          <article className="dashboard-card report-accounts"><div className="dashboard-card-heading"><strong>Credit accounts</strong><small>{report.accounts.length} accounts</small></div>{report.accounts.length ? <div className="report-account-list">{report.accounts.map((account, index) => <div className={`report-account ${account.status}`} key={`${account.lender}-${account.accountNumber}-${index}`}><div className="report-account-head"><div><strong>{account.lender}</strong><small>{account.type}{account.accountNumber ? ` · ${account.accountNumber}` : ''}</small></div><span className={`account-chip ${needsAttention(account) ? 'overdue' : account.status}`}>{accountFlag(account).label}</span></div><dl className="report-account-figures"><div><dt>Balance</dt><dd>{formatMoney(account.currentBalance)}</dd></div><div><dt>Limit</dt><dd>{formatMoney(account.creditLimit)}</dd></div><div><dt>Overdue</dt><dd>{formatMoney(account.overdueAmount)}</dd></div><div><dt>Opened</dt><dd>{formatDate(account.openedOn)}</dd></div></dl></div>)}</div> : <p className="report-empty">No accounts returned by the bureau.</p>}</article>
        </section>}
        </> : activeSection === 'customers' ? <>
          <div className="admin-heading"><span>CUSTOMER CARE</span><h1>Customers</h1><p>Search verified customer accounts by name, phone, email, or an exact PAN. PAN is only shown as its last four characters.</p></div>
          <div className="admin-customer-toolbar">
            <label className="admin-activity-search"><Search /><input aria-label="Search customers by name, mobile, email, or PAN" value={customerSearch} onChange={(event) => { setCustomerSearch(event.target.value); setCustomerPage(1); setSectionLoading(true) }} placeholder="Name, mobile, email, or PAN" /></label>
            <button type="button" className="button button-outline" onClick={() => { setSectionLoading(true); setSectionRefresh((refresh) => refresh + 1) }} disabled={sectionLoading}><Spinner size={16} active={sectionLoading} /> Refresh</button>
          </div>
          {sectionLoading && !customers.length && <p className="admin-activity-empty">Loading customer records…</p>}
          <article className="dashboard-card admin-activity-card">
            <div className="dashboard-card-heading"><strong>Registered customers</strong><small>{customerTotal.toLocaleString('en-IN')} total</small></div>
            {customers.length ? <div className="admin-table-wrap"><table className="admin-activity-table">
              <thead><tr><th>Customer</th><th>Mobile / Email</th><th>PAN</th><th>Journey step</th><th>Reports</th><th>Account</th><th>Manage</th></tr></thead>
              <tbody>{customers.map((customer) => <tr key={customer.id}>
                <td><button type="button" className="admin-link-button" onClick={() => openCustomerDetail(customer.id)}>{customer.full_name}</button><small>Joined {formatAdminTimestamp(customer.created_at)}</small></td>
                <td>{customer.mobile}<small>{customer.email || 'No email on file'}</small></td>
                <td>{customer.pan_last4 ? `••••••${customer.pan_last4}` : 'Not provided'}</td>
                <td>{customer.journey_stage}<small>{customer.profile_complete ? `Profile complete · KYC ${customer.kyc_status || 'not started'}` : 'Profile incomplete'}</small></td>
                <td>{customer.paid_payments} paid / {customer.total_payments} orders<small>{customer.latest_report_status || 'No report request'}</small></td>
                <td><span className={`admin-status ${customer.status === 'active' ? 'completed' : 'failed'}`}>{customer.status}</span></td>
                <td><div className="admin-row-actions"><button className="button button-outline admin-small-button" type="button" onClick={() => openCustomerDetail(customer.id)}><Eye /> View</button>{canManageCustomers && <button className={`button button-outline admin-small-button${customer.status === 'blocked' ? '' : ' danger'}`} type="button" onClick={() => setStatusDialog({ id: customer.id, name: customer.full_name, status: customer.status })}>{customer.status === 'blocked' ? 'Enable' : 'Block'}</button>}</div></td>
              </tr>)}</tbody>
            </table></div> : <p className="admin-activity-empty">{customerSearch ? 'No matching customers found.' : 'No registered customers yet.'}</p>}
          </article>
          {manualChecks.length > 0 && <article className="dashboard-card admin-activity-card">
            <div className="dashboard-card-heading"><strong>Admin report checks matching this PAN</strong><small>{manualChecks.length} checks</small></div>
            <div className="admin-table-wrap"><table className="admin-activity-table"><thead><tr><th>Client</th><th>Bureau</th><th>Status</th><th>Score</th><th>Checked by</th><th>Date</th></tr></thead><tbody>
              {manualChecks.map((check) => <tr key={check.id}><td><strong>{check.full_name || 'Client'}</strong><small>•••• {check.mobile_last4}</small></td><td>{bureauCatalog.find((item) => item.id === check.bureau)?.name ?? check.bureau}</td><td><span className={`admin-status ${check.status}`}>{check.status}</span><small className="admin-activity-error">{check.failure_reason}</small></td><td>{check.credit_score ?? '—'}</td><td>{check.admin_id}</td><td>{formatAdminTimestamp(check.completed_at ?? check.created_at)}</td></tr>)}
            </tbody></table></div>
          </article>}
          {customerTotalPages > 1 && <nav className="admin-activity-pagination" aria-label="Customer pages"><button className="button button-outline" type="button" disabled={customerPage <= 1 || sectionLoading} onClick={() => { setSectionLoading(true); setCustomerPage((page) => page - 1) }}><ArrowLeft /> Previous</button><span>Page {customerPage} of {customerTotalPages}</span><button className="button button-outline" type="button" disabled={customerPage >= customerTotalPages || sectionLoading} onClick={() => { setSectionLoading(true); setCustomerPage((page) => page + 1) }}>Next <ArrowRight /></button></nav>}
          {(adminRole === 'owner' || adminRole === 'manager') && <article className="dashboard-card admin-management-card">
            <div className="dashboard-card-heading"><strong>Invite a new customer</strong><small>They claim the account after verifying this mobile with OTP</small></div>
            <form className="admin-management-form" onSubmit={(event) => void createCustomerInvite(event)}>
              <label>Full name<input name="fullName" minLength={2} maxLength={120} required /></label>
              <label>Mobile number<input name="mobile" inputMode="numeric" pattern="[0-9]{10}" maxLength={10} required /></label>
              <label>Email (optional)<input name="email" type="email" /></label>
              <button className="button button-primary" type="submit" disabled={sectionLoading}><UserRound /> Record invitation</button>
            </form>
            {teamNotice && <p className="dashboard-notice info" role="status">{teamNotice}</p>}
            <div className="admin-table-wrap"><table className="admin-activity-table"><thead><tr><th>Invited customer</th><th>Mobile</th><th>Email</th><th>Status</th><th>Invited</th></tr></thead><tbody>
              {customerInvitations.length ? customerInvitations.map((invite) => <tr key={invite.id}><td><strong>{invite.full_name}</strong></td><td>{invite.mobile}</td><td>{invite.email || '—'}</td><td><span className={`admin-status ${invite.status === 'claimed' ? 'completed' : invite.status === 'cancelled' ? 'failed' : 'pending'}`}>{invite.status}</span></td><td>{formatAdminTimestamp(invite.created_at)}</td></tr>) : <tr><td colSpan={5}>No customer invitations yet.</td></tr>}
            </tbody></table></div>
          </article>}
        </> : activeSection === 'analytics' ? <>
          <div className="admin-heading admin-heading-row"><div><span>BUSINESS INSIGHTS</span><h1>Analytics</h1><p>Revenue, orders, and report delivery from registered accounts, payments, and report requests.</p></div>
            <label className="admin-inline-select">Period<select value={analyticsDays} onChange={(event) => { setSectionLoading(true); setAnalyticsDays(Number(event.target.value)) }}><option value={7}>Last 7 days</option><option value={14}>Last 14 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select></label>
          </div>
          {analytics && <>
            <div className="admin-stat-grid admin-analytics-grid">
              <article className="dashboard-card admin-stat"><BadgeIndianRupee /><span>Revenue ({analytics.days} days)</span><strong>{formatMoney(analyticsRevenue)}</strong><small>{formatMoney(analytics.summary.revenue || 0)} all time</small></article>
              <article className="dashboard-card admin-stat"><CreditCard /><span>Paid orders ({analytics.days} days)</span><strong>{analyticsOrders.toLocaleString('en-IN')}</strong><small>Avg order {formatMoney(analyticsOrders ? analyticsRevenue / analyticsOrders : 0)}</small></article>
              <article className="dashboard-card admin-stat"><TrendingUp /><span>Signup → paid conversion</span><strong>{funnelStart ? Math.round((funnelPaid / funnelStart) * 100) : 0}%</strong><small>{funnelPaid} of {funnelStart} customers paid</small></article>
              <article className="dashboard-card admin-stat"><FileCheck2 /><span>Report success rate</span><strong>{analyticsReportsDone + analyticsReportsFailed ? Math.round((analyticsReportsDone / (analyticsReportsDone + analyticsReportsFailed)) * 100) : 100}%</strong><small>{analyticsReportsDone} delivered · {analyticsReportsFailed} failed</small></article>
              <article className="dashboard-card admin-stat"><Users /><span>Customers</span><strong>{(analytics.summary.total_users || 0).toLocaleString('en-IN')}</strong><small>{(analytics.summary.active_users || 0).toLocaleString('en-IN')} active accounts</small></article>
              <article className="dashboard-card admin-stat"><UserRound /><span>Users with valid sessions</span><strong>{(analytics.summary.signed_in_users || 0).toLocaleString('en-IN')}</strong></article>
              <article className="dashboard-card admin-stat"><AlertTriangle /><span>Failed payment attempts</span><strong>{(analytics.summary.failed_payments || 0).toLocaleString('en-IN')}</strong><small>All time</small></article>
              <article className="dashboard-card admin-stat"><MessageCircle /><span>Open tickets</span><strong>{(analytics.summary.open_tickets || 0).toLocaleString('en-IN')}</strong></article>
            </div>
            <article className="dashboard-card admin-activity-card admin-chart-card">
              <div className="dashboard-card-heading"><strong>Daily paid revenue</strong><small>Last {analytics.days} days · hover a bar for details</small></div>
              <AdminTrendChart trend={analytics.trend} />
            </article>
            <article className="dashboard-card admin-activity-card">
              <div className="dashboard-card-heading"><strong>By bureau</strong><small>Orders placed in the last {analytics.days} days</small></div>
              {analytics.bureaus.length ? <div className="admin-table-wrap"><table className="admin-activity-table"><thead><tr><th>Bureau</th><th>Paid orders</th><th>Revenue</th><th>Reports delivered</th><th>Reports failed</th><th>Success rate</th></tr></thead><tbody>
                {analytics.bureaus.map((row) => <tr key={row.bureau}><td><strong>{adminBureauName(row.bureau)}</strong></td><td>{row.paid_orders}</td><td>{formatMoney(row.revenue)}</td><td>{row.completed}</td><td>{row.failed}</td><td>{row.completed + row.failed ? `${Math.round((row.completed / (row.completed + row.failed)) * 100)}%` : '—'}</td></tr>)}
              </tbody></table></div> : <p className="admin-activity-empty">No bureau orders in this period.</p>}
            </article>
            <article className="dashboard-card admin-activity-card">
              <div className="dashboard-card-heading"><strong>Daily activity</strong><small>Last {analytics.days} days</small></div>
              <div className="admin-table-wrap"><table className="admin-activity-table"><thead><tr><th>Date</th><th>Signups</th><th>Paid orders</th><th>Revenue</th><th>Reports delivered</th><th>Reports failed</th><th>Failed payments</th></tr></thead><tbody>
                {[...analytics.trend].reverse().map((day) => <tr key={day.day}><td>{formatDate(day.day)}</td><td>{day.signups}</td><td>{day.paid_orders}</td><td>{formatMoney(day.revenue)}</td><td>{day.reports_completed}</td><td>{day.reports_failed}</td><td>{day.failed_attempts}</td></tr>)}
              </tbody></table></div>
            </article>
          </>}
        </> : activeSection === 'journey' ? <>
          <div className="admin-heading"><span>ONBOARDING FUNNEL</span><h1>Signup journey</h1><p>See how customers progress through account verification, profile completion, payment, and report delivery. Steps are inferred from saved records.</p></div>
          {analytics && <div className="admin-funnel">{analytics.funnel.map((item, index) => {
            const first = analytics.funnel[0]?.count || 0
            const rate = first ? Math.round((item.count / first) * 100) : 0
            return <article className="dashboard-card admin-funnel-step" key={item.step}><span>STEP {index + 1}</span><strong>{item.count.toLocaleString('en-IN')}</strong><b>{item.step}</b><div><i style={{ width: `${rate}%` }} /></div><small>{rate}% of accounts</small></article>
          })}</div>}
          {journeyCustomers.length > 0 && <div className="admin-chip-row" role="group" aria-label="Filter by journey step">
            <button type="button" className={journeyStage === '' ? 'active' : ''} onClick={() => setJourneyStage('')}>All <b>{journeyCustomers.length}</b></button>
            {['Account created', 'Signed in', 'Profile complete', 'Payment started', 'Payment complete', 'Report ready'].filter((stage) => journeyStageCounts[stage]).map((stage) => <button type="button" key={stage} className={journeyStage === stage ? 'active' : ''} onClick={() => setJourneyStage(stage)}>{stage} <b>{journeyStageCounts[stage]}</b></button>)}
          </div>}
          <article className="dashboard-card admin-activity-card"><div className="dashboard-card-heading"><strong>Customer progress</strong><small>{journeyStage ? `${visibleJourneyCustomers.length} at “${journeyStage}”` : 'Latest 50'}</small></div>
            {visibleJourneyCustomers.length ? <div className="admin-table-wrap"><table className="admin-activity-table"><thead><tr><th>Customer</th><th>Mobile</th><th>Progress</th><th>Last sign in</th><th>Reports</th>{canManageCustomers && <th>Follow up</th>}</tr></thead><tbody>
              {visibleJourneyCustomers.map((customer) => <tr key={customer.id}><td>{canManageCustomers ? <button type="button" className="admin-link-button" onClick={() => openCustomerDetail(customer.id)}>{customer.full_name}</button> : <strong>{customer.full_name}</strong>}<small>Joined {formatAdminTimestamp(customer.created_at)}</small></td><td>{maskAdminMobile(customer.mobile)}</td><td><span className={`admin-status ${customer.journey_stage === 'Report ready' ? 'completed' : 'pending'}`}>{customer.journey_stage}</span></td><td>{formatAdminTimestamp(customer.last_login)}</td><td>{customer.latest_report_status || 'No report yet'}</td>{canManageCustomers && <td>{customer.journey_stage !== 'Report ready' ? <button className="button button-outline admin-small-button" type="button" onClick={() => setFollowUpTarget({ id: customer.id, name: customer.full_name, stage: customer.journey_stage })}><MessageCircle /> Follow up</button> : <span className="admin-muted">—</span>}</td>}</tr>)}
            </tbody></table></div> : <p className="admin-activity-empty">No customers at this step.</p>}
          </article>
        </> : activeSection === 'tickets' ? <>
          <div className="admin-heading"><span>CUSTOMER SUPPORT</span><h1>Helpline tickets</h1><p>Review customer-submitted requests, reply in the ticket conversation, assign an owner, and update status. Website callback requests are also added here.</p></div>
          <div className="admin-ticket-toolbar"><label className="admin-activity-search admin-ticket-search"><Search /><input type="search" aria-label="Search tickets" value={ticketSearch} onChange={(event) => setTicketSearch(event.target.value)} placeholder="Search subject, customer, or mobile" /></label><label>Assigned to<select value={ticketAssignee} onChange={(event) => setTicketAssignee(event.target.value)}><option value="">Anyone</option><option value="me">Me</option><option value="unassigned">Unassigned</option>{ticketAssignees.map((assignee) => <option key={assignee} value={assignee}>{assignee}</option>)}</select></label><label>Status filter<select value={ticketStatus} onChange={(event) => { setTicketStatus(event.target.value); setSectionLoading(true) }}><option value="">All tickets</option><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select></label><button className="button button-outline" type="button" onClick={() => { setSectionLoading(true); setSectionRefresh((refresh) => refresh + 1) }} disabled={sectionLoading}><Spinner size={16} active={sectionLoading} /> Refresh</button></div>
          <div className="admin-ticket-list">{visibleTickets.length ? visibleTickets.map((ticket) => <article className="dashboard-card admin-ticket" key={ticket.id}>
            <div className="admin-ticket-top"><div><span className={`admin-status ${ticket.priority === 'urgent' || ticket.priority === 'high' ? 'failed' : 'pending'}`}>{ticket.priority}</span><span className={`admin-status ${ticket.status === 'resolved' || ticket.status === 'closed' ? 'completed' : 'pending'}`}>{ticket.status.replace('_', ' ')}</span>{ticket.sla && <span className={`admin-status ${ticket.sla.breached ? 'failed' : 'pending'}`}>{ticket.sla.breached ? `SLA breached by ${Math.abs(ticket.sla.remainingHours)}h` : `${ticket.sla.remainingHours}h to SLA`}</span>}</div><time>{formatAdminTimestamp(ticket.created_at)}</time></div>
            <h2>{ticket.subject}</h2><p>{ticket.message}</p><div className="admin-ticket-customer"><strong>{ticket.requester_name}</strong><span>{ticket.requester_mobile}</span><small>Created by {ticket.created_by}</small></div>
            <div className="admin-ticket-actions"><label>Assign to<span className="admin-assign-field"><input key={ticket.assigned_to || ''} defaultValue={ticket.assigned_to || ''} placeholder="Admin email or name" onBlur={(event) => { const value = event.currentTarget.value.trim() || null; if (value !== ticket.assigned_to) void updateTicket(ticket, ticket.status, value) }} />{ticket.assigned_to !== adminId && <button type="button" className="button button-outline admin-small-button" onClick={() => void updateTicket(ticket, ticket.status, adminId)}>Assign to me</button>}</span></label><label>Ticket status<select value={ticket.status} onChange={(event) => void updateTicket(ticket, event.target.value as AdminTicket['status'])}><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select></label></div>
            <div className="admin-ticket-thread">
              <strong>Conversation</strong>
              {ticket.comments.length ? ticket.comments.map((comment) => <div className={`admin-ticket-comment ${comment.author_type}`} key={comment.id}><div><b>{comment.author_name}</b><time>{formatAdminTimestamp(comment.created_at)}</time></div><p>{comment.message}</p></div>) : <p className="admin-ticket-no-replies">No replies yet.</p>}
              <form className="admin-ticket-reply" onSubmit={(event) => void replyToAdminTicket(event, ticket.id)}>
                <label className="sr-only" htmlFor={`admin-ticket-reply-${ticket.id}`}>Reply to {ticket.subject}</label>
                <CannedReplyPicker token={token} targetId={`admin-ticket-reply-${ticket.id}`} />
                <textarea id={`admin-ticket-reply-${ticket.id}`} name="message" rows={2} maxLength={4000} placeholder="Write an update for the customer…" required />
                <button className="button button-primary" type="submit" disabled={sectionLoading}><MessageCircle /> Send reply</button>
              </form>
            </div>
          </article>) : <p className="admin-activity-empty">{tickets.length ? 'No tickets match these filters.' : 'No tickets match this status.'}</p>}</div>
        </> : activeSection === 'failed' ? <>
          <div className="admin-heading"><span>RELIABILITY</span><h1>Failed operations</h1><p>Paid reports that failed or got stuck, payments without confirmation, and failed manual bureau checks. Retry paid reports here so customers don’t have to pay again.</p></div>
          {failedOps && <>
            <article className="dashboard-card admin-activity-card">
              <div className="dashboard-card-heading"><strong>Paid report fetches</strong><small>{failedOps.reports.length} failed or stuck over 15 min</small></div>
              {failedOps.reports.length ? <div className="admin-table-wrap"><table className="admin-activity-table"><thead><tr><th>Customer</th><th>Bureau</th><th>Status</th><th>Reason</th><th>Requested</th><th>Action</th></tr></thead><tbody>
                {failedOps.reports.map((item) => <tr key={item.id}><td><button type="button" className="admin-link-button" onClick={() => openCustomerDetail(item.user_id)}>{item.customer}</button><small>+91 ••••••{item.mobile_last4}</small></td><td>{adminBureauName(item.bureau)}</td><td><span className={`admin-status ${item.status === 'failed' ? 'failed' : 'pending'}`}>{item.status === 'failed' ? 'failed' : 'stuck'}</span></td><td><small className="admin-activity-error" title={item.failure_reason || ''}>{item.failure_reason || 'No response from bureau'}</small></td><td>{formatAdminTimestamp(item.requested_at)}</td><td><button className="button button-primary admin-small-button" type="button" disabled={retryingId === item.id} onClick={() => void retryReportRequest(item.id)}><RotateCcw /> {retryingId === item.id ? 'Retrying…' : 'Retry fetch'}</button></td></tr>)}
              </tbody></table></div> : <p className="admin-activity-empty"><Check /> No failed or stuck paid reports.</p>}
            </article>
            <article className="dashboard-card admin-activity-card">
              <div className="dashboard-card-heading"><strong>Payments needing review</strong><small>Failed, or pending for more than 30 minutes</small></div>
              {failedOps.payments.length ? <div className="admin-table-wrap"><table className="admin-activity-table"><thead><tr><th>Customer</th><th>Bureau</th><th>Amount</th><th>Gateway</th><th>Issue</th><th>Created</th><th>Action</th></tr></thead><tbody>
                {failedOps.payments.map((item) => <tr key={item.id}><td><strong>{item.customer}</strong><small>+91 ••••••{item.mobile_last4}</small></td><td>{adminBureauName(item.bureau)}</td><td>{formatMoney(Number(item.amount))}</td><td>{item.gateway}</td><td><small className="admin-activity-error">{item.failure_reason || 'No payment confirmation received'}</small></td><td>{formatAdminTimestamp(item.created_at)}</td><td><button className="button button-outline admin-small-button" type="button" onClick={() => openCustomerDetail(item.user_id)}><Eye /> View customer</button></td></tr>)}
              </tbody></table></div> : <p className="admin-activity-empty"><Check /> No payments need review.</p>}
            </article>
            <article className="dashboard-card admin-activity-card">
              <div className="dashboard-card-heading"><strong>Failed manual bureau checks</strong><small>Last 30 days · re-run from Credit score checker</small></div>
              {failedOps.adminChecks.length ? <div className="admin-table-wrap"><table className="admin-activity-table"><thead><tr><th>Client</th><th>Bureau</th><th>Reason</th><th>Checked by</th><th>Date</th></tr></thead><tbody>
                {failedOps.adminChecks.map((item) => <tr key={item.id}><td><strong>{item.full_name || 'Client'}</strong><small>•••• {item.mobile_last4}</small></td><td>{adminBureauName(item.bureau)}</td><td><small className="admin-activity-error" title={item.failure_reason || ''}>{item.failure_reason || '—'}</small></td><td>{item.admin_id}</td><td>{formatAdminTimestamp(item.created_at)}</td></tr>)}
              </tbody></table></div> : <p className="admin-activity-empty"><Check /> No failed manual checks.</p>}
            </article>
          </>}
        </> : activeSection === 'health' ? <>
          <div className="admin-heading"><span>OPERATIONS</span><h1>System health</h1><p>Live configuration and recent outcomes for the database, payments, bureaus, and email.</p></div>
          {health && <>
            <div className="admin-health-grid">
              <article className={`dashboard-card admin-health-card ${health.databaseLatencyMs < 800 ? 'ok' : 'warn'}`}><span>Database</span><strong>Connected</strong><small>{health.databaseLatencyMs} ms response</small></article>
              <article className={`dashboard-card admin-health-card ${health.payments.mode === 'simulated' ? 'warn' : health.payments.razorpayConfigured ? 'ok' : 'bad'}`}><span>Payments</span><strong>{health.payments.mode === 'simulated' ? 'Simulated' : 'Razorpay live'}</strong><small>{health.payments.mode === 'simulated' ? 'No real money is collected' : health.payments.razorpayConfigured ? 'Gateway keys configured' : 'Gateway keys missing'}</small></article>
              <article className={`dashboard-card admin-health-card ${health.reportsDemoMode ? 'warn' : 'ok'}`}><span>Credit reports</span><strong>{health.reportsDemoMode ? 'Demo mode' : 'Live bureaus'}</strong><small>{health.bureauConfig.filter((item) => item.configured).length} of {health.bureauConfig.length} bureaus configured</small></article>
              <article className={`dashboard-card admin-health-card ${health.emailConfigured ? 'ok' : 'bad'}`}><span>Email delivery</span><strong>{health.emailConfigured ? 'Configured' : 'Not configured'}</strong><small>{health.emailConfigured ? 'OTP and notification emails can be sent' : 'Email OTPs will fail'}</small></article>
              <article className="dashboard-card admin-health-card info"><span>API server</span><strong>{health.environment}</strong><small>Up for {formatAdminUptime(health.uptimeSeconds)}</small></article>
            </div>
            <div className="admin-stat-grid">
              <article className="dashboard-card admin-stat"><BadgeIndianRupee /><span>Paid payments (24h)</span><strong>{health.recent.paidPayments24h}</strong><small>Last payment {formatAdminTimestamp(health.recent.lastPayment)}</small></article>
              <article className="dashboard-card admin-stat"><AlertTriangle /><span>Failed payments (24h)</span><strong>{health.recent.failedPayments24h}</strong></article>
              <article className="dashboard-card admin-stat"><FileCheck2 /><span>Reports delivered (24h)</span><strong>{health.recent.completedReports24h}</strong></article>
              <article className="dashboard-card admin-stat"><FileSearch /><span>Report failures (24h)</span><strong>{health.recent.failedReports24h}</strong><small>Last signup {formatAdminTimestamp(health.recent.lastSignup)}</small></article>
            </div>
            <article className="dashboard-card admin-activity-card">
              <div className="dashboard-card-heading"><strong>Bureau integrations</strong><small>Customer report fetches, last 7 days</small></div>
              <div className="admin-table-wrap"><table className="admin-activity-table"><thead><tr><th>Bureau</th><th>Configured</th><th>Delivered (7d)</th><th>Failed (7d)</th><th>Success rate</th><th>Last success</th><th>Last failure</th></tr></thead><tbody>
                {health.bureauConfig.map((config) => { const stats = health.bureaus.find((item) => item.bureau === config.bureau); const total = (stats?.successes_7d || 0) + (stats?.failures_7d || 0); return <tr key={config.bureau}><td><strong>{config.name}</strong></td><td><span className={`admin-status ${config.configured ? 'completed' : 'failed'}`}>{config.configured ? 'yes' : 'no'}</span></td><td>{stats?.successes_7d ?? 0}</td><td>{stats?.failures_7d ?? 0}</td><td>{total ? `${Math.round(((stats?.successes_7d || 0) / total) * 100)}%` : '—'}</td><td>{formatAdminTimestamp(stats?.last_success ?? null)}</td><td>{formatAdminTimestamp(stats?.last_failure ?? null)}{stats?.last_failure_reason && <small className="admin-activity-error" title={stats.last_failure_reason}>{stats.last_failure_reason}</small>}</td></tr> })}
              </tbody></table></div>
            </article>
          </>}
        </> : activeSection === 'audit' ? <>
          <div className="admin-heading"><span>COMPLIANCE</span><h1>Audit log</h1><p>Every sign-in and sensitive admin action, with who did it, when, and from which IP address.</p></div>
          <div className="admin-filter-bar">
            <label>Action<select value={auditAction} onChange={(event) => { setSectionLoading(true); setAuditPage(1); setAuditAction(event.target.value) }}><option value="">All actions</option>{(auditLog?.actions ?? []).map((action) => <option key={action} value={action}>{adminAuditLabels[action] ?? action}</option>)}</select></label>
            <form className="admin-inline-form" onSubmit={(event) => { event.preventDefault(); const value = String(new FormData(event.currentTarget).get('admin') || '').trim(); if (value !== auditAdminFilter) { setSectionLoading(true); setAuditPage(1); setAuditAdminFilter(value) } }}><label>Admin<input name="admin" defaultValue={auditAdminFilter} placeholder="Email contains…" /></label><button className="button button-outline admin-small-button" type="submit"><Search /> Apply</button></form>
          </div>
          <article className="dashboard-card admin-activity-card">
            <div className="dashboard-card-heading"><strong>Admin activity</strong><small>{auditLog ? `${auditLog.pagination.total.toLocaleString('en-IN')} entries` : ''}</small></div>
            {auditLog?.entries.length ? <div className="admin-table-wrap"><table className="admin-activity-table"><thead><tr><th>When</th><th>Admin</th><th>Action</th><th>Target</th><th>Details</th><th>IP address</th></tr></thead><tbody>
              {auditLog.entries.map((entry) => <tr key={entry.id}><td>{formatAdminTimestamp(entry.created_at)}</td><td>{entry.admin_id}</td><td><span className={`admin-status ${entry.action === 'login_failed' || entry.action === 'customer_blocked' || entry.action === 'admin_disabled' ? 'failed' : entry.action.startsWith('log') ? 'pending' : 'completed'}`}>{adminAuditLabels[entry.action] ?? entry.action}</span></td><td>{entry.target_type === 'customer' && entry.target_id && canManageCustomers ? <button type="button" className="admin-link-button" onClick={() => openCustomerDetail(entry.target_id!)}>View customer</button> : entry.target_type ? <small>{entry.target_type}{entry.target_id ? ` · ${entry.target_id.slice(0, 18)}` : ''}</small> : '—'}</td><td><small className="admin-audit-details">{adminAuditDetails(entry.details) || '—'}</small></td><td>{entry.ip_address || '—'}</td></tr>)}
            </tbody></table></div> : <p className="admin-activity-empty">{auditLog ? 'No audit entries match these filters.' : ''}</p>}
          </article>
          {auditLog && auditTotalPages > 1 && <nav className="admin-activity-pagination" aria-label="Audit pages"><button className="button button-outline" type="button" disabled={auditPage <= 1 || sectionLoading} onClick={() => { setSectionLoading(true); setAuditPage((page) => page - 1) }}><ArrowLeft /> Previous</button><span>Page {auditPage} of {auditTotalPages}</span><button className="button button-outline" type="button" disabled={auditPage >= auditTotalPages || sectionLoading} onClick={() => { setSectionLoading(true); setAuditPage((page) => page + 1) }}>Next <ArrowRight /></button></nav>}
        </> : activeSection === 'assessments' ? <AdminHealthAssessmentManagement token={token} adminId={adminId} />
        : activeSection === 'ops' ? <AdminOpsPanel token={token} role={adminRole} />
        : activeSection === 'neha' ? <>
          <div className="admin-heading"><span>CUSTOMER SUPPORT</span><h1>Neha Assistant Conversations</h1><p>Manage customer conversations and respond in real-time.</p></div>
          <article className="dashboard-card">
            <div className="dashboard-card-heading"><strong>Active Conversations</strong><small>{nehaConversations.length} total</small></div>
            {nehaLoading ? <BrandLoader label="Loading conversations…" /> : nehaConversations.length === 0 ? <p className="admin-activity-empty">No conversations yet.</p> : (
              <div className="neha-conversations-list">
                {nehaConversations.map((conv) => (
                  <div
                    key={conv.id}
                    className={`neha-conversation-item ${nehaSelectedConversation === conv.id ? 'active' : ''}`}
                    onClick={() => setNehaSelectedConversation(conv.id)}
                    role="button"
                    tabIndex={0}
                  >
                    <div className="neha-conv-info">
                      <strong>ID: {conv.id.slice(0, 8)}</strong>
                      <small>{conv.status}</small>
                    </div>
                    <div className="neha-conv-meta">
                      {conv.assigned_to_id ? <span className="assigned">Assigned to you</span> : <span className="unassigned">Unassigned</span>}
                      <span className="time">{formatAdminTimestamp(conv.created_at)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>
          {nehaSelectedConversation && (
            <article className="dashboard-card neha-messages-card">
              <div className="dashboard-card-heading"><strong>Conversation {nehaSelectedConversation.slice(0, 8)}</strong></div>
              <div className="neha-messages-list">
                {nehaMessages.map((msg) => (
                  <div key={msg.id} className={`neha-message ${msg.sender_type}`}>
                    <div className="message-header">
                      <strong>{msg.sender_name}</strong>
                      <small>{new Date(msg.created_at).toLocaleString('en-IN', { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</small>
                    </div>
                    <div className="message-body">{msg.message}</div>
                  </div>
                ))}
              </div>
              <form className="neha-reply-form" onSubmit={(event) => { event.preventDefault(); if (nehaMessageInput.trim()) void sendNehaMessage() }}>
                <textarea
                  value={nehaMessageInput}
                  onChange={(event) => setNehaMessageInput(event.target.value)}
                  placeholder="Type your reply..."
                  rows={3}
                  disabled={nehaSendingMessage}
                />
                <button className="button button-primary" type="submit" disabled={!nehaMessageInput.trim() || nehaSendingMessage}>
                  {nehaSendingMessage ? 'Sending…' : 'Send Reply'}
                </button>
              </form>
            </article>
          )}
        </>
        : activeSection.startsWith('fin') && adminRole === 'owner' ? <FinanceModule token={token} page={activeSection as FinancePage} go={(page) => setActiveSection(page)} />
        : activeSection === 'work' ? <AgentWorkQueue token={token} />
        : activeSection === 'legalCases' ? <LegalCases token={token} refreshKey={sectionRefresh} />
        : activeSection === 'customerRequests' ? <CustomerRequests token={token} refreshKey={sectionRefresh} />
        : activeSection === 'hr' ? <PeopleHub token={token} role={adminRole} who={agentAccess.label ? `${adminId} · ${agentAccess.label}` : adminId} refreshKey={sectionRefresh} />
        : (activeSection === 'crm' || activeSection === 'leads') && isAgentShell ? <div className="agent-desk-page"><LeadDesk token={token} refreshKey={sectionRefresh} title="Agent dashboard" subtitle="Leads received by source, including franchise partners, plus today’s follow-ups and conversions." /></div>
        : activeSection === 'crm' || activeSection === 'leads' ? <CrmHub token={token} refreshKey={sectionRefresh} role={adminRole} who={agentAccess.label ? `${adminId} · ${agentAccess.label}` : adminId}
            customers={['owner', 'manager', 'support'].includes(adminRole) ? <CrmManagement token={token} role={adminRole} refreshKey={sectionRefresh} /> : undefined} />        : activeSection === 'partnerApplications' ? <><div className="admin-heading"><span>PARTNER OPERATIONS</span><h1>Partner Application Review</h1><p>Review customer data submitted by partners, verify documents, and approve or return applications.</p></div><PartnerApplications token={token} role={adminRole === 'owner' ? 'owner' : 'manager'} /></>        : activeSection === 'agentTypes' ? <AgentTypesManager token={token} canEditTypes={adminRole === 'owner'} />        : activeSection === 'content' ? <AdminSiteContent token={token} refreshKey={sectionRefresh} />        : activeSection === 'website' ? <AdminWebsiteEditor token={token} />        : activeSection === 'mobileApp' ? <AdminMobileEditor token={token} />        : activeSection === 'testimonials' ? <AdminTestimonials token={token} refreshKey={sectionRefresh} />        : activeSection === 'partnerOnboarding' ? <PartnerOnboarding token={token} refreshKey={sectionRefresh} />
        : activeSection === 'partners' ? <PartnerManagement token={token} refreshKey={sectionRefresh} />
        : activeSection === 'monitor' ? <PartnerMonitor token={token} enabled={adminRole === 'owner' || adminRole === 'manager' || partnerPages.includes('monitor')} />
        : activeSection === 'agents' ? <PartnerAgentsPanel token={token} refreshKey={sectionRefresh} />
        : activeSection === 'followups' ? <FollowUpsPanel token={token} refreshKey={sectionRefresh} role={adminRole === 'agent' ? 'agent' : 'partner'} />
        : activeSection === 'portal' ? <PartnerPortal token={token} role={adminRole === 'agent' ? 'agent' : 'partner'} page={adminRole === 'partner' ? 'refer' : 'all'} refreshKey={sectionRefresh} />
        : activeSection === 'applications' ? <PartnerPortal token={token} role="partner" page="applications" refreshKey={sectionRefresh} />
        : activeSection === 'earnings' ? <PartnerPortal token={token} role="partner" page="earnings" refreshKey={sectionRefresh} />
        : <>
          <div className="admin-heading"><span>ACCESS CONTROL</span><h1>Manage admins</h1><p>Invite trusted teammates with role-based access. Invitations expire after 48 hours and each admin chooses a private password and PIN.</p></div>          <article className="dashboard-card admin-management-card">
            <div className="dashboard-card-heading"><strong>Add an admin or partner</strong><small>Set email, password and PIN now so they can sign in right away, or leave password and PIN empty to send an invite link</small></div>
            <form className="admin-management-form" onSubmit={(event) => void inviteAdmin(event)}>
              <label>Full name<input name="fullName" minLength={2} maxLength={120} required /></label>
              <label>Email (login ID)<input name="email" type="email" required /></label>
              <label>Role<select name="role" value={inviteRole} onChange={(event) => setInviteRole(event.target.value as AdminRole)}><option value="manager">Manager — customers, analytics, tickets, reports</option><option value="support">Support — customer help and tickets</option><option value="analyst">Analyst — analytics and funnel</option><option value="partner">Partner — own referred customers and earnings</option><option value="agent">Agent — referred customers under a partner</option><option value="legal_team">Legal Team — legal cases and documents only</option></select></label>
              {inviteRole === 'agent' && <AgentTypeSelect token={token} />}
              {inviteRole === 'agent' && <label>Partner (optional)<select name="partnerEmail" defaultValue=""><option value="">No partner</option>{partnerOptions.map((partner) => <option value={partner.email} key={partner.email}>{partner.full_name} ({partner.email})</option>)}</select></label>}
              <label>Password (min 12 characters, optional)<input name="password" type="password" minLength={12} autoComplete="new-password" /></label>
              <label>6-digit PIN (optional)<input name="pin" inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="off" /></label>
              <button className="button button-primary" type="submit" disabled={sectionLoading}><UserRound /> Add admin</button>
            </form>
            {inviteNotice && <p className="dashboard-notice success" role="status">{inviteNotice}</p>}
            {inviteUrl && <label className="admin-invite-link">One-time invite link<input readOnly value={inviteUrl} onFocus={(event) => event.currentTarget.select()} /><small>Copy and share privately. The invite is valid for 48 hours.</small></label>}
          </article>
          <article className="dashboard-card admin-activity-card">
            <div className="dashboard-card-heading"><strong>Admin accounts</strong><small>{team.length + (primaryAdmin ? 1 : 0)} accounts</small></div>
            {accessTarget && <AccessEditor token={token} member={accessTarget} partners={team.filter((member) => member.role === 'partner' && member.status === 'active')} onClose={() => setAccessTarget(null)} onSaved={() => { setAccessTarget(null); setActionNotice({ tone: 'info', text: 'Access updated. The change applies to their next request.' }); setSectionLoading(true); setSectionRefresh((refresh) => refresh + 1) }} />}
            {credentialTarget && <form className="admin-management-form admin-credentials-form" onSubmit={(event) => void updateTeamCredentials(event)}>
              <p><strong>Edit credentials for {credentialTarget.email}</strong><small> Existing passwords and PINs cannot be shown. Enter new values, or leave a field empty to keep it. Saving signs this admin out.</small></p>
              <label>Email<input name="email" type="email" defaultValue={credentialTarget.email} /></label>
              <label>New password<input name="password" type="password" minLength={12} autoComplete="new-password" placeholder={credentialTarget.isPrimary ? 'Required if not set yet' : 'Leave empty to keep'} /></label>
              <label>New 6-digit PIN<input name="pin" inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="off" placeholder={credentialTarget.isPrimary ? 'Required if not set yet' : 'Leave empty to keep'} /></label>
              <div className="admin-credentials-actions">
                <button className="button button-primary" type="submit" disabled={sectionLoading}>Save credentials</button>
                <button className="button button-outline" type="button" onClick={() => setCredentialTarget(null)}>Cancel</button>
              </div>
            </form>}
            <div className="admin-table-wrap"><table className="admin-activity-table"><thead><tr><th>Admin</th><th>Role</th><th>Status</th><th>Added</th><th>Manage</th></tr></thead><tbody>
              {primaryAdmin && <tr><td><strong>{primaryAdmin}</strong><small>Primary admin</small></td><td>Owner</td><td><span className="admin-status completed">active</span></td><td>—</td><td><button className="button button-outline admin-small-button" type="button" disabled={sectionLoading} onClick={() => setCredentialTarget({ email: primaryAdmin, isPrimary: true })}>Edit credentials</button></td></tr>}
              {team.map((member) => <tr key={member.email}><td><strong>{member.full_name}</strong><small>{member.email}</small></td><td>{roleLabel(member.role)}<small>{accessSummary(member)}</small></td><td><span className={`admin-status ${member.status === 'active' ? 'completed' : member.status === 'disabled' ? 'failed' : 'pending'}`}>{member.status}</span></td><td>{formatAdminTimestamp(member.created_at)}</td><td>{member.status !== 'invited' && <><button className="button button-outline admin-small-button" type="button" disabled={sectionLoading} onClick={() => setAccessTarget(member)}>Access</button> <button className="button button-outline admin-small-button" type="button" disabled={sectionLoading} onClick={() => setCredentialTarget({ email: member.email, isPrimary: false })}>Edit credentials</button> <button className="button button-outline admin-small-button" type="button" disabled={sectionLoading || member.email === adminId} onClick={() => void setTeamMemberStatus(member)}>{member.status === 'disabled' ? 'Enable' : 'Disable'}</button></>}</td></tr>)}
            </tbody></table></div>
          </article>
        </>}
      </div>
        {customerDetailId && <div className="admin-drawer-backdrop" onClick={() => setCustomerDetailId('')}>
          <aside className="admin-drawer" role="dialog" aria-modal="true" aria-label="Customer details" onClick={(event) => event.stopPropagation()}>
            <header><div><span>CUSTOMER</span><h2>{customerDetail?.customer.full_name ?? 'Loading…'}</h2>{customerDetail && <small>Joined {formatAdminTimestamp(customerDetail.customer.created_at)}</small>}</div><button type="button" className="admin-icon-button" aria-label="Close customer details" onClick={() => setCustomerDetailId('')}><X /></button></header>
            {customerDetailError ? <p className="dashboard-notice error" role="alert">{customerDetailError}</p> : !customerDetail ? <BrandLoader label="Loading customer…" /> : <>
              {adminRole === 'owner' && <StaffAssignmentPanel key={customerDetail.customer.id} token={token} customerId={customerDetail.customer.id} />}
              <dl className="admin-detail-grid">
                <div><dt>Mobile</dt><dd>{customerDetail.customer.mobile}{customerDetail.customer.mobile_verified && <span className="admin-verified">verified</span>}</dd></div>
                <div><dt>Email</dt><dd>{customerDetail.customer.email || '—'}{customerDetail.customer.email && customerDetail.customer.email_verified && <span className="admin-verified">verified</span>}</dd></div>
                <div><dt>Account</dt><dd><span className={`admin-status ${customerDetail.customer.status === 'active' ? 'completed' : 'failed'}`}>{customerDetail.customer.status}</span></dd></div>
                <div><dt>PAN</dt><dd>{customerDetail.customer.pan_last4 ? `••••••${customerDetail.customer.pan_last4}` : 'Not provided'}</dd></div>
                <div><dt>Profile</dt><dd>{customerDetail.customer.profile_complete ? `Complete · KYC ${customerDetail.customer.kyc_status || 'not started'}` : 'Incomplete'}</dd></div>
                <div><dt>Location</dt><dd>{[customerDetail.customer.city, customerDetail.customer.state].filter(Boolean).join(', ') || '—'}</dd></div>
              </dl>
              <div className="admin-drawer-actions">
                {canManageCustomers && <button className="button button-primary" type="button" onClick={() => setEditingCustomerId(customerDetail.customer.id)}><Pencil /> Edit details</button>}
                {canManageCustomers && <button className={`button button-outline${customerDetail.customer.status === 'blocked' ? '' : ' danger'}`} type="button" onClick={() => setStatusDialog({ id: customerDetail.customer.id, name: customerDetail.customer.full_name, status: customerDetail.customer.status })}>{customerDetail.customer.status === 'blocked' ? 'Enable account' : 'Block account'}</button>}
                <button className="button button-outline" type="button" onClick={() => setFollowUpTarget({ id: customerDetail.customer.id, name: customerDetail.customer.full_name, stage: '' })}><MessageCircle /> Create follow-up</button>
                {!customerDetail.customer.mobile.includes('•') && <a className="button button-outline" href={`tel:+91${customerDetail.customer.mobile}`}><Phone /> Call</a>}
              </div>
              <section><h3>Report requests <small>{customerDetail.reports.length}</small></h3>{reportPdfError && <p className="dashboard-notice error" role="alert">{reportPdfError}</p>}{customerDetail.reports.length ? <table className="admin-activity-table admin-drawer-table"><thead><tr><th>Date</th><th>Bureau</th><th>Status</th><th>Score</th><th /></tr></thead><tbody>
                {customerDetail.reports.map((item) => <tr key={item.id}><td>{formatAdminTimestamp(item.requested_at)}</td><td>{adminBureauName(item.bureau)}{!item.is_paid && <small>demo</small>}</td><td><span className={`admin-status ${item.status}`}>{item.status}</span>{item.failure_reason && <small className="admin-activity-error" title={item.failure_reason}>{item.failure_reason}</small>}</td><td>{item.credit_score ?? '—'}</td><td>{canManageCustomers && item.status === 'completed' && <button className="button button-outline admin-small-button" type="button" disabled={reportPdfLoadingId === item.id} onClick={() => void downloadAdminReportPdf(item.id, item.bureau, 'customer')}><Download /> {reportPdfLoadingId === item.id ? 'Preparing…' : 'Download'}</button>}{canManageCustomers && item.is_paid && item.status === 'failed' && <button className="button button-outline admin-small-button" type="button" disabled={retryingId === item.id} onClick={() => void retryReportRequest(item.id)}><RotateCcw /> {retryingId === item.id ? 'Retrying…' : 'Retry'}</button>}</td></tr>)}
              </tbody></table> : <p className="admin-muted">No report requests.</p>}</section>
              <section><h3>Payments <small>{customerDetail.payments.length}</small></h3>{customerDetail.payments.length ? <table className="admin-activity-table admin-drawer-table"><thead><tr><th>Date</th><th>Bureau</th><th>Amount</th><th>Status</th></tr></thead><tbody>
                {customerDetail.payments.map((item) => <tr key={item.id}><td>{formatAdminTimestamp(item.paid_at ?? item.created_at)}</td><td>{adminBureauName(item.bureau)}</td><td>{formatMoney(Number(item.amount))}<small>{item.gateway}</small></td><td><span className={`admin-status ${item.status === 'paid' ? 'paid' : item.failure_reason ? 'failed' : 'pending'}`}>{item.status === 'created' ? (item.failure_reason ? 'failed attempt' : 'pending') : item.status}</span>{item.failure_reason && <small className="admin-activity-error">{item.failure_reason}</small>}</td></tr>)}
              </tbody></table> : <p className="admin-muted">No payments.</p>}</section>
              <section><h3>Support tickets <small>{customerDetail.tickets.length}</small></h3>{customerDetail.tickets.length ? <ul className="admin-drawer-list">{customerDetail.tickets.map((ticket) => <li key={ticket.id}><div><strong>{ticket.subject}</strong><small>{formatAdminTimestamp(ticket.created_at)} · {ticket.priority}</small></div><span className={`admin-status ${ticket.status === 'resolved' || ticket.status === 'closed' ? 'completed' : 'pending'}`}>{ticket.status.replace('_', ' ')}</span></li>)}</ul> : <p className="admin-muted">No tickets.</p>}</section>
              <section><h3>Recent sign-ins <small>{customerDetail.sessions.length}</small></h3>{customerDetail.sessions.length ? <ul className="admin-drawer-list">{customerDetail.sessions.map((session) => <li key={session.created_at}><div><strong>{formatAdminTimestamp(session.created_at)}</strong><small title={session.user_agent || ''}>{[session.ip_address, session.user_agent?.split(')')[0]?.replace('(', '').slice(0, 60)].filter(Boolean).join(' · ') || 'Device unknown'}</small></div><span className={`admin-status ${session.revoked_at || new Date(session.expires_at) < new Date() ? 'pending' : 'completed'}`}>{session.revoked_at ? 'signed out' : new Date(session.expires_at) < new Date() ? 'expired' : 'active'}</span></li>)}</ul> : <p className="admin-muted">Never signed in.</p>}</section>
              {customerDetail.adminActions.length > 0 && <section><h3>Admin actions <small>{customerDetail.adminActions.length}</small></h3><ul className="admin-drawer-list">{customerDetail.adminActions.map((action, index) => <li key={`${action.created_at}-${index}`}><div><strong>{adminAuditLabels[action.action] ?? action.action}</strong><small>{action.admin_id} · {formatAdminTimestamp(action.created_at)}{adminAuditDetails(action.details) ? ` · ${adminAuditDetails(action.details)}` : ''}</small></div></li>)}</ul></section>}
            </>}
          </aside>
        </div>}
        {editingCustomerId && <CustomerEditDialog token={token} customerId={editingCustomerId} onClose={() => setEditingCustomerId('')} onSaved={(changed) => {
          setEditingCustomerId('')
          setActionNotice({ tone: 'info', text: changed.length ? `Customer details updated: ${changed.join(', ')}.` : 'No changes to save.' })
          setSectionRefresh((refresh) => refresh + 1)
          setCustomerDetailRefresh((refresh) => refresh + 1)
        }} />}
        {(statusDialog || followUpTarget) && <div className="admin-dialog-backdrop" onClick={closeDialogs}>
          {statusDialog ? <form className="admin-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-status-dialog-title" onClick={(event) => event.stopPropagation()} onSubmit={(event) => void submitCustomerStatus(event)}>
            <h2 id="admin-status-dialog-title">{statusDialog.status === 'blocked' ? 'Enable' : 'Block'} {statusDialog.name}?</h2>
            <p>{statusDialog.status === 'blocked' ? 'The customer will be able to sign in and use Scorenow again.' : 'The customer will be signed out and unable to sign in until an admin enables the account.'}</p>
            <label>{statusDialog.status === 'blocked' ? 'Note (optional)' : 'Reason (required, saved in the audit log)'}<textarea name="reason" rows={3} maxLength={500} required={statusDialog.status !== 'blocked'} minLength={statusDialog.status !== 'blocked' ? 3 : undefined} autoFocus /></label>
            {dialogError && <p className="dashboard-notice error" role="alert">{dialogError}</p>}
            <div className="admin-dialog-actions"><button className="button button-outline" type="button" onClick={closeDialogs}>Cancel</button><button className={`button button-primary${statusDialog.status === 'blocked' ? '' : ' danger'}`} type="submit" disabled={dialogBusy}>{dialogBusy ? 'Saving…' : statusDialog.status === 'blocked' ? 'Enable account' : 'Block account'}</button></div>
          </form> : followUpTarget && <form className="admin-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-follow-dialog-title" onClick={(event) => event.stopPropagation()} onSubmit={(event) => void submitFollowUp(event)}>
            <h2 id="admin-follow-dialog-title">Follow up with {followUpTarget.name}</h2>
            <p>Creates a ticket in Helpline tickets{followUpTarget.stage ? ` for a customer at “${followUpTarget.stage}”` : ''}. The customer can see and reply to it from their dashboard.</p>
            <label>Message to the customer<textarea name="note" rows={4} maxLength={2000} minLength={3} required autoFocus defaultValue={followUpTarget.stage === 'Profile complete' || followUpTarget.stage === 'Signed in' ? 'Hi, we noticed you haven’t requested your credit report yet. Can we help you get started?' : followUpTarget.stage === 'Payment started' ? 'Hi, it looks like your payment didn’t go through. Would you like help completing it?' : followUpTarget.stage === 'Payment complete' ? 'Hi, your payment is confirmed but your report isn’t ready yet. We’re looking into it.' : ''} /></label>
            {dialogError && <p className="dashboard-notice error" role="alert">{dialogError}</p>}
            <div className="admin-dialog-actions"><button className="button button-outline" type="button" onClick={closeDialogs}>Cancel</button><button className="button button-primary" type="submit" disabled={dialogBusy}>{dialogBusy ? 'Creating…' : 'Create follow-up'}</button></div>
          </form>}
        </div>}
        <nav className="admin-mobile-nav" aria-label="Mobile operations navigation">
          {mobileAdminSections.map((section) => {
            const Icon = section.icon
            const icon3d = mobileAdminIcons[section.id]
            return <button key={section.id} type="button" className={activeSection === section.id ? 'active' : ''} aria-current={activeSection === section.id ? 'page' : undefined} aria-label={section.label} onClick={() => changeAdminSection(section.id)}>
              {icon3d ? <img src={icon3d} alt="" aria-hidden="true" /> : <Icon aria-hidden="true" />}
              <span>{section.label}</span>
              {Boolean(section.badge) && <em>{section.badge}</em>}
            </button>
          })}
          {visibleAdminSections.length > mobileAdminSections.length && <button type="button" className={mobileAdminMenuOpen ? 'active' : ''} aria-expanded={mobileAdminMenuOpen} aria-controls="admin-mobile-sections" aria-label="Show all admin sections" onClick={() => setMobileAdminMenuOpen((open) => !open)}>
            <img src="/icons-3d/image-595dc8b28b982a37.png" alt="" aria-hidden="true" />
            <span>More</span>
          </button>}
        </nav>
      </div>}
    </main>
    </Suspense>
  )
}

function App() {
  const pathname = window.location.pathname.replace(/\/$/, '')
  // Arriving from another page (e.g. a footer link) lands on the hash target once its section has rendered.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1))
    if (!id) return
    let attempts = 0
    const timer = window.setInterval(() => {
      const target = document.getElementById(id)
      if (target) { target.scrollIntoView(); window.clearInterval(timer) } else if (++attempts > 20) window.clearInterval(timer)
    }, 150)
    return () => window.clearInterval(timer)
  }, [pathname])
  const guideSlug = pathname.startsWith('/guides/') ? pathname.slice('/guides/'.length) : ''
  const currentGuide = creditGuides[guideSlug as CreditGuideSlug]
  const legalDocument = legalDocumentForPath(pathname)
  const cms = useCms()
  const cmsPage = findCmsPage(cms.doc, pathname, cms.editing)
  const cmsPageKnown = cmsPage !== null
  const cmsTitle = cmsPage?.title || ''
  const cmsDescription = cmsPage?.description || ''
  const isKnownPath = ['', '/index.html', '/business', '/creditscore', '/dashboard', '/partner/apply', '/about', '/contact', '/security', '/help', '/advertise'].includes(pathname) ||
    pathname.startsWith('/guides/') || Boolean(legalDocument) || portalForPath(pathname) !== null || cmsPageKnown
  useEffect(() => {
    if (!isKnownPath) {
      document.title = 'Page not found | Scorenow'
      document.querySelector<HTMLMetaElement>('meta[name="robots"]')?.setAttribute('content', 'noindex,nofollow')
      return
    }
    const isBusinessPage = pathname === '/business'
    const isCreditScorePage = pathname === '/creditscore'
    const isAdminPage = portalForPath(pathname) !== null
    const isPartnerApplyPage = pathname === '/partner/apply'
    const infoTitle = pathname === '/about' ? 'About Us | Scorenow' : pathname === '/contact' ? 'Contact Us | Scorenow' : pathname === '/security' ? 'Security | Scorenow' : pathname === '/help' ? 'Help Center | Scorenow' : pathname === '/advertise' ? 'Advertise with Scorenow' : ''
    const title = infoTitle ? infoTitle : cmsTitle ? `${cmsTitle} | Scorenow` : legalDocument
      ? `${legalDocument.title} | Scorenow`
      : currentGuide
      ? `${currentGuide.title} | Scorenow`
      : isCreditScorePage
      ? 'Credit Score Report Request | Scorenow'
      : isPartnerApplyPage
      ? 'Become a Partner | Scorenow'
      : isAdminPage
        ? 'Administrator | Scorenow'
        : isBusinessPage
        ? 'Business Credit Report & CMR Guidance | Scorenow'
        : 'Scorenow | Check & Improve Your Credit Score in India'
    const description = cmsDescription ? cmsDescription : legalDocument
      ? `${legalDocument.summary} ${company.legalName}.`
      : currentGuide
      ? currentGuide.description
      : isPartnerApplyPage
      ? 'Apply to become a Scorenow partner: share your details, complete KYC and add bank details for commission payouts.'
      : isBusinessPage
      ? 'Understand your commercial credit report, identify CMR issues, and get practical business credit guidance from Scorenow.'
      : isAdminPage
        ? 'Private Scorenow administration workspace.'
        : isCreditScorePage
        ? 'Securely request a CIBIL credit report through Scorenow. This private report request page is restricted to authorised use.'
        : 'Scorenow helps you check, understand and improve your credit score in India. Get expert CIBIL, Experian and Equifax report review, error correction guidance and a personalised plan to become loan-ready.'
    const canonicalUrl = `https://scorenow.in${pathname || '/'}`
    const isDashboardPage = pathname === '/dashboard'
    const robotsContent = isCreditScorePage || isAdminPage || isDashboardPage ? 'noindex,nofollow,noarchive' : 'index,follow,max-image-preview:large'

    document.title = title
    const updateMeta = (selector: string, attribute: string, value: string) => {
      const element = document.querySelector<HTMLMetaElement>(selector)
      element?.setAttribute(attribute, value)
    }
    updateMeta('meta[name="description"]', 'content', description)
    updateMeta('meta[name="robots"]', 'content', robotsContent)
    updateMeta('meta[property="og:title"]', 'content', title)
    updateMeta('meta[property="og:description"]', 'content', description)
    updateMeta('meta[property="og:url"]', 'content', canonicalUrl)
    updateMeta('meta[name="twitter:title"]', 'content', title)
    updateMeta('meta[name="twitter:description"]', 'content', description)
    document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.setAttribute('href', canonicalUrl)
  }, [pathname, currentGuide, legalDocument, isKnownPath, cmsTitle, cmsDescription])

  if (pathname === '/creditscore') return <CreditScorePage />
  if (pathname === '/dashboard') return <DashboardRoute />
  if (pathname === '/partner/apply') return <PartnerApply />
  if (pathname === '/help') return <HelpCenterPage />
  if (pathname === '/advertise') return <AdvertisePage />
  if (pathname === '/security') return <SecurityPage />
  if (pathname === '/about' || pathname === '/contact') return <InfoPage kind={pathname === '/about' ? 'about' : 'contact'} />
  const adminPortal = portalForPath(pathname)
  if (adminPortal) return <AdminPage portal={adminPortal} />
  if (legalDocument) return <LegalPage document={legalDocument} />
  if (pathname.startsWith('/guides/')) return <CreditGuidePage slug={guideSlug} />
  if (pathname === '/business') return <BusinessPage />
  if (pathname === '' || pathname === '/index.html') return <HomePage />
  return <CmsCustomPage pathname={pathname} />
}

function CmsCustomPage({ pathname }: { pathname: string }) {
  const { doc, editing, ready } = useCms()
  const page = findCmsPage(doc, pathname, editing)
  if (!page) return ready ? <NotFoundPage /> : null
  return (
    <div className="site-shell legal-page cms-page">
      <header className="site-header">
        <div className="nav-wrap">
          <Brand href="/" />
          <a className="guide-back-link" href="/"><ArrowLeft /> Back to home</a>
        </div>
      </header>
      <main><CmsBlocks page={page} /></main>
      <SiteFooter />
    </div>
  )
}

function NotFoundPage() {
  return (
    <main className="guide-not-found">
      <Brand href="/" />
      <h1>Page not found</h1>
      <p>The page you are looking for does not exist or may have moved.</p>
      <a className="button button-primary" href="/">Go to homepage <ArrowRight /></a>
    </main>
  )
}

export default App
