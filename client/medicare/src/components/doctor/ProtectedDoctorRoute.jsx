import React from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import DoctorNavbar from './DoctorNavbar'

const ProtectedDoctorRoute = () => {
  const { isAuthenticated, isDoctor, loading } = useAuth()
  if (loading) return null
  if (!isAuthenticated || !isDoctor) return <Navigate to="/login" replace />
  return (
    <>
      <DoctorNavbar />
      <Outlet />
    </>
  )
}

export default ProtectedDoctorRoute
