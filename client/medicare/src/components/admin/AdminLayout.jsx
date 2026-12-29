import React from 'react'
import { Outlet } from 'react-router-dom'
import AdminNavbar from './AdminNavbar'

const AdminLayout = () => {
  return (
    <div className="min-h-screen bg-linear-to-br from-emerald-50/50 via-teal-50/20 to-white text-gray-900">
      <AdminNavbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Outlet />
      </main>
    </div>
  )
}

export default AdminLayout
