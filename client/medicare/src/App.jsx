import React from 'react'
import { Route, Routes, Navigate } from 'react-router-dom'

import PublicLayout from './components/PublicLayout'
import ProtectedRoute from './components/ProtectedRoute'
import ProtectedDoctorRoute from './components/doctor/ProtectedDoctorRoute'
import AdminLayout from './components/admin/AdminLayout'

import Login from './pages/Login'

// Patient / Public Pages
import Home from './pages/Home'
import Doctors from './pages/Doctors'
import DoctorDetail from './pages/DoctorDetail'
import Departments from './pages/Departments'
import DepartmentDetail from './pages/DepartmentDetail'
import Services from './pages/Services'
import ServiceDetail from './pages/ServiceDetail'
import Pharmacy from './pages/Pharmacy'
import MyAppointments from './pages/MyAppointments'
import Contact from './pages/Contact'
import AppointmentSuccess from './pages/AppointmentSuccess'
import AppointmentCancel from './pages/AppointmentCancel'

// Doctor Portal Pages
import DoctorDashboard from './pages/doctor/DoctorDashboard'
import DoctorAppointments from './pages/doctor/DoctorAppointments'
import DoctorPrescriptions from './pages/doctor/DoctorPrescriptions'
import DoctorProfile from './pages/doctor/DoctorProfile'

// Admin Portal Pages
import AdminDashboard from './pages/admin/Dashboard'
import AddDoctor from './pages/admin/AddDoctor'
import ListDoctors from './pages/admin/ListDoctors'
import EditDoctor from './pages/admin/EditDoctor'
import AdminAppointments from './pages/admin/Appointments'
import ServiceDashboard from './pages/admin/ServiceDashboard'
import AddService from './pages/admin/AddService'
import ListServices from './pages/admin/ListServices'
import EditService from './pages/admin/EditService'
import ServiceAppointments from './pages/admin/ServiceAppointments'
import AdminDepartments from './pages/admin/Departments'
import AdminPharmacy from './pages/admin/Pharmacy'
import AdminPharmacyOrders from './pages/admin/PharmacyOrders'

const App = () => {
  return (
    <Routes>
      {/* Unified role-based login for Patient, Doctor, and Admin */}
      <Route path='/login' element={<Login />} />
      <Route path='/doctor-login' element={<Navigate to='/login' replace />} />
      <Route path='/admin-login' element={<Navigate to='/login' replace />} />

      {/* Public & Patient site (with Navbar + Footer) */}
      <Route element={<PublicLayout />}>
        <Route path='/' element={<Home />} />
        <Route path='/doctors' element={<Doctors />} />
        <Route path='/doctors/:id' element={<DoctorDetail />} />
        <Route path='/departments' element={<Departments />} />
        <Route path='/departments/:id' element={<DepartmentDetail />} />
        <Route path='/services' element={<Services />} />
        <Route path='/services/:id' element={<ServiceDetail />} />
        <Route path='/pharmacy' element={<Pharmacy />} />
        <Route path='/my-appointments' element={<MyAppointments />} />
        <Route path='/contact' element={<Contact />} />

        <Route path='/appointment/success' element={<AppointmentSuccess service={false} />} />
        <Route path='/appointment/cancel' element={<AppointmentCancel />} />
        <Route path='/service-appointment/success' element={<AppointmentSuccess service={true} />} />
        <Route path='/service-appointment/cancel' element={<AppointmentCancel />} />
      </Route>

      {/* Doctor portal (role: doctor) */}
      <Route element={<ProtectedRoute allowedRoles={["doctor"]} />}>
        <Route element={<ProtectedDoctorRoute />}>
          <Route path='/doctor' element={<Navigate to='/doctor/dashboard' replace />} />
          <Route path='/doctor/dashboard' element={<DoctorDashboard />} />
          <Route path='/doctor/appointments' element={<DoctorAppointments />} />
          <Route path='/doctor/prescriptions' element={<DoctorPrescriptions />} />
          <Route path='/doctor/profile' element={<DoctorProfile />} />
        </Route>
      </Route>

      {/* Admin portal (role: admin) */}
      <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
        <Route path='/admin' element={<AdminLayout />}>
          <Route index element={<Navigate to='/admin/dashboard' replace />} />
          <Route path='dashboard' element={<AdminDashboard />} />
          <Route path='add-doctor' element={<AddDoctor />} />
          <Route path='list-doctors' element={<ListDoctors />} />
          <Route path='doctors/:id/edit' element={<EditDoctor />} />
          <Route path='appointments' element={<AdminAppointments />} />
          <Route path='service-dashboard' element={<ServiceDashboard />} />
          <Route path='add-service' element={<AddService />} />
          <Route path='list-services' element={<ListServices />} />
          <Route path='services/:id/edit' element={<EditService />} />
          <Route path='service-appointments' element={<ServiceAppointments />} />
          <Route path='departments' element={<AdminDepartments />} />
          <Route path='pharmacy' element={<AdminPharmacy />} />
          <Route path='pharmacy-orders' element={<AdminPharmacyOrders />} />
        </Route>
      </Route>

      {/* Fallback */}
      <Route path='*' element={<Navigate to='/' replace />} />
    </Routes>
  )
}

export default App
