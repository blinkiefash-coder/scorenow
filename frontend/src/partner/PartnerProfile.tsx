import { useMemo, useState, type FormEvent } from 'react'
import { Dialog, SectionHead } from './PartnerUi'
import { downloadFile, initials, raiseTicket, toCsv } from './partnerHelpers'
import { FeesChart, PlanTiers } from './PartnerInfo'
import { SCORENOW_EMAIL, SCORENOW_PHONE, SCORENOW_TEL, SCORENOW_WHATSAPP, inr } from './partnerContent'
import { formatDate, paiseToRupees, partnerFetch, type PartnerData, type PortalCommission } from './partnerApi'

export type PartnerProfileData = {
  email: string; fullName: string; role: string; status: string; area: string | null; partnerSince: string
  kyc: { verified: false } | { verified: true; mobile: string; partnerType: string; businessName: string; city: string; pinCode: string; panMasked: string; verifiedAt: string | null }
}
export type PayoutProfile = { upiId: string | null; bankAccountMasked: string | null; ifsc: string | null; hasBank: boolean }
export type WalletData = { balancePaise: number; transactions: Array<{ id: string; kind: string; amountPaise: string; status: string; description: string; paymentId: string | null; createdAt: string }>; minTopup: number; maxTopup: number }


export function BankForm({ token, payout, onSaved, onCancel }: { token: string; payout: PayoutProfile | null; onSaved: (p: PayoutProfile) => void; onCancel?: () => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const account = String(form.get('account') || '').replace(/\s/g, '')
    if (account && account !== String(form.get('confirm') || '').replace(/\s/g, '')) { setError('Account numbers do not match.'); return }
    setBusy(true); setError('')
    try {
      const saved = await partnerFetch<PayoutProfile>(token, '/api/admin/portal/payout-profile', {
        method: 'PUT',
        body: JSON.stringify({ fullName: form.get('holder'), bankAccountNumber: account, ifsc: String(form.get('ifsc') || '').toUpperCase(), upiId: form.get('upi') }),
      })
      onSaved(saved)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save your payout details.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={(event) => void submit(event)} noValidate>
      <label className="pw-fld">Account holder name<input name="holder" required maxLength={120} autoComplete="off" /></label>
      <div className="pw-row2">
        <label className="pw-fld">Account number<input name="account" inputMode="numeric" maxLength={20} autoComplete="off" placeholder={payout?.bankAccountMasked ? `Current ${payout.bankAccountMasked}` : ''} /></label>
        <label className="pw-fld">Confirm account number<input name="confirm" inputMode="numeric" maxLength={20} autoComplete="off" onPaste={(e) => e.preventDefault()} /></label>
      </div>
      <div className="pw-row2">
        <label className="pw-fld">IFSC code<input name="ifsc" maxLength={11} autoComplete="off" placeholder="e.g. HDFC0001234" style={{ textTransform: 'uppercase' }} /></label>
        <label className="pw-fld">UPI ID (optional)<input name="upi" maxLength={100} autoComplete="off" placeholder="name@bank" defaultValue={payout?.upiId ?? ''} /></label>
      </div>
      <p className="pw-hint">The account must be in your name. Payouts go to this account (or UPI ID) once it is verified.</p>
      <p className="pw-err" role="alert">{error}</p>
      <div className="pw-dact">{onCancel && <button type="button" onClick={onCancel}>Cancel</button>}<button type="submit" className="pri" disabled={busy}>{busy ? 'Saving…' : 'Save account'}</button></div>
    </form>
  )
}

export function CallbackDialog({ token, onClose, onDone }: { token: string; onClose: () => void; onDone: (text: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true); setError('')
    try {
      await raiseTicket(token, {
        category: 'Callback request',
        subject: `Callback request: ${form.get('topic')}`,
        message: `Preferred time: ${form.get('time')}\nTopic: ${form.get('topic')}\nNote: ${String(form.get('note') || '').trim() || '—'}`,
      })
      onDone('Callback requested. We will call you in your chosen time slot.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to request a callback.')
      setBusy(false)
    }
  }
  return (
    <Dialog title="Request a callback" onClose={onClose}>
      <form onSubmit={(event) => void submit(event)}>
        <label className="pw-fld">Preferred time<select name="time">{['Morning, 10 am to 1 pm', 'Afternoon, 2 pm to 5 pm', 'Evening, 5 pm to 7 pm'].map((t) => <option key={t}>{t}</option>)}</select></label>
        <label className="pw-fld">Topic<select name="topic">{['Lead status', 'Payout or wallet', 'Upgrade my plan', 'CMR report', 'Something else'].map((t) => <option key={t}>{t}</option>)}</select></label>
        <label className="pw-fld">Note (optional)<textarea name="note" maxLength={500} /></label>
        <p className="pw-err" role="alert">{error}</p>
        <div className="pw-dact"><button type="button" onClick={onClose}>Cancel</button><button type="submit" className="pri" disabled={busy}>{busy ? 'Sending…' : 'Request callback'}</button></div>
      </form>
    </Dialog>
  )
}

export function PartnerProfile({ token, profile, payout, onPayoutSaved, onBack, onToast, onRefundPolicy }: {
  token: string; profile: PartnerProfileData | null; payout: PayoutProfile | null; onPayoutSaved: (p: PayoutProfile) => void
  onBack: () => void; onToast: (text: string) => void; onRefundPolicy: () => void
}) {
  const [bankOpen, setBankOpen] = useState(false)
  const [callbackOpen, setCallbackOpen] = useState(false)
  const kyc = profile?.kyc
  const payoutText = payout?.hasBank ? `${payout.bankAccountMasked} · ${payout.ifsc}` : payout?.upiId ? `UPI ${payout.upiId}` : 'Not added'
  const requestCopy = async () => {
    try {
      await raiseTicket(token, { category: 'Other', subject: 'Copy of my partner agreement', message: 'Please email me a copy of my signed partner agreement.' })
      onToast('Request sent. We will email you a copy of your partner agreement.')
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to send the request.')
    }
  }
  const requestUpgrade = async (plan: string) => {
    try {
      await raiseTicket(token, { category: 'Plan upgrade', subject: `Upgrade request: ${plan}`, message: `I would like to move to the ${plan} partner plan.` })
      onToast(`${plan} upgrade requested. We will confirm the start date by email.`)
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to send the request.')
    }
  }
  return (
    <>
      <SectionHead title="My profile" subtitle="Your details, plan and benefits." onBack={onBack} />
      <section className="pw-card pw-pcard">
        <div className="pw-avatar" aria-hidden="true">{initials(profile?.fullName || profile?.email || '')}</div>
        <div className="pw-pinfo">
          <h2>{profile?.fullName || '…'}</h2>
          <p>{kyc?.verified ? `${kyc.businessName} · ${kyc.partnerType}` : profile?.email}</p>
          <div className="pw-chips">
            <span className={`pw-pill ${kyc?.verified ? 'ok' : 'warn'}`}>{kyc?.verified ? 'KYC verified' : 'KYC on file with Scorenow'}</span>
            <span className="pw-pill new">{profile?.role === 'agent' ? 'Agent' : 'Partner'}</span>
            {profile?.status && <span className="pw-pill">{profile.status}</span>}
          </div>
        </div>
        <dl className="pw-pdl">
          <div><dt>Email</dt><dd>{profile?.email ?? '—'}</dd></div>
          <div><dt>Mobile</dt><dd>{kyc?.verified ? kyc.mobile : '—'}</dd></div>
          <div><dt>City</dt><dd>{kyc?.verified ? `${kyc.city} – ${kyc.pinCode}` : profile?.area || '—'}</dd></div>
          <div><dt>Partner since</dt><dd>{formatDate(profile?.partnerSince)}</dd></div>
          {kyc?.verified && <div><dt>PAN</dt><dd>{kyc.panMasked}</dd></div>}
          <div><dt>Payout account</dt><dd>{payoutText}</dd></div>
        </dl>
      </section>

      <section className="pw-pgrid">
        <div className="pw-card">
          <h2>Bank accounts for payout</h2>
          <p className="pw-hint" style={{ marginTop: -6 }}>Commission payouts go to your primary account.</p>
          <div className="pw-list">
            {payout?.hasBank && <div><span><b>{payout.bankAccountMasked}</b><small>IFSC {payout.ifsc}</small></span><span className="pw-pill ok">Primary</span></div>}
            {payout?.upiId && <div><span><b>{payout.upiId}</b><small>UPI ID</small></span><span className="pw-pill">{payout.hasBank ? 'Backup' : 'Primary'}</span></div>}
            {!payout?.hasBank && !payout?.upiId && <p className="pw-empty">No payout account yet. Add one so we can pay your commission.</p>}
          </div>
          <div className="pw-actions"><button type="button" className="pri" onClick={() => setBankOpen(true)}>{payout?.hasBank || payout?.upiId ? 'Update bank account' : 'Add bank account'}</button></div>
        </div>
        <div className="pw-card">
          <h2>Connect with Scorenow</h2>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
            <div className="pw-avatar" style={{ width: 48, height: 48, fontSize: 16 }} aria-hidden="true">SN</div>
            <div><b>Scorenow partner desk</b><p className="pw-hint" style={{ margin: '2px 0 0' }}>Available every day, 10 am to 7 pm.</p></div>
          </div>
          <div className="pw-actions">
            <a className="pw-btn" href={SCORENOW_TEL}>Call</a>
            <a className="pw-btn" href={SCORENOW_WHATSAPP} target="_blank" rel="noreferrer">WhatsApp</a>
            <a className="pw-btn" href={`mailto:${SCORENOW_EMAIL}`}>Email</a>
            <button type="button" className="pri" onClick={() => setCallbackOpen(true)}>Request a callback</button>
          </div>
          <p className="pw-hint">{SCORENOW_PHONE} · {SCORENOW_EMAIL}</p>
        </div>
      </section>

      <section className="pw-card" style={{ marginBottom: 16 }}>
        <h2>Partner agreements and terms of use</h2>
        <div className="pw-list">
          <div><span><b>Partner agreement</b><small>Shared by Scorenow when you joined</small></span><button type="button" className="pw-lnk" onClick={() => void requestCopy()}>Request a copy</button></div>
          <div><span><b>Terms of use</b><small>Applies to the Scorenow website and partner portal</small></span><a className="pw-lnk" href="/terms" target="_blank" rel="noreferrer">View document</a></div>
          <div><span><b>Privacy policy</b><small>How customer and partner data is handled</small></span><a className="pw-lnk" href="/privacy" target="_blank" rel="noreferrer">View document</a></div>
          <div><span><b>Refund Policy</b><small>Draft, pending approval</small></span><button type="button" className="pw-lnk" onClick={onRefundPolicy}>View document</button></div>
        </div>
      </section>

      <FeesChart onRefundPolicy={onRefundPolicy} />
      <PlanTiers onRequestUpgrade={(plan) => void requestUpgrade(plan)} />

      {bankOpen && <Dialog title={payout?.hasBank ? 'Update bank account' : 'Add bank account'} onClose={() => setBankOpen(false)}>
        <BankForm token={token} payout={payout} onCancel={() => setBankOpen(false)} onSaved={(saved) => { onPayoutSaved(saved); setBankOpen(false); onToast('Payout account saved.') }} />
      </Dialog>}
      {callbackOpen && <CallbackDialog token={token} onClose={() => setCallbackOpen(false)} onDone={(text) => { setCallbackOpen(false); onToast(text) }} />}
    </>
  )
}

type RazorpaySuccess = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }
type RazorpayCtor = new (options: Record<string, unknown>) => { open: () => void; on: (event: string, cb: (f: { error?: { description?: string } }) => void) => void }
const loadRazorpay = () => new Promise<RazorpayCtor | null>((resolve) => {
  const existing = (window as unknown as { Razorpay?: RazorpayCtor }).Razorpay
  if (existing) { resolve(existing); return }
  const script = document.createElement('script')
  script.src = 'https://checkout.razorpay.com/v1/checkout.js'
  script.onload = () => resolve((window as unknown as { Razorpay?: RazorpayCtor }).Razorpay ?? null)
  script.onerror = () => resolve(null)
  document.body.appendChild(script)
})

export function AddMoneyDialog({ token, wallet, onClose, onDone, onRefundPolicy }: { token: string; wallet: WalletData | null; onClose: () => void; onDone: (w: WalletData, text: string) => void; onRefundPolicy: () => void }) {
  const min = wallet?.minTopup ?? 100
  const max = wallet?.maxTopup ?? 200000
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pay = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const rupees = Number(amount)
    if (!Number.isInteger(rupees) || rupees < min || rupees > max) { setError(`Enter a whole amount between ${inr(min)} and ${inr(max)}.`); return }
    setBusy(true); setError('')
    try {
      const order = await partnerFetch<{ simulated: boolean; orderId: string; amount: number; currency: string; keyId?: string; prefill: Record<string, string> }>(token, '/api/admin/portal/wallet/orders', { method: 'POST', body: JSON.stringify({ amount: rupees }) })
      const verify = async (payment: Partial<RazorpaySuccess>) => {
        const updated = await partnerFetch<Omit<WalletData, 'minTopup' | 'maxTopup'>>(token, '/api/admin/portal/wallet/verify', {
          method: 'POST', body: JSON.stringify({ orderId: order.orderId, paymentId: payment.razorpay_payment_id ?? '', signature: payment.razorpay_signature ?? '' }),
        })
        onDone({ ...updated, minTopup: min, maxTopup: max }, `${inr(rupees)} added to your wallet.`)
      }
      if (order.simulated) { await verify({}); return }
      const Razorpay = await loadRazorpay()
      if (!Razorpay) throw new Error('Unable to load the payment page. Check your connection and try again.')
      const checkout = new Razorpay({
        key: order.keyId, amount: order.amount, currency: order.currency, order_id: order.orderId,
        name: 'Scorenow', description: 'Partner wallet top-up', image: '/scorenow-logo-hd.png', prefill: order.prefill, theme: { color: '#0a1f5c' },
        handler: (payment: RazorpaySuccess) => { void verify(payment).catch((err) => { setError(err instanceof Error ? err.message : 'Payment verification failed.'); setBusy(false) }) },
        modal: { ondismiss: () => setBusy(false) },
      })
      checkout.on('payment.failed', (failure) => { setError(failure.error?.description || 'Payment failed. You have not been charged.'); setBusy(false) })
      checkout.open()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start the payment.')
      setBusy(false)
    }
  }
  return (
    <Dialog title="Add money to wallet" onClose={onClose}>
      <form onSubmit={(event) => void pay(event)}>
        <label className="pw-fld">Amount (₹)<input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 7))} placeholder={`Minimum ${inr(min)}`} /></label>
        <div className="pw-chips">{[1000, 5000, 10000, 25000].map((v) => <button key={v} type="button" onClick={() => setAmount(String(v))}>{inr(v)}</button>)}</div>
        <p className="pw-hint">You will be taken to the secure Razorpay payment page to pay by UPI, debit or credit card, or net banking.</p>
        <p className="pw-hint">By paying, you agree to the <button type="button" className="pw-lnk" onClick={onRefundPolicy}>Refund Policy</button>.</p>
        <p className="pw-err" role="alert">{error}</p>
        <div className="pw-dact"><button type="button" onClick={onClose}>Cancel</button><button type="submit" className="pri" disabled={busy}>{busy ? 'Opening payment…' : 'Pay'}</button></div>
      </form>
    </Dialog>
  )
}

const ACCOUNT_MENU = ['Earnings Overview', 'Pending Earnings', 'Paid Transactions', 'Commission History', 'Payment Statements', 'Wallet', 'Bank Account Details'] as const
type AccountPage = (typeof ACCOUNT_MENU)[number]

function CommissionTable({ rows, empty }: { rows: PortalCommission[]; empty: string }) {
  if (!rows.length) return <p className="pw-empty">{empty}</p>
  return (
    <div className="pw-tablewrap"><table className="pw-table">
      <thead><tr><th>Date</th><th>Reference</th><th>Detail</th><th>Amount</th><th>Status</th><th>Paid on</th></tr></thead>
      <tbody>{rows.map((c) => <tr key={c.id}>
        <td>{formatDate(c.created_at)}</td><td>COM-{c.id}</td><td>{c.note || 'Commission on approved case'}</td>
        <td><b>{inr(paiseToRupees(c.amount_paise))}</b></td>
        <td><span className={`pw-pill ${c.status === 'paid' ? 'ok' : 'warn'}`}>{c.status === 'paid' ? 'Paid' : 'Pending'}</span></td>
        <td>{c.paid_at ? <>{formatDate(c.paid_at)}{c.razorpay_payout_id && <small>Ref {c.razorpay_payout_id}</small>}</> : '—'}</td>
      </tr>)}</tbody>
    </table></div>
  )
}

export function PartnerAccounts({ token, data, payout, onPayoutSaved, wallet, onWallet, onBack, onToast, onRefundPolicy }: {
  token: string; data: PartnerData; payout: PayoutProfile | null; onPayoutSaved: (p: PayoutProfile) => void
  wallet: WalletData | null; onWallet: (w: WalletData) => void; onBack: () => void; onToast: (t: string) => void; onRefundPolicy: () => void
}) {
  const [page, setPage] = useState<AccountPage>('Earnings Overview')
  const [addMoney, setAddMoney] = useState(false)
  const commissions = useMemo(() => data.portal?.commissions ?? [], [data.portal])
  const pending = commissions.filter((c) => c.status !== 'paid')
  const paid = commissions.filter((c) => c.status === 'paid')
  const sum = (rows: PortalCommission[]) => rows.reduce((s, c) => s + paiseToRupees(c.amount_paise), 0)
  const statements = useMemo(() => {
    const months = new Map<string, { label: string; count: number; earned: number; paid: number }>()
    commissions.forEach((c) => {
      const d = new Date(c.created_at)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const row = months.get(key) ?? { label: d.toLocaleString('en-IN', { month: 'long', year: 'numeric' }), count: 0, earned: 0, paid: 0 }
      row.count += 1
      row.earned += paiseToRupees(c.amount_paise)
      if (c.status === 'paid') row.paid += paiseToRupees(c.amount_paise)
      months.set(key, row)
    })
    return [...months.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [commissions])
  const downloadStatement = (key: string) => {
    const rows = commissions.filter((c) => c.created_at.startsWith(key))
    downloadFile(`scorenow-statement-${key}.csv`, toCsv([['Date', 'Reference', 'Detail', 'Amount (Rs)', 'Status', 'Paid on', 'Payout reference'],
      ...rows.map((c) => [formatDate(c.created_at), `COM-${c.id}`, c.note || 'Commission on approved case', paiseToRupees(c.amount_paise), c.status, c.paid_at ? formatDate(c.paid_at) : '', c.razorpay_payout_id ?? ''])]), 'text/csv')
  }

  return (
    <>
      <SectionHead title="Earnings & Accounts" subtitle="Commission, payouts and bank details. Earnings are set by Scorenow and cannot be edited by partners." onBack={onBack}>
        <span className="pw-pill ok">Paid {inr(sum(paid))}</span><span className="pw-pill warn">Pending {inr(sum(pending))}</span>
      </SectionHead>
      <div className="pw-acl">
        <nav className="pw-acmenu" aria-label="Earnings and accounts">
          {ACCOUNT_MENU.map((item) => <button key={item} type="button" className={item === page ? 'on' : ''} onClick={() => setPage(item)}>{item}</button>)}
        </nav>
        <div>
          {page === 'Earnings Overview' && <>
            <section className="pw-kpis">
              {[['Total Earnings', sum(commissions), 'Total commission earned'], ['Pending Earnings', sum(pending), 'Waiting for payout'], ['Paid Earnings', sum(paid), 'Sent to your account']].map(([label, value, note]) => (
                <div key={label as string} className="pw-card pw-kpi" style={{ cursor: 'default' }}><small>{label}</small><strong>{inr(value as number)}</strong><em>{note}</em></div>
              ))}
              <div className="pw-card pw-kpi" style={{ cursor: 'default' }}><small>Wallet balance</small><strong>{wallet ? inr(wallet.balancePaise / 100) : '—'}</strong><em>Money you added</em></div>
            </section>
            <section className="pw-card"><h2>Latest earnings</h2><CommissionTable rows={commissions.slice(0, 10)} empty="No commission yet. Commission is credited after a case is approved." /></section>
          </>}
          {page === 'Pending Earnings' && <section className="pw-card"><h2>Pending Earnings</h2><p className="pw-hint">Commission waiting for payout. Scorenow sends payouts to your primary account.</p><CommissionTable rows={pending} empty="No pending commission." /></section>}
          {page === 'Paid Transactions' && <section className="pw-card"><h2>Paid Transactions</h2><p className="pw-hint">Paid transactions are permanent records. They cannot be edited or deleted.</p><CommissionTable rows={paid} empty="No payouts yet." /></section>}
          {page === 'Commission History' && <section className="pw-card"><h2>Commission history</h2><p className="pw-hint">Every change is added as a new line. Nothing is overwritten.</p><CommissionTable rows={commissions} empty="No commission recorded yet." /></section>}
          {page === 'Payment Statements' && <section className="pw-card"><h2>Payment Statements</h2>
            {statements.length ? <div className="pw-tablewrap"><table className="pw-table">
              <thead><tr><th>Month</th><th>Transactions</th><th>Commission earned</th><th>Paid</th><th>Statement</th></tr></thead>
              <tbody>{statements.map(([key, row]) => <tr key={key}><td>{row.label}</td><td>{row.count}</td><td>{inr(row.earned)}</td><td>{inr(row.paid)}</td><td><button type="button" className="pw-lnk" onClick={() => downloadStatement(key)}>Download CSV</button></td></tr>)}</tbody>
            </table></div> : <p className="pw-empty">Statements appear after your first commission.</p>}
          </section>}
          {page === 'Wallet' && <>
            <section className="pw-walletcard" style={{ marginBottom: 16 }}>
              <small>Wallet balance</small>
              <div className="pw-bal">{wallet ? inr(wallet.balancePaise / 100) : '—'}</div>
              <p className="pw-hint" style={{ color: 'rgba(255,255,255,.8)' }}>Money you add here can be used for Scorenow service fees.</p>
              <div className="pw-actions"><button type="button" className="pri" onClick={() => setAddMoney(true)}>Add money</button><button type="button" onClick={onRefundPolicy}>Refund Policy</button></div>
            </section>
            <section className="pw-card"><h2>Wallet activity</h2>
              {wallet?.transactions.length ? wallet.transactions.map((t) => <div className="pw-tx" key={t.id}><div><b>{t.description}</b><small>{formatDate(t.createdAt, true)}{t.paymentId ? ` · ${t.paymentId}` : ''}{t.status === 'failed' ? ' · failed' : ''}</small></div><span className={Number(t.amountPaise) >= 0 ? 'up' : 'dn'}>{Number(t.amountPaise) >= 0 ? '+' : '−'}{inr(Math.abs(Number(t.amountPaise)) / 100)}</span></div>)
                : <p className="pw-empty">No wallet activity yet.</p>}
            </section>
          </>}
          {page === 'Bank Account Details' && <section className="pw-card"><h2>Bank Account Details</h2>
            <dl className="pw-pdl" style={{ marginBottom: 12 }}>
              <div><dt>Account</dt><dd>{payout?.bankAccountMasked ?? 'Not added'}</dd></div><div><dt>IFSC</dt><dd>{payout?.ifsc ?? '—'}</dd></div><div><dt>UPI ID</dt><dd>{payout?.upiId ?? '—'}</dd></div>
            </dl>
            <h3 className="pw-fch">{payout?.hasBank ? 'Update bank details' : 'Add bank details'}</h3>
            <BankForm token={token} payout={payout} onSaved={(saved) => { onPayoutSaved(saved); onToast('Payout account saved.') }} />
          </section>}
        </div>
      </div>
      {addMoney && <AddMoneyDialog token={token} wallet={wallet} onClose={() => setAddMoney(false)} onRefundPolicy={onRefundPolicy} onDone={(w, text) => { onWallet(w); setAddMoney(false); onToast(text) }} />}
    </>
  )
}

