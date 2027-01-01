import React, { useEffect, useMemo, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { serviceDetailStyles as ds } from '../assets/dummyStyles'
import { useAuth } from '../context/AuthContext'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { api } from '../utils/api'
import { launchRazorpayCheckout } from '../utils/razorpay'
import {
  sanitizePhoneInput,
  validateBookingField,
  validateBookingForm,
} from '../utils/validation'

const ServiceDetail = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const { isAuthenticated, user, getToken } = useAuth()

  const [service, setService] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const [selectedDate, setSelectedDate] = useState("")
  const [selectedTime, setSelectedTime] = useState("")
  const [paymentMethod, setPaymentMethod] = useState("Cash")
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState("")
  const [submitSuccess, setSubmitSuccess] = useState("")
  const [fieldErrors, setFieldErrors] = useState({})

  const [form, setForm] = useState({ patientName: "", mobile: "", age: "", gender: "", email: "" })

  useEffect(() => {
    let active = true
    setLoading(true)
    setError("")
    setSelectedDate("")
    setSelectedTime("")
    setSubmitError("")
    setSubmitSuccess("")
    setFieldErrors({})
    api.get(`/services/${id}`)
      .then((res) => { if (active) setService(res.data || res.service) })
      .catch((err) => { if (active) setError(err.message || "Service not found") })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id])

  useEffect(() => {
    if (user) {
      setForm((f) => ({
        ...f,
        patientName: f.patientName || user.name || "",
        email: f.email || user.email || "",
        mobile: f.mobile || user.phone || "",
      }))
    }
  }, [user])

  const dates = useMemo(() => service?.dates || [], [service])
  useEffect(() => { if (dates.length && !selectedDate) setSelectedDate(dates[0]) }, [dates, selectedDate])

  const slots = service?.slots?.[selectedDate] || []

  const isAvailable = service?.available !== false

  const updateField = (key, rawValue) => {
    const value = key === "mobile" ? sanitizePhoneInput(rawValue) : rawValue
    setForm((prev) => ({ ...prev, [key]: value }))
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: validateBookingField(key, value) }))
    }
    if (submitError) setSubmitError("")
  }

  const handleBlur = (key) => {
    const msg = validateBookingField(key, form[key])
    setFieldErrors((prev) => ({ ...prev, [key]: msg }))
  }

  const handleBook = async () => {
    setSubmitError("")
    setSubmitSuccess("")
    if (!isAuthenticated) { setSubmitError("Please sign in to book."); return }
    if (!isAvailable) { setSubmitError("This service is currently unavailable for booking."); return }

    const errors = validateBookingForm({ form, selectedDate, selectedTime })
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      setSubmitError("Please fix the highlighted fields before confirming.")
      return
    }

    setSubmitting(true)
    try {
      const token = getToken()
      const res = await api.post("/service-appointments", {
        serviceId: service._id,
        serviceName: service.name,
        patientName: form.patientName.trim(),
        mobile: form.mobile.trim(),
        age: form.age === "" ? "" : Number(form.age),
        gender: form.gender,
        email: form.email.trim(),
        date: selectedDate,
        time: selectedTime,
        amount: service.price,
        paymentMethod,
      }, { token })

      if (res.razorpayOrder && res.keyId && res.appointment?._id) {
        await launchRazorpayCheckout({
          kind: "service",
          recordId: res.appointment._id,
          keyId: res.keyId,
          razorpayOrder: res.razorpayOrder,
          description: `Service: ${service.name}`,
          prefill: {
            name: form.patientName.trim(),
            email: form.email.trim(),
            contact: form.mobile.trim(),
          },
        })
        setSubmitSuccess("Payment verified & service booked! Redirecting...")
        setTimeout(() => navigate("/my-appointments"), 1200)
      } else if (res.checkoutUrl) {
        window.location.href = res.checkoutUrl
      } else {
        setSubmitSuccess("Appointment booked! Redirecting...")
        setTimeout(() => navigate("/my-appointments"), 1200)
      }
    } catch (err) {
      setSubmitError(err.message || "Could not book appointment")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
      </div>
    )
  }

  if (error || !service) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-rose-600 mb-3">{error || "Service not found"}</p>
          <Link to="/services" className={ds.backButton}><ArrowLeft className="w-4 h-4" /> Back to Services</Link>
        </div>
      </div>
    )
  }

  return (
    <div className={ds.pageContainer}>
      <div className={ds.navBar}>
        <div className={ds.navContainer}>
          <Link to="/services" className={ds.backButton}>
            <ArrowLeft className="w-4 h-4" /> Back
          </Link>
        </div>
      </div>

      <div className={ds.mainGrid}>
        <div className={ds.leftColumn}>
          <div className={ds.imageContainer}>
            {service.imageUrl ? (
              <img src={service.imageUrl} alt={service.name} className={ds.image} />
            ) : (
              <div className="w-full h-full bg-emerald-50" />
            )}
          </div>

          <div className={ds.detailsContainer}>
            <h3 className={ds.detailsTitle}>Your Details</h3>
            <div className={ds.detailsGrid}>
              <div>
                <input
                  className={`${ds.input} ${fieldErrors.patientName ? "!border-rose-400 !ring-rose-200" : ""}`}
                  placeholder="Full name *"
                  aria-invalid={!!fieldErrors.patientName}
                  value={form.patientName}
                  onChange={(e) => updateField("patientName", e.target.value)}
                  onBlur={() => handleBlur("patientName")}
                />
                {fieldErrors.patientName && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.patientName}</p>
                )}
              </div>
              <div>
                <input
                  type="tel"
                  inputMode="tel"
                  maxLength={20}
                  className={`${ds.input} ${fieldErrors.mobile ? "!border-rose-400 !ring-rose-200" : ""}`}
                  placeholder="Mobile number *"
                  aria-invalid={!!fieldErrors.mobile}
                  value={form.mobile}
                  onChange={(e) => updateField("mobile", e.target.value)}
                  onBlur={() => handleBlur("mobile")}
                />
                {fieldErrors.mobile && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.mobile}</p>
                )}
              </div>
              <div>
                <input
                  className={`${ds.input} ${fieldErrors.age ? "!border-rose-400 !ring-rose-200" : ""}`}
                  placeholder="Age (optional)"
                  type="number"
                  min="0"
                  max="120"
                  step="1"
                  aria-invalid={!!fieldErrors.age}
                  value={form.age}
                  onChange={(e) => updateField("age", e.target.value)}
                  onBlur={() => handleBlur("age")}
                />
                {fieldErrors.age && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.age}</p>
                )}
              </div>
              <div>
                <select
                  className={`${ds.input} ${fieldErrors.gender ? "!border-rose-400 !ring-rose-200" : ""}`}
                  aria-invalid={!!fieldErrors.gender}
                  value={form.gender}
                  onChange={(e) => updateField("gender", e.target.value)}
                  onBlur={() => handleBlur("gender")}
                >
                  <option value="">Gender (optional)</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
                {fieldErrors.gender && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.gender}</p>
                )}
              </div>
              <div className="sm:col-span-2">
                <input
                  type="email"
                  className={`${ds.emailInput} ${fieldErrors.email ? "!border-rose-400 !ring-rose-200" : ""}`}
                  placeholder="Email (optional)"
                  aria-invalid={!!fieldErrors.email}
                  value={form.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  onBlur={() => handleBlur("email")}
                />
                {fieldErrors.email && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.email}</p>
                )}
              </div>
            </div>

            <div className="mt-4">
              <span className={ds.paymentLabel}>Payment Method</span>
              <div className={ds.paymentOptions}>
                {["Online", "Cash"].map((m) => (
                  <span key={m} onClick={() => setPaymentMethod(m)} className={ds.paymentOption(paymentMethod === m)}>
                    {m}
                  </span>
                ))}
              </div>
            </div>

            <div className={ds.dateSection}>
              <h4 className={ds.dateTitle}>Select Date</h4>
              <div className={ds.dateScrollContainer}>
                <div className={ds.dateButtonsContainer}>
                  {dates.length === 0 && <p className="text-gray-500 text-sm">No dates available.</p>}
                  {dates.map((d) => (
                    <span
                      key={d}
                      onClick={() => {
                        setSelectedDate(d)
                        setSelectedTime("")
                        setFieldErrors((prev) => ({ ...prev, date: "", time: "" }))
                      }}
                      className={ds.dateButton(d === selectedDate)}
                    >
                      {d}
                    </span>
                  ))}
                </div>
              </div>
              {fieldErrors.date && (
                <p className="text-xs font-medium text-rose-600 mt-1.5">{fieldErrors.date}</p>
              )}
            </div>

            <div className={ds.timeSection}>
              <h4 className={ds.timeTitle}>Select Time</h4>
              <div className={ds.timeScrollContainer}>
                <div className={ds.timeButtonsContainer}>
                  {slots.length === 0 && <p className={ds.noSlotsMessage}>No slots for this date.</p>}
                  {slots.map((t) => (
                    <span
                      key={t}
                      onClick={() => {
                        setSelectedTime(t)
                        setFieldErrors((prev) => ({ ...prev, time: "" }))
                      }}
                      className={ds.timeButton(t === selectedTime)}
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
              {fieldErrors.time && (
                <p className="text-xs font-medium text-rose-600 mt-1.5">{fieldErrors.time}</p>
              )}
            </div>

            {!isAvailable && (
              <p className="text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-sm mb-3">
                This service is currently unavailable for booking.
              </p>
            )}
            {submitError && <p className={ds.errorMessage}>{submitError}</p>}
            {submitSuccess && <p className={ds.successMessage}>{submitSuccess}</p>}

            {isAuthenticated ? (
              <button disabled={!isAvailable || submitting} onClick={handleBook} className={ds.submitButton(isAvailable, submitting)}>
                {submitting ? "Booking..." : isAvailable ? "Confirm Booking" : "Currently Unavailable"}
              </button>
            ) : (
              <Link
                to="/login"
                state={{ from: `/services/${id}` }}
                className={`${ds.submitButton(true, false)} inline-flex items-center justify-center`}
              >
                Sign in to Book
              </Link>
            )}
          </div>
        </div>

        <div className={ds.rightColumn}>
          <h2 className={ds.serviceName}>{service.name}</h2>

          {service.about && (
            <div className={ds.aboutContainer}>
              <h3 className={ds.aboutTitle}>About this service</h3>
              <p className={ds.aboutText}>{service.about}</p>
            </div>
          )}

          <div className={ds.priceContainer}>
            <span className={ds.priceText}>₹{service.price}</span>
          </div>

          {!!(service.instructions || []).length && (
            <div className={ds.instructionsContainer}>
              <h3 className={ds.instructionsTitle}>Instructions</h3>
              <ul className={ds.instructionsList}>
                {service.instructions.map((ins, i) => <li key={i}>{ins}</li>)}
              </ul>
            </div>
          )}

          <div className={ds.summaryContainer}>
            <h4 className={ds.summaryTitle}>Booking Summary</h4>
            <div className={ds.summaryContent}>
              <div>Date: {selectedDate || "—"}</div>
              <div>Time: {selectedTime || "—"}</div>
              <div>Amount: ₹{service.price}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ServiceDetail
