import React, { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Search,
  RefreshCw,
  Trash2,
  XCircle,
  CheckCircle2,
  AlertCircle,
  ShoppingBag,
} from 'lucide-react'
import { api } from '../../utils/api'
import { currency } from '../../utils/format'
import ConfirmModal from '../../components/admin/ConfirmModal'

const ORDER_STATUSES = ["Pending", "Confirmed", "Packed", "Dispatched", "Delivered", "Canceled"]

const orderBadgeClass = (status) => {
  const key = (status || "").toLowerCase()
  const map = {
    delivered: "bg-emerald-100 text-emerald-800 border-emerald-200",
    dispatched: "bg-indigo-100 text-indigo-700 border-indigo-200",
    packed: "bg-blue-100 text-blue-700 border-blue-200",
    confirmed: "bg-teal-100 text-teal-700 border-teal-200",
    canceled: "bg-rose-100 text-rose-700 border-rose-200",
    pending: "bg-amber-100 text-amber-800 border-amber-200",
  }
  return `px-2.5 py-1 rounded-full text-xs font-semibold border ${map[key] || map.pending}`
}

const PharmacyOrders = () => {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [updatingId, setUpdatingId] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const loadOrders = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const params = new URLSearchParams()
      if (query.trim()) params.set("q", query.trim())
      if (statusFilter) params.set("status", statusFilter)
      const res = await api.get(`/pharmacy/orders${params.toString() ? `?${params}` : ""}`)
      setOrders(res.data || res.orders || [])
    } catch (err) {
      setError(err.message || "Could not load pharmacy orders.")
    } finally {
      setLoading(false)
    }
  }, [query, statusFilter])

  useEffect(() => {
    const t = setTimeout(() => loadOrders(), query ? 300 : 0)
    return () => clearTimeout(t)
  }, [loadOrders, query])

  const showSuccess = (msg) => {
    setSuccess(msg)
    setTimeout(() => setSuccess(""), 3000)
  }

  const updateStatus = async (id, status) => {
    setUpdatingId(id)
    setError("")
    try {
      await api.put(`/pharmacy/orders/${id}`, { status })
      showSuccess(`Order updated to ${status}.`)
      await loadOrders()
    } catch (err) {
      setError(err.message || "Could not update order status.")
    } finally {
      setUpdatingId(null)
    }
  }

  const handleCancel = async (id) => {
    setUpdatingId(id)
    setError("")
    try {
      await api.post(`/pharmacy/orders/${id}/cancel`, {})
      showSuccess("Order canceled and stock restored.")
      await loadOrders()
    } catch (err) {
      setError(err.message || "Could not cancel order.")
    } finally {
      setUpdatingId(null)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    setError("")
    try {
      await api.del(`/pharmacy/orders/${deleteTarget._id}`)
      showSuccess("Order deleted.")
      setDeleteTarget(null)
      await loadOrders()
    } catch (err) {
      setError(err.message || "Could not delete order.")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div>
      <Link
        to="/admin/pharmacy"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 mb-3 hover:underline"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Inventory
      </Link>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-emerald-950">Pharmacy Orders</h1>
          <p className="text-sm text-emerald-700/70">Track and fulfill medicine orders placed by patients</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search patient, mobile, item..."
              className="w-full pl-9 pr-3 py-2 rounded-full border border-emerald-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-full border border-emerald-200 bg-white text-sm"
          >
            <option value="">All Status</option>
            {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <button
            onClick={loadOrders}
            disabled={loading}
            className="inline-flex items-center justify-center px-3.5 py-2 rounded-full border border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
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

      <div className="bg-white rounded-2xl border border-emerald-100 shadow-sm overflow-hidden">
        {loading ? (
          <p className="text-center text-emerald-600 py-10">Loading orders...</p>
        ) : orders.length === 0 ? (
          <div className="text-center py-12">
            <ShoppingBag className="w-10 h-10 text-emerald-200 mx-auto mb-2" />
            <p className="text-gray-500 text-sm">No pharmacy orders found.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-emerald-100 bg-emerald-50/50">
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Items</th>
                  <th className="py-3 px-4">Delivery Address</th>
                  <th className="py-3 px-4">Total</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => {
                  const locked = o.status === "Delivered" || o.status === "Canceled"
                  return (
                    <tr key={o._id} className="border-b border-emerald-50 hover:bg-emerald-50/30 align-top">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-gray-900">{o.patientName}</p>
                        <p className="text-xs text-gray-500">{o.mobile}</p>
                        {o.prescribedByDoctorName && (
                          <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Rx: Dr. {o.prescribedByDoctorName}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <ul className="space-y-0.5 text-xs text-gray-700">
                          {(o.items || []).map((item, idx) => (
                            <li key={idx}>
                              {item.name} × {item.quantity}
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-600 max-w-[200px]">
                        <p>{o.address}</p>
                        {o.notes && <p className="text-gray-400 mt-1">Note: {o.notes}</p>}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-bold text-gray-900">{currency(o.totalAmount)}</p>
                        <p className="text-[11px] text-gray-500">
                          {o.payment?.method || "Cash"} · {o.payment?.status || "Pending"}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={o.status}
                          disabled={updatingId === o._id || locked}
                          onChange={(e) => updateStatus(o._id, e.target.value)}
                          className={`${orderBadgeClass(o.status)} bg-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-70`}
                        >
                          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {!locked && (
                            <button
                              onClick={() => handleCancel(o._id)}
                              disabled={updatingId === o._id}
                              className="p-2 rounded-full hover:bg-rose-50 text-rose-500 cursor-pointer"
                              title="Cancel Order"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => setDeleteTarget(o)}
                            disabled={updatingId === o._id}
                            className="p-2 rounded-full hover:bg-rose-50 text-rose-500 cursor-pointer"
                            title="Delete Order"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        open={!!deleteTarget}
        title="Delete order?"
        message={`Permanently delete the order for ${deleteTarget?.patientName || "this patient"}?`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleting}
      />
    </div>
  )
}

export default PharmacyOrders
