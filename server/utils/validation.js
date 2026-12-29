export function isValidPhoneNumber(raw, { required = false } = {}) {
  const value = String(raw || "").trim();
  if (!value) return !required;
  if (!/^\+?[\d\s\-()]+$/.test(value)) return false;
  const digits = value.replace(/\D/g, "");
  if (/^(\d)\1+$/.test(digits)) return false;

  if (value.startsWith("+")) {
    if (digits.startsWith("91")) return /^91[6-9]\d{9}$/.test(digits);
    return /^[1-9]\d{9,14}$/.test(digits);
  }

  if (digits.length === 12 && digits.startsWith("91")) {
    return /^91[6-9]\d{9}$/.test(digits);
  }
  return /^[6-9]\d{9}$/.test(digits);
}

export function isValidEmail(raw) {
  const value = String(raw || "").trim();
  if (!value) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function isValidPatientName(raw) {
  const value = String(raw || "").trim();
  if (value.length < 2 || value.length > 80) return false;
  return /^[A-Za-z][A-Za-z\s.'-]*$/.test(value);
}

export function validateBookingDetails({ patientName, mobile, age, gender, email }) {
  const nameStr = String(patientName || "").trim();
  if (!nameStr) return "Full name is required.";
  if (nameStr.length < 2 || nameStr.length > 80) return "Name must be between 2 and 80 characters.";
  if (!isValidPatientName(nameStr)) {
    return "Name can only contain letters, spaces, dots, hyphens, or apostrophes.";
  }

  const mobileStr = String(mobile || "").trim();
  if (!mobileStr) return "Mobile number is required.";
  if (!isValidPhoneNumber(mobileStr, { required: true })) {
    return "Please enter a valid 10-digit mobile number (e.g. 9876543210 or +91 98765 43210).";
  }

  if (age !== undefined && age !== null && String(age).trim() !== "") {
    const n = Number(age);
    if (!Number.isInteger(n) || n < 0 || n > 120) {
      return "Age must be a whole number between 0 and 120.";
    }
  }

  const genderStr = String(gender || "").trim();
  if (genderStr && !["Male", "Female", "Other"].includes(genderStr)) {
    return "Please select a valid gender option.";
  }

  const emailStr = String(email || "").trim();
  if (emailStr && !isValidEmail(emailStr)) {
    return "Please enter a valid email address.";
  }

  return null;
}
