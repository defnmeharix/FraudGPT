import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function AuthPage({ mode='login' }) {
  const isRegister=mode==='register', {login,register,enterGuestMode}=useAuth(), navigate=useNavigate(), location=useLocation()
  const [name,setName]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  const submit=async e=>{e.preventDefault();setError('');setBusy(true);try{if(isRegister)await register(name,email,password);else await login(email,password);navigate(location.state?.from || '/',{replace:true})}catch(err){const status=err.response?.status;setError(err.response?.data?.message || (status ? `Request failed (HTTP ${status}). Please refresh and try again.` : 'Could not connect. Contact Meharish and ask him for backend connection.'))}finally{setBusy(false)}}
  const startGuest=()=>{enterGuestMode();navigate('/',{replace:true})}
  const isGitHubPages=typeof window!=='undefined'&&window.location.hostname.endsWith('github.io')
  const liveAppUrl=import.meta.env.VITE_LIVE_APP_URL||'https://meharishs-macbook-pro.taild70b84.ts.net/#/login'
  return <main className="auth-shell"><div className="auth-glow"/><div className="auth-card">
    <div className="auth-brand"><span className="brand-mark">;)</span><span className="brand-text"><span>FraudGPT</span><small className="brand-by">by Meharish</small></span></div>
    {isGitHubPages&&<div className="live-app-banner"><strong>Use the live server:</strong><a href={liveAppUrl} className="live-app-link">Open FraudGPT Login ↗</a><small>GitHub Pages cannot share secure login cookies cross-site with the Mac backend.</small></div>}
    <div className="auth-icon"><Sparkles size={22}/></div><h1>{isRegister?'Create your space':'Welcome back'}</h1><p className="auth-sub">{isRegister?'A calmer place to think, create and build.':'Pick up where your ideas left off.'}</p>
    <form onSubmit={submit}>{isRegister&&<label>Your name<input value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" required/></label>}<label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" required/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" minLength="8" maxLength="72" required/></label>
    {isRegister&&<div className="password-note">Keep your password safe. Password recovery is not available yet — if you lose it, you won&apos;t be able to sign in again.</div>}
    {error&&<div className="form-error">{error}</div>}<button className="primary-btn auth-submit" disabled={busy}>{busy?'Please wait…':isRegister?'Create account':'Sign in'}</button></form>
    <div className="auth-divider"><span>or</span></div>
    <button type="button" className="guest-btn" onClick={startGuest} disabled={busy}>Continue as guest</button>
    <div className="guest-note">Guest chats are temporary and will be deleted once you close this session.</div>
    <div className="auth-switch">{isRegister?'Already have an account?':'New to FraudGPT?'} <Link to={isRegister?'/login':'/register'}>{isRegister?'Sign in':'Create an account'}</Link></div>
    <div className="auth-foot">Your workspace. Your conversations.</div>
  </div></main>
}
