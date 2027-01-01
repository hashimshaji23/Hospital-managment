import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Building2, Search, X, Users, ArrowRight, Stethoscope } from 'lucide-react'
import { api } from '../utils/api'

const Departments = () => {
  const [departments, setDepartments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [query, setQuery] = useState("")

  const loadDepartments = async (q = "") => {
    setLoading(true)
    setError("")
    try {
      const params = new URLSearchParams({ active: "true" })
      if (q.trim()) params.set("q", q.trim())
      const res = await api.get(`/departments?${params}`)
      setDepartments(res.data || res.departments || [])
    } catch (err) {
      setError(err.message || "Could not load departments.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const t = setTimeout(() => loadDepartments(query), query ? 300 : 0)
    return () => clearTimeout(t)
  }, [query])

  return (
    <div className="min-h-screen bg-linear-to-br from-emerald-50/60 via-teal-50/20 to-white py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold uppercase tracking-wider mb-3">
            <Building2 className="w-3.5 h-3.5" /> Medical Departments
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-emerald-950 tracking-tight">
            Specialized Care Departments
          </h1>
          <p className="text-emerald-800/75 mt-3 text-sm sm:text-base">
            Explore our hospital departments and connect directly with experienced specialists.
          </p>
        </div>

        {/* Search */}
        <div className="max-w-lg mx-auto mb-10">
          <div className="relative">
            <Search className="w-5 h-5 text-emerald-500 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search departments (e.g. Cardiology, CARD)..."
              className="w-full pl-12 pr-10 py-3.5 rounded-full bg-white border border-emerald-200 shadow-sm text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 transition"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-emerald-700 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="max-w-md mx-auto text-center bg-rose-50 border border-rose-200 rounded-2xl p-6 mb-8">
            <p className="text-rose-700 text-sm mb-3">{error}</p>
            <button
              onClick={() => loadDepartments(query)}
              className="px-5 py-2 rounded-full bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-white rounded-3xl border border-emerald-100 p-6 animate-pulse">
                <div className="w-full h-40 rounded-2xl bg-emerald-50 mb-4" />
                <div className="h-5 w-2/3 bg-emerald-50 rounded mb-2" />
                <div className="h-4 w-full bg-gray-100 rounded mb-1" />
                <div className="h-4 w-4/5 bg-gray-100 rounded mb-4" />
                <div className="h-10 w-full bg-emerald-50 rounded-full" />
              </div>
            ))}
          </div>
        ) : departments.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-3xl border border-emerald-100 max-w-lg mx-auto px-6">
            <Building2 className="w-12 h-12 text-emerald-200 mx-auto mb-3" />
            <p className="text-gray-600 font-medium">
              {query ? "No departments match your search." : "No departments available right now."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {departments.map((dept) => (
              <div
                key={dept._id}
                className="group bg-white rounded-3xl border border-emerald-100 shadow-sm hover:shadow-lg hover:border-emerald-200 transition-all overflow-hidden flex flex-col"
              >
                <div className="relative h-44 bg-linear-to-br from-emerald-100/70 to-teal-50 flex items-center justify-center overflow-hidden">
                  {dept.imageUrl ? (
                    <img
                      src={dept.imageUrl}
                      alt={dept.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <Building2 className="w-16 h-16 text-emerald-400/80" />
                  )}
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-xs text-[11px] font-bold text-emerald-900 border border-emerald-200 shadow-xs">
                    {dept.code}
                  </span>
                </div>

                <div className="p-6 flex-1 flex flex-col">
                  <h2 className="text-xl font-extrabold text-emerald-950 mb-2">{dept.name}</h2>
                  <p className="text-sm text-gray-600 line-clamp-3 mb-4 flex-1">
                    {dept.description || "Comprehensive diagnosis, treatment, and specialized patient care."}
                  </p>

                  <div className="space-y-2 mb-5 text-xs text-gray-600">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-emerald-600" />
                      <span>
                        <strong className="text-emerald-950">{dept.doctorCount ?? 0}</strong>{" "}
                        {dept.doctorCount === 1 ? "Doctor" : "Doctors"}
                        {typeof dept.availableDoctorCount === "number" && dept.doctorCount > 0 && (
                          <span className="text-emerald-700"> ({dept.availableDoctorCount} available)</span>
                        )}
                      </span>
                    </div>
                    {dept.headDoctor?.name && (
                      <div className="flex items-center gap-2">
                        <Stethoscope className="w-4 h-4 text-emerald-600" />
                        <span>Head: <strong className="text-gray-800">{dept.headDoctor.name}</strong></span>
                      </div>
                    )}
                  </div>

                  <Link
                    to={`/departments/${dept._id}`}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-linear-to-r from-emerald-500 to-teal-600 text-white text-sm font-semibold hover:from-emerald-600 hover:to-teal-700 transition shadow-xs"
                  >
                    View Department <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default Departments
