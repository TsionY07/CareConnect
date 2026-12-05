import { useEffect, useState } from 'react'
import { CalendarDays, Clock3, Users } from 'lucide-react'
import { api } from '../../services/api'

function AdminDashboard({ view = 'overview' }) {
  const [appointments, setAppointments] = useState([])
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  useEffect(() => {
    api.get('/appointments')
      .then(({ data }) => setAppointments(data.appointments))
      .catch((requestError) => setError(requestError.response?.data?.error || 'Could not load clinic activity.'))
  }, [])

  const active = appointments.filter((appointment) => ['pending', 'confirmed'].includes(appointment.status))
  const visibleAppointments = appointments.filter((appointment) => {
    const matchesStatus = statusFilter === 'all' || appointment.status === statusFilter
    const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const haystack = `${appointment.patientFirstName} ${appointment.patientLastName} ${appointment.providerName} ${appointment.specialty} ${appointment.reference}`.toLowerCase()
    return matchesStatus && terms.every((term) => haystack.includes(term))
  })

  return (
    <div className="dashboard-page">
      <div className="page-heading"><div><p className="eyebrow">{view === 'activity' ? 'CLINIC ACTIVITY' : 'CLINIC OVERVIEW'}</p><h1>{view === 'activity' ? 'Appointment activity.' : 'Care operations.'}</h1><p className="page-subtitle">{view === 'activity' ? 'Search and review scheduled patient visits.' : 'A current view of scheduled patient visits.'}</p></div><div className="date-stamp"><CalendarDays size={16} /> {new Intl.DateTimeFormat('en-ET-u-ca-gregory', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'Africa/Addis_Ababa' }).format(new Date())}</div></div>
      {error && <div className="form-error page-error" role="alert">{error}</div>}
      {view === 'overview' && <section className="summary-strip"><div className="summary-item"><span className="summary-icon blue"><CalendarDays size={18} /></span><span><strong>{active.length}</strong><small>Active appointments</small></span></div><div className="summary-item"><span className="summary-icon rose"><Users size={18} /></span><span><strong>{appointments.length}</strong><small>All appointments</small></span></div><div className="summary-note"><span className="status-dot" /> Operational records only. Use authorized workflows for patient care.</div></section>}
      <section className="section-block"><div className="section-heading"><div><p className="eyebrow">SCHEDULED CARE</p><h2>Appointments</h2></div><span className="count-label">{visibleAppointments.length} shown · {appointments.length} total</span></div>
        {view === 'activity' && <div className="view-filters"><label>Search<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Patient, provider, or reference" /></label><label>Status<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="confirmed">Confirmed</option><option value="pending">Pending</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option><option value="no_show">No-show</option></select></label></div>}
        {!appointments.length ? <div className="empty-state">No appointments have been booked.</div> : visibleAppointments.length === 0 ? <div className="empty-state">No appointments match these filters.</div> : <div className="appointment-list">{visibleAppointments.map((appointment) => <article className="appointment-row" key={appointment.id}><div className="appointment-date"><strong>{new Intl.DateTimeFormat('en-ET-u-ca-gregory', { month: 'short', day: 'numeric', timeZone: 'Africa/Addis_Ababa' }).format(new Date(appointment.startsAt))}</strong><span>{new Intl.DateTimeFormat('en-ET-u-ca-gregory', { weekday: 'short', timeZone: 'Africa/Addis_Ababa' }).format(new Date(appointment.startsAt))}</span></div><div className="appointment-main"><strong>{appointment.patientFirstName} {appointment.patientLastName}</strong><span>{appointment.providerName} <i /> {appointment.specialty}</span><small><Clock3 size={13} /> {new Intl.DateTimeFormat('en-ET-u-ca-gregory', { hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Addis_Ababa' }).format(new Date(appointment.startsAt))}</small></div><div className="appointment-ref"><span className={`status-pill status-${appointment.status}`}>{appointment.status.replace('_', ' ')}</span><small>{appointment.reference}</small></div></article>)}</div>}
      </section>
    </div>
  )
}

export default AdminDashboard