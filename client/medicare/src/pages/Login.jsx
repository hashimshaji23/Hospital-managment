import React, { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, LogIn, UserPlus, Mail, Lock, User, Phone, Eye, EyeOff } from 'lucide-react'
import logoImg from '../assets/logo.png'
import { useAuth, getHomePathForRole } from '../context/AuthContext'

const sanitizePhoneInput = (value) => {
  const cleaned = value.replace(/[^\d+\s\-()]/g, "")
  return cleaned.startsWith("+")
    ? "+" + cleaned.slice(1).replace(/\+/g, "")
    : cleaned.replace(/\+/g, "")
}

const isValidPhoneNumber = (raw) => {
  const value = String(raw || "").trim()
  if (!value) return true // optional field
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

const Login = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated, role, loading: authLoading, login, register } = useAuth()

  const [mode, setMode] = useState("login") // "login" | "register"
  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [phoneError, setPhoneError] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-emerald-50/40">
        <div className="w-10 h-10 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin" />
      </div>
    )
  }

  if (isAuthenticated) {
    return <Navigate to={getHomePathForRole(role)} replace />
  }

  const from = location.state?.from

  const handleRedirectAfterAuth = (user) => {
    if (user.role === "admin") {
      navigate("/admin/dashboard", { replace: true })
    } else if (user.role === "doctor") {
      navigate("/doctor/dashboard", { replace: true })
    } else {
      const safeFrom = from && !from.startsWith("/admin") && !from.startsWith("/doctor") ? from : "/"
      navigate(safeFrom, { replace: true })
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError("")
    setSubmitting(true)
    try {
      if (mode === "register") {
        if (phone.trim() && !isValidPhoneNumber(phone)) {
          setPhoneError("Enter a valid 10-digit mobile number (e.g. 9876543210 or +91 98765 43210).")
          setSubmitting(false)
          return
        }
        const user = await register({ name, email, password, phone })
        handleRedirectAfterAuth(user)
      } else {
        const user = await login(email, password)
        handleRedirectAfterAuth(user)
      }
    } catch (err) {
      setError(err.message || (mode === "register" ? "Registration failed." : "Login failed."))
    } finally {
      setSubmitting(false)
    }
  }

  const switchMode = (nextMode) => {
    setMode(nextMode)
    setError("")
    setPhoneError("")
  }

  const handlePhoneChange = (e) => {
    const next = sanitizePhoneInput(e.target.value)
    setPhone(next)
    if (phoneError && isValidPhoneNumber(next)) {
      setPhoneError("")
    }
  }

  const handlePhoneBlur = () => {
    if (phone.trim() && !isValidPhoneNumber(phone)) {
      setPhoneError("Enter a valid 10-digit mobile number (e.g. 9876543210 or +91 98765 43210).")
    } else {
      setPhoneError("")
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-linear-to-br from-emerald-50 via-teal-50/40 to-white px-4 py-10 relative">
      <Link
        to="/"
        className="absolute top-6 left-6 inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:text-emerald-600 transition"
      >
        <ArrowLeft className="w-4 h-4" /> Back to home
      </Link>

      <div className="bg-white rounded-3xl shadow-xl p-8 sm:p-10 max-w-md w-full border border-emerald-100">
        <div className="flex flex-col items-center mb-6">
          <img src={logoImg} alt="MediCare" className="w-16 h-16 sm:w-20 sm:h-20 object-contain mb-2" />
          <h1 className="text-2xl font-extrabold text-emerald-950">
            {mode === "login" ? "Sign in to MediCare" : "Create Patient Account"}
          </h1>
          <p className="text-sm text-emerald-700/80 mt-1 text-center">
            {mode === "login"
              ? "One login for patients, doctors, and administrators"
              : "Register to book appointments and manage your visits"}
          </p>
        </div>

        {/* Sign In / Register Switch */}
        <div className="flex items-center p-1 bg-emerald-50 rounded-2xl mb-6 border border-emerald-100">
          <button
            type="button"
            onClick={() => switchMode("login")}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              mode === "login"
                ? "bg-white text-emerald-900 shadow-sm border border-emerald-200"
                : "text-emerald-700/70 hover:text-emerald-900"
            }`}
          >
            <LogIn className="w-4 h-4 text-emerald-600" />
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode("register")}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              mode === "register"
                ? "bg-white text-emerald-900 shadow-sm border border-emerald-200"
                : "text-emerald-700/70 hover:text-emerald-900"
            }`}
          >
            <UserPlus className="w-4 h-4 text-emerald-600" />
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "register" && (
            <>
              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5 block">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-emerald-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 transition"
                    placeholder="John Doe"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5 block">
                  Phone Number (optional)
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-emerald-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    inputMode="tel"
                    maxLength={20}
                    autoComplete="tel"
                    value={phone}
                    onChange={handlePhoneChange}
                    onBlur={handlePhoneBlur}
                    aria-invalid={!!phoneError}
                    className={`w-full rounded-xl border pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 transition ${
                      phoneError
                        ? "border-rose-400 focus:ring-rose-300 focus:border-rose-400"
                        : "border-emerald-200 focus:ring-emerald-400 focus:border-emerald-400"
                    }`}
                    placeholder="+91 98765 43210"
                  />
                </div>
                {phoneError && (
                  <p className="mt-1 text-xs text-rose-600">{phoneError}</p>
                )}
              </div>
            </>
          )}

          <div>
            <label className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5 block">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-emerald-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 transition"
                placeholder="you@example.com"
                autoComplete="email"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5 block">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-emerald-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={mode === "register" ? 6 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 pl-10 pr-10 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 transition"
                placeholder="••••••••"
                autoComplete={mode === "register" ? "new-password" : "current-password"}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-emerald-600 cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-rose-700 text-xs sm:text-sm text-center">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 bg-linear-to-r from-emerald-500 to-teal-600 text-white py-3 rounded-full font-semibold shadow-md hover:shadow-lg hover:from-emerald-600 hover:to-teal-700 transition-all disabled:opacity-60 cursor-pointer"
          >
            {mode === "login" ? <LogIn className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            {submitting
              ? (mode === "login" ? "Signing in..." : "Creating account...")
              : (mode === "login" ? "Sign In" : "Create Account")}
          </button>
        </form>

        {mode === "login" && (
          <p className="text-xs text-gray-500 text-center mt-5">
            You&apos;ll automatically be taken to your patient, doctor, or admin portal after signing in.
          </p>
        )}
      </div>
    </div>
  )
}

export default Login
