import React, { useState } from 'react'
import { navbarStyles as ns } from "../assets/dummyStyles"
import logoImg from '../assets/logo.png'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Menu, X, LogIn, LogOut, CalendarCheck, Shield, Stethoscope } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const navLinks = [
    { name: "Home", path: "/" },
    { name: "Departments", path: "/departments" },
    { name: "Doctors", path: "/doctors" },
    { name: "Services", path: "/services" },
    { name: "Pharmacy", path: "/pharmacy" },
    { name: "Contact", path: "/contact" },
]

const Navbar = () => {
    const [open, setOpen] = useState(false)
    const navigate = useNavigate()
    const { user, isAuthenticated, isAdmin, isDoctor, logout } = useAuth()

    const handleLogout = () => {
        logout()
        setOpen(false)
        navigate("/")
    }

    const portalLink = isAdmin
        ? { to: "/admin/dashboard", label: "Admin Portal", Icon: Shield }
        : isDoctor
            ? { to: "/doctor/dashboard", label: "Doctor Portal", Icon: Stethoscope }
            : { to: "/my-appointments", label: "My Appointments", Icon: CalendarCheck }

    const PortalIcon = portalLink.Icon

    return (
        <header className={ns.navbarContainer}>
            <style>{ns.animationStyles}</style>
            <div className={ns.navbarBorder} />

            <div className={ns.contentWrapper}>
                <div className={ns.flexContainer}>
                    {/* Logo */}
                    <Link to="/" className={ns.logoLink}>
                        <div className={ns.logoContainer}>
                            <div className={ns.logoImageWrapper}>
                                <img src={logoImg} alt="MediCare logo" className={ns.logoImage} />
                            </div>
                        </div>
                        <div className={ns.logoTextContainer}>
                            <div className={ns.logoTitle}>MediCare</div>
                            <div className={ns.logoSubtitle}>Health Care Solutions</div>
                        </div>
                    </Link>

                    {/* Desktop nav */}
                    <nav className={ns.desktopNav}>
                        <div className={ns.navItemsContainer}>
                            {navLinks.map((link) => (
                                <NavLink
                                    key={link.path}
                                    to={link.path}
                                    end={link.path === "/"}
                                    className={({ isActive }) =>
                                        `${ns.navItem} ${isActive ? ns.navItemActive : ns.navItemInactive}`
                                    }
                                >
                                    {link.name}
                                </NavLink>
                            ))}
                        </div>
                    </nav>

                    {/* Right side */}
                    <div className={ns.rightContainer}>
                        {isAuthenticated ? (
                            <>
                                <Link to={portalLink.to} className={ns.doctorAdminButton}>
                                    <PortalIcon className={ns.doctorAdminIcon} />
                                    <span className={ns.doctorAdminText}>{portalLink.label}</span>
                                </Link>
                                <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
                                    <span className="truncate max-w-[120px]">{user?.name || user?.email}</span>
                                </div>
                                <button
                                    onClick={handleLogout}
                                    className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-rose-600 border border-rose-200 hover:bg-rose-50 transition cursor-pointer"
                                    title="Logout"
                                >
                                    <LogOut className="w-3.5 h-3.5" />
                                    Logout
                                </button>
                            </>
                        ) : (
                            <Link to="/login" className={`${ns.loginButton} cursor-pointer`}>
                                <LogIn className={ns.loginIcon} />
                                Login
                            </Link>
                        )}

                        {/* Mobile toggle */}
                        <button className={ns.mobileToggle} onClick={() => setOpen(!open)}>
                            {open ? <X className={ns.toggleIcon} /> : <Menu className={ns.toggleIcon} />}
                        </button>
                    </div>
                </div>

                {/* Mobile menu */}
                {open && (
                    <div className={ns.mobileMenu}>
                        {navLinks.map((link) => (
                            <NavLink
                                key={link.path}
                                to={link.path}
                                end={link.path === "/"}
                                onClick={() => setOpen(false)}
                                className={({ isActive }) =>
                                    `${ns.mobileMenuItem} ${isActive ? ns.mobileMenuItemActive : ns.mobileMenuItemInactive}`
                                }
                            >
                                {link.name}
                            </NavLink>
                        ))}

                        {isAuthenticated ? (
                            <>
                                <NavLink
                                    to={portalLink.to}
                                    onClick={() => setOpen(false)}
                                    className={({ isActive }) =>
                                        `${ns.mobileMenuItem} ${isActive ? ns.mobileMenuItemActive : ns.mobileMenuItemInactive}`
                                    }
                                >
                                    {portalLink.label}
                                </NavLink>
                                <div className="px-4 pt-2 flex items-center justify-between gap-2">
                                    <span className="text-xs font-semibold text-emerald-900 truncate">
                                        {user?.name || user?.email}
                                    </span>
                                    <button
                                        onClick={handleLogout}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-rose-600 border border-rose-200 hover:bg-rose-50 transition cursor-pointer"
                                    >
                                        <LogOut className="w-3.5 h-3.5" /> Logout
                                    </button>
                                </div>
                            </>
                        ) : (
                            <div className={ns.mobileLoginContainer}>
                                <Link to="/login" className={ns.mobileLoginButton} onClick={() => setOpen(false)}>
                                    <LogIn className="w-4 h-4" /> Login
                                </Link>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </header>
    )
}

export default Navbar
