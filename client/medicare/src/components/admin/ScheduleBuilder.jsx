import React, { useMemo, useState } from 'react'
import { CalendarDays, Clock, Plus, Trash2, X } from 'lucide-react'
import { formatDoctorTimeString } from '../../utils/format'

const QUICK_TIMES = [
  "09:00", "10:00", "11:00", "12:00",
  "14:00", "15:00", "16:00", "17:00", "18:00",
]

const parseTimeToMinutes = (t = "") => {
  const [time = "0:00", ampm = ""] = String(t).trim().split(/\s+/)
  const [hh = 0, mm = 0] = time.split(":").map(Number)
  let h = hh % 12
  if (ampm.toUpperCase() === "PM") h += 12
  return h * 60 + (mm || 0)
}

export const normalizeTimeLabel = (t) => {
  const match = String(t || "").trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i)
  if (!match) return String(t || "").trim()
  return `${Number(match[1])}:${match[2]} ${match[3].toUpperCase()}`
}

const formatDateHeading = (dateStr) => {
  const d = new Date(`${dateStr}T00:00:00`)
  if (isNaN(d)) return dateStr
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

const ScheduleBuilder = ({
  schedule,
  onChange,
  label = "Availability Schedule",
  description = "Pick a date and add consultation time slots. Patients can only book listed slots.",
}) => {
  const [slotDate, setSlotDate] = useState("")
  const [slotTime, setSlotTime] = useState("")
  const [slotMsg, setSlotMsg] = useState("")

  const sortedDates = useMemo(() => Object.keys(schedule || {}).sort(), [schedule])
  const totalSlots = useMemo(
    () => sortedDates.reduce((sum, d) => sum + (schedule[d]?.length || 0), 0),
    [sortedDates, schedule]
  )

  const addFormattedTime = (date, raw24Time) => {
    const formatted = formatDoctorTimeString(raw24Time)
    if (!date) {
      setSlotMsg("Select a date first before adding a time slot.")
      return false
    }
    if (!formatted) {
      setSlotMsg("Select a valid time before adding a slot.")
      return false
    }
    const normalized = normalizeTimeLabel(formatted)
    const existing = (schedule[date] || []).map(normalizeTimeLabel)
    if (existing.includes(normalized)) {
      setSlotMsg(`${normalized} is already added for ${date}.`)
      return false
    }

    const updatedTimes = [...(schedule[date] || []), normalized].sort(
      (a, b) => parseTimeToMinutes(a) - parseTimeToMinutes(b)
    )
    onChange({ ...schedule, [date]: updatedTimes })
    setSlotMsg("")
    return true
  }

  const handleAddSlot = () => {
    if (addFormattedTime(slotDate, slotTime)) {
      setSlotTime("")
    }
  }

  const handleQuickTime = (time24) => {
    addFormattedTime(slotDate, time24)
  }

  const removeSlot = (date, time) => {
    const remaining = (schedule[date] || []).filter((t) => t !== time)
    const next = { ...schedule }
    if (remaining.length) next[date] = remaining
    else delete next[date]
    onChange(next)
  }

  const removeDate = (date) => {
    const next = { ...schedule }
    delete next[date]
    onChange(next)
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label className="text-sm font-semibold text-gray-800 block">{label}</label>
          <p className="text-xs text-gray-500 mt-0.5">{description}</p>
        </div>
        {totalSlots > 0 && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
            <CalendarDays className="w-3.5 h-3.5" />
            {sortedDates.length} {sortedDates.length === 1 ? "date" : "dates"} · {totalSlots} {totalSlots === 1 ? "slot" : "slots"}
          </span>
        )}
      </div>

      {/* Add controls */}
      <div className="bg-emerald-50/50 border border-emerald-100 rounded-2xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2.5">
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800/80 mb-1 block">
              Date
            </label>
            <input
              type="date"
              className="input"
              value={slotDate}
              onChange={(e) => { setSlotDate(e.target.value); setSlotMsg("") }}
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800/80 mb-1 block">
              Time
            </label>
            <input
              type="time"
              className="input"
              value={slotTime}
              onChange={(e) => { setSlotTime(e.target.value); setSlotMsg("") }}
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={handleAddSlot}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 transition inline-flex items-center gap-1.5 justify-center cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Slot
            </button>
          </div>
        </div>

        {/* Quick time presets */}
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800/70 inline-flex items-center gap-1 mb-1.5">
            <Clock className="w-3 h-3" /> Quick add for selected date
          </span>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_TIMES.map((t24) => {
              const labelStr = normalizeTimeLabel(formatDoctorTimeString(t24))
              const alreadyAdded = slotDate && (schedule[slotDate] || []).map(normalizeTimeLabel).includes(labelStr)
              return (
                <button
                  key={t24}
                  type="button"
                  onClick={() => handleQuickTime(t24)}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
                    alreadyAdded
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                  }`}
                >
                  {labelStr}
                </button>
              )
            })}
          </div>
        </div>

        {slotMsg && (
          <p className="text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
            {slotMsg}
          </p>
        )}
      </div>

      {/* Added slots grouped by date */}
      {sortedDates.length === 0 ? (
        <div className="text-center py-6 border border-dashed border-emerald-200 rounded-2xl text-sm text-gray-400">
          No slots added yet. Choose a date and time above to add availability.
        </div>
      ) : (
        <div className="space-y-2.5">
          {sortedDates.map((date) => (
            <div
              key={date}
              className="bg-white border border-emerald-100 rounded-2xl p-3.5 shadow-2xs"
            >
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-emerald-600" />
                  <span className="text-sm font-bold text-emerald-950">{formatDateHeading(date)}</span>
                  <span className="text-[11px] font-medium text-gray-400">({date})</span>
                </div>
                <button
                  type="button"
                  onClick={() => removeDate(date)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-rose-500 hover:text-rose-700 px-2 py-1 rounded-lg hover:bg-rose-50 transition cursor-pointer"
                  title="Remove all slots for this date"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Clear day
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {(schedule[date] || []).map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-900 px-3 py-1 rounded-full text-xs font-semibold border border-emerald-200"
                  >
                    <Clock className="w-3 h-3 text-emerald-600" />
                    {t}
                    <button
                      type="button"
                      onClick={() => removeSlot(date, t)}
                      className="text-emerald-600 hover:text-rose-600 transition cursor-pointer"
                      aria-label={`Remove ${t}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default ScheduleBuilder
