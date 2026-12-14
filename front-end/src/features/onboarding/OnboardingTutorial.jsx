import { useCallback, useEffect, useRef, useState } from 'react'

const steps = [
  { title: 'Welcome to StockSim', text: 'Practice investing with $10,000 in virtual cash. Your trades use virtual money.' },
  { title: 'Explore the market', text: 'Search for a company or ticker on the Market page. Open a stock to see its latest available end-of-day price and chart.' },
  { title: 'Practice a trade', text: 'Choose Buy or Sell, enter the number of shares, and review your estimate before confirming.' },
  { title: 'Track and learn', text: 'Visit Portfolio to review your holdings and transactions. Explore Learn for short lessons and the glossary.' },
]

function readCompleted(key) {
  try { return localStorage.getItem(key) === 'done' } catch { return false }
}

export default function OnboardingTutorial({ userId }) {
  const storageKey = `stocksim:tutorial:${userId}`
  const [step, setStep] = useState(() => readCompleted(storageKey) ? null : 0)
  const actionRef = useRef(null)
  const dialogRef = useRef(null)
  const returnFocusRef = useRef(null)

  const finish = useCallback(() => {
    try { localStorage.setItem(storageKey, 'done') } catch { /* Storage may be unavailable. */ }
    setStep(null)
    const target = returnFocusRef.current
    returnFocusRef.current = null
    if (target?.isConnected) target.focus()
  }, [storageKey])

  useEffect(() => {
    const replay = () => {
      returnFocusRef.current = document.activeElement
      setStep(0)
    }
    window.addEventListener('stocksim:replay-tutorial', replay)
    return () => window.removeEventListener('stocksim:replay-tutorial', replay)
  }, [])

  useEffect(() => {
    if (step === null) return undefined
    actionRef.current?.focus()
    function handleKey(event) {
      if (event.key === 'Escape') {
        finish()
        return
      }
      if (event.key !== 'Tab') return
      const buttons = [...dialogRef.current.querySelectorAll('button:not(:disabled)')]
      const first = buttons[0]
      const last = buttons.at(-1)
      if (event.shiftKey && (document.activeElement === first || !dialogRef.current.contains(document.activeElement))) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && (document.activeElement === last || !dialogRef.current.contains(document.activeElement))) {
        event.preventDefault()
        first?.focus()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [step, finish])



  if (step === null) return null
  const current = steps[step]
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-6">
      <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="tutorial-title" aria-describedby="tutorial-description" className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl">
        <p className="text-sm font-semibold text-muted">Step {step + 1} of {steps.length}</p>
        <h2 id="tutorial-title" className="mt-2 text-2xl font-semibold">{current.title}</h2>
        <p id="tutorial-description" className="mt-4 text-muted">{current.text}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          {step > 0 && <button type="button" onClick={() => setStep(step - 1)} className="min-h-12 rounded-full border border-border px-5 font-semibold">Back</button>}
          <button ref={actionRef} type="button" onClick={() => step === steps.length - 1 ? finish() : setStep(step + 1)} className="min-h-12 flex-1 rounded-full bg-accent px-5 font-semibold text-ink hover:bg-accent-hover">{step === steps.length - 1 ? 'Get started' : 'Next'}</button>
          <button type="button" onClick={finish} className="min-h-12 rounded-full px-4 font-semibold text-muted">Skip</button>
        </div>
        <p className="mt-4 text-sm text-muted">You can replay this tutorial from Account.</p>
      </section>
    </div>
  )
}
