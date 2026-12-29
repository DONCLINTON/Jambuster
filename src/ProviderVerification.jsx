import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, CheckCircle2, Clock3, FileCheck2, UploadCloud } from 'lucide-react'
import { supabase } from './lib/supabase'

const BUCKET = 'provider-verification'

function Field({ label, children }) {
  return <label className="verification-field"><span>{label}</span>{children}</label>
}

function FileField({ label, name, accept = 'image/*,.pdf', onChange, required = true }) {
  return <Field label={label}>
    <input type="file" accept={accept} required={required} onChange={e => onChange(name, e.target.files?.[0] || null)} />
  </Field>
}

export default function ProviderVerification({ session, profile }) {
  const role = profile?.role
  const providerType = role === 'rider' ? 'rider' : role === 'car_driver' ? 'car_driver' : null
  const isAdmin = session?.user?.app_metadata?.role === 'admin'
  const [record, setRecord] = useState(null)
  const [applications, setApplications] = useState([])
  const [files, setFiles] = useState({})
  const [values, setValues] = useState({})
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [documentLinks, setDocumentLinks] = useState({})

  const set = (key, value) => setValues(current => ({ ...current, [key]: value }))
  const setFile = (key, file) => setFiles(current => ({ ...current, [key]: file }))

  async function load() {
    if (!supabase || !session) return
    setLoading(true)
    setError('')
    try {
      if (isAdmin) {
        const { data, error: queryError } = await supabase.from('provider_verifications').select('*').order('created_at', { ascending: false })
        if (queryError) throw queryError
        const rows = data || []
        setApplications(rows)
        const links = {}
        for (const row of rows) {
          for (const key of ['id_front_path','id_back_path','selfie_path','permit_front_path','permit_back_path']) {
            if (!row[key]) continue
            const { data: signed } = await supabase.storage.from(BUCKET).createSignedUrl(row[key], 300)
            if (signed?.signedUrl) links[row.id + ':' + key] = signed.signedUrl
          }
        }
        setDocumentLinks(links)
      } else if (providerType) {
        const { data, error: queryError } = await supabase.from('provider_verifications').select('*').eq('user_id', session.user.id).maybeSingle()
        if (queryError) throw queryError
        setRecord(data)
        if (data) setValues({
          full_name: data.full_name || profile?.full_name || '',
          phone: data.phone || profile?.phone || '',
          motorcycle_type: data.motorcycle_type || '',
          motorcycle_model: data.motorcycle_model || '',
          motorcycle_colour: data.motorcycle_colour || '',
          motorcycle_plate: data.motorcycle_plate || '',
          permit_number: data.permit_number || '',
          permit_class: data.permit_class || '',
          permit_expiry: data.permit_expiry || ''
        })
      }
    } catch (e) { setError(e.message || 'Could not load verification information.') }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [session?.user?.id, isAdmin, providerType])

  const requiredFiles = useMemo(() => providerType === 'rider'
    ? ['id_front','id_back','selfie']
    : ['id_front','id_back','selfie','permit_front','permit_back'], [providerType])

  async function upload(key, file) {
    if (!file) {
      const existing = record?.[key + '_path']
      if (existing) return existing
      throw new Error('Please upload all required documents.')
    }
    if (file.size > 10 * 1024 * 1024) throw new Error('Each file must be 10 MB or smaller.')
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
    if (!allowedTypes.includes(file.type)) throw new Error('Use a JPG, PNG, WebP or PDF file.')
    const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg'
    const path = session.user.id + '/' + key + '-' + Date.now() + '.' + extension
    const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, file, { upsert: false, contentType: file.type || undefined })
    if (uploadError) throw uploadError
    return path
  }

  async function submit(e) {
    e.preventDefault()
    if (!providerType) return
    setBusy(true); setMessage(''); setError('')
    try {
      const paths = {}
      for (const key of requiredFiles) paths[key + '_path'] = await upload(key, files[key])
      const payload = {
        user_id: session.user.id,
        provider_type: providerType,
        status: 'pending',
        full_name: values.full_name?.trim(),
        phone: values.phone?.trim(),
        id_front_path: paths.id_front_path || record?.id_front_path,
        id_back_path: paths.id_back_path || record?.id_back_path,
        selfie_path: paths.selfie_path || record?.selfie_path,
        motorcycle_type: providerType === 'rider' ? values.motorcycle_type : null,
        motorcycle_model: providerType === 'rider' ? values.motorcycle_model : null,
        motorcycle_colour: providerType === 'rider' ? values.motorcycle_colour : null,
        motorcycle_plate: providerType === 'rider' ? values.motorcycle_plate?.trim().toUpperCase() : null,
        permit_number: providerType === 'car_driver' ? values.permit_number?.trim() : null,
        permit_class: providerType === 'car_driver' ? values.permit_class?.trim() : null,
        permit_expiry: providerType === 'car_driver' ? values.permit_expiry : null,
        permit_front_path: providerType === 'car_driver' ? (paths.permit_front_path || record?.permit_front_path) : null,
        permit_back_path: providerType === 'car_driver' ? (paths.permit_back_path || record?.permit_back_path) : null,
        admin_notes: null,
        reviewed_by: null,
        reviewed_at: null
      }
      if (!payload.full_name || !payload.phone) throw new Error('Enter the full name and phone number.')
      if (providerType === 'rider' && (!payload.motorcycle_type || !payload.motorcycle_plate)) throw new Error('Enter the motorcycle type and registration number.')
      if (providerType === 'car_driver' && (!payload.permit_number || !payload.permit_class || !payload.permit_expiry)) throw new Error('Complete all driving permit details.')
      if (providerType === 'car_driver' && payload.permit_expiry < new Date().toISOString().slice(0, 10)) throw new Error('Your driving permit appears to have expired. Please check the expiry date.')
      const { data, error: saveError } = await supabase.from('provider_verifications').upsert(payload, { onConflict: 'user_id' }).select().single()
      if (saveError) throw saveError
      setRecord(data)
      setMessage('Your documents have been submitted. Your account will remain unavailable for bookings until an administrator approves the application.')
    } catch (e) { setError(e.message || 'Submission failed.') }
    finally { setBusy(false) }
  }

  async function review(id, status) {
    const note = window.prompt(status === 'rejected' ? 'Enter the rejection reason:' : 'Optional review note:') 
    if (status === 'rejected' && !note?.trim()) return
    const { error: reviewError } = await supabase.from('provider_verifications').update({
      status, admin_notes: note?.trim() || null, reviewed_by: session.user.id, reviewed_at: new Date().toISOString()
    }).eq('id', id)
    if (reviewError) setError(reviewError.message)
    else await load()
  }

  if (loading) return <section className="verification-panel"><p>Loading verification…</p></section>
  if (!providerType && !isAdmin) return null

  if (isAdmin) return <section className="verification-panel">
    <div className="verification-heading"><div><div className="eyebrow">ADMINISTRATION</div><h2>Provider verification</h2><p>Review identity documents, vehicle details and driving permits.</p></div><button className="button button-outline" onClick={load}>Refresh</button></div>
    {error && <p className="verification-error">{error}</p>}
    {!applications.length ? <p>No verification applications yet.</p> : applications.map(item => <article className="verification-application" key={item.id}>
      <div className="verification-application-top"><div><strong>{item.full_name}</strong><small>{item.provider_type === 'rider' ? 'Boda rider' : 'Professional driver'} · {item.phone}</small></div><span className={'verification-status ' + item.status}>{item.status.replace('_',' ')}</span></div>
      <div className="verification-facts">
        {item.provider_type === 'rider' ? <p>Motorcycle: {item.motorcycle_type} {item.motorcycle_model || ''} · {item.motorcycle_colour || 'Colour not supplied'} · {item.motorcycle_plate}</p> : <p>Permit: {item.permit_number} · Class {item.permit_class} · Expires {item.permit_expiry}</p>}
      </div>
      <div className="verification-documents">{['id_front_path','id_back_path','selfie_path',...(item.provider_type === 'car_driver' ? ['permit_front_path','permit_back_path'] : [])].map(key => documentLinks[item.id + ':' + key] ? <a key={key} href={documentLinks[item.id + ':' + key]} target="_blank" rel="noreferrer">{key.replaceAll('_path','').replaceAll('_',' ')} ↗</a> : <span className="verification-document-missing" key={key}>{key.replaceAll('_path','').replaceAll('_',' ')} unavailable</span>)}</div>
      <div className="verification-actions"><button className="button" onClick={() => review(item.id,'approved')}>Approve</button><button className="button button-outline" onClick={() => review(item.id,'needs_update')}>Request update</button><button className="button button-danger" onClick={() => review(item.id,'rejected')}>Reject</button></div>
      {item.admin_notes && <p className="verification-note">Previous note: {item.admin_notes}</p>}
    </article>)}
  </section>

  return <section className="verification-panel">
    <div className="verification-heading"><div><div className="eyebrow">PROVIDER ONBOARDING</div><h2>Verification documents</h2><p>Submit your details for administrator review. You cannot receive bookings until approved.</p></div><span className={'verification-status ' + (record?.status || 'not-submitted')}>{record?.status?.replace('_',' ') || 'not submitted'}</span></div>
    {record?.admin_notes && <p className="verification-note">Administrator note: {record.admin_notes}</p>}
    {error && <p className="verification-error"><AlertCircle size={16}/>{error}</p>}
    {record?.status === 'approved' && <p className="verification-success"><CheckCircle2 size={16}/> Your provider application has been approved. You do not need to submit these documents again.</p>}
    {record?.status === 'rejected' && <p className="verification-error"><AlertCircle size={16}/> Your application was rejected. Contact JAM BUSTER support if you believe this decision needs review.</p>}
    {record?.status === 'suspended' && <p className="verification-error"><AlertCircle size={16}/> Your provider access is currently suspended. Contact JAM BUSTER support for assistance.</p>}
    {message && <p className="verification-success"><CheckCircle2 size={16}/>{message}</p>}
    {(!record || ['pending','needs_update'].includes(record.status)) && <form className="verification-form" onSubmit={submit}>
      <Field label="Full name as shown on your ID"><input required value={values.full_name || ''} onChange={e => set('full_name',e.target.value)}/></Field>
      <Field label="Phone number"><input required value={values.phone || ''} onChange={e => set('phone',e.target.value)}/></Field>
      <div className="verification-subheading"><FileCheck2 size={17}/> Identity documents</div>
      <p className="verification-help">Upload clear, readable images. JPG, PNG, WebP or PDF, maximum 10 MB each.</p>
      <FileField label="National ID front" name="id_front" onChange={setFile} required={!record?.id_front_path}/>
      <FileField label="National ID back" name="id_back" onChange={setFile} required={!record?.id_back_path}/>
      <FileField label="Your selfie" name="selfie" onChange={setFile} required={!record?.selfie_path}/>
      {providerType === 'rider' ? <>
        <div className="verification-subheading"><UploadCloud size={17}/> Motorcycle information</div>
        <Field label="Motorcycle type"><select required value={values.motorcycle_type || ''} onChange={e => set('motorcycle_type',e.target.value)}><option value="">Select type</option><option value="Boda boda">Boda boda</option><option value="Electric motorcycle">Electric motorcycle</option><option value="Other">Other</option></select></Field>
        <Field label="Make and model"><input value={values.motorcycle_model || ''} onChange={e => set('motorcycle_model',e.target.value)} placeholder="e.g. Bajaj Boxer"/></Field>
        <Field label="Motorcycle colour"><input value={values.motorcycle_colour || ''} onChange={e => set('motorcycle_colour',e.target.value)}/></Field>
        <Field label="Number plate"><input required value={values.motorcycle_plate || ''} onChange={e => set('motorcycle_plate',e.target.value.toUpperCase())} placeholder="e.g. UEX 123A"/></Field>
      </> : <>
        <div className="verification-subheading"><FileCheck2 size={17}/> Driving permit information</div>
        <Field label="Permit number"><input required value={values.permit_number || ''} onChange={e => set('permit_number',e.target.value)}/></Field>
        <Field label="Permit class"><input required value={values.permit_class || ''} onChange={e => set('permit_class',e.target.value)} placeholder="e.g. B, CM"/></Field>
        <Field label="Permit expiry date"><input required type="date" value={values.permit_expiry || ''} onChange={e => set('permit_expiry',e.target.value)}/></Field>
        <FileField label="Driving permit front" name="permit_front" onChange={setFile} required={!record?.permit_front_path}/>
        <FileField label="Driving permit back" name="permit_back" onChange={setFile} required={!record?.permit_back_path}/>
      </>}
      <button className="button" disabled={busy}>{busy ? 'Submitting…' : record?.status === 'needs_update' ? 'Resubmit updated documents' : 'Submit for verification'}</button>
    </form>}
  </section>
}
