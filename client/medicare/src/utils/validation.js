export const sanitizePhoneInput = (value) => {
  const cleaned = String(value || "").replace(/[^\d+\s\-()]/g, "")
  return cleaned.startsWith("+")
    ? "+" + cleaned.slice(1).replace(/\+/g, "")
    : cleaned.replace(/\+/g, "")
}

export const isValidPhoneNumber = (raw, { required = false } = {}) => {
  const value = String(raw || "").trim()
  if (!value) return !required
  if (!/^\+?[\d\s\-()]+$/.test(value)) return false
  const digits = value.replace(/\D/g, "")
  if (/^(\d)\1+$/.test(digits)) return false

  if (value.startsWith("+")) {
    if (digits.startsWith("91")) return /^91[6-9]\d{9}$/.test(digits)
    return /^[1-9]\d{9,14}$/.test(digits)
  }

  if (digits.length === 12 && digits.startsWith("91")) {
    return /^91[6-9]\d{9}$/.test(digits)
  }
  return /^[6-9]\d{9}$/.test(digits)
}

export const isValidEmail = (raw) => {
  const value = String(raw || "").trim()
  if (!value) return true // optional unless checked separately
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

export const isValidPatientName = (raw) => {
  const value = String(raw || "").trim()
  if (value.length < 2 || value.length > 80) return false
  return /^[A-Za-z][A-Za-z\s.'-]*$/.test(value)
}

export const validateBookingField = (field, value) => {
  switch (field) {
    case "patientName": {
      const v = String(value || "").trim()
      if (!v) return "Full name is required."
      if (v.length < 2) return "Name must be at least 2 characters."
      if (v.length > 80) return "Name must be 80 characters or fewer."
      if (!/^[A-Za-z][A-Za-z\s.'-]*$/.test(v)) {
        return "Name can only contain letters, spaces, dots, hyphens, or apostrophes."
      }
      return ""
    }
    case "mobile": {
      const v = String(value || "").trim()
      if (!v) return "Mobile number is required."
      if (!isValidPhoneNumber(v, { required: true })) {
        return "Enter a valid 10-digit mobile number (e.g. 9876543210 or +91 98765 43210)."
      }
      return ""
    }
    case "age": {
      const v = String(value ?? "").trim()
      if (!v) return "" // optional
      const n = Number(v)
      if (!Number.isInteger(n) || n < 0 || n > 120) {
        return "Enter a valid whole age between 0 and 120."
      }
      return ""
    }
    case "email": {
      const v = String(value || "").trim()
      if (!v) return "" // optional
      if (!isValidEmail(v)) return "Enter a valid email address."
      return ""
    }
    case "gender": {
      const v = String(value || "").trim()
      if (v && !["Male", "Female", "Other"].includes(v)) {
        return "Select a valid gender option."
      }
      return ""
    }
    case "date":
      return value ? "" : "Please select a date."
    case "time":
      return value ? "" : "Please select a time slot."
    default:
      return ""
  }
}

export const validateBookingForm = ({ form, selectedDate, selectedTime }) => {
  const errors = {}
  const fields = {
    patientName: form.patientName,
    mobile: form.mobile,
    age: form.age,
    gender: form.gender,
    email: form.email,
    date: selectedDate,
    time: selectedTime,
  }

  Object.entries(fields).forEach(([key, val]) => {
    const msg = validateBookingField(key, val)
    if (msg) errors[key] = msg
  })

  return errors
}
