import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Pill,
  Plus,
  Search,
  Pencil,
  Trash2,
  ToggleLeft,
  ToggleRight,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  X,
  Loader2,
  Package,
  ShoppingBag,
  FileText,
} from 'lucide-react'
import { api } from '../../utils/api'
import { currency } from '../../utils/format'
import ConfirmModal from '../../components/admin/ConfirmModal'
import ImageUploadField from '../../components/admin/ImageUploadField'
import StatCard from '../../components/admin/StatCard'

const CATEGORIES = [
  "Tablets",
  "Capsules",
  "Syrups",
  "Injections",
  "Vitamins",
  "Skin Care",
  "First Aid",
  "Equipment",
  "Other",
]

const EMPTY_FORM = {
  name: "",
  category: "Tablets",
  manufacturer: "",
  unit: "Strip of 10",
  price: "",
  stock: "",
  expiryDate: "",
  description: "",
  requiresPrescription: false,
  isActive: true,
}

const AdminPharmacy = () => {
  const [medicines, setMedicines] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [query, setQuery] = useState("")
  const [catFilter, setCatFilter] = useState("All")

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
      const [medRes, statsRes] = await Promise.all([
        api.get("/pharmacy/medicines"),
        api.get("/pharmacy/stats").catch(() => null),
      ])
      setMedicines(medRes.data || medRes.medicines || [])
      if (statsRes?.stats) setStats(statsRes.stats)
    } catch (err) {
      setError(err.message || "Could not load pharmacy inventory.")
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
    return medicines.filter((m) => {
      if (catFilter !== "All" && m.category !== catFilter) return false
      if (!q) return true
      return (
        (m.name || "").toLowerCase().includes(q) ||
        (m.manufacturer || "").toLowerCase().includes(q) ||
        (m.category || "").toLowerCase().includes(q)
      )
    })
  }, [medicines, query, catFilter])

  const openAddModal = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setImage(null)
    setFieldErrors({})
    setFormError("")
    setModalOpen(true)
  }

  const openEditModal = (med) => {
    setEditing(med)
    setForm({
      name: med.name || "",
      category: med.category || "Tablets",
      manufacturer: med.manufacturer || "",
      unit: med.unit || "Strip of 10",
      price: med.price !== undefined ? String(med.price) : "",
      stock: med.stock !== undefined ? String(med.stock) : "",
      expiryDate: med.expiryDate || "",
      description: med.description || "",
      requiresPrescription: !!med.requiresPrescription,
      isActive: med.isActive !== false,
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

  const validate = () => {
    const errs = {}
    if (!form.name.trim() || form.name.trim().length < 2) {
      errs.name = "Medicine name is required (min 2 characters)."
    }
    const priceNum = Number(form.price)
    if (form.price === "" || !Number.isFinite(priceNum) || priceNum < 0) {
      errs.price = "Enter a valid non-negative price."
    }
    const stockNum = Number(form.stock)
    if (form.stock === "" || !Number.isInteger(stockNum) || stockNum < 0) {
      errs.stock = "Enter a valid whole number for stock."
    }
    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setFormError("")
    if (!validate()) return

    setSaving(true)
    try {
      const fd = new FormData()
      fd.append("name", form.name.trim())
      fd.append("category", form.category)
      fd.append("manufacturer", form.manufacturer.trim())
      fd.append("unit", form.unit.trim() || "Strip of 10")
      fd.append("price", String(Number(form.price)))
      fd.append("stock", String(Number(form.stock)))
      fd.append("expiryDate", form.expiryDate)
      fd.append("description", form.description.trim())
      fd.append("requiresPrescription", String(form.requiresPrescription))
      fd.append("isActive", String(form.isActive))
      if (image) fd.append("image", image)

      if (editing) {
        await api.put(`/pharmacy/medicines/${editing._id}`, fd, { isForm: true })
        showSuccess(`Updated "${form.name.trim()}".`)
      } else {
        await api.post("/pharmacy/medicines", fd, { isForm: true })
        showSuccess(`Added "${form.name.trim()}".`)
      }
      setModalOpen(false)
      setEditing(null)
      await loadData()
    } catch (err) {
      setFormError(err.message || "Could not save medicine.")
    } finally {
      setSaving(false)
    }
  }

  const handleToggleStatus = async (med) => {
    setError("")
    try {
      await api.post(`/pharmacy/medicines/${med._id}/toggle-status`, {})
      showSuccess(`${med.name} marked as ${med.isActive ? "Inactive" : "Active"}.`)
      await loadData()
    } catch (err) {
      setError(err.message || "Could not update status.")
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    setError("")
    try {
      await api.del(`/pharmacy/medicines/${deleteTarget._id}`)
      showSuccess(`Deleted "${deleteTarget.name}".`)
      setDeleteTarget(null)
      await loadData()
    } catch (err) {
      setError(err.message || "Could not delete medicine.")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-emerald-950">Pharmacy Inventory</h1>
          <p className="text-sm text-emerald-700/70">Manage medicines, stock levels, pricing, and prescriptions</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/admin/pharmacy-orders"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-emerald-200 bg-white text-emerald-700 text-sm font-semibold hover:bg-emerald-50 transition"
          >
            <ShoppingBag className="w-4 h-4" /> View Orders
            {stats?.pendingOrders > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                {stats.pendingOrders}
              </span>
            )}
          </Link>
          <button
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Medicine
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard icon={Pill} label="Total Medicines" value={loading ? "—" : stats?.totalMedicines ?? medicines.length} accent="emerald" />
        <StatCard icon={Package} label="In Stock" value={loading ? "—" : stats?.inStock ?? 0} accent="blue" />
        <StatCard icon={AlertCircle} label="Low Stock (≤10)" value={loading ? "—" : stats?.lowStock ?? 0} accent="amber" />
        <StatCard icon={ShoppingBag} label="Pending Orders" value={loading ? "—" : stats?.pendingOrders ?? 0} accent="rose" />
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2 mb-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search medicines..."
            className="w-full pl-9 pr-3 py-2 rounded-full border border-emerald-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="px-3 py-2 rounded-full border border-emerald-200 bg-white text-sm"
        >
          <option value="All">All Categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <button
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full border border-emerald-200 bg-white text-emerald-700 text-sm hover:bg-emerald-50 cursor-pointer"
          title="Refresh"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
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
          <p className="text-center text-emerald-600 py-10">Loading inventory...</p>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12">
            <Pill className="w-10 h-10 text-emerald-200 mx-auto mb-2" />
            <p className="text-gray-500 text-sm">No medicines found.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-emerald-100 bg-emerald-50/50">
                  <th className="py-3 px-4">Medicine</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Price</th>
                  <th className="py-3 px-4">Stock</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((m) => (
                  <tr key={m._id} className="border-b border-emerald-50 hover:bg-emerald-50/30">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center overflow-hidden shrink-0">
                          {m.imageUrl ? (
                            <img src={m.imageUrl} alt={m.name} className="w-full h-full object-cover" />
                          ) : (
                            <Pill className="w-5 h-5 text-emerald-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="font-semibold text-gray-900">{m.name}</p>
                            {m.requiresPrescription && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                                <FileText className="w-2.5 h-2.5" /> Rx
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-500">
                            {m.unit}{m.manufacturer ? ` · ${m.manufacturer}` : ""}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-gray-600">{m.category}</td>
                    <td className="py-3 px-4 font-medium text-gray-800">{currency(m.price)}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          m.stock <= 0
                            ? "bg-rose-100 text-rose-700"
                            : m.stock <= 10
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {m.stock}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => handleToggleStatus(m)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                          m.isActive !== false
                            ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                            : "bg-gray-100 text-gray-600 border-gray-200"
                        }`}
                      >
                        {m.isActive !== false ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                        {m.isActive !== false ? "Active" : "Inactive"}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => openEditModal(m)}
                          className="p-2 rounded-full hover:bg-emerald-50 text-emerald-600 cursor-pointer"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(m)}
                          className="p-2 rounded-full hover:bg-rose-50 text-rose-500 cursor-pointer"
                          title="Delete"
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
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full p-6 sm:p-7 border border-emerald-100 my-auto">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-100 text-emerald-700">
                  <Pill className="w-5 h-5" />
                </div>
                <h2 className="text-xl font-extrabold text-emerald-950">
                  {editing ? "Edit Medicine" : "Add Medicine"}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="p-2 rounded-full hover:bg-gray-100 text-gray-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} noValidate className="space-y-4">
              <ImageUploadField
                label="Product Image (optional)"
                initialPreview={editing?.imageUrl || null}
                shape="rounded"
                onChange={setImage}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-semibold text-gray-700 mb-1 block">Name *</label>
                  <input
                    className={`input ${fieldErrors.name ? "input-error" : ""}`}
                    placeholder="e.g. Paracetamol 500mg"
                    value={form.name}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, name: e.target.value }))
                      if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: "" }))
                    }}
                  />
                  {fieldErrors.name && <p className="text-xs text-rose-600 mt-1">{fieldErrors.name}</p>}
                </div>

                <div>
                  <label className="text-sm font-semibold text-gray-700 mb-1 block">Category</label>
                  <select
                    className="input"
                    value={form.category}
                    onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                  >
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                <div>
                  <label className="text-sm font-semibold text-gray-700 mb-1 block">Price (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className={`input ${fieldErrors.price ? "input-error" : ""}`}
                    placeholder="e.g. 45"
                    value={form.price}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, price: e.target.value }))
                      if (fieldErrors.price) setFieldErrors((prev) => ({ ...prev, price: "" }))
                    }}
                  />
                  {fieldErrors.price && <p className="text-xs text-rose-600 mt-1">{fieldErrors.price}</p>}
                </div>

                <div>
                  <label className="text-sm font-semibold text-gray-700 mb-1 block">Stock Qty *</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    className={`input ${fieldErrors.stock ? "input-error" : ""}`}
                    placeholder="e.g. 100"
                    value={form.stock}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, stock: e.target.value }))
                      if (fieldErrors.stock) setFieldErrors((prev) => ({ ...prev, stock: "" }))
                    }}
                  />
                  {fieldErrors.stock && <p className="text-xs text-rose-600 mt-1">{fieldErrors.stock}</p>}
                </div>

                <div>
                  <label className="text-sm font-semibold text-gray-700 mb-1 block">Pack / Unit</label>
                  <input
                    className="input"
                    placeholder="e.g. Strip of 10"
                    value={form.unit}
                    onChange={(e) => setForm((prev) => ({ ...prev, unit: e.target.value }))}
                  />
                </div>

                <div>
                  <label className="text-sm font-semibold text-gray-700 mb-1 block">Manufacturer</label>
                  <input
                    className="input"
                    placeholder="e.g. Cipla"
                    value={form.manufacturer}
                    onChange={(e) => setForm((prev) => ({ ...prev, manufacturer: e.target.value }))}
                  />
                </div>

                <div>
                  <label className="text-sm font-semibold text-gray-700 mb-1 block">Expiry Date</label>
                  <input
                    type="month"
                    className="input"
                    value={form.expiryDate}
                    onChange={(e) => setForm((prev) => ({ ...prev, expiryDate: e.target.value }))}
                  />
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

              <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.requiresPrescription}
                  onChange={(e) => setForm((prev) => ({ ...prev, requiresPrescription: e.target.checked }))}
                  className="rounded border-emerald-300 text-emerald-600 focus:ring-emerald-400"
                />
                Requires doctor&apos;s prescription (Rx)
              </label>

              <div>
                <label className="text-sm font-semibold text-gray-700 mb-1 block">Description</label>
                <textarea
                  rows={2}
                  className="input resize-y"
                  placeholder="Usage details or short description..."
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
                  className="px-5 py-2.5 rounded-full border border-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {saving ? "Saving..." : editing ? "Save Changes" : "Add Medicine"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={!!deleteTarget}
        title="Delete medicine?"
        message={`This will permanently remove "${deleteTarget?.name}" from the pharmacy catalog.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleting}
      />
    </div>
  )
}

export default AdminPharmacy
