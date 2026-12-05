import { useState } from 'react'
import { ArrowRight, HeartPulse, ShieldCheck } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'

function AuthPage({ mode }) {
  const isRegister = mode === 'register'
  const { signIn, register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', password: '', phone: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
    setError('')
  }

  async function submit(event) {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      if (isRegister) await register(form)
      else await signIn({ email: form.email, password: form.password })
      navigate('/app', { replace: true })
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'We could not complete that request. Try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-aside">
        <Link className="brand brand-light" to="/sign-in"><span className="brand-mark"><HeartPulse size={19} /></span><span>care<span>connect</span></span></Link>
        <div className="aside-copy"><p className="eyebrow">CARE ROOTED IN COMMUNITY</p><h1>Better care starts with a clear connection.</h1><p>Find your care team across Addis Ababa, manage appointments, and stay in step with your health.</p></div>
        <div className="aside-foot"><ShieldCheck size={17} /> Sign-in required for your account</div>
      </section>
      <section className="auth-main">
        <div className="auth-form-wrap">
          <Link className="mobile-brand brand" to="/sign-in"><span className="brand-mark"><HeartPulse size={19} /></span><span>care<span>connect</span></span></Link>
          <p className="eyebrow">{isRegister ? 'GET STARTED' : 'WELCOME BACK'}</p>
          <h2>{isRegister ? 'Create your account' : 'Sign in to CareConnect'}</h2>
          <p className="auth-intro">{isRegister ? 'Set up your patient account to manage your care.' : 'Your appointments and care team are right here.'}</p>
          <form onSubmit={submit} className="auth-form">
            {isRegister && <div className="form-row"><label>First name<input name="firstName" autoComplete="given-name" value={form.firstName} onChange={update} required /></label><label>Last name<input name="lastName" autoComplete="family-name" value={form.lastName} onChange={update} required /></label></div>}
            <label>Email address<input name="email" type="email" autoComplete="email" value={form.email} onChange={update} required /></label>
            {isRegister && <label>Phone <span className="optional">Optional</span><input name="phone" type="tel" autoComplete="tel" placeholder="+251 9XX XXX XXX" value={form.phone} onChange={update} /></label>}
            <label>Password<input name="password" type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} value={form.password} onChange={update} minLength={10} required /></label>
            {isRegister && <p className="field-note">Use at least 10 characters.</p>}
            {error && <div className="form-error" role="alert">{error}</div>}
            <button className="primary-button auth-submit" type="submit" disabled={submitting}>{submitting ? 'Please wait...' : isRegister ? 'Create account' : 'Sign in'} <ArrowRight size={17} /></button>
          </form>
          <p className="auth-switch">{isRegister ? 'Already have an account?' : 'New to CareConnect?'} <Link to={isRegister ? '/sign-in' : '/register'}>{isRegister ? 'Sign in' : 'Create an account'}</Link></p>
          <p className="emergency-note">For emergencies, contact local emergency services or go to the nearest emergency facility. CareConnect messaging is not an emergency service.</p>
        </div>
      </section>
    </main>
  )
}

export default AuthPage