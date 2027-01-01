import React, { useCallback, useEffect, useState } from 'react'
import {
  FileText,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Ban,
  Pill,
  User,
  Calendar,
} from 'lucide-react'
import { api } from '../../utils/api'

const statusBadge = (status, expiresAt) => {
  const expired = status === "Active" && expiresAt && new Date(expiresAt) < new Date()
  if (expired) return { label: "Expired", cls: "bg-gray-100 text-gray-600 border-gray-200" }
  if (status === "Active") return { label: "Active", cls: "bg-emerald-100 text-emerald-700 border-emerald-200" }
  if (status === "Used") return { label: "Used", cls: "bg-blue-100 text-blue-700 border-blue-200" }
  return { label: "Revoked", cls: "bg-rose-100 text-rose-700 border-rose-200" }
}

const DoctorPrescriptions = () => {
  const [patients, setPatients] = useState([])
  const [medicines, setMedicines] = useState([])
  const [prescriptions, setPrescriptions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  // Form state
  const [patientUserId, setPatientUserId] = useState("")
  const [diagnosis, setDiagnosis] = useState("")
  const [notes, setNotes] = useState("")
  const [validDays, setValidDays] = useState(30)
  const [items, setItems] = useState([]) // { medicineId, name, maxQuantity, dosage }

  // Item picker row
  const [selectedMedId, setSelectedMedId] = useState("")
  const [qtyInput, setQtyInput] = useState(1)
  const [dosageInput, setDosageInput] = useState("")
  const [itemMsg, setItemMsg] = useState("")

  const [submitting, setSubmitting] = useState(false)
  const [revokingId, setRevokingId] = useState(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const [patRes, medRes, rxRes] = await Promise.all([
        api.get("/pharmacy/prescriptions/patients"),
        api.get("/pharmacy/medicines?active=true"),
        api.get("/pharmacy/prescriptions/doctor"),
      ])
      setPatients(patRes.patients || patRes.data || [])
      setMedicines(medRes.medicines || medRes.data || [])
      setPrescriptions(rxRes.prescriptions || rxRes.data || [])
    } catch (err) {
      setError(err.message || "Could not load prescription data.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadData() }, [loadData])

  const addItem = () => {
    setItemMsg("")
    if (!selectedMedId) {
      setItemMsg("Please select a medicine first.")
      return
    }
    const med = medicines.find((m) => m._id === selectedMedId)
    if (!med) return
    const qty = Number(qtyInput)
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
      setItemMsg("Quantity must be between 1 and 50.")
      return
    }
    if (items.some((i) => i.medicineId === med._id)) {
      setItemMsg(`"${med.name}" is already in this prescription.`)
      return
    }

    setItems((prev) => [
      ...prev,
      {
        medicineId: med._id,
        name: med.name,
        unit: med.unit || "",
        maxQuantity: qty,
        dosage: dosageInput.trim(),
      },
    ])
    setSelectedMedId("")
    setQtyInput(1)
    setDosageInput("")
  }

  const removeItem = (medId) => {
    setItems((prev) => prev.filter((i) => i.medicineId !== medId))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError("")
    setSuccess("")

    if (!patientUserId) {
      setError("Please select a patient.")
      return
    }
    if (items.length === 0) {
      setError("Please add at least one medicine to the prescription.")
      return
    }

    setSubmitting(true)
    try {
      await api.post("/pharmacy/prescriptions", {
        patientUserId,
        diagnosis: diagnosis.trim(),
        notes: notes.trim(),
        validDays: Number(validDays) || 30,
        items: items.map((i) => ({
          medicineId: i.medicineId,
          maxQuantity: i.maxQuantity,
          dosage: i.dosage,
        })),
      })
      setSuccess("Prescription issued! The patient can now buy these medicines in the Pharmacy.")
      setPatientUserId("")
      setDiagnosis("")
      setNotes("")
      setValidDays(30)
      setItems([])
      await loadData()
    } catch (err) {
      setError(err.message || "Could not issue prescription.")
    } finally {
      setSubmitting(false)
    }
  }

  const handleRevoke = async (id) => {
    setRevokingId(id)
    setError("")
    try {
      await api.post(`/pharmacy/prescriptions/${id}/revoke`, {})
      setSuccess("Prescription revoked.")
      await loadData()
    } catch (err) {
      setError(err.message || "Could not revoke prescription.")
    } finally {
      setRevokingId(null)
    }
  }

  return (
    <div className="min-h-screen bg-linear-to-br from-emerald-50/50 via-teal-50/20 to-white py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-emerald-950 flex items-center gap-2.5">
            <FileText className="w-7 h-7 text-emerald-600" />
            Prescriptions & Pharmacy Permission
          </h1>
          <p className="text-sm text-emerald-800/75 mt-1">
            Patients can only purchase medicines from the Pharmacy after you issue an active prescription.
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-4 py-3 text-sm">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="flex items-start gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl px-4 py-3 text-sm">
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* Issue Prescription Form */}
        <form onSubmit={handleSubmit} className="bg-white rounded-3xl border border-emerald-100 shadow-sm p-6 sm:p-7 space-y-5">
          <h2 className="text-lg font-bold text-emerald-950">Issue New Prescription</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-semibold text-gray-700 mb-1 block">Select Patient *</label>
              <select
                className="input"
                value={patientUserId}
                onChange={(e) => setPatientUserId(e.target.value)}
                disabled={loading}
              >
                <option value="">Choose a patient...</option>
                {patients.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} ({p.email}){p.hasAppointment ? " — Your patient" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm font-semibold text-gray-700 mb-1 block">Valid For (days)</label>
              <input
                type="number"
                min="1"
                max="365"
                className="input"
                value={validDays}
                onChange={(e) => setValidDays(e.target.value)}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-sm font-semibold text-gray-700 mb-1 block">Diagnosis (optional)</label>
              <input
                className="input"
                placeholder="e.g. Viral fever, seasonal allergy"
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
              />
            </div>
          </div>

          {/* Medicine Picker */}
          <div className="bg-emerald-50/50 border border-emerald-100 rounded-2xl p-4 space-y-3">
            <label className="text-sm font-semibold text-emerald-950 block">Approved Medicines *</label>
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_90px_1fr_auto] gap-2.5">
              <select
                className="input"
                value={selectedMedId}
                onChange={(e) => { setSelectedMedId(e.target.value); setItemMsg("") }}
              >
                <option value="">Select medicine...</option>
                {medicines.map((m) => (
                  <option key={m._id} value={m._id}>
                    {m.name} ({m.unit}) — Stock: {m.stock}
                  </option>
                ))}
              </select>

              <input
                type="number"
                min="1"
                max="50"
                className="input"
                placeholder="Qty"
                value={qtyInput}
                onChange={(e) => setQtyInput(e.target.value)}
              />

              <input
                className="input"
                placeholder="Dosage (e.g. 1 tab twice daily)"
                value={dosageInput}
                onChange={(e) => setDosageInput(e.target.value)}
              />

              <button
                type="button"
                onClick={addItem}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add
              </button>
            </div>

            {itemMsg && <p className="text-xs font-medium text-amber-700">{itemMsg}</p>}

            {items.length > 0 && (
              <ul className="space-y-2 pt-1">
                {items.map((item) => (
                  <li
                    key={item.medicineId}
                    className="flex items-center justify-between gap-3 bg-white border border-emerald-200 rounded-xl px-3.5 py-2.5 text-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Pill className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-semibold text-gray-900 truncate">
                          {item.name} × <span className="text-emerald-700">max {item.maxQuantity}</span>
                        </p>
                        {item.dosage && <p className="text-xs text-gray-500">{item.dosage}</p>}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.medicineId)}
                      className="text-rose-500 hover:bg-rose-50 p-1.5 rounded-full cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <label className="text-sm font-semibold text-gray-700 mb-1 block">Additional Instructions (optional)</label>
            <textarea
              rows={2}
              className="input resize-y"
              placeholder="Take after food, drink plenty of fluids..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-7 py-2.5 rounded-full bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition disabled:opacity-60 cursor-pointer"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {submitting ? "Issuing..." : "Issue Prescription"}
          </button>
        </form>

        {/* Issued Prescriptions List */}
        <section className="space-y-4">
          <h2 className="text-xl font-extrabold text-emerald-950">Issued Prescriptions</h2>
          {loading ? (
            <p className="text-sm text-emerald-700">Loading prescriptions...</p>
          ) : prescriptions.length === 0 ? (
            <div className="bg-white rounded-2xl border border-emerald-100 p-8 text-center text-gray-500 text-sm">
              You haven&apos;t issued any prescriptions yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {prescriptions.map((rx) => {
                const badge = statusBadge(rx.status, rx.expiresAt)
                const canRevoke = rx.status === "Active"
                return (
                  <div
                    key={rx._id}
                    className="bg-white rounded-2xl border border-emerald-100 shadow-xs p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-emerald-950 flex items-center gap-1.5">
                          <User className="w-4 h-4 text-emerald-600" /> {rx.patientName}
                        </p>
                        {rx.patientEmail && <p className="text-xs text-gray-500">{rx.patientEmail}</p>}
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>

                    {rx.diagnosis && (
                      <p className="text-xs text-gray-700">
                        <strong>Diagnosis:</strong> {rx.diagnosis}
                      </p>
                    )}

                    <ul className="space-y-1 text-xs text-gray-700 border-y border-emerald-50 py-2">
                      {(rx.items || []).map((item, idx) => (
                        <li key={idx} className="flex justify-between gap-2">
                          <span>
                            <strong>{item.name}</strong>
                            {item.dosage ? ` — ${item.dosage}` : ""}
                          </span>
                          <span className="text-emerald-700 font-semibold shrink-0">max {item.maxQuantity}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="flex items-center justify-between text-[11px] text-gray-500">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        Valid until {rx.expiresAt ? new Date(rx.expiresAt).toLocaleDateString() : "—"}
                      </span>
                      {canRevoke && (
                        <button
                          onClick={() => handleRevoke(rx._id)}
                          disabled={revokingId === rx._id}
                          className="inline-flex items-center gap-1 text-rose-600 font-semibold hover:underline cursor-pointer disabled:opacity-50"
                        >
                          <Ban className="w-3.5 h-3.5" /> Revoke
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

export default DoctorPrescriptions
