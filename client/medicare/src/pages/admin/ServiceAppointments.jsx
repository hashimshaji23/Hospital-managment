import React, { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../../utils/api'
import { statusBadgeClass, currency } from '../../utils/format'
import ConfirmModal from '../../components/admin/ConfirmModal'
import { Search, XCircle, Trash2, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react'

const STATUS_OPTIONS = ["Pending", "Confirmed", "Completed", "Canceled", "Rescheduled"]

const paymentBadgeClass = (status) => {
    const key = (status || "").toLowerCase()
    if (key === "paid") return "bg-emerald-50 text-emerald-700 border-emerald-200"
    if (key === "refunded") return "bg-indigo-50 text-indigo-700 border-indigo-200"
    if (key === "failed") return "bg-rose-50 text-rose-700 border-rose-200"
    return "bg-amber-50 text-amber-700 border-amber-200"
}

const ServiceAppointments = () => {
    const [appointments, setAppointments] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [successMsg, setSuccessMsg] = useState("")
    const [query, setQuery] = useState("")
    const [debouncedQuery, setDebouncedQuery] = useState("")
    const [statusFilter, setStatusFilter] = useState("")
    const [updatingId, setUpdatingId] = useState(null)
    const [deleteTarget, setDeleteTarget] = useState(null)
    const [deleting, setDeleting] = useState(false)
    const mountedRef = useRef(false)

    // Debounce search query without triggering a duplicate mount fetch
    useEffect(() => {
        if (!mountedRef.current) {
            mountedRef.current = true
            return
        }
        const t = setTimeout(() => setDebouncedQuery(query.trim()), 350)
        return () => clearTimeout(t)
    }, [query])

    const load = useCallback(async () => {
        setLoading(true)
        setError("")
        try {
            const params = new URLSearchParams()
            if (debouncedQuery) params.set("search", debouncedQuery)
            if (statusFilter) params.set("status", statusFilter)
            const res = await api.get(`/service-appointments${params.toString() ? `?${params}` : ""}`)
            setAppointments(res.appointments || [])
        } catch (err) {
            setError(err.message || "Could not load service appointments")
        } finally {
            setLoading(false)
        }
    }, [debouncedQuery, statusFilter])

    useEffect(() => { load() }, [load])

    const showSuccess = (msg) => {
        setSuccessMsg(msg)
        setTimeout(() => setSuccessMsg(""), 3000)
    }

    const updateStatus = async (id, status) => {
        setUpdatingId(id)
        setError("")
        try {
            await api.put(`/service-appointments/${id}`, { status })
            showSuccess(`Status updated to ${status}.`)
            await load()
        } catch (err) {
            setError(err.message || "Could not update status")
        } finally {
            setUpdatingId(null)
        }
    }

    const cancelAppointment = async (id) => {
        setUpdatingId(id)
        setError("")
        try {
            await api.post(`/service-appointments/${id}/cancel`, {})
            showSuccess("Service appointment canceled.")
            await load()
        } catch (err) {
            setError(err.message || "Could not cancel appointment")
        } finally {
            setUpdatingId(null)
        }
    }

    const handleDelete = async () => {
        if (!deleteTarget) return
        setDeleting(true)
        setError("")
        try {
            await api.del(`/service-appointments/${deleteTarget._id}`)
            showSuccess(`Deleted appointment for ${deleteTarget.patientName || "patient"}.`)
            setDeleteTarget(null)
            await load()
        } catch (err) {
            setError(err.message || "Could not delete appointment")
        } finally {
            setDeleting(false)
        }
    }

    return (
        <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-extrabold text-emerald-900">Service Appointments</h1>
                    <p className="text-sm text-emerald-700/70">Manage diagnostic and healthcare service bookings</p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                    <div className="relative w-full sm:w-64">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search patient, service, mobile..."
                            className="w-full pl-9 pr-3 py-2 rounded-full border border-emerald-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300"
                        />
                    </div>
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="px-3 py-2 rounded-full border border-emerald-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300"
                    >
                        <option value="">All Status</option>
                        {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <button
                        onClick={load}
                        disabled={loading}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full border border-emerald-200 bg-white text-emerald-700 text-sm font-medium hover:bg-emerald-50 transition cursor-pointer disabled:opacity-60"
                        title="Refresh"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                        <span className="sm:hidden lg:inline">Refresh</span>
                    </button>
                </div>
            </div>

            {error && (
                <div className="mb-4 flex items-start gap-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-4 py-3 text-sm">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>{error}</span>
                </div>
            )}
            {successMsg && (
                <div className="mb-4 flex items-start gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl px-4 py-3 text-sm">
                    <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>{successMsg}</span>
                </div>
            )}

            <div className="bg-white rounded-2xl border border-emerald-100 shadow-sm overflow-hidden">
                {loading ? (
                    <p className="text-center text-emerald-600 py-10">Loading service appointments...</p>
                ) : appointments.length === 0 ? (
                    <p className="text-center text-gray-500 py-10">No service appointments found.</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-left text-gray-500 border-b border-emerald-100 bg-emerald-50/50">
                                    <th className="py-3 px-4">Patient</th>
                                    <th className="py-3 px-4">Service</th>
                                    <th className="py-3 px-4">Date / Time</th>
                                    <th className="py-3 px-4">Amount</th>
                                    <th className="py-3 px-4">Payment</th>
                                    <th className="py-3 px-4">Status</th>
                                    <th className="py-3 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {appointments.map((a) => {
                                    const locked = a.status === "Completed" || a.status === "Canceled"
                                    const svcName = a.serviceName || a.serviceId?.name || "Service"
                                    const paymentMethod = a.payment?.method || "Cash"
                                    const paymentStatus = a.payment?.status || "Pending"
                                    return (
                                        <tr key={a._id} className="border-b border-emerald-50 hover:bg-emerald-50/30">
                                            <td className="py-3 px-4">
                                                <p className="font-semibold text-gray-900">{a.patientName}</p>
                                                <p className="text-xs text-gray-500">
                                                    {a.mobile}
                                                    {a.age ? ` · ${a.age} yrs` : ""}
                                                    {a.gender ? ` · ${a.gender}` : ""}
                                                </p>
                                            </td>
                                            <td className="py-3 px-4 text-gray-700 font-medium">{svcName}</td>
                                            <td className="py-3 px-4 text-gray-600 whitespace-nowrap">
                                                {a.date} · {a.hour}:{String(a.minute).padStart(2, "0")} {a.ampm}
                                            </td>
                                            <td className="py-3 px-4 text-gray-800 font-medium">{currency(a.fees)}</td>
                                            <td className="py-3 px-4">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className="text-xs font-medium text-gray-600">{paymentMethod}</span>
                                                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${paymentBadgeClass(paymentStatus)}`}>
                                                        {paymentStatus}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="py-3 px-4">
                                                <select
                                                    value={a.status}
                                                    disabled={updatingId === a._id || locked}
                                                    onChange={(e) => updateStatus(a._id, e.target.value)}
                                                    className={`${statusBadgeClass(a.status)} bg-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-70`}
                                                >
                                                    {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                                                </select>
                                            </td>
                                            <td className="py-3 px-4 text-right">
                                                <div className="flex items-center justify-end gap-1">
                                                    {!locked && (
                                                        <button
                                                            onClick={() => cancelAppointment(a._id)}
                                                            disabled={updatingId === a._id}
                                                            className="p-2 rounded-full hover:bg-rose-50 text-rose-500 disabled:opacity-50 transition cursor-pointer"
                                                            title="Cancel Appointment"
                                                        >
                                                            <XCircle className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                    <button
                                                        onClick={() => setDeleteTarget(a)}
                                                        disabled={updatingId === a._id}
                                                        className="p-2 rounded-full hover:bg-rose-50 text-rose-500 hover:text-rose-700 disabled:opacity-50 transition cursor-pointer"
                                                        title="Delete Appointment"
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
                title="Delete Service Appointment?"
                message={`Are you sure you want to permanently delete the booking for ${deleteTarget?.patientName || "this patient"} (${deleteTarget?.serviceName || "Service"}) on ${deleteTarget?.date || ""}? This action cannot be undone.`}
                confirmLabel="Delete"
                onConfirm={handleDelete}
                onCancel={() => setDeleteTarget(null)}
                loading={deleting}
            />
        </div>
    )
}

export default ServiceAppointments
