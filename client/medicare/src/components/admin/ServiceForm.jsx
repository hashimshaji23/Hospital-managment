import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, X, Loader2, CheckCircle2, AlertCircle, ListChecks } from 'lucide-react'
import ImageUploadField from './ImageUploadField'
import ScheduleBuilder, { normalizeTimeLabel } from './ScheduleBuilder'

// Convert a stored slots map ({ "YYYY-MM-DD": ["9:00 AM", ...] }) into the
// "D Mon YYYY • H:MM AM/PM" strings expected by the backend Service parser.
const serializeSlotsToBackend = (scheduleMap) => {
  const out = []
  Object.keys(scheduleMap || {})
    .sort()
    .forEach((dateKey) => {
      const d = new Date(`${dateKey}T00:00:00`)
      if (isNaN(d)) return
      const label = `${d.getDate()} ${d.toLocaleDateString("en-US", { month: "short" })} ${d.getFullYear()}`
      ;(scheduleMap[dateKey] || []).forEach((t) => {
        out.push(`${label} \u2022 ${normalizeTimeLabel(t)}`)
      })
    })
  return out
}

const normalizeInitialSlots = (rawSlots) => {
  const out = {}
  if (!rawSlots || typeof rawSlots !== "object") return out
  Object.entries(rawSlots).forEach(([dateKey, times]) => {
    if (!Array.isArray(times) || !times.length) return
    // Skip legacy malformed "unspecified" keys
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return
    out[dateKey] = Array.from(new Set(times.map(normalizeTimeLabel)))
  })
  return out
}

const ServiceForm = ({
  mode = "add", // "add" | "edit"
  initialData = null,
  onSubmit,
  submitting = false,
  submitError = "",
  submitSuccess = "",
}) => {
  const isEdit = mode === "edit"

  const [form, setForm] = useState({
    name: initialData?.name || "",
    shortDescription: initialData?.shortDescription || "",
    about: initialData?.about || "",
    price: initialData?.price !== undefined && initialData?.price !== null ? String(initialData.price) : "",
    availability: initialData?.available === false ? "unavailable" : "available",
  })
  const [image, setImage] = useState(null)
  const [instructions, setInstructions] = useState(() =>
    Array.isArray(initialData?.instructions) ? initialData.instructions.filter(Boolean) : []
  )
  const [instructionInput, setInstructionInput] = useState("")
  const [instructionMsg, setInstructionMsg] = useState("")
  const [schedule, setSchedule] = useState(() => normalizeInitialSlots(initialData?.slots))
  const [fieldErrors, setFieldErrors] = useState({})

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: "" }))
    }
  }

  const addInstruction = () => {
    const trimmed = instructionInput.trim()
    if (!trimmed) {
      setInstructionMsg("Enter an instruction before clicking Add.")
      return
    }
    if (instructions.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      setInstructionMsg("This instruction is already in the list.")
      return
    }
    setInstructions((list) => [...list, trimmed])
    setInstructionInput("")
    setInstructionMsg("")
  }

  const removeInstruction = (idx) => {
    setInstructions((list) => list.filter((_, i) => i !== idx))
  }

  const validate = () => {
    const errs = {}
    if (!form.name.trim()) errs.name = "Service name is required."
    if (form.price !== "") {
      const n = Number(form.price)
      if (!Number.isFinite(n) || n < 0) errs.price = "Price must be 0 or greater."
    }
    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleFormSubmit = (e) => {
    e.preventDefault()
    if (!validate()) return

    const fd = new FormData()
    fd.append("name", form.name.trim())
    fd.append("shortDescription", form.shortDescription.trim())
    fd.append("about", form.about.trim())
    fd.append("price", form.price === "" ? "0" : String(Number(form.price)))
    fd.append("availability", form.availability)
    fd.append("instructions", JSON.stringify(instructions))
    fd.append("slots", JSON.stringify(serializeSlotsToBackend(schedule)))
    if (image) fd.append("image", image)

    onSubmit(fd)
  }

  return (
    <form
      onSubmit={handleFormSubmit}
      noValidate
      className="bg-white rounded-3xl border border-emerald-100 shadow-sm p-6 sm:p-8 space-y-8"
    >
      {/* Image */}
      <ImageUploadField
        label="Service Image"
        initialPreview={initialData?.imageUrl || null}
        shape="rounded"
        onChange={setImage}
      />

      <hr className="border-emerald-100" />

      {/* Details */}
      <section className="space-y-4">
        <h2 className="text-base font-bold text-emerald-950">Service Details</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Service Name *" error={fieldErrors.name}>
            <input
              className={`input ${fieldErrors.name ? "input-error" : ""}`}
              placeholder="e.g. Full Body Health Checkup"
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
            />
          </Field>

          <Field label="Price (₹)" error={fieldErrors.price} hint="Use 0 for a free service.">
            <input
              type="number"
              min="0"
              step="1"
              className={`input ${fieldErrors.price ? "input-error" : ""}`}
              placeholder="e.g. 1200"
              value={form.price}
              onChange={(e) => updateField("price", e.target.value)}
            />
          </Field>

          <Field label="Short Description" hint="Brief summary shown on service cards.">
            <input
              className="input"
              placeholder="e.g. 60+ lab parameters with same-day report"
              value={form.shortDescription}
              onChange={(e) => updateField("shortDescription", e.target.value)}
            />
          </Field>

          <Field label="Availability">
            <select
              className="input"
              value={form.availability}
              onChange={(e) => updateField("availability", e.target.value)}
            >
              <option value="available">Available</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </Field>
        </div>

        <Field label="About this Service" hint="Detailed description shown on the booking page.">
          <textarea
            rows={4}
            className="input resize-y"
            placeholder="Describe what is included in this service, who should book it, and report turnaround time..."
            value={form.about}
            onChange={(e) => updateField("about", e.target.value)}
          />
        </Field>
      </section>

      <hr className="border-emerald-100" />

      {/* Instructions */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-emerald-950">Patient Instructions</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Preparation notes displayed to patients before they book.
            </p>
          </div>
          {instructions.length > 0 && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
              <ListChecks className="w-3.5 h-3.5" /> {instructions.length}
            </span>
          )}
        </div>

        <div className="flex gap-2">
          <input
            className="input"
            placeholder="e.g. Fast for 8–10 hours before the blood test"
            value={instructionInput}
            onChange={(e) => { setInstructionInput(e.target.value); setInstructionMsg("") }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                addInstruction()
              }
            }}
          />
          <button
            type="button"
            onClick={addInstruction}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 transition inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add
          </button>
        </div>

        {instructionMsg && (
          <p className="text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
            {instructionMsg}
          </p>
        )}

        {instructions.length === 0 ? (
          <p className="text-xs text-gray-400">No instructions added yet.</p>
        ) : (
          <ul className="space-y-2">
            {instructions.map((ins, i) => (
              <li
                key={`${ins}-${i}`}
                className="flex items-start justify-between gap-3 bg-emerald-50/70 border border-emerald-100 rounded-xl px-3.5 py-2.5 text-sm text-emerald-950"
              >
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <span>{ins}</span>
                </div>
                <button
                  type="button"
                  onClick={() => removeInstruction(i)}
                  className="text-gray-400 hover:text-rose-600 transition shrink-0 cursor-pointer"
                  aria-label="Remove instruction"
                >
                  <X className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <hr className="border-emerald-100" />

      {/* Slots */}
      <ScheduleBuilder
        schedule={schedule}
        onChange={setSchedule}
        label="Available Slots"
        description="Choose dates and time slots when patients can book this service."
      />

      {/* Feedback */}
      {submitError && (
        <div className="flex items-start gap-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-4 py-3 text-sm">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}
      {submitSuccess && (
        <div className="flex items-start gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl px-4 py-3 text-sm">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{submitSuccess}</span>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-3 pt-2 border-t border-emerald-100">
        <Link
          to="/admin/list-services"
          className="w-full sm:w-auto text-center px-6 py-2.5 rounded-full border border-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-50 transition"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={submitting}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-2.5 rounded-full bg-linear-to-r from-emerald-500 to-teal-600 text-white text-sm font-semibold shadow-sm hover:shadow-md hover:from-emerald-600 hover:to-teal-700 transition disabled:opacity-60 cursor-pointer"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          {submitting ? (isEdit ? "Saving..." : "Adding...") : (isEdit ? "Save Changes" : "Add Service")}
        </button>
      </div>
    </form>
  )
}

const Field = ({ label, hint, error, children }) => (
  <div>
    <label className="text-sm font-semibold text-gray-700 mb-1 block">{label}</label>
    {children}
    {error ? (
      <p className="text-xs text-rose-600 font-medium mt-1">{error}</p>
    ) : hint ? (
      <p className="text-xs text-gray-400 mt-1">{hint}</p>
    ) : null}
  </div>
)

export default ServiceForm
