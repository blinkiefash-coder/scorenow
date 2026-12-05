import { useMemo, useState } from 'react'
import { Dialog, SectionHead } from './PartnerUi'
import {
  CIBIL_ANALYSIS_INCLUDES, FEE_NOTES, FEE_SECTIONS, HUB_ARTICLES, PARTNER_DONTS, PARTNER_DOS, PLAN_TIERS, SCORENOW_PHONE,
  SERVICE_FEES, inr, type HubArticle,
} from './partnerContent'

export function FeesChart({ onRefundPolicy }: { onRefundPolicy: () => void }) {
  return (
    <section className="pw-card pw-fees" id="pw-feechart" style={{ marginBottom: 16 }}>
      <h2>Partner fees chart</h2>
      <h3 className="pw-fch">CIBIL and credit repair service fees</h3>
      <div className="pw-tablewrap"><table className="pw-fct">
        <thead><tr><th>Service</th><th>Base fee</th><th>GST 18%</th><th>Total</th></tr></thead>
        <tbody>{SERVICE_FEES.map((fee, i) => (
          <tr key={fee.service}><td><b>{i + 1}. {fee.service}</b><small>{fee.detail}</small></td><td>{inr(fee.base)}</td><td>{inr(fee.base * 0.18)}</td><td><b>{inr(fee.base * 1.18)}</b></td></tr>
        ))}</tbody>
      </table></div>
      <p className="pw-fcpay">100% advance payment required for all services</p>
      {FEE_SECTIONS.map((section) => <div key={section.title}><h3 className="pw-fch">{section.title}</h3><ul>{section.points.map((point) => <li key={point}>{point}</li>)}</ul></div>)}
      <details><summary>What’s included in CIBIL Analysis (₹2,000)</summary><ul>{CIBIL_ANALYSIS_INCLUDES.map((item) => <li key={item}>{item}</li>)}</ul></details>
      <h3 className="pw-fch">Important notes</h3>
      <ul>{FEE_NOTES.map((note) => <li key={note}>{note}</li>)}</ul>
      <p className="pw-hint">Expert guidance: <b>{SCORENOW_PHONE}</b> · <a href="https://www.scorenow.in" target="_blank" rel="noreferrer">www.scorenow.in</a></p>
      <h3 className="pw-fch">Commission you earn, by plan</h3>
      <div className="pw-tablewrap"><table className="pw-fct">
        <thead><tr><th>Plan</th><th>Commission on each approved case</th></tr></thead>
        <tbody>{PLAN_TIERS.map((tier) => <tr key={tier.name}><td>{tier.name}</td><td><span className="pw-tag">{tier.rate}</span></td></tr>)}</tbody>
      </table></div>
      <p className="pw-hint">Refunds are covered by the <button type="button" className="pw-lnk" onClick={onRefundPolicy}>Refund Policy</button> (draft, pending approval).</p>
    </section>
  )
}

export function PlanTiers({ onRequestUpgrade }: { onRequestUpgrade: (plan: string) => void }) {
  return (
    <section className="pw-card" style={{ marginBottom: 16 }}>
      <div className="pw-uhead"><div><h2>Upgrade your partner plan</h2><p className="pw-tier" style={{ margin: 0 }}>Higher plans pay more commission on every approved application.</p></div></div>
      <div className="pw-tiers">
        {PLAN_TIERS.map((tier, i) => {
          const top = i === PLAN_TIERS.length - 1
          return (
            <div key={tier.name} className={`pw-tcard${top ? ' top' : ''}`}>
              <h3>{tier.name}{top && <span className="pw-tag">Recommended</span>}</h3>
              <div className="pw-rate">{tier.rate}<small>commission on each approved case</small></div>
              <ul>{tier.perks.map((perk) => <li key={perk}>{perk}</li>)}</ul>
              {i > 0 && <button type="button" className={top ? 'pri' : ''} onClick={() => onRequestUpgrade(tier.name)}>Request {tier.name}</button>}
            </div>
          )
        })}
      </div>
      <p className="pw-hint">Your current plan and rate are confirmed by the Scorenow team. Requesting an upgrade raises a ticket; we confirm the start date by email.</p>
    </section>
  )
}

function ArticleBody({ article }: { article: HubArticle }) {
  return (
    <div className="pw-abody">
      {article.body.map((block, i) => 'p' in block
        ? <p key={i}>{block.p}</p>
        : <ul key={i}>{block.ul.map((item, j) => typeof item === 'string' ? <li key={j}>{item}</li> : <li key={j}><b>{item[0]}</b> {item[1]}</li>)}</ul>)}
    </div>
  )
}

export function KnowledgeHub({ onBack }: { onBack: () => void }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [open, setOpen] = useState<HubArticle | null>(null)
  const categories = ['All', ...new Set(HUB_ARTICLES.map((a) => a.category))]
  const articles = useMemo(() => {
    const q = query.trim().toLowerCase()
    return HUB_ARTICLES.filter((a) => (category === 'All' || a.category === category) &&
      (!q || `${a.title} ${a.summary} ${JSON.stringify(a.body)}`.toLowerCase().includes(q)))
  }, [query, category])
  return (
    <>
      <SectionHead title="Knowledge Hub" subtitle="Guides, checklists and talking points to help you close more leads." onBack={onBack} />
      <section className="pw-card" style={{ marginBottom: 18 }}>
        <h2>Partner do’s and don’ts</h2>
        <p className="pw-hint" style={{ marginTop: -6 }}>Quick rules that keep your cases moving and your customers safe.</p>
        <div className="pw-dd">
          <div className="pw-ddc do"><div className="pw-ddb do">👍 Do’s</div><ul>{PARTNER_DOS.map((d) => <li key={d}>{d}</li>)}</ul></div>
          <div className="pw-ddc dont"><div className="pw-ddb dont">👎 Don’ts</div><ul>{PARTNER_DONTS.map((d) => <li key={d}>{d}</li>)}</ul></div>
        </div>
      </section>
      <div className="pw-hubbar">
        <input className="pw-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search guides, for example CMR or KYC" aria-label="Search guides" />
        <div className="pw-chips">{categories.map((c) => <button key={c} type="button" className={c === category ? 'on' : ''} onClick={() => setCategory(c)}>{c}</button>)}</div>
      </div>
      {articles.length ? <div className="pw-agrid">
        {articles.map((article) => (
          <button key={article.id} type="button" className="pw-card pw-art" onClick={() => setOpen(article)}>
            <span className="pw-tag" style={{ alignSelf: 'flex-start' }}>{article.category}</span>
            <h3>{article.title}</h3><p>{article.summary}</p><small>{article.minutes} min read</small>
          </button>
        ))}
      </div> : <p className="pw-empty">No guides match your search.</p>}
      {open && <Dialog title={open.title} size="mid" onClose={() => setOpen(null)} actions={<button type="button" className="pri" onClick={() => setOpen(null)}>Close</button>}>
        <ArticleBody article={open} />
      </Dialog>}
    </>
  )
}
