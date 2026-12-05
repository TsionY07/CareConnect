import { useEffect, useState } from 'react'
import { ArrowUpRight, CalendarDays, Check, Clock3, MapPin, Plus, Search, UserRound, X } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { api } from '../../services/api'

function localDate(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA-u-ca-gregory', {
    timeZone: 'Africa/Addis_Ababa',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

function localDayBounds(date) {
  const startsAt = new Date(`${date}T00:00:00+03:00`)
  return {
    startsAt: startsAt.toISOString(),
    endsAt: new Date(startsAt.getTime() + 24 * 60 * 60 * 1000).toISOString(),
  }
}

function formatDate(date, options = { weekday: 'short', month: 'short', day: 'numeric' }) {
  return new Intl.DateTimeFormat('en-ET-u-ca-gregory', { ...options, timeZone: 'Africa/Addis_Ababa' }).format(new Date(date))
}

function formatTime(date) {
  return new Intl.DateTimeFormat('en-ET-u-ca-gregory', { hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Addis_Ababa' }).format(new Date(date))
}

function PatientDashboard({ view = 'overview' }) {
  const { user, updateProfile } = useAuth()
  const [providers, setProviders] = useState([])
  const [appointments, setAppointments] = useState([])
  const [providerSearch, setProviderSearch] = useState('')
  const [providerQuery, setProviderQuery] = useState('')
  const [selectedProvider, setSelectedProvider] = useState(null)
  const [selectedDate, setSelectedDate] = useState(localDate())
  const [slots, setSlots] = useState([])
  const [selectedSlot, setSelectedSlot] = useState(null)
  const [appointmentType, setAppointmentType] = useState('Consultation')
  const [notes, setNotes] = useState('')
  const [reschedulingId, setReschedulingId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [profile, setProfile] = useState({
    firstName: user.profile?.firstName || '',
    lastName: user.profile?.lastName || '',
    phone: user.profile?.phone || '',
    dateOfBirth: user.profile?.dateOfBirth?.slice(0, 10) || '',
  })
  const [savingProfile, setSavingProfile] = useState(false)
  const [appointmentFilter, setAppointmentFilter] = useState('all')
  const [appointmentSearch, setAppointmentSearch] = useState('')

  async function loadDashboard() {
    setLoading(true)
    try {
      const [providerResponse, appointmentResponse] = await Promise.all([
        api.get('/providers', { params: providerQuery ? { search: providerQuery } : {} }),
        api.get('/appointments'),
      ])
      setProviders(providerResponse.data.providers)
      setAppointments(appointmentResponse.data.appointments)
      setError('')
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not load your care workspace.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    Promise.all([
      api.get('/providers', { params: providerQuery ? { search: providerQuery } : {} }),
      api.get('/appointments'),
    ])
      .then(([providerResponse, appointmentResponse]) => {
        if (!active) return
        setProviders(providerResponse.data.providers)
        setAppointments(appointmentResponse.data.appointments)
        setError('')
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.error || 'Could not load your care workspace.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [providerQuery])

  function searchProviders(event) {
    event.preventDefault()
    setProviderQuery(providerSearch.trim())
  }

  async function loadSlots(providerId, date) {
    setSlots([])
    setSelectedSlot(null)
    try {
      const { data } = await api.get(`/providers/${providerId}/availability`, {
        params: localDayBounds(date),
      })
      setSlots(data.slots)
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not load appointment times.')
    }
  }

  function openBooking(provider, appointment = null) {
    const targetProvider = providers.find((item) => item.id === appointment?.providerId) || provider || {
      id: appointment.providerId,
      displayName: appointment.providerName,
      specialty: appointment.specialty,
      location: appointment.providerLocation,
    }
    setSelectedProvider(targetProvider)
    setSelectedDate(localDate())
    setSelectedSlot(null)
    setReschedulingId(appointment?.id || null)
    setNotice('')
    loadSlots(targetProvider.id, localDate())
  }

  async function submitBooking(event) {
    event.preventDefault()
    if (!selectedSlot || !selectedProvider) return
    setBusy(true)
    setError('')
    try {
      const payload = { startsAt: selectedSlot.startsAt, endsAt: selectedSlot.endsAt }
      if (reschedulingId) await api.patch(`/appointments/${reschedulingId}/reschedule`, payload)
      else await api.post('/appointments', { ...payload, providerId: selectedProvider.id, appointmentType, notes })
      setNotice(reschedulingId ? 'Appointment time updated.' : 'Appointment booked. Your reference is in the appointment details.')
      setSelectedProvider(null)
      setReschedulingId(null)
      await loadDashboard()
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not save your appointment.')
    } finally {
      setBusy(false)
    }
  }

  async function cancelAppointment(id) {
    if (!window.confirm('Cancel this appointment?')) return
    setBusy(true)
    setError('')
    try {
      await api.patch(`/appointments/${id}/cancel`)
      setNotice('Appointment cancelled.')
      await loadDashboard()
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not cancel this appointment.')
    } finally {
      setBusy(false)
    }
  }

  async function saveProfile(event) {
    event.preventDefault()
    setSavingProfile(true)
    setError('')
    try {
      await updateProfile(profile)
      setNotice('Your profile has been updated.')
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not update your profile.')
    } finally {
      setSavingProfile(false)
    }
  }

  const upcoming = appointments.filter((appointment) => ['pending', 'confirmed'].includes(appointment.status) && new Date(appointment.startsAt) > new Date())
  const visibleAppointments = appointments.filter((appointment) => {
    const matchesFilter = appointmentFilter === 'all' || appointment.status === appointmentFilter ||
      (appointmentFilter === 'upcoming' && ['pending', 'confirmed'].includes(appointment.status) && new Date(appointment.startsAt) > new Date()) ||
      (appointmentFilter === 'past' && new Date(appointment.startsAt) <= new Date())
    const terms = appointmentSearch.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const haystack = `${appointment.providerName} ${appointment.specialty} ${appointment.appointmentType} ${appointment.reference} ${appointment.status}`.toLowerCase()
    return matchesFilter && terms.every((term) => haystack.includes(term))
  })

  return (
    <div className="dashboard-page">
      <div className="page-heading"><div><p className="eyebrow">{view === 'appointments' ? 'YOUR SCHEDULE' : 'PATIENT OVERVIEW'}</p><h1>{view === 'appointments' ? 'Your appointments.' : 'Your care, in one place.'}</h1><p className="page-subtitle">{view === 'appointments' ? 'Review, reschedule, or cancel your visits.' : 'Find a provider, manage upcoming visits, and keep your care moving.'}</p></div><div className="date-stamp"><CalendarDays size={16} /> {formatDate(new Date(), { month: 'long', day: 'numeric', year: 'numeric' })}</div></div>
      {notice && <div className="notice-banner"><Check size={17} />{notice}<button type="button" aria-label="Dismiss" onClick={() => setNotice('')}><X size={16} /></button></div>}
      {error && <div className="form-error page-error" role="alert">{error}</div>}

      <section className="summary-strip" aria-label="Appointment summary">
        <div className="summary-item"><span className="summary-icon blue"><CalendarDays size={18} /></span><span><strong>{upcoming.length}</strong><small>Upcoming visits</small></span></div>
        <div className="summary-item"><span className="summary-icon rose"><Clock3 size={18} /></span><span><strong>{appointments.length}</strong><small>Total appointments</small></span></div>
        <div className="summary-note"><span className="status-dot" /> Your care team is ready when you are.</div>
      </section>

      <section className="section-block appointments-section">
        <div className="section-heading"><div><p className="eyebrow">YOUR SCHEDULE</p><h2>Appointments</h2></div><span className="count-label">{visibleAppointments.length} shown · {appointments.length} total</span></div>
        {view === 'appointments' && <div className="view-filters"><label>Show<select value={appointmentFilter} onChange={(event) => setAppointmentFilter(event.target.value)}><option value="all">All appointments</option><option value="upcoming">Upcoming</option><option value="past">Past</option><option value="confirmed">Confirmed</option><option value="cancelled">Cancelled</option><option value="completed">Completed</option></select></label><label>Search<input value={appointmentSearch} onChange={(event) => setAppointmentSearch(event.target.value)} placeholder="Provider, type, or reference" /></label></div>}
        {loading ? <div className="empty-state">Loading appointments...</div> : appointments.length === 0 ? <div className="empty-state"><span className="empty-icon"><CalendarDays size={21} /></span><strong>No appointments yet</strong><span>Choose a provider below to find a time that works.</span></div> : visibleAppointments.length === 0 ? <div className="empty-state">No appointments match these filters.</div> : (
          <div className="appointment-list">{visibleAppointments.map((appointment) => (
            <article className="appointment-row" key={appointment.id}>
              <div className="appointment-date"><strong>{formatDate(appointment.startsAt, { month: 'short', day: 'numeric' })}</strong><span>{formatDate(appointment.startsAt, { weekday: 'short' })}</span></div>
                  <div className="appointment-main"><strong>{appointment.providerName}</strong><span>{appointment.specialty} <i /> {appointment.appointmentType}</span><small><Clock3 size={13} /> {formatTime(appointment.startsAt)} – {formatTime(appointment.endsAt)}</small></div>
              <div className="appointment-ref"><span className={`status-pill status-${appointment.status}`}>{appointment.status.replace('_', ' ')}</span><small>Ref {appointment.reference}</small></div>
              {['pending', 'confirmed'].includes(appointment.status) && new Date(appointment.startsAt) > new Date() && <div className="row-actions"><button className="text-button" type="button" onClick={() => openBooking(null, appointment)}>Reschedule</button><button className="text-button danger-text" type="button" disabled={busy} onClick={() => cancelAppointment(appointment.id)}>Cancel</button></div>}
            </article>
          ))}</div>
        )}
      </section>

      {view === 'overview' && <section className="section-block providers-section">
        <div className="section-heading provider-heading"><div><p className="eyebrow">FIND YOUR CARE TEAM</p><h2>Available providers</h2></div><form className="search-field" role="search" onSubmit={searchProviders}><input value={providerSearch} onChange={(event) => setProviderSearch(event.target.value)} placeholder="Name, specialty, or Addis area" aria-label="Search providers by name, specialty, or area" /><button className="search-submit" type="submit" title="Search providers" aria-label="Search providers"><Search size={16} /></button></form></div>
        {loading ? <div className="empty-state">Loading providers...</div> : providers.length === 0 ? <div className="empty-state">No providers match “{providerQuery}”. Try a name, specialty, or location.</div> : (
          <div className="provider-grid">{providers.map((provider, index) => (
            <article className="provider-card" key={provider.id}>
              <div className={`provider-avatar avatar-${index % 4}`}>{provider.displayName.split(' ').filter((part) => part !== 'Dr.').map((part) => part[0]).slice(0, 2).join('')}</div>
              <div className="provider-info"><span className="provider-specialty">{provider.specialty}</span><h3>{provider.displayName}</h3><span className="provider-location"><MapPin size={14} /> {provider.location}</span><p>{provider.bio}</p></div>
              <button className="provider-action" type="button" title={`Find a time with ${provider.displayName}`} aria-label={`Find a time with ${provider.displayName}`} onClick={() => openBooking(provider)}><ArrowUpRight size={18} /></button>
            </article>
          ))}</div>
        )}
      </section>}

      {view === 'overview' && <section className="section-block profile-section">
        <div className="section-heading"><div><p className="eyebrow">YOUR DETAILS</p><h2>Patient profile</h2></div></div>
        <form className="profile-form" onSubmit={saveProfile}>
          <label>First name<input value={profile.firstName} onChange={(event) => setProfile((current) => ({ ...current, firstName: event.target.value }))} required /></label>
          <label>Last name<input value={profile.lastName} onChange={(event) => setProfile((current) => ({ ...current, lastName: event.target.value }))} required /></label>
            <label>Phone<input type="tel" placeholder="+251 9XX XXX XXX" value={profile.phone} onChange={(event) => setProfile((current) => ({ ...current, phone: event.target.value }))} /></label>
          <label>Date of birth<input type="date" value={profile.dateOfBirth} onChange={(event) => setProfile((current) => ({ ...current, dateOfBirth: event.target.value }))} /></label>
          <button className="primary-button" type="submit" disabled={savingProfile}><UserRound size={15} /> {savingProfile ? 'Saving...' : 'Save profile'}</button>
        </form>
      </section>}

      {selectedProvider && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedProvider(null) }}>
        <section className="booking-modal" role="dialog" aria-modal="true" aria-labelledby="booking-title">
          <div className="modal-heading"><div><p className="eyebrow">{reschedulingId ? 'CHANGE YOUR TIME' : 'BOOK A VISIT'}</p><h2 id="booking-title">{selectedProvider.displayName}</h2><p>{selectedProvider.specialty} · {selectedProvider.location}</p></div><button className="icon-button" type="button" aria-label="Close" onClick={() => setSelectedProvider(null)}><X size={19} /></button></div>
          <form onSubmit={submitBooking}>
            <label className="date-picker-label">Choose a date<input type="date" min={localDate()} value={selectedDate} onChange={(event) => { setSelectedDate(event.target.value); loadSlots(selectedProvider.id, event.target.value) }} required /></label>
            <div className="slot-section"><div className="slot-label">Available times <span>{formatDate(`${selectedDate}T12:00:00+03:00`)}</span></div>{slots.length ? <div className="slot-grid">{slots.map((slot) => <button key={slot.startsAt} className={`slot-button ${selectedSlot?.startsAt === slot.startsAt ? 'selected' : ''}`} type="button" onClick={() => setSelectedSlot(slot)}>{formatTime(slot.startsAt)}</button>)}</div> : <div className="no-slots">No open times on this date. Try another day.</div>}</div>
            {!reschedulingId && <><label>Visit type<select value={appointmentType} onChange={(event) => setAppointmentType(event.target.value)}><option>Consultation</option><option>Follow-up</option><option>Preventive care</option></select></label><label>Note for the clinic <span className="optional">Optional</span><textarea rows="2" maxLength="500" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Share a brief scheduling note" /></label></>}
            {error && <div className="form-error" role="alert">{error}</div>}
            <div className="modal-actions"><button className="secondary-button" type="button" onClick={() => setSelectedProvider(null)}>Back</button><button className="primary-button" type="submit" disabled={!selectedSlot || busy}>{busy ? 'Saving...' : reschedulingId ? 'Update appointment' : <><Plus size={16} /> Confirm booking</>}</button></div>
          </form>
        </section>
      </div>}
    </div>
  )
}

export default PatientDashboard