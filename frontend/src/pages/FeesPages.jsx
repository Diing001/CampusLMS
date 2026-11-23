import { useEffect, useState } from 'react'
import api, { getErrorMessage } from '../api/client'
import { useAuth } from '../auth/useAuth'
import { Icon } from '../components/AppLayout'

const currency = new Intl.NumberFormat('en-KE', {
  style: 'currency',
  currency: 'KES',
  maximumFractionDigits: 0,
})

function formatDate(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function PaymentStatus({ status }) {
  return <span className={`fee-status fee-status-${status}`}>{status}</span>
}

export function FeeArrearsPage() {
  const { user } = useAuth()
  const [summary, setSummary] = useState(null)
  const [phoneNumber, setPhoneNumber] = useState('')
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [autoRefreshCount, setAutoRefreshCount] = useState(0)

  useEffect(() => {
    let active = true
    const request = refreshKey === 0
      ? api.get('/fees/me')
      : api.post('/fees/me/refresh')

    request
      .then(({ data }) => {
        if (active) {
          setSummary(data.summary)
          setError('')
        }
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError))
      })
      .finally(() => {
        if (active) {
          setLoading(false)
          setRefreshing(false)
        }
      })

    return () => { active = false }
  }, [refreshKey])

  const hasPendingPayment = summary?.payments?.some((payment) => payment.status === 'pending') || false
  useEffect(() => {
    if (!hasPendingPayment || autoRefreshCount >= 12) return undefined
    const timeout = window.setTimeout(() => {
      setAutoRefreshCount((count) => count + 1)
      setRefreshing(true)
      setRefreshKey((key) => key + 1)
    }, 10000)
    return () => window.clearTimeout(timeout)
  }, [hasPendingPayment, autoRefreshCount])

  function refreshBalance() {
    setRefreshing(true)
    setRefreshKey((key) => key + 1)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const { data } = await api.post('/fees/me/stk', {
        phoneNumber,
        amount: Number(amount),
      })
      setSummary(data.summary)
      setMessage(data.message)
      setAmount('')
      setAutoRefreshCount(0)
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  if (user?.role?.name?.toLowerCase() !== 'student') {
    return <section className="panel student-coming-soon"><h2>Student fee account</h2><p>This page is only available to student accounts.</p></section>
  }

  const paidPercent = summary ? Math.min((summary.amountPaid / summary.totalFees) * 100, 100) : 0

  return (
    <div className="page-stack">
      <section className="page-intro">
        <div>
          <span className="eyebrow">YOUR ACCOUNT</span>
          <h1>Fee arrears</h1>
          <p>Review your balance and pay securely with M-Pesa.</p>
        </div>
        <button className="button button-secondary" type="button" onClick={refreshBalance} disabled={loading || refreshing}>
          {refreshing ? 'Checking…' : 'Refresh balance'}
        </button>
      </section>

      {error && <div className="form-alert" role="alert">{error}</div>}
      {message && <div className="fee-success" role="status">{message}</div>}
      {loading && !summary ? <div className="panel table-message"><span className="spinner" /> Loading your fee account</div> : summary && (
        <>
          <section className="fees-summary-grid" aria-label="Fee account summary">
            <article className="fees-summary-card">
              <span className="eyebrow">TOTAL FEES</span>
              <strong>{currency.format(summary.totalFees)}</strong>
              <span>Fees due for your account</span>
            </article>
            <article className="fees-summary-card fees-summary-paid">
              <span className="eyebrow">AMOUNT PAID</span>
              <strong>{currency.format(summary.amountPaid)}</strong>
              <span>Confirmed M-Pesa payments</span>
            </article>
            <article className="fees-summary-card fees-summary-balance">
              <span className="eyebrow">BALANCE REMAINING</span>
              <strong>{currency.format(summary.balance)}</strong>
              <span>{summary.balance === 0 ? 'Your fees are fully paid' : 'Outstanding fees'}</span>
            </article>
          </section>

          <section className="panel fees-progress-panel">
            <div className="panel-heading">
              <div><span className="eyebrow">PAYMENT PROGRESS</span><h3>{Math.round(paidPercent)}% paid</h3></div>
              <span className="count-chip">{currency.format(summary.balance)} remaining</span>
            </div>
            <div className="fees-progress-track" role="progressbar" aria-valuenow={Math.round(paidPercent)} aria-valuemin="0" aria-valuemax="100">
              <span style={{ width: `${paidPercent}%` }} />
            </div>
          </section>

          {summary.balance > 0 && (
            <form className="panel fees-payment-form" onSubmit={handleSubmit}>
              <div className="panel-heading">
                <div><span className="eyebrow">M-PESA</span><h3>Pay your fees</h3></div>
                <span className="fee-payment-mark"><Icon name="fees" size={18} /> STK Push</span>
              </div>
              <p>Enter the Kenyan phone number that should receive the M-Pesa payment prompt. You can make a partial payment or pay the full balance.</p>
              <div className="fees-payment-fields">
                <label>Phone number
                  <input type="tel" value={phoneNumber} onChange={(event) => setPhoneNumber(event.target.value)} placeholder="07XX XXX XXX" autoComplete="tel" required />
                  <span className="field-note">Use a Kenyan Safaricom M-Pesa number.</span>
                </label>
                <label>Amount (KES)
                  <input type="number" min="1" max={summary.balance} step="1" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder={`Up to ${summary.balance}`} required />
                </label>
              </div>
              {hasPendingPayment && <p className="fee-pending-note">A payment is waiting for M-Pesa confirmation. This page checks its status automatically; please do not start another payment yet.</p>}
              <div className="fees-payment-actions">
                <span>Balance: <strong>{currency.format(summary.balance)}</strong></span>
                <button className="button button-primary" disabled={saving || hasPendingPayment || summary.balance <= 0}>
                  {saving ? 'Sending prompt…' : hasPendingPayment ? 'Payment pending' : 'Send M-Pesa prompt'}
                </button>
              </div>
            </form>
          )}

          <section className="panel fees-history">
            <div className="panel-heading">
              <div><span className="eyebrow">ACCOUNT ACTIVITY</span><h3>Payment history</h3></div>
              <span className="count-chip">{summary.payments.length}</span>
            </div>
            {summary.payments.length === 0 ? (
              <div className="empty-state compact-empty"><div className="empty-mark"><Icon name="fees" /></div><strong>No payments yet</strong><span>Your confirmed fee payments will appear here.</span></div>
            ) : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead><tr><th>DATE</th><th>AMOUNT</th><th>RECEIPT</th><th>STATUS</th></tr></thead>
                  <tbody>{summary.payments.map((payment) => (
                    <tr key={payment._id}>
                      <td>{formatDate(payment.paidAt || payment.createdAt)}</td>
                      <td>{currency.format(payment.amount)}</td>
                      <td>{payment.mpesaReceiptNumber || '—'}</td>
                      <td><PaymentStatus status={payment.status} /></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}

export function FeeLedgerPage() {
  const [students, setStudents] = useState([])
  const [payments, setPayments] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let active = true
    api.get('/fees/ledger')
      .then(({ data }) => {
        if (active) {
          setStudents(data.students)
          setPayments(data.payments)
          setError('')
        }
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [refreshKey])

  const totalPaid = students.reduce((total, student) => total + student.amountPaid, 0)
  const totalBalance = students.reduce((total, student) => total + student.balance, 0)

  return (
    <div className="page-stack">
      <section className="page-intro">
        <div><span className="eyebrow">FINANCE</span><h1>Fee ledger</h1><p>Student balances and M-Pesa payment activity across the campus.</p></div>
        <button className="button button-secondary" type="button" onClick={() => { setLoading(true); setRefreshKey((key) => key + 1) }} disabled={loading}>Refresh ledger</button>
      </section>
      {error && <div className="form-alert" role="alert">{error}</div>}
      {loading ? <div className="panel table-message"><span className="spinner" /> Loading student fee records</div> : (
        <>
          <section className="fees-summary-grid fees-ledger-summary" aria-label="Campus fee totals">
            <article className="fees-summary-card"><span className="eyebrow">REGISTERED STUDENTS</span><strong>{students.length}</strong><span>Student accounts</span></article>
            <article className="fees-summary-card fees-summary-paid"><span className="eyebrow">TOTAL FEES PAID</span><strong>{currency.format(totalPaid)}</strong><span>Confirmed payments</span></article>
            <article className="fees-summary-card fees-summary-balance"><span className="eyebrow">TOTAL BALANCE</span><strong>{currency.format(totalBalance)}</strong><span>Across student accounts</span></article>
          </section>
          <section className="panel table-panel">
            <div className="table-toolbar">
              <div className="table-title"><h2>Student balances</h2><span className="count-chip">{students.length}</span></div>
            </div>
            {students.length === 0 ? <div className="empty-state compact-empty"><strong>No student accounts</strong><span>Registered students will appear in this ledger.</span></div> : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead><tr><th>STUDENT</th><th>TOTAL FEES</th><th>AMOUNT PAID</th><th>BALANCE</th><th>LAST PAYMENT</th></tr></thead>
                  <tbody>{students.map((student) => (
                    <tr key={student.id}>
                      <td><div className="person-info"><strong>{student.name}</strong><span>{student.email}</span></div></td>
                      <td>{currency.format(student.totalFees)}</td>
                      <td>{currency.format(student.amountPaid)}</td>
                      <td>{currency.format(student.balance)}</td>
                      <td>{formatDate(student.lastPaymentAt)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </section>
          <section className="panel table-panel">
            <div className="table-toolbar">
              <div className="table-title"><h2>Recent payment activity</h2><span className="count-chip">{payments.length}</span></div>
              <span className="field-note">Showing the latest 100 payment attempts</span>
            </div>
            {payments.length === 0 ? <div className="empty-state compact-empty"><strong>No payment activity</strong><span>Student M-Pesa payment attempts will appear here.</span></div> : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead><tr><th>STUDENT</th><th>DATE</th><th>AMOUNT</th><th>RECEIPT</th><th>STATUS</th></tr></thead>
                  <tbody>{payments.map((payment) => (
                    <tr key={payment._id}>
                      <td><div className="person-info"><strong>{payment.student?.name || 'Student account unavailable'}</strong><span>{payment.student?.email || '—'}</span></div></td>
                      <td>{formatDate(payment.paidAt || payment.createdAt)}</td>
                      <td>{currency.format(payment.amount)}</td>
                      <td>{payment.mpesaReceiptNumber || '—'}</td>
                      <td><PaymentStatus status={payment.status} /></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
