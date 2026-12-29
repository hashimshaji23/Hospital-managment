import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, authTokenStore, authUserStore } from '../utils/api'

const AuthContext = createContext(null)

export function getHomePathForRole(role) {
  if (role === "admin") return "/admin/dashboard"
  if (role === "doctor") return "/doctor/dashboard"
  return "/"
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const token = authTokenStore.get()
    return token ? authUserStore.get() : null
  })
  const [loading, setLoading] = useState(true)

  const clearSession = useCallback(() => {
    authTokenStore.clear()
    authUserStore.clear()
    // Clear any legacy keys from older split-auth builds
    localStorage.removeItem("doctorToken")
    localStorage.removeItem("doctorInfo")
    localStorage.removeItem("adminToken")
    localStorage.removeItem("adminUser")
    setUser(null)
  }, [])

  // Validate existing session on startup and refresh role/profile from backend
  useEffect(() => {
    let active = true
    const token = authTokenStore.get()
    if (!token) {
      setLoading(false)
      return
    }

    api.get("/auth/me")
      .then((res) => {
        if (!active) return
        if (res?.user) {
          authUserStore.set(res.user)
          setUser(res.user)
        } else {
          clearSession()
        }
      })
      .catch((err) => {
        if (!active) return
        // Only clear session when token is explicitly rejected (401/403)
        if (err?.status === 401 || err?.status === 403) {
          clearSession()
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [clearSession])

  const login = async (email, password) => {
    const res = await api.post("/auth/login", { email: email.trim(), password }, { skipAuth: true })
    if (!res?.token || !res?.user) {
      throw new Error("Invalid response from server.")
    }
    authTokenStore.set(res.token)
    authUserStore.set(res.user)
    setUser(res.user)
    return res.user
  }

  const register = async ({ name, email, password, phone }) => {
    const res = await api.post(
      "/auth/register",
      { name: name.trim(), email: email.trim(), password, phone: (phone || "").trim() },
      { skipAuth: true }
    )
    if (!res?.token || !res?.user) {
      throw new Error("Invalid response from server.")
    }
    authTokenStore.set(res.token)
    authUserStore.set(res.user)
    setUser(res.user)
    return res.user
  }

  const updateUser = useCallback((updated) => {
    setUser((prev) => {
      const next = { ...(prev || {}), ...updated }
      authUserStore.set(next)
      return next
    })
  }, [])

  const logout = useCallback(() => {
    clearSession()
  }, [clearSession])

  const role = user?.role || null

  return (
    <AuthContext.Provider value={{
      user,
      role,
      loading,
      login,
      register,
      logout,
      updateUser,
      isAuthenticated: !!user,
      isAdmin: role === "admin",
      isDoctor: role === "doctor",
      isPatient: role === "patient",
      getToken: () => authTokenStore.get(),
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used within AuthProvider")
  return ctx
}
