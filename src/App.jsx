import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import {
  ArrowRight, Bike, CarFront, Check, ChevronDown, CircleHelp, Clock3,
  MapPin, Menu, Navigation, Route as RouteIcon, ShieldCheck, Sparkles, Users, X, Zap, Eye, EyeOff
} from 'lucide-react'
import { supabase, supabaseConfigured } from './lib/supabase'
import MapGpsTest from './MapGpsTest'
import ProviderVerification from './ProviderVerification'
import Book from './pages/Book'
import Provider from './pages/Provider'
import Trip from './pages/Trip'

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
  const [showPassword, setShowPassword] = useState(false)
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
      if (mode === 'reset') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` })
        if (error) throw error
        setMessage('Password reset link sent. Check your inbox and follow the instructions. You can close this window.')
      } else if (mode === 'signup') {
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
      <h2>{mode === 'signup' ? 'Create your account' : mode === 'reset' ? 'Reset your password' : 'Welcome back'}</h2>
      <p className="muted">{mode === 'signup' ? 'Join JAM BUSTER and get moving.' : mode === 'reset' ? 'Enter your email address and we will send you a secure reset link.' : 'Log in to continue to JAM BUSTER.'}</p>
      <form onSubmit={submit} className="auth-form">
        {mode === 'signup' && <>
          <label>Full name<input required value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Your full name"/></label>
          <label>Phone number<input required value={phone} onChange={e => setPhone(e.target.value)} placeholder="+256 7XX XXX XXX"/></label>
          <label>Account type<select value={role} onChange={e => setRole(e.target.value)}><option value="customer">Customer</option><option value="rider">Motorcycle rider</option><option value="car_driver">Professional car driver</option></select></label>
        </>}
        <label>Email address<input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></label>
        {mode !== 'reset' && <label>Password<div className="password-field"><input type={showPassword ? 'text' : 'password'} required minLength="8" value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters"/><button type="button" className="password-toggle" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'} title={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div></label>}
        {message && <div className="form-message">{message}</div>}
        <button className="button button-full" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Log in'} <ArrowRight size={17}/></button>
      </form>
      {mode === 'login' && <p className="forgot-password"><button type="button" onClick={() => { setMessage(''); onMode('reset') }}>Forgot your password?</button></p>}<p className="switch-auth">{mode === 'signup' ? 'Already have an account?' : mode === 'reset' ? 'Remembered your password?' : "Don't have an account?"} <button onClick={() => { setMessage(''); onMode(mode === 'signup' || mode === 'reset' ? 'login' : 'signup') }}>{mode === 'signup' || mode === 'reset' ? 'Log in' : 'Sign up'}</button></p>
    </section>
  </div>
}

function Landing({ onAuth }) {
  return <>
    <main className="home-redesign">
      <section className="hero-v2 section-wrap">
        <div className="hero-v2-copy">
          <div className="pill"><span className="live-dot"></span> THREE SERVICES. ONE SMARTER WAY TO MOVE.</div>
          <h1>Move yourself.<br/><span>Move your car.</span><br/>Move smarter.</h1>
          <p className="hero-v2-lead">Whether you need a professional to drive your car, a boda to get you there, or both services working together, JAM BUSTER puts your next move in motion.</p>
          <div className="hero-v2-actions">
            <button className="button" onClick={() => onAuth('signup')}>Get started <ArrowRight size={18}/></button>
            <a className="text-link" href="#services">Explore services <ArrowRight size={16}/></a>
          </div>
          <div className="hero-v2-trust"><ShieldCheck size={17}/><span>Provider verification and clear trip records are part of the plan.</span></div>
        </div>
        <div className="hero-v2-art" aria-label="Illustration of JAM BUSTER's three transport services">
          <div className="hero-orbit orbit-one"></div><div className="hero-orbit orbit-two"></div>
          <div className="hero-art-label"><span className="live-dot"></span> YOUR CITY. YOUR CHOICE.</div>
          <div className="hero-map-card">
            <div className="hero-map-head"><span>KAMPALA · MOBILITY NETWORK</span><span className="map-live">● READY TO MOVE</span></div>
            <div className="hero-map-scene">
              <div className="city-grid"></div><div className="city-road city-road-a"></div><div className="city-road city-road-b"></div><div className="city-road city-road-c"></div>
              <div className="route-line route-line-a"></div><div className="route-line route-line-b"></div>
              <span className="city-pin pin-a"><MapPin size={19} fill="currentColor"/></span><span className="city-pin pin-b"><MapPin size={19} fill="currentColor"/></span>
              <span className="city-transport transport-bike"><Bike size={21}/></span><span className="city-transport transport-car"><CarFront size={21}/></span><span className="city-transport transport-driver"><Users size={19}/></span>
              <span className="map-place place-a">PICKUP</span><span className="map-place place-b">DESTINATION</span>
            </div>
            <div className="hero-map-foot"><span><i className="legend-dot orange-dot"></i> Boda ride</span><span><i className="legend-dot blue-dot"></i> Driver service</span><span><i className="legend-dot green-dot"></i> Combined</span></div>
          </div>
          <div className="hero-float float-top"><span className="float-icon"><Bike size={17}/></span><span><strong>Boda hailing</strong><small>Ride across town</small></span></div>
          <div className="hero-float float-bottom"><span className="float-icon"><CarFront size={17}/></span><span><strong>Professional driver</strong><small>Your car, driven for you</small></span></div>
          <div className="hero-v2-stamp"><strong>3</strong><span>ways to<br/>move</span></div>
        </div>
      </section>

      <section className="services-v2 section-wrap" id="services">
        <div className="services-v2-heading"><div><div className="eyebrow">ONE PLATFORM. THREE SERVICES.</div><h2>Choose what you<br/><span>need today.</span></h2></div><p>Different journeys call for different solutions. Choose a service and JAM BUSTER will guide you through the request.</p></div>
        <div className="service-cards-v2">
          <article className="service-card-v2 service-driver"><div className="service-card-top"><span className="service-icon-v2"><CarFront size={25}/></span><span className="service-index">01 / DRIVER</span></div><h3>Hire a professional driver</h3><p>Need someone to drive your car? A verified professional comes to you, takes custody of your vehicle and drives it to your destination.</p><ul><li><Check size={15}/> Driver comes to your pickup</li><li><Check size={15}/> Your car goes to your destination</li><li><Check size={15}/> You arrange your own transport</li></ul><button className="service-link-v2" onClick={() => onAuth('signup')}>Request a driver <ArrowRight size={17}/></button></article>
          <article className="service-card-v2 service-boda"><div className="service-card-top"><span className="service-icon-v2"><Bike size={25}/></span><span className="service-index">02 / BODA</span></div><h3>Hail a boda</h3><p>Get a motorcycle ride when you need to move through the city. Request a rider and follow the trip from pickup to destination.</p><ul><li><Check size={15}/> Request pickup and destination</li><li><Check size={15}/> Get matched with an available rider</li><li><Check size={15}/> Follow your ride</li></ul><button className="service-link-v2" onClick={() => onAuth('signup')}>Book a boda <ArrowRight size={17}/></button></article>
          <article className="service-card-v2 service-combined"><div className="service-card-top"><span className="service-icon-v2"><RouteIcon size={25}/></span><span className="service-index">03 / COMBINED</span></div><h3>Combine both services</h3><p>Need a driver for your car and a boda connection? Coordinate the services through one request, with each journey tracked separately.</p><ul><li><Check size={15}/> Coordinate driver and boda</li><li><Check size={15}/> Separate journeys, one booking</li><li><Check size={15}/> Clear progress for each service</li></ul><button className="service-link-v2" onClick={() => onAuth('signup')}>Start combined request <ArrowRight size={17}/></button></article>
        </div>
      </section>

      <section className="how-v2" id="how-it-works"><div className="section-wrap">
        <div className="section-heading"><div className="eyebrow">SIMPLE FROM THE START</div><h2>One account.<br/><span>Three ways to get moving.</span></h2><p>Choose a service, enter your trip details and follow the steps in your booking.</p></div>
        <div className="how-v2-grid"><article><span>01</span><MapPin/><h3>Choose your service</h3><p>Select a professional driver, a boda ride or a combined request.</p></article><article><span>02</span><Users/><h3>Get connected</h3><p>Your request is matched with available providers who meet the service requirements.</p></article><article><span>03</span><Navigation/><h3>Follow your trip</h3><p>See the important stages of your journey and confirm when the service is complete.</p></article></div>
      </div></section>

      <section className="trust-v2 section-wrap" id="safety"><div className="trust-v2-copy"><div className="eyebrow">TRUST IS NOT AN AFTERTHOUGHT</div><h2>Move with more<br/><span>clarity and confidence.</span></h2><p>JAM BUSTER is being built with provider checks, trip visibility and clear records for the moments that matter.</p><button className="text-link" onClick={() => onAuth('signup')}>Create your account <ArrowRight size={16}/></button></div><div className="trust-v2-list"><div><ShieldCheck/><span><strong>Provider document review</strong><small>Identity and permit information reviewed before eligible providers are activated.</small></span></div><div><CarFront/><span><strong>Vehicle handover records</strong><small>Capture vehicle condition and key handover for professional driver trips.</small></span></div><div><MapPin/><span><strong>Trip visibility</strong><small>Location sharing is designed around active, authorised services.</small></span></div></div></section>

      <section className="closing-v2 section-wrap"><div className="closing-v2-box"><div><div className="eyebrow">YOUR NEXT MOVE STARTS HERE</div><h2>Whatever the journey,<br/>there's a smarter way.</h2><p>Join JAM BUSTER and choose the service that fits your trip.</p></div><button className="button button-light" onClick={() => onAuth('signup')}>Get started <ArrowRight size={18}/></button></div></section>
    </main>
    <footer className="footer"><Link to="/" className="brand"><span className="brand-mark"><Zap size={18} fill="currentColor"/></span><span>JAM<span className="brand-accent">BUSTER</span></span></Link><span>© {new Date().getFullYear()} JAM BUSTER. Move smarter.</span></footer>
  </>
}

function Dashboard({ session, onAuth }) {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [signoutBusy, setSignoutBusy] = useState(false)
  const [recentTrips, setRecentTrips] = useState([])
  const [tripsLoaded, setTripsLoaded] = useState(false)
  useEffect(() => {
    let active = true
    async function load() {
      if (!session || !supabase) { setLoading(false); return }
      const { data } = await supabase.from('profiles').select('full_name, role, phone').eq('id', session.user.id).maybeSingle()
      if (active) { setProfile(data); setLoading(false) }
    }
    load()
    async function loadTrips() {
      if (!session || !supabase) { if (active) setTripsLoaded(true); return }
      const { data } = await supabase.from('jb_requests').select('id, service, pickup_label, dest_label, created_at, jb_legs(status, fare_ugx)').eq('customer_id', session.user.id).order('created_at', { ascending: false }).limit(8)
      if (active) { setRecentTrips(data || []); setTripsLoaded(true) }
    }
    loadTrips()
    return () => { active = false }
  }, [session])
  async function signOut() { setSignoutBusy(true); await supabase.auth.signOut(); setSignoutBusy(false) }
  if (!session) return <main className="signed-out-page">
    <section className="signed-out-shell">
      <div className="signed-out-kicker"><span className="signed-out-pulse"></span> JAM BUSTER ACCOUNT</div>
      <div className="signed-out-card">
        <div className="signed-out-icon"><ShieldCheck size={30}/></div>
        <div className="eyebrow">YOU'RE SIGNED OUT</div>
        <h1>Your next move<br/><span>starts here.</span></h1>
        <p className="signed-out-lead">Your dashboard and bookings are protected. Log in to continue, or explore JAM BUSTER before you create an account.</p>
        <div className="signed-out-actions">
          <button className="button" onClick={() => onAuth('login')}>Log in to dashboard <ArrowRight size={17}/></button>
          <button className="button button-outline signed-out-signup" onClick={() => onAuth('signup')}>Create an account</button>
        </div>
        <div className="signed-out-divider"><span>OR EXPLORE JAM BUSTER</span></div>
        <nav className="signed-out-links" aria-label="Explore JAM BUSTER">
          <Link to="/#services"><span className="signed-out-link-icon"><CarFront size={19}/></span><span><strong>Our services</strong><small>Driver, boda and combined</small></span><ArrowRight size={16}/></Link>
          <Link to="/#how-it-works"><span className="signed-out-link-icon"><CircleHelp size={19}/></span><span><strong>How it works</strong><small>Understand the process</small></span><ArrowRight size={16}/></Link>
          <Link to="/map-test"><span className="signed-out-link-icon"><MapPin size={19}/></span><span><strong>Map & GPS demo</strong><small>Explore the map experience</small></span><ArrowRight size={16}/></Link>
          <Link to="/#safety"><span className="signed-out-link-icon"><ShieldCheck size={19}/></span><span><strong>Safety and verification</strong><small>Learn how providers are reviewed</small></span><ArrowRight size={16}/></Link>
        </nav>
        <p className="signed-out-foot">Need an account? You can register as a customer, boda rider or professional driver.</p>
      </div>
      <Link to="/" className="signed-out-home"><Zap size={15}/> Back to JAM BUSTER home</Link>
    </section>
  </main>
  return <div className="dashboard-page section-wrap"><div className="dashboard-heading"><div><div className="eyebrow">YOUR JAM BUSTER ACCOUNT</div><h1>Welcome{profile?.full_name ? `, ${profile.full_name}` : ' back'}.</h1><p className="muted">Book a service, manage your provider work and follow your trips.</p></div><button className="button button-outline" onClick={signOut} disabled={signoutBusy}>{signoutBusy ? 'Signing out…' : 'Sign out'}</button></div>
    {loading ? <p>Loading your profile…</p> : <div className="dashboard-grid"><div className="dashboard-tile"><span className="tile-icon"><Users/></span><small>ACCOUNT ROLE</small><h3>{profile?.role || 'Customer'}</h3><p>{profile?.phone || 'Add your phone details to your profile.'}</p></div><div className="dashboard-tile"><span className="tile-icon"><MapPin/></span><small>BOOK A SERVICE</small><h3>Ready when you are</h3><p>Choose a professional driver, boda ride or combined rescue.</p><Link className="button button-small" to="/book">Book now <ArrowRight size={14}/></Link></div><div className="dashboard-tile"><span className="tile-icon"><CarFront/></span><small>PROVIDER WORKSPACE</small><h3>Earn with JAM BUSTER</h3><p>Approved providers can go online and accept service requests.</p><Link className="button button-small button-outline" to="/provider">Open provider dashboard</Link></div></div>}
    {tripsLoaded && <section className="dashboard-history"><div className="between"><h2>Recent trips</h2><Link className="text-link" to="/book">New booking <ArrowRight size={15}/></Link></div>{!recentTrips.length ? <p className="muted">Your bookings will appear here.</p> : recentTrips.map(t => <Link className="dashboard-trip-row" to={'/trip/'+t.id} key={t.id}><span><strong>{({driver:'Professional driver',boda:'Boda ride',combined:'Combined rescue'})[t.service]}</strong><small>{t.pickup_label} → {t.dest_label}</small><small>{new Date(t.created_at).toLocaleString()}</small></span><span className="dashboard-trip-arrow"><ArrowRight size={17}/></span></Link>)}</section>}
    {profile && <ProviderVerification session={session} profile={profile}/>
  </div>
}


function ResetPassword() {
  const [password,setPassword]=useState('')
  const [confirm,setConfirm]=useState('')
  const [show,setShow]=useState(false)
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState('')
  const [done,setDone]=useState(false)
  async function submit(e){e.preventDefault();setMessage('');if(password.length<8){setMessage('Use at least 8 characters.');return}if(password!==confirm){setMessage('The passwords do not match.');return}setBusy(true);try{const {error}=await supabase.auth.updateUser({password});if(error)throw error;setDone(true);setMessage('Your password has been updated. You can now log in with your new password.')}catch(err){setMessage(err.message||'The reset link may have expired. Request a new one.')}finally{setBusy(false)}}
  return <main className="simple-page"><section className="auth-modal reset-card"><div className="eyebrow">ACCOUNT SECURITY</div><h2>Choose a new password</h2><p className="muted">Enter and confirm your new JAM BUSTER password.</p>{!done&&<form className="auth-form" onSubmit={submit}><label>New password<div className="password-field"><input type={show?'text':'password'} minLength="8" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/><button type="button" className="password-toggle" onClick={()=>setShow(v=>!v)} aria-label={show?'Hide password':'Show password'}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label><label>Confirm new password<input type={show?'text':'password'} minLength="8" required value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Enter password again"/></label><button className="button button-full" disabled={busy}>{busy?'Updating…':'Update password'}</button></form>}{message&&<div className="form-message">{message}</div>}{done&&<Link className="button" to="/">Return to JAM BUSTER</Link>}</section></main>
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
      <Route path="/reset-password" element={<ResetPassword/>}/>
      <Route path="/book" element={session ? <Book/> : <Dashboard session={null} onAuth={openAuth}/>}/>
      <Route path="/provider" element={session ? <Provider session={session}/> : <Dashboard session={null} onAuth={openAuth}/>}/>
      <Route path="/trip/:id" element={session ? <Trip/> : <Dashboard session={null} onAuth={openAuth}/>}/>
      <Route path="*" element={<div className="simple-page"><div className="simple-card"><CircleHelp/><h2>Page not found</h2><Link className="text-link" to="/">Return home</Link></div></div>}/>
    </Routes>
    <AuthModal mode={authMode} onClose={() => setAuthMode(null)} onMode={setAuthMode}/>
  </div>
}