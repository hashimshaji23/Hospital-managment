import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Building2,
  Calendar,
  Clock,
  Loader2,
  Stethoscope,
  Users,
  Wallet,
} from 'lucide-react'
import { api } from '../utils/api'

const DepartmentDetail = () => {
  const { id } = useParams()
  const [department, setDepartment] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    setLoading(true)
    setError("")
    api.get(`/departments/${id}`)
      .then((res) => { if (active) setDepartment(res.data || null) })
      .catch((err) => { if (active) setError(err.message || "Department not found.") })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id])

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3 text-emerald-700">
        <Loader2 className="w-8 h-8 animate-spin" />
        <p className="text-sm font-medium">Loading department...</p>
      </div>
    )
  }

  if (error || !department) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4">
        <div className="bg-white rounded-3xl border border-emerald-100 shadow-sm p-8 text-center max-w-md w-full">
          <p className="text-rose-600 font-medium mb-4">{error || "Department not found."}</p>
          <Link
            to="/departments"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Departments
          </Link>
        </div>
      </div>
    )
  }

  const doctors = department.doctors || []

  return (
    <div className="min-h-screen bg-linear-to-br from-emerald-50/50 via-teal-50/20 to-white py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        <Link
          to="/departments"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" /> All Departments
        </Link>

        {/* Department Banner Card */}
        <div className="bg-white rounded-3xl border border-emerald-100 shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-[360px_1fr]">
          <div className="h-56 lg:h-full bg-linear-to-br from-emerald-100 to-teal-50 flex items-center justify-center overflow-hidden">
            {department.imageUrl ? (
              <img src={department.imageUrl} alt={department.name} className="w-full h-full object-cover" />
            ) : (
              <Building2 className="w-20 h-20 text-emerald-400" />
            )}
          </div>

          <div className="p-6 sm:p-8 flex flex-col justify-center">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold uppercase tracking-wider">
                {department.code}
              </span>
              <span
                className={`px-3 py-1 rounded-full text-xs font-semibold ${
                  department.isActive !== false
                    ? "bg-teal-50 text-teal-700 border border-teal-200"
                    : "bg-gray-100 text-gray-600 border border-gray-200"
                }`}
              >
                {department.isActive !== false ? "Active" : "Inactive"}
              </span>
            </div>

            <h1 className="text-3xl font-extrabold text-emerald-950 mb-3">{department.name}</h1>
            <p className="text-gray-600 text-sm sm:text-base leading-relaxed mb-6">
              {department.description || "Specialized diagnosis, treatment, and comprehensive patient care."}
            </p>

            <div className="flex flex-wrap gap-4 text-sm">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-emerald-50 border border-emerald-100">
                <Users className="w-4 h-4 text-emerald-600" />
                <span className="text-emerald-950 font-semibold">
                  {doctors.length} {doctors.length === 1 ? "Doctor" : "Doctors"}
                </span>
              </div>
              {department.headDoctor?.name && (
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-emerald-50 border border-emerald-100">
                  <Stethoscope className="w-4 h-4 text-emerald-600" />
                  <span className="text-emerald-950 font-semibold">
                    Head: {department.headDoctor.name}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Doctors in Department */}
        <section>
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-2xl font-extrabold text-emerald-950">Doctors in {department.name}</h2>
            <Link
              to={`/doctors?department=${department._id}`}
              className="text-sm font-semibold text-emerald-700 hover:underline"
            >
              Open in Doctors directory
            </Link>
          </div>

          {doctors.length === 0 ? (
            <div className="bg-white rounded-3xl border border-emerald-100 p-10 text-center">
              <Users className="w-10 h-10 text-emerald-200 mx-auto mb-2" />
              <p className="text-gray-500 text-sm">
                No doctors are assigned to this department yet.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {doctors.map((doc) => {
                const available = doc.availability !== "Unavailable"
                return (
                  <div
                    key={doc._id}
                    className="bg-white rounded-3xl border border-emerald-100 shadow-sm hover:shadow-md transition p-5 flex flex-col items-center text-center"
                  >
                    <div className="w-24 h-24 rounded-full bg-emerald-50 border-4 border-emerald-100 overflow-hidden flex items-center justify-center mb-3">
                      {doc.imageUrl ? (
                        <img src={doc.imageUrl} alt={doc.name} className="w-full h-full object-cover" />
                      ) : (
                        <Users className="w-10 h-10 text-emerald-300" />
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-emerald-950">{doc.name}</h3>
                    <p className="text-sm text-emerald-700 mb-2">{doc.specialization}</p>
                    <div className="flex items-center gap-3 text-xs text-gray-500 mb-4">
                      {doc.experience && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-emerald-600" /> {doc.experience}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Wallet className="w-3.5 h-3.5 text-emerald-600" /> ₹{doc.fee ?? 0}
                      </span>
                    </div>

                    {available ? (
                      <Link
                        to={`/doctors/${doc._id}`}
                        className="mt-auto w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition"
                      >
                        <Calendar className="w-4 h-4" /> Book Appointment
                      </Link>
                    ) : (
                      <span className="mt-auto w-full inline-flex items-center justify-center px-4 py-2.5 rounded-full bg-gray-100 text-gray-500 text-sm font-semibold">
                        Not Available
                      </span>
                    )}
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

export default DepartmentDetail
