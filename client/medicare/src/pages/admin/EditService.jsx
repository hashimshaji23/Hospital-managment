import React, { useEffect, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { ArrowLeft, Loader2, PencilLine } from 'lucide-react'
import { api } from '../../utils/api'
import ServiceForm from '../../components/admin/ServiceForm'

const EditService = () => {
  const { id } = useParams()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [service, setService] = useState(null)
  const [loadError, setLoadError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError("")
    api.get(`/services/${id}`)
      .then((res) => {
        if (active) setService(res.data || null)
      })
      .catch((err) => {
        if (active) setLoadError(err.message || "Could not load service.")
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
      await api.put(`/services/${id}`, formData, { isForm: true })
      setSuccess("Service updated successfully. Redirecting to services list...")
      setTimeout(() => navigate("/admin/list-services"), 800)
    } catch (err) {
      setError(err.message || "Could not update service.")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-emerald-700">
        <Loader2 className="w-8 h-8 animate-spin" />
        <p className="text-sm font-medium">Loading service details...</p>
      </div>
    )
  }

  if (!service) {
    return (
      <div className="max-w-lg mx-auto text-center py-16 bg-white rounded-3xl border border-emerald-100 shadow-sm px-6">
        <p className="text-rose-600 font-medium mb-4">{loadError || "Service not found."}</p>
        <Link
          to="/admin/list-services"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Services
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto">
      <Link
        to="/admin/list-services"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 mb-4 hover:underline"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Services
      </Link>

      <div className="flex items-center gap-3 mb-6">
        <div className="p-2.5 rounded-2xl bg-emerald-100 text-emerald-700">
          <PencilLine className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-emerald-950">Edit Service</h1>
          <p className="text-sm text-emerald-700/70">Update pricing, patient instructions, and available slots for {service.name}</p>
        </div>
      </div>

      <ServiceForm
        mode="edit"
        initialData={service}
        onSubmit={handleSubmit}
        submitting={submitting}
        submitError={error}
        submitSuccess={success}
      />
    </div>
  )
}

export default EditService
