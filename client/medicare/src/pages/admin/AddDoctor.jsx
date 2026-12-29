import React, { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, UserPlus } from 'lucide-react'
import { api } from '../../utils/api'
import DoctorForm from '../../components/admin/DoctorForm'

const AddDoctor = () => {
  const navigate = useNavigate()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const handleSubmit = async (formData) => {
    setError("")
    setSuccess("")
    setSubmitting(true)
    try {
      await api.post("/doctors", formData, { isForm: true })
      setSuccess("Doctor added successfully. Redirecting to doctors list...")
      setTimeout(() => navigate("/admin/list-doctors"), 800)
    } catch (err) {
      setError(err.message || "Could not add doctor.")
    } finally {
      setSubmitting(false)
    }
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
          <UserPlus className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-emerald-950">Add Doctor</h1>
          <p className="text-sm text-emerald-700/70">Create a doctor profile, login credentials, and consultation slots</p>
        </div>
      </div>

      <DoctorForm
        mode="add"
        onSubmit={handleSubmit}
        submitting={submitting}
        submitError={error}
        submitSuccess={success}
      />
    </div>
  )
}

export default AddDoctor
