import React, { useEffect, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { ArrowLeft, Loader2, PencilLine } from 'lucide-react'
import { api } from '../../utils/api'
import DoctorForm from '../../components/admin/DoctorForm'

const EditDoctor = () => {
  const { id } = useParams()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [doctor, setDoctor] = useState(null)
  const [loadError, setLoadError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError("")
    api.get(`/doctors/${id}`)
      .then((res) => {
        if (active) setDoctor(res.data || null)
      })
      .catch((err) => {
        if (active) setLoadError(err.message || "Could not load doctor.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [id])

  const handleSubmit = async (formData) => {
    setError("")
    setSuccess("")
    setSubmitting(true)
    try {
      await api.put(`/doctors/${id}`, formData, { isForm: true })
      setSuccess("Doctor updated successfully. Redirecting to doctors list...")
      setTimeout(() => navigate("/admin/list-doctors"), 800)
    } catch (err) {
      setError(err.message || "Could not update doctor.")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-emerald-700">
        <Loader2 className="w-8 h-8 animate-spin" />
        <p className="text-sm font-medium">Loading doctor details...</p>
      </div>
    )
  }

  if (!doctor) {
    return (
      <div className="max-w-lg mx-auto text-center py-16 bg-white rounded-3xl border border-emerald-100 shadow-sm px-6">
        <p className="text-rose-600 font-medium mb-4">{loadError || "Doctor not found."}</p>
        <Link
          to="/admin/list-doctors"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Doctors
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto">
      <Link
        to="/admin/list-doctors"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 mb-4 hover:underline"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Doctors
      </Link>

      <div className="flex items-center gap-3 mb-6">
        <div className="p-2.5 rounded-2xl bg-emerald-100 text-emerald-700">
          <PencilLine className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-emerald-950">Edit Doctor</h1>
          <p className="text-sm text-emerald-700/70">Update profile details, password, and availability schedule for {doctor.name}</p>
        </div>
      </div>

      <DoctorForm
        mode="edit"
        initialData={doctor}
        onSubmit={handleSubmit}
        submitting={submitting}
        submitError={error}
        submitSuccess={success}
      />
    </div>
  )
}

export default EditDoctor
