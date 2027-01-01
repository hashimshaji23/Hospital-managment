import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from '../../utils/api'
import ConfirmModal from '../../components/admin/ConfirmModal'
import ImageUploadField from '../../components/admin/ImageUploadField'
import StatCard from '../../components/admin/StatCard'
import {
  Building2,
  Plus,
  Search,
  Pencil,
  Trash2,
  ToggleLeft,
  ToggleRight,
  Users,
  CheckCircle2,
  AlertCircle,
  X,
  RefreshCw,
  Loader2,
  Stethoscope,
} from 'lucide-react'

const EMPTY_FORM = {
  name: "",
  code: "",
  description: "",
  headDoctor: "",
  isActive: true,
}

const Departments = () => {
  const [departments, setDepartments] = useState([])
  const [doctors, setDoctors] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [query, setQuery] = useState("")

  // Modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [image, setImage] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState("")

  // Delete state
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const [deptRes, docRes] = await Promise.all([
        api.get("/departments"),
        api.get("/doctors?limit=500").catch(() => ({ data: [] })),
      ])
      setDepartments(deptRes.data || deptRes.departments || [])
      setDoctors(docRes.data || docRes.doctors || [])
    } catch (err) {
      setError(err.message || "Could not load departments.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadData() }, [loadData])

  const showSuccess = (msg) => {
    setSuccess(msg)
    setTimeout(() => setSuccess(""), 3000)
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return departments
    return departments.filter(
      (d) =>
        (d.name || "").toLowerCase().includes(q) ||
        (d.code || "").toLowerCase().includes(q) ||
        (d.description || "").toLowerCase().includes(q)
    )
  }, [departments, query])

  const stats = useMemo(() => {
    const total = departments.length
    const active = departments.filter((d) => d.isActive !== false).length
    const inactive = total - active
    const assignedDoctors = departments.reduce((sum, d) => sum + (d.doctorCount || 0), 0)
    return { total, active, inactive, assignedDoctors }
  }, [departments])

  const openAddModal = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setImage(null)
    setFieldErrors({})
    setFormError("")
    setModalOpen(true)
  }

  const openEditModal = (dept) => {
    setEditing(dept)
    setForm({
      name: dept.name || "",
      code: dept.code || "",
      description: dept.description || "",
      headDoctor: dept.headDoctor?._id || dept.headDoctor || "",
      isActive: dept.isActive !== false,
    })
    setImage(null)
    setFieldErrors({})
    setFormError("")
    setModalOpen(true)
  }

  const closeModal = () => {
    if (saving) return
    setModalOpen(false)
    setEditing(null)
    setForm(EMPTY_FORM)
    setImage(null)
    setFieldErrors({})
    setFormError("")
  }

  const validateForm = () => {
    const errs = {}
    const name = form.name.trim()
    const code = form.code.trim().toUpperCase()
    if (!name) errs.name = "Department name is required."
    else if (name.length < 2 || name.length > 80) errs.name = "Name must be 2–80 characters."

    if (!code) errs.code = "Department code is required."
    else if (!/^[A-Z0-9-]{2,15}$/.test(code)) {
      errs.code = "Code must be 2–15 letters, numbers, or hyphens (e.g. CARD)."
    }

    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setFormError("")
    if (!validateForm()) return

    setSaving(true)
    try {
      const fd = new FormData()
      fd.append("name", form.name.trim())
      fd.append("code", form.code.trim().toUpperCase())
      fd.append("description", form.description.trim())
      fd.append("headDoctor", form.headDoctor || "")
      fd.append("isActive", String(form.isActive))
      if (image) fd.append("image", image)

      if (editing) {
        await api.put(`/departments/${editing._id}`, fd, { isForm: true })
        showSuccess(`Department "${form.name.trim()}" updated.`)
      } else {
        await api.post("/departments", fd, { isForm: true })
        showSuccess(`Department "${form.name.trim()}" added.`)
      }
      setModalOpen(false)
      setEditing(null)
      await loadData()
    } catch (err) {
      setFormError(err.message || "Could not save department.")
    } finally {
      setSaving(false)
    }
  }

  const handleToggleStatus = async (dept) => {
    setError("")
    try {
      await api.post(`/departments/${dept._id}/toggle-status`, {})
      showSuccess(`${dept.name} marked as ${dept.isActive ? "Inactive" : "Active"}.`)
      await loadData()
    } catch (err) {
      setError(err.message || "Could not toggle department status.")
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    setError("")
    try {
      await api.del(`/departments/${deleteTarget._id}`)
      showSuccess(`Department "${deleteTarget.name}" deleted.`)
      setDeleteTarget(null)
      await loadData()
    } catch (err) {
      setError(err.message || "Could not delete department.")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-emerald-950">Departments</h1>
          <p className="text-sm text-emerald-700/70">Organize doctors and specialties into hospital departments</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search departments..."
              className="w-full pl-9 pr-3 py-2 rounded-full border border-emerald-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300"
            />
          </div>
          <button
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-emerald-200 bg-white text-emerald-700 text-sm font-medium hover:bg-emerald-50 transition cursor-pointer disabled:opacity-60"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Department
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard icon={Building2} label="Total Departments" value={loading ? "—" : stats.total} accent="emerald" />
        <StatCard icon={CheckCircle2} label="Active Departments" value={loading ? "—" : stats.active} accent="blue" />
        <StatCard icon={AlertCircle} label="Inactive" value={loading ? "—" : stats.inactive} accent="amber" />
        <StatCard icon={Stethoscope} label="Assigned Doctors" value={loading ? "—" : stats.assignedDoctors} accent="rose" />
      </div>

      {error && (
        <div className="mb-4 flex items-start gap-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-4 py-3 text-sm">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="mb-4 flex items-start gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl px-4 py-3 text-sm">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-2xl border border-emerald-100 shadow-sm overflow-hidden">
        {loading ? (
          <p className="text-center text-emerald-600 py-10">Loading departments...</p>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 px-4">
            <Building2 className="w-10 h-10 text-emerald-200 mx-auto mb-2" />
            <p className="text-gray-500 text-sm mb-4">
              {query ? "No departments match your search." : "No departments yet. Create your first department!"}
            </p>
            {!query && (
              <button
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add Department
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-emerald-100 bg-emerald-50/50">
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Head Doctor</th>
                  <th className="py-3 px-4">Doctors</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((d) => (
                  <tr key={d._id} className="border-b border-emerald-50 hover:bg-emerald-50/30">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 overflow-hidden flex items-center justify-center shrink-0">
                          {d.imageUrl ? (
                            <img src={d.imageUrl} alt={d.name} className="w-full h-full object-cover" />
                          ) : (
                            <Building2 className="w-5 h-5 text-emerald-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-gray-900">{d.name}</p>
                          {d.description && (
                            <p className="text-xs text-gray-500 truncate max-w-[260px]">{d.description}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        {d.code}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-gray-600">
                      {d.headDoctor?.name || "—"}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 text-gray-700 font-medium">
                        <Users className="w-3.5 h-3.5 text-emerald-600" />
                        {d.doctorCount ?? 0}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => handleToggleStatus(d)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                          d.isActive !== false
                            ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                            : "bg-gray-100 text-gray-600 border-gray-200"
                        }`}
                      >
                        {d.isActive !== false ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                        {d.isActive !== false ? "Active" : "Inactive"}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => openEditModal(d)}
                          className="p-2 rounded-full hover:bg-emerald-50 text-emerald-600 transition cursor-pointer"
                          title="Edit Department"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(d)}
                          className="p-2 rounded-full hover:bg-rose-50 text-rose-500 transition cursor-pointer"
                          title="Delete Department"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/40 px-4 py-6 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full p-6 sm:p-7 border border-emerald-100 my-auto">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-100 text-emerald-700">
                  <Building2 className="w-5 h-5" />
                </div>
                <h2 className="text-xl font-extrabold text-emerald-950">
                  {editing ? "Edit Department" : "Add Department"}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="p-2 rounded-full hover:bg-gray-100 text-gray-500 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} noValidate className="space-y-4">
              <ImageUploadField
                label="Department Image (optional)"
                initialPreview={editing?.imageUrl || null}
                shape="rounded"
                onChange={setImage}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-semibold text-gray-700 mb-1 block">Name *</label>
                  <input
                    className={`input ${fieldErrors.name ? "input-error" : ""}`}
                    placeholder="e.g. Cardiology"
                    value={form.name}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, name: e.target.value }))
                      if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: "" }))
                    }}
                  />
                  {fieldErrors.name && <p className="text-xs text-rose-600 mt-1">{fieldErrors.name}</p>}
                </div>

                <div>
                  <label className="text-sm font-semibold text-gray-700 mb-1 block">Code *</label>
                  <input
                    className={`input uppercase ${fieldErrors.code ? "input-error" : ""}`}
                    placeholder="e.g. CARD"
                    maxLength={15}
                    value={form.code}
                    onChange={(e) => {
                      const v = e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "")
                      setForm((prev) => ({ ...prev, code: v }))
                      if (fieldErrors.code) setFieldErrors((prev) => ({ ...prev, code: "" }))
                    }}
                  />
                  {fieldErrors.code && <p className="text-xs text-rose-600 mt-1">{fieldErrors.code}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-semibold text-gray-700 mb-1 block">Head Doctor (optional)</label>
                  <select
                    className="input"
                    value={form.headDoctor}
                    onChange={(e) => setForm((prev) => ({ ...prev, headDoctor: e.target.value }))}
                  >
                    <option value="">None assigned</option>
                    {doctors.map((doc) => (
                      <option key={doc._id || doc.id} value={doc._id || doc.id}>
                        {doc.name}{doc.specialization ? ` (${doc.specialization})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-sm font-semibold text-gray-700 mb-1 block">Status</label>
                  <select
                    className="input"
                    value={form.isActive ? "true" : "false"}
                    onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.value === "true" }))}
                  >
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-sm font-semibold text-gray-700 mb-1 block">Description</label>
                <textarea
                  rows={3}
                  className="input resize-y"
                  placeholder="Describe the specialties, treatments, and facilities in this department..."
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                />
              </div>

              {formError && (
                <div className="flex items-start gap-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-3.5 py-2.5 text-sm">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="px-5 py-2.5 rounded-full border border-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-linear-to-r from-emerald-500 to-teal-600 text-white text-sm font-semibold hover:shadow-md transition disabled:opacity-60 cursor-pointer"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {saving ? "Saving..." : editing ? "Save Changes" : "Add Department"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={!!deleteTarget}
        title="Delete department?"
        message={`This will permanently remove "${deleteTarget?.name}". Any assigned doctors will be unassigned but not deleted.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleting}
      />
    </div>
  )
}

export default Departments
