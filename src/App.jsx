import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import {
  ArrowRight, Bike, CarFront, Check, ChevronDown, CircleHelp, Clock3,
  MapPin, Menu, ShieldCheck, Sparkles, Users, X, Zap
} from 'lucide-react'
import { supabase, supabaseConfigured } from './lib/supabase'
import MapGpsTest from './MapGpsTest'
import ProviderVerification from './ProviderVerification'

function Header({ session, onAuth }) {
  const [menuOpen, setMenuOpen] = useState(false)
  return <header className="site-header">
    <Link to="/" className="brand"><span className="brand-mark"><Zap size={20} fill="currentColor"/></span><span>JAM<span className="brand-accent">BUSTER</span></span></Link>
    <nav className={menuOpen ? 'nav-links open' : 'nav-links'}>
      <a href="/#how-it-works" onClick={() => setMenuOpen(false)}>How it works</a>
      <a href="/#safety" onClick={() => setMenuOpen(false)}>Safety</a>
      <Link to="/map-test" onClick={() => setMenuOpen(false)}>Map & GPS</Link>
      {session ? <Link to="/dashboard" onClick={() => setMenuOpen(false)}>Dashboard</Link> : <button className="nav-login" onClick={() => { onAuth('login'); setMenuOpen(false) }}>Log in</button>}
      {!session && <button className="button button-small" onClick={() => { onAuth('signup'); setMenuOpen(false) }}>Get started <ArrowRight size={15}/></button>}
    </nav>
    <button className="menu-toggle" aria-label="Toggle menu" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X/> : <Menu/>}</button>
  </header>
}

function AuthModal({ mode, onClose, onMode }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [role, setRole] = useState('customer')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  if (!mode) return null

  async function submit(e) {
    e.preventDefault()
    setMessage('')
    if (!supabaseConfigured) {
      setMessage('Supabase is not connected yet. Add your project URL and publishable/anon key to the .env file.')
      return
    }
    setBusy(true)
    try {
      if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({
          email, password,
          options: { data: { full_name: fullName, phone, role } }
        })
        if (error) throw error
        setMessage('Account created. Check your email if email confirmation is enabled, then log in.')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        onClose()
      }
    } catch (err) {
      setMessage(err.message || 'Something went wrong.')
    } finally { setBusy(false) }
  }

  return <div className="modal-backdrop" onMouseDown={onClose}>
    <section className="auth-modal" onMouseDown={e => e.stopPropagation()}>
      <button className="modal-close" onClick={onClose} aria-label="Close"><X/></button>
      <div className="eyebrow">YOUR JOURNEY, REIMAGINED</div>
      <h2>{mode === 'signup' ? 'Create your account' : 'Welcome back'}</h2>
      <p className="muted">{mode === 'signup' ? 'Join JAM BUSTER and get moving.' : 'Log in to continue to JAM BUSTER.'}</p>
      <form onSubmit={submit} className="auth-form">
        {mode === 'signup' && <>
          <label>Full name<input required value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Your full name"/></label>
          <label>Phone number<input required value={phone} onChange={e => setPhone(e.target.value)} placeholder="+256 7XX XXX XXX"/></label>
          <label>Account type<select value={role} onChange={e => setRole(e.target.value)}><option value="customer">Customer</option><option value="rider">Motorcycle rider</option><option value="car_driver">Professional car driver</option></select></label>
        </>}
        <label>Email address<input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></label>
        <label>Password<input type="password" required minLength="8" value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters"/></label>
        {message && <div className="form-message">{message}</div>}
        <button className="button button-full" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Log in'} <ArrowRight size={17}/></button>
      </form>
      <p className="switch-auth">{mode === 'signup' ? 'Already have an account?' : "Don't have an account?"} <button onClick={() => onMode(mode === 'signup' ? 'login' : 'signup')}>{mode === 'signup' ? 'Log in' : 'Sign up'}</button></p>
    </section>
  </div>
}

function Landing({ onAuth }) {
  return <>
    <main>
      <section className="hero section-wrap">
        <div className="hero-copy">
          <div className="pill"><span className="live-dot"></span> A smarter way through traffic</div>
          <h1>Don't let traffic<br/><span>hold you back.</span></h1>
          <p className="hero-lead">You have somewhere to be. JAM BUSTER coordinates a motorcycle ride for you while a professional driver takes your car to the same destination.</p>
          <div className="hero-actions"><button className="button" onClick={() => onAuth('signup')}>Request Jam Rescue <ArrowRight size={18}/></button><a className="text-link" href="#how-it-works">See how it works <ArrowRight size={16}/></a></div>
          <div className="hero-proof"><div className="avatar-stack"><span>C</span><span>R</span><span>D</span></div><span>One request. Two coordinated journeys.</span></div>
        </div>
        <div className="hero-visual">
          <div className="visual-glow"></div>
          <div className="route-card">
            <div className="route-top"><span className="route-label"><span className="live-dot"></span> RESCUE IN PROGRESS</span><span className="route-id">#JB-0001</span></div>
            <div className="route-map">
              <div className="map-grid"></div><div className="map-road road-one"></div><div className="map-road road-two"></div>
              <div className="map-path"></div><span className="map-pin start"><MapPin size={17} fill="currentColor"/></span><span className="map-pin finish"><MapPin size={17} fill="currentColor"/></span>
              <span className="map-vehicle bike-pin"><Bike size={19}/></span><span className="map-vehicle car-pin"><CarFront size={19}/></span>
              <span className="map-caption pickup">PICKUP</span><span className="map-caption destination">DESTINATION</span>
            </div>
            <div className="journey-row"><span className="journey-icon bike-bg"><Bike size={19}/></span><div><strong>Your motorcycle ride</strong><small>Passenger journey</small></div><span className="journey-status">On route</span></div>
            <div className="journey-row"><span className="journey-icon car-bg"><CarFront size={19}/></span><div><strong>Your car delivery</strong><small>Vehicle journey</small></div><span className="journey-status status-muted">On route</span></div>
            <div className="route-foot"><ShieldCheck size={15}/> Two journeys. One destination. Your peace of mind.</div>
          </div>
          <div className="floating-note"><span className="note-icon"><Clock3 size={18}/></span><span><strong>Keep moving</strong><small>While your car follows</small></span></div>
        </div>
      </section>

      <section className="stats-strip"><div><strong>01</strong><span>Simple request</span></div><div><strong>02</strong><span>Two professionals</span></div><div><strong>02</strong><span>Coordinated journeys</span></div><div><strong>01</strong><span>Shared destination</span></div></section>

      <section className="section-wrap how-section" id="how-it-works">
        <div className="section-heading"><div className="eyebrow">HOW JAM BUSTER WORKS</div><h2>One destination.<br/><span>Two ways to get there.</span></h2><p>We coordinate the movement of you and your vehicle, so you don't have to choose between getting there and keeping your car with you.</p></div>
        <div className="steps-grid">
          <article className="step-card"><span className="step-number">01</span><div className="step-icon"><MapPin/></div><h3>Request a rescue</h3><p>Enter where you are and where you need to go. Your destination guides both journeys.</p></article>
          <article className="step-card"><span className="step-number">02</span><div className="step-icon"><Users/></div><h3>Meet your team</h3><p>A motorcycle rider and a vetted professional driver meet you at your vehicle.</p></article>
          <article className="step-card"><span className="step-number">03</span><div className="step-icon"><Zap/></div><h3>Move in parallel</h3><p>You ride ahead on the motorcycle while your car is driven separately to the destination.</p></article>
          <article className="step-card"><span className="step-number">04</span><div className="step-icon"><Check/></div><h3>Confirm delivery</h3><p>Confirm your arrival and then verify that your vehicle has been safely delivered.</p></article>
        </div>
      </section>

      <section className="safety-section" id="safety"><div className="section-wrap safety-inner"><div><div className="eyebrow">BUILT AROUND TRUST</div><h2>Your car matters.<br/><span>Your safety matters more.</span></h2><p>JAM BUSTER is being designed around verified service providers, clear vehicle handovers and a record of every important trip event.</p></div><div className="safety-points"><div><ShieldCheck/><span><strong>Provider verification</strong><small>Rider and professional driver approval.</small></span></div><div><CarFront/><span><strong>Vehicle handover record</strong><small>Documented condition and key transfer.</small></span></div><div><MapPin/><span><strong>Journey visibility</strong><small>Separate tracking for both journeys.</small></span></div></div></div></section>

      <section className="cta-section section-wrap"><div className="cta-box"><div><div className="eyebrow">GET READY TO MOVE</div><h2>Traffic shouldn't decide<br/>when you arrive.</h2><p>Be among the first to experience a different way through the jam.</p></div><button className="button button-light" onClick={() => onAuth('signup')}>Create your account <ArrowRight size={18}/></button></div></section>
    </main>
    <footer className="footer"><Link to="/" className="brand"><span className="brand-mark"><Zap size={18} fill="currentColor"/></span><span>JAM<span className="brand-accent">BUSTER</span></span></Link><span>© {new Date().getFullYear()} JAM BUSTER. Move smarter.</span></footer>
  </>
}

function Dashboard({ session, onAuth }) {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [signoutBusy, setSignoutBusy] = useState(false)
  useEffect(() => {
    let active = true
    async function load() {
      if (!session || !supabase) { setLoading(false); return }
      const { data } = await supabase.from('profiles').select('full_name, role, phone').eq('id', session.user.id).maybeSingle()
      if (active) { setProfile(data); setLoading(false) }
    }
    load()
    return () => { active = false }
  }, [session])
  async function signOut() { setSignoutBusy(true); await supabase.auth.signOut(); setSignoutBusy(false) }
  if (!session) return <div className="simple-page"><div className="simple-card"><div className="step-icon"><ShieldCheck/></div><h2>Log in to continue</h2><p className="muted">Your JAM BUSTER dashboard is available after you sign in.</p><button className="button" onClick={() => onAuth('login')}>Log in <ArrowRight size={17}/></button></div></div>
  return <div className="dashboard-page section-wrap"><div className="dashboard-heading"><div><div className="eyebrow">YOUR JAM BUSTER ACCOUNT</div><h1>Welcome{profile?.full_name ? `, ${profile.full_name}` : ' back'}.</h1><p className="muted">Your account is ready. Rescue booking and provider workflows are coming next.</p></div><button className="button button-outline" onClick={signOut} disabled={signoutBusy}>{signoutBusy ? 'Signing out…' : 'Sign out'}</button></div>
    {loading ? <p>Loading your profile…</p> : <div className="dashboard-grid"><div className="dashboard-tile"><span className="tile-icon"><Users/></span><small>ACCOUNT ROLE</small><h3>{profile?.role || 'Customer'}</h3><p>{profile?.phone || 'Add your phone details to your profile.'}</p></div><div className="dashboard-tile"><span className="tile-icon"><MapPin/></span><small>RESCUE REQUESTS</small><h3>Coming next</h3><p>We are building the request and matching workflow.</p></div><div className="dashboard-tile"><span className="tile-icon"><CarFront/></span><small>TRIP TRACKING</small><h3>Coming next</h3><p>Track your motorcycle and car journeys together.</p></div></div>}
    {profile && <ProviderVerification session={session} profile={profile}/>}
  </div>
}

export default function App() {
  const [session, setSession] = useState(null)
  const [authMode, setAuthMode] = useState(null)
  const navigate = useNavigate()
  useEffect(() => {
    if (!supabaseConfigured) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession))
    return () => listener.subscription.unsubscribe()
  }, [])
  function openAuth(mode) { setAuthMode(mode) }
  return <div className="app-shell">
    <Header session={session} onAuth={openAuth}/>
    {!supabaseConfigured && <div className="setup-banner"><Sparkles size={15}/> Preview mode: connect your Supabase project to enable accounts and login.</div>}
    <Routes>
      <Route path="/" element={<Landing onAuth={openAuth}/>}/>
      <Route path="/dashboard" element={<Dashboard session={session} onAuth={openAuth}/>}/>
      <Route path="/map-test" element={<MapGpsTest/>}/>
      <Route path="*" element={<div className="simple-page"><div className="simple-card"><CircleHelp/><h2>Page not found</h2><Link className="text-link" to="/">Return home</Link></div></div>}/>
    </Routes>
    <AuthModal mode={authMode} onClose={() => setAuthMode(null)} onMode={setAuthMode}/>
  </div>
}