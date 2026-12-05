import { useEffect, useState } from 'react'
import { CalendarDays, Clock3, Plus, Users } from 'lucide-react'
import { api } from '../../services/api'

function formatDate(value) {
  return new Intl.DateTimeFormat('en-ET-u-ca-gregory', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'Africa/Addis_Ababa' }).format(new Date(value))
}

function formatTime(value) {
  return new Intl.DateTimeFormat('en-ET-u-ca-gregory', { hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Addis_Ababa' }).format(new Date(value))
}

function localDateTime(daysAhead, hour) {
  const today = new Intl.DateTimeFormat('en-CA-u-ca-gregory', {
    timeZone: 'Africa/Addis_Ababa',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
  const [year, month, day] = today.split('-').map(Number)
  const targetDate = new Date(Date.UTC(year, month - 1, day + daysAhead)).toISOString().slice(0, 10)
  return `${targetDate}T${String(hour).padStart(2, '0')}:00`
}

function ProviderDashboard({ view = 'overview' }) {
  const [appointments, setAppointments] = useState([])
  const [form, setForm] = useState({ startsAt: localDateTime(1, 9), endsAt: localDateTime(1, 17), slotMinutes: 30 })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [scheduleFilter, setScheduleFilter] = useState('upcoming')

  useEffect(() => {
    let active = true
    api.get('/appointments')
      .then(({ data }) => { if (active) setAppointments(data.appointments) })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.error || 'Could not load your schedule.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function addAvailability(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await api.post('/providers/availability', {
        ...form,
        startsAt: new Date(`${form.startsAt}:00+03:00`).toISOString(),
        endsAt: new Date(`${form.endsAt}:00+03:00`).toISOString(),
      })
      setNotice('Availability added to your calendar.')
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not add availability.')
    } finally {
      setSaving(false)
    }
  }

  const activeAppointments = appointments.filter((appointment) => ['pending', 'confirmed'].includes(appointment.status) && new Date(appointment.startsAt) > new Date())
  const visibleAppointments = appointments.filter((appointment) => {
    if (scheduleFilter === 'upcoming') return activeAppointments.includes(appointment)
    if (scheduleFilter === 'past') return new Date(appointment.startsAt) <= new Date()
    return true
  })

  return (
    <div className="dashboard-page">
      <div className="page-heading"><div><p className="eyebrow">{view === 'schedule' ? 'MY SCHEDULE' : 'PROVIDER OVERVIEW'}</p><h1>{view === 'schedule' ? 'Your appointment schedule.' : 'Your schedule, at a glance.'}</h1><p className="page-subtitle">Set open hours and keep track of the patients on your calendar.</p></div><div className="date-stamp"><CalendarDays size={16} /> {formatDate(new Date())}</div></div>
      {notice && <div className="notice-banner">{notice}</div>}{error && <div className="form-error page-error" role="alert">{error}</div>}
      {view === 'overview' && <section className="summary-strip"><div className="summary-item"><span className="summary-icon blue"><CalendarDays size={18} /></span><span><strong>{activeAppointments.length}</strong><small>Upcoming appointments</small></span></div><div className="summary-item"><span className="summary-icon rose"><Users size={18} /></span><span><strong>{appointments.length}</strong><small>On your schedule</small></span></div><div className="summary-note"><span className="status-dot" /> Patient details are limited to your assigned visits.</div></section>}
      <section className="section-block provider-tools"><div className="section-heading"><div><p className="eyebrow">CALENDAR AVAILABILITY</p><h2>Open appointment times</h2></div></div>
        <form className="availability-form" onSubmit={addAvailability}>
          <label>Opens<input type="datetime-local" value={form.startsAt} onChange={(event) => setForm((current) => ({ ...current, startsAt: event.target.value }))} required /></label>
          <label>Closes<input type="datetime-local" value={form.endsAt} onChange={(event) => setForm((current) => ({ ...current, endsAt: event.target.value }))} required /></label>
          <label>Visit length<select value={form.slotMinutes} onChange={(event) => setForm((current) => ({ ...current, slotMinutes: Number(event.target.value) }))}><option value="15">15 minutes</option><option value="30">30 minutes</option><option value="45">45 minutes</option><option value="60">60 minutes</option></select></label>
          <button className="primary-button" type="submit" disabled={saving}><Plus size={16} /> {saving ? 'Adding...' : 'Add availability'}</button>
        </form>
      </section>
      <section className="section-block"><div className="section-heading"><div><p className="eyebrow">PATIENT VISITS</p><h2>{view === 'schedule' ? 'Appointments' : 'Upcoming appointments'}</h2></div><span className="count-label">{visibleAppointments.length} shown</span></div>
        {view === 'schedule' && <div className="view-filters"><label>Show<select value={scheduleFilter} onChange={(event) => setScheduleFilter(event.target.value)}><option value="upcoming">Upcoming</option><option value="past">Past</option><option value="all">All appointments</option></select></label></div>}
        {loading ? <div className="empty-state">Loading your schedule...</div> : visibleAppointments.length === 0 ? <div className="empty-state"><span className="empty-icon"><CalendarDays size={21} /></span><strong>{scheduleFilter === 'upcoming' ? 'Your schedule is clear' : 'No appointments found'}</strong><span>{scheduleFilter === 'upcoming' ? 'Add open availability above to make times bookable.' : 'Try a different schedule filter.'}</span></div> : <div className="appointment-list">{visibleAppointments.map((appointment) => <article className="appointment-row" key={appointment.id}><div className="appointment-date"><strong>{formatDate(appointment.startsAt).split(' ')[1]}</strong><span>{formatDate(appointment.startsAt).split(' ')[0]}</span></div><div className="appointment-main"><strong>{appointment.patientFirstName} {appointment.patientLastName}</strong><span>{appointment.appointmentType} <i /> Ref {appointment.reference}</span><small><Clock3 size={13} /> {formatTime(appointment.startsAt)} – {formatTime(appointment.endsAt)}</small></div><div className="appointment-ref"><span className={`status-pill status-${appointment.status}`}>{appointment.status}</span></div></article>)}</div>}
      </section>
    </div>
  )
}

export default ProviderDashboard