import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye, EyeOff, Loader2, CheckCircle2, AlertCircle } from 'lucide-react'
import { api } from '../../utils/api'
import ImageUploadField from './ImageUploadField'
import ScheduleBuilder, { normalizeTimeLabel } from './ScheduleBuilder'

const SPECIALIZATION_SUGGESTIONS = [
  "Cardiologist",
  "Dermatologist",
  "ENT Specialist",
  "Gastroenterologist",
  "General Physician",
  "Gynecologist",
  "Neurologist",
  "Ophthalmologist",
  "Orthopedic",
  "Pediatrician",
  "Psychiatrist",
  "Pulmonologist",
]

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const normalizeInitialSchedule = (raw) => {
  const out = {}
  if (!raw || typeof raw !== "object") return out
  Object.entries(raw).forEach(([date, times]) => {
    if (!Array.isArray(times) || !times.length) return
    const uniq = Array.from(new Set(times.map(normalizeTimeLabel)))
    out[date] = uniq
  })
  return out
}

const DoctorForm = ({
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
    email: initialData?.email || "",
    password: "",
    specialization: initialData?.specialization || "",
    department: initialData?.department?._id || initialData?.department || "",
    experience: initialData?.experience || "",
    qualifications: initialData?.qualifications || "",
    location: initialData?.location || "",
    about: initialData?.about || "",
    fee: initialData?.fee !== undefined && initialData?.fee !== null ? String(initialData.fee) : "",
    availability: initialData?.availability || "Available",
    rating: initialData?.rating !== undefined && initialData?.rating !== null ? String(initialData.rating) : "",
    patients: initialData?.patients || "",
  })
  const [image, setImage] = useState(null)
  const [schedule, setSchedule] = useState(() => normalizeInitialSchedule(initialData?.schedule))
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [departments, setDepartments] = useState([])

  useEffect(() => {
    let active = true
    api.get("/departments")
      .then((res) => { if (active) setDepartments(res.data || res.departments || []) })
      .catch(() => { /* ignore if departments cannot be loaded */ })
    return () => { active = false }
  }, [])

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: "" }))
    }
  }

  const validate = () => {
    const errs = {}
    if (!form.name.trim()) errs.name = "Doctor's full name is required."
    if (!form.email.trim()) {
      errs.email = "Email address is required."
    } else if (!emailRegex.test(form.email.trim())) {
      errs.email = "Enter a valid email address."
    }

    if (!isEdit) {
      if (!form.password) errs.password = "Password is required."
      else if (form.password.length < 6) errs.password = "Password must be at least 6 characters."
    } else if (form.password && form.password.length < 6) {
      errs.password = "New password must be at least 6 characters."
    }

    if (form.fee !== "") {
      const n = Number(form.fee)
      if (!Number.isFinite(n) || n < 0) errs.fee = "Fee must be 0 or greater."
    }

    if (form.rating !== "") {
      const r = Number(form.rating)
      if (!Number.isFinite(r) || r < 0 || r > 5) errs.rating = "Rating must be between 0 and 5."
    }

    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleFormSubmit = (e) => {
    e.preventDefault()
    if (!validate()) return

    const fd = new FormData()
    fd.append("name", form.name.trim())
    fd.append("email", form.email.trim().toLowerCase())
    if (form.password) fd.append("password", form.password)
    fd.append("specialization", form.specialization.trim())
    fd.append("department", form.department || "")
    fd.append("experience", form.experience.trim())
    fd.append("qualifications", form.qualifications.trim())
    fd.append("location", form.location.trim())
    fd.append("about", form.about.trim())
    fd.append("fee", form.fee === "" ? "0" : String(Number(form.fee)))
    fd.append("availability", form.availability)
    if (form.rating !== "") fd.append("rating", String(Number(form.rating)))
    if (form.patients.trim() !== "") fd.append("patients", form.patients.trim())
    fd.append("schedule", JSON.stringify(schedule))
    if (image) fd.append("image", image)

    onSubmit(fd)
  }

  return (
    <form
      onSubmit={handleFormSubmit}
      noValidate
      className="bg-white rounded-3xl border border-emerald-100 shadow-sm p-6 sm:p-8 space-y-8"
    >
      {/* Photo */}
      <ImageUploadField
        label="Profile Photo"
        initialPreview={initialData?.imageUrl || null}
        shape="circle"
        onChange={setImage}
      />

      <hr className="border-emerald-100" />

      {/* Account & Basic Info */}
      <section className="space-y-4">
        <h2 className="text-base font-bold text-emerald-950">Account & Basic Information</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Full Name *" error={fieldErrors.name}>
            <input
              className={`input ${fieldErrors.name ? "input-error" : ""}`}
              placeholder="Dr. Aisha Nair"
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
            />
          </Field>

          <Field label="Email Address *" error={fieldErrors.email}>
            <input
              type="email"
              className={`input ${fieldErrors.email ? "input-error" : ""}`}
              placeholder="doctor@medicare.com"
              value={form.email}
              onChange={(e) => updateField("email", e.target.value)}
            />
          </Field>

          <Field
            label={isEdit ? "New Password (optional)" : "Password *"}
            hint={isEdit ? "Leave blank to keep the current password." : "Minimum 6 characters."}
            error={fieldErrors.password}
          >
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                className={`input pr-10 ${fieldErrors.password ? "input-error" : ""}`}
                placeholder={isEdit ? "Leave blank to keep current" : "••••••••"}
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => updateField("password", e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-emerald-600 cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </Field>

          <Field label="Availability">
            <select
              className="input"
              value={form.availability}
              onChange={(e) => updateField("availability", e.target.value)}
            >
              <option value="Available">Available</option>
              <option value="Unavailable">Unavailable</option>
            </select>
          </Field>
        </div>
      </section>

      <hr className="border-emerald-100" />

      {/* Professional Details */}
      <section className="space-y-4">
        <h2 className="text-base font-bold text-emerald-950">Professional Details</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Department" hint="Assign this doctor to a hospital department.">
            <select
              className="input"
              value={form.department}
              onChange={(e) => updateField("department", e.target.value)}
            >
              <option value="">No department assigned</option>
              {departments.map((dept) => (
                <option key={dept._id} value={dept._id}>
                  {dept.name} ({dept.code})
                </option>
              ))}
            </select>
          </Field>

          <Field label="Specialization">
            <input
              className="input"
              list="doctor-specializations"
              placeholder="e.g. Cardiologist"
              value={form.specialization}
              onChange={(e) => updateField("specialization", e.target.value)}
            />
            <datalist id="doctor-specializations">
              {SPECIALIZATION_SUGGESTIONS.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </Field>

          <Field label="Qualifications">
            <input
              className="input"
              placeholder="e.g. MBBS, MD (Cardiology)"
              value={form.qualifications}
              onChange={(e) => updateField("qualifications", e.target.value)}
            />
          </Field>

          <Field label="Experience">
            <input
              className="input"
              placeholder="e.g. 8 years"
              value={form.experience}
              onChange={(e) => updateField("experience", e.target.value)}
            />
          </Field>

          <Field label="Location / Branch">
            <input
              className="input"
              placeholder="e.g. Kochi Main Branch"
              value={form.location}
              onChange={(e) => updateField("location", e.target.value)}
            />
          </Field>

          <Field label="Consultation Fee (₹)" error={fieldErrors.fee}>
            <input
              type="number"
              min="0"
              step="1"
              className={`input ${fieldErrors.fee ? "input-error" : ""}`}
              placeholder="e.g. 500"
              value={form.fee}
              onChange={(e) => updateField("fee", e.target.value)}
            />
          </Field>

          <Field label="Rating (0–5)" error={fieldErrors.rating}>
            <input
              type="number"
              min="0"
              max="5"
              step="0.1"
              className={`input ${fieldErrors.rating ? "input-error" : ""}`}
              placeholder="e.g. 4.8"
              value={form.rating}
              onChange={(e) => updateField("rating", e.target.value)}
            />
          </Field>

          <Field label="Patients Treated (display label)">
            <input
              className="input"
              placeholder="e.g. 1.2k+"
              value={form.patients}
              onChange={(e) => updateField("patients", e.target.value)}
            />
          </Field>
        </div>

        <Field label="About" hint="Shown on the doctor's public profile page.">
          <textarea
            rows={4}
            className="input resize-y"
            placeholder="Share the doctor's expertise, focus areas, and patient care approach..."
            value={form.about}
            onChange={(e) => updateField("about", e.target.value)}
          />
        </Field>
      </section>

      <hr className="border-emerald-100" />

      {/* Schedule */}
      <ScheduleBuilder
        schedule={schedule}
        onChange={setSchedule}
        label="Availability Schedule"
        description="Pick a date and add consultation time slots. Patients can only book listed slots."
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
          to="/admin/list-doctors"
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
          {submitting ? (isEdit ? "Saving..." : "Adding...") : (isEdit ? "Save Changes" : "Add Doctor")}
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

export default DoctorForm
