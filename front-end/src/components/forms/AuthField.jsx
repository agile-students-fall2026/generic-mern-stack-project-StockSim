import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

export default function AuthField({ name, label, type = 'text', autoComplete, defaultValue, disabled, readOnly, error, aside }) {
  const [passwordVisible, setPasswordVisible] = useState(false)
  const isPassword = type === 'password'

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <label className="font-[550]" htmlFor={name}>{label}</label>
        {aside}
      </div>
      <div className="relative mt-2">
        <input
          className={`min-h-12 w-full rounded-xl border bg-surface px-4 py-3 text-ink disabled:opacity-60 ${isPassword ? 'pr-24' : ''} ${error ? 'border-red-700' : 'border-border'}`}
          id={name} name={name} type={isPassword && passwordVisible ? 'text' : type} autoComplete={autoComplete} defaultValue={defaultValue}
          disabled={disabled} readOnly={readOnly} required
          aria-invalid={Boolean(error)} aria-describedby={error ? `${name}-error` : undefined}
        />
        {isPassword && (
          <button
            type="button"
            className="absolute inset-y-0 right-1 inline-flex min-h-11 min-w-20 cursor-pointer items-center justify-center gap-1 rounded-lg px-2 text-sm font-[650] text-ink hover:bg-hover disabled:cursor-not-allowed disabled:opacity-60"
            aria-label={`${passwordVisible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
            aria-controls={name}
            disabled={disabled}
            onClick={() => setPasswordVisible(visible => !visible)}
          >
            {passwordVisible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
            {passwordVisible ? 'Hide' : 'Show'}
          </button>
        )}
      </div>
      {error && <p id={`${name}-error`} className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  )
}
