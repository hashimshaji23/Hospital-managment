import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { appointmentPageStyles as aps, cardStyles as cs, badgeStyles as bs } from '../assets/dummyStyles'
import { useAuth } from '../context/AuthContext'
import { Calendar, Clock, Users, XCircle, Pill, FileText } from 'lucide-react'
import { api } from '../utils/api'
import { currency } from '../utils/format'

const statusBadgeClass = (status) => {
  const key = (status || "").toLowerCase()
  return bs.statusBadge[key] || bs.statusBadge.default
}

const AppointmentCard = ({ item, kind, onCancel, canceling }) => {
  const isDoctor = kind === "doctor"
  const name = isDoctor ? item.doctorName : item.serviceName
  const image = isDoctor ? item.doctorImage?.url : item.serviceImage?.url
  const sub = isDoctor ? item.speciality : "Service"
  const time = isDoctor ? item.time : `${item.hour}:${String(item.minute).padStart(2, "0")} ${item.ampm}`
  const fee = isDoctor ? item.fees : item.fees ?? item.payment?.amount
  const rescheduledTime = item.rescheduledTo?.time
    ? item.rescheduledTo.time
    : item.rescheduledTo?.hour !== undefined
      ? `${item.rescheduledTo.hour}:${String(item.rescheduledTo.minute ?? 0).padStart(2, "0")} ${item.rescheduledTo.ampm || ""}`.trim()
      : ""

  const cancellable = item.status !== "Canceled" && item.status !== "Completed"

  return (
    <div className={cs.doctorCard}>
      <div className={cs.doctorImageContainer}>
        {image ? <img src={image} alt={name} className={cs.image} /> : <Users className="w-10 h-10 text-emerald-300" />}
      </div>
      <p className={cs.doctorName}>{name}</p>
      {sub && <p className={cs.specialization}>{sub}</p>}

      <div className={cs.dateContainer}>
        <Calendar className="w-4 h-4 text-emerald-600" />
        <span>{item.date}</span>
      </div>
      <div className={cs.timeContainer}>
        <Clock className="w-4 h-4 text-emerald-600" />
        <span>{time}</span>
      </div>

      <p className={cs.price}>₹{fee}</p>

      <div className={cs.badgesContainer}>
        <span className={item.payment?.method === "Online" ? bs.paymentBadge.online : bs.paymentBadge.cash}>
          {item.payment?.method || "Cash"}
        </span>
        <span className={statusBadgeClass(item.status)}>{item.status}</span>
      </div>

      {item.status === "Rescheduled" && item.rescheduledTo?.date && (
        <p className={cs.rescheduledText}>
          <span className={cs.rescheduledSpan}>Rescheduled to:</span> {item.rescheduledTo.date}{rescheduledTime ? ` · ${rescheduledTime}` : ""}
        </p>
      )}

      {cancellable && (
        <button
          onClick={() => onCancel(item._id, kind)}
          disabled={canceling}
          className="mt-4 w-full inline-flex items-center justify-center gap-2 py-2 rounded-full text-sm font-medium border border-rose-200 text-rose-600 hover:bg-rose-50 transition disabled:opacity-50 cursor-pointer"
        >
          <XCircle className="w-4 h-4" /> {canceling ? "Canceling..." : "Cancel"}
        </button>
      )}
    </div>
  )
}

const MyAppointments = () => {
  const { isAuthenticated, loading: authLoading, getToken } = useAuth()

  const [doctorAppointments, setDoctorAppointments] = useState([])
  const [serviceAppointments, setServiceAppointments] = useState([])
  const [pharmacyOrders, setPharmacyOrders] = useState([])
  const [prescriptions, setPrescriptions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [cancelingId, setCancelingId] = useState(null)

  const load = async () => {
    setLoading(true)
    setError("")
    try {
      const token = getToken()
      const [docRes, svcRes, pharmRes, rxRes] = await Promise.all([
        api.get("/appointments/me", { token }),
        api.get("/service-appointments/me", { token }),
        api.get("/pharmacy/orders/me", { token }).catch(() => ({ orders: [] })),
        api.get("/pharmacy/prescriptions/me", { token }).catch(() => ({ prescriptions: [] })),
      ])
      setDoctorAppointments(docRes.appointments || docRes.appointment || [])
      setServiceAppointments(svcRes.appointments || svcRes.data || [])
      setPharmacyOrders(pharmRes.orders || pharmRes.data || [])
      setPrescriptions(rxRes.prescriptions || rxRes.data || [])
    } catch (err) {
      setError(err.message || "Could not load your appointments")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { if (isAuthenticated) load() }, [isAuthenticated])

  const handleCancel = async (id, kind) => {
    setCancelingId(id)
    setError("")
    try {
      const path =
        kind === "doctor"
          ? `/appointments/${id}/cancel`
          : kind === "pharmacy"
            ? `/pharmacy/orders/${id}/cancel`
            : `/service-appointments/${id}/cancel`
      const token = getToken()
      await api.post(path, {}, { token })
      await load()
    } catch (err) {
      setError(err.message || "Could not cancel")
    } finally {
      setCancelingId(null)
    }
  }

  if (authLoading) return null

  if (!isAuthenticated) {
    return (
      <div className={aps.pageContainer}>
        <div className="max-w-md mx-auto text-center bg-white rounded-2xl p-8 shadow-md mt-10">
          <p className="text-emerald-800 font-medium mb-4">Please sign in to view your appointments.</p>
          <Link
            to="/login"
            state={{ from: "/my-appointments" }}
            className="inline-flex px-6 py-2.5 rounded-full bg-emerald-600 text-white font-semibold hover:bg-emerald-700 transition"
          >
            Sign In
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className={aps.pageContainer}>
      <div className={aps.maxWidthContainer}>
        <h1 className={aps.doctorTitle}>My Doctor Appointments</h1>
        {error && <p className="text-center text-rose-600 mb-4">{error}</p>}
        {loading ? (
          <p className={aps.loadingText}>Loading...</p>
        ) : (
          <div className={aps.doctorGrid}>
            {doctorAppointments.map((a) => (
              <AppointmentCard key={a._id} item={a} kind="doctor" onCancel={handleCancel} canceling={cancelingId === a._id} />
            ))}
            {!doctorAppointments.length && <p className={aps.emptyStateText}>No doctor appointments yet.</p>}
          </div>
        )}

        <h1 className={aps.serviceTitle}>My Service Appointments</h1>
        {loading ? (
          <p className={aps.serviceLoadingText}>Loading...</p>
        ) : (
          <div className={aps.serviceGrid}>
            {serviceAppointments.map((a) => (
              <AppointmentCard key={a._id} item={a} kind="service" onCancel={handleCancel} canceling={cancelingId === a._id} />
            ))}
            {!serviceAppointments.length && <p className={aps.serviceEmptyStateText}>No service appointments yet.</p>}
          </div>
        )}

        <h1 className="text-3xl font-bold text-emerald-700 text-center mt-12 mb-6">My Prescriptions</h1>
        {loading ? (
          <p className={aps.loadingText}>Loading...</p>
        ) : !prescriptions.length ? (
          <p className={aps.emptyStateText}>No doctor prescriptions issued yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-10">
            {prescriptions.map((rx) => {
              const expired = rx.status === "Active" && rx.expiresAt && new Date(rx.expiresAt) < new Date()
              const active = rx.status === "Active" && !expired
              return (
                <div
                  key={rx._id}
                  className="bg-white border border-emerald-200 rounded-2xl p-5 shadow-md flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-bold text-emerald-950 text-sm">Dr. {rx.doctorName}</p>
                        <p className="text-xs text-gray-500">
                          Valid till {rx.expiresAt ? new Date(rx.expiresAt).toLocaleDateString() : "—"}
                        </p>
                      </div>
                    </div>
                    <span className={statusBadgeClass(expired ? "Canceled" : rx.status)}>
                      {expired ? "Expired" : rx.status}
                    </span>
                  </div>

                  {rx.diagnosis && (
                    <p className="text-xs text-gray-700"><strong>Diagnosis:</strong> {rx.diagnosis}</p>
                  )}

                  <ul className="text-xs text-gray-700 space-y-1 border-y border-emerald-50 py-2">
                    {(rx.items || []).map((item, idx) => (
                      <li key={idx} className="flex justify-between gap-2">
                        <span>
                          <strong>{item.name}</strong>
                          {item.dosage ? ` — ${item.dosage}` : ""}
                        </span>
                        <span className="font-semibold text-emerald-700 shrink-0">max {item.maxQuantity}</span>
                      </li>
                    ))}
                  </ul>

                  {active && (
                    <Link
                      to="/pharmacy"
                      className="mt-auto w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-full bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition"
                    >
                      <Pill className="w-3.5 h-3.5" /> Order from Pharmacy
                    </Link>
                  )}
                </div>
              )
            })}
          </div>
        )}

        <h1 className="text-3xl font-bold text-emerald-700 text-center mt-12 mb-6">My Pharmacy Orders</h1>
        {loading ? (
          <p className={aps.loadingText}>Loading...</p>
        ) : !pharmacyOrders.length ? (
          <p className={aps.emptyStateText}>No pharmacy orders yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {pharmacyOrders.map((order) => {
              const cancellable = !["Delivered", "Dispatched", "Canceled"].includes(order.status)
              return (
                <div
                  key={order._id}
                  className="bg-white border border-emerald-200 rounded-2xl p-5 shadow-md flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                        <Pill className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-bold text-emerald-950 text-sm">
                          {order.items?.length || 0} {order.items?.length === 1 ? "item" : "items"}
                        </p>
                        <p className="text-xs text-gray-500">
                          {order.createdAt ? new Date(order.createdAt).toLocaleDateString() : ""}
                        </p>
                      </div>
                    </div>
                    <span className={statusBadgeClass(order.status)}>{order.status}</span>
                  </div>

                  <ul className="text-xs text-gray-700 space-y-1 border-y border-emerald-50 py-2">
                    {(order.items || []).map((item, idx) => (
                      <li key={idx} className="flex justify-between gap-2">
                        <span className="truncate">{item.name} × {item.quantity}</span>
                        <span className="font-medium shrink-0">{currency(item.subtotal)}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500">Total ({order.payment?.method || "Cash"})</span>
                    <span className="font-extrabold text-emerald-900">{currency(order.totalAmount)}</span>
                  </div>

                  <p className="text-xs text-gray-500 truncate" title={order.address}>
                    Delivery: {order.address}
                  </p>

                  {cancellable && (
                    <button
                      onClick={() => handleCancel(order._id, "pharmacy")}
                      disabled={cancelingId === order._id}
                      className="mt-1 w-full inline-flex items-center justify-center gap-2 py-2 rounded-full text-sm font-medium border border-rose-200 text-rose-600 hover:bg-rose-50 transition disabled:opacity-50 cursor-pointer"
                    >
                      <XCircle className="w-4 h-4" /> {cancelingId === order._id ? "Canceling..." : "Cancel Order"}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default MyAppointments
