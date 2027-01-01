import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Pill,
  Search,
  X,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Package,
} from 'lucide-react'
import { api } from '../utils/api'
import { currency } from '../utils/format'
import { launchRazorpayCheckout } from '../utils/razorpay'
import { useAuth } from '../context/AuthContext'
import { sanitizePhoneInput, validateBookingField } from '../utils/validation'

const Pharmacy = () => {
  const { user, isAuthenticated } = useAuth()

  const [medicines, setMedicines] = useState([])
  const [categories, setCategories] = useState([])
  const [selectedCategory, setSelectedCategory] = useState("All")
  const [query, setQuery] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  // Cart state: array of { medicine, quantity }
  const [cart, setCart] = useState([])
  const [cartOpen, setCartOpen] = useState(false)

  // Prescriptions (doctor permission required to purchase)
  const [prescriptions, setPrescriptions] = useState([])
  const [selectedRxId, setSelectedRxId] = useState("")
  const [loadingRx, setLoadingRx] = useState(false)

  // Checkout form state
  const [form, setForm] = useState({
    patientName: "",
    mobile: "",
    email: "",
    address: "",
    notes: "",
  })
  const [paymentMethod, setPaymentMethod] = useState("Cash")
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [orderError, setOrderError] = useState("")
  const [orderSuccess, setOrderSuccess] = useState("")

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        patientName: prev.patientName || user.name || "",
        mobile: prev.mobile || user.phone || "",
        email: prev.email || user.email || "",
      }))
    }
  }, [user])

  useEffect(() => {
    if (!isAuthenticated) {
      setPrescriptions([])
      setSelectedRxId("")
      return
    }
    let active = true
    setLoadingRx(true)
    api.get("/pharmacy/prescriptions/me")
      .then((res) => {
        if (!active) return
        const all = res.prescriptions || res.data || []
        const now = new Date()
        const valid = all.filter(
          (rx) => rx.status === "Active" && (!rx.expiresAt || new Date(rx.expiresAt) >= now)
        )
        setPrescriptions(valid)
        if (valid.length === 1) setSelectedRxId(valid[0]._id)
      })
      .catch(() => {
        if (active) setPrescriptions([])
      })
      .finally(() => {
        if (active) setLoadingRx(false)
      })
    return () => { active = false }
  }, [isAuthenticated])

  const selectedRx = useMemo(
    () => prescriptions.find((rx) => rx._id === selectedRxId) || null,
    [prescriptions, selectedRxId]
  )

  const prescribedQtyMap = useMemo(() => {
    const map = new Map()
    if (!selectedRx) return map
    ;(selectedRx.items || []).forEach((item) => {
      map.set(String(item.medicineId), item.maxQuantity)
    })
    return map
  }, [selectedRx])

  const loadPrescribedItemsToCart = (rx) => {
    if (!rx) return
    setSelectedRxId(rx._id)
    const nextCart = []
    for (const pItem of rx.items || []) {
      const med = medicines.find((m) => String(m._id) === String(pItem.medicineId))
      if (!med || med.stock <= 0) continue
      const qty = Math.min(pItem.maxQuantity, med.stock)
      nextCart.push({ medicine: med, quantity: qty })
    }
    setCart(nextCart)
    setOrderError("")
    setOrderSuccess("")
    setCartOpen(true)
  }

  const cartViolations = useMemo(() => {
    if (!selectedRx) return []
    const issues = []
    for (const { medicine, quantity } of cart) {
      const maxAllowed = prescribedQtyMap.get(String(medicine._id))
      if (maxAllowed === undefined) {
        issues.push(`"${medicine.name}" is not approved on the selected prescription.`)
      } else if (quantity > maxAllowed) {
        issues.push(`"${medicine.name}" exceeds prescribed limit (max ${maxAllowed}).`)
      }
    }
    return issues
  }, [cart, selectedRx, prescribedQtyMap])

  const loadMedicines = async (q = "", cat = "All") => {
    setLoading(true)
    setError("")
    try {
      const params = new URLSearchParams({ active: "true" })
      if (q.trim()) params.set("q", q.trim())
      if (cat && cat !== "All") params.set("category", cat)
      const res = await api.get(`/pharmacy/medicines?${params}`)
      setMedicines(res.data || res.medicines || [])
      if (Array.isArray(res.categories)) {
        setCategories(res.categories)
      }
    } catch (err) {
      setError(err.message || "Could not load medicines.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const t = setTimeout(() => loadMedicines(query, selectedCategory), query ? 300 : 0)
    return () => clearTimeout(t)
  }, [query, selectedCategory])

  const getCartQty = (medId) => {
    const found = cart.find((item) => item.medicine._id === medId)
    return found ? found.quantity : 0
  }

  const addToCart = (medicine) => {
    if (!medicine || medicine.stock <= 0) return
    setCart((prev) => {
      const existing = prev.find((item) => item.medicine._id === medicine._id)
      if (existing) {
        if (existing.quantity >= medicine.stock || existing.quantity >= 50) return prev
        return prev.map((item) =>
          item.medicine._id === medicine._id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      }
      return [...prev, { medicine, quantity: 1 }]
    })
  }

  const updateCartQty = (medId, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.medicine._id !== medId) return item
          const nextQty = item.quantity + delta
          if (nextQty <= 0) return null
          const maxQty = Math.min(item.medicine.stock || 50, 50)
          return { ...item, quantity: Math.min(nextQty, maxQty) }
        })
        .filter(Boolean)
    )
  }

  const removeFromCart = (medId) => {
    setCart((prev) => prev.filter((item) => item.medicine._id !== medId))
  }

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  )
  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + Number(item.medicine.price || 0) * item.quantity, 0),
    [cart]
  )
  const hasRxItem = useMemo(
    () => cart.some((item) => item.medicine.requiresPrescription),
    [cart]
  )

  const updateField = (key, rawValue) => {
    const value = key === "mobile" ? sanitizePhoneInput(rawValue) : rawValue
    setForm((prev) => ({ ...prev, [key]: value }))
    if (fieldErrors[key]) {
      if (key === "address") {
        setFieldErrors((prev) => ({
          ...prev,
          address: value.trim().length >= 5 ? "" : "Enter a delivery address (at least 5 characters).",
        }))
      } else {
        setFieldErrors((prev) => ({ ...prev, [key]: validateBookingField(key, value) }))
      }
    }
    if (orderError) setOrderError("")
  }

  const handleCheckout = async (e) => {
    e.preventDefault()
    setOrderError("")
    setOrderSuccess("")

    if (!isAuthenticated) {
      setOrderError("Please sign in to place your pharmacy order.")
      return
    }
    if (!selectedRx) {
      setOrderError("A valid doctor prescription is required to buy items from the pharmacy.")
      return
    }
    if (cartViolations.length > 0) {
      setOrderError(cartViolations[0])
      return
    }
    if (cart.length === 0) {
      setOrderError("Your cart is empty.")
      return
    }

    const errs = {}
    const nameErr = validateBookingField("patientName", form.patientName)
    const mobileErr = validateBookingField("mobile", form.mobile)
    const emailErr = validateBookingField("email", form.email)
    if (nameErr) errs.patientName = nameErr
    if (mobileErr) errs.mobile = mobileErr
    if (emailErr) errs.email = emailErr
    if (form.address.trim().length < 5) {
      errs.address = "Enter a delivery address (at least 5 characters)."
    }

    setFieldErrors(errs)
    if (Object.keys(errs).length > 0) {
      setOrderError("Please fix the highlighted fields.")
      return
    }

    setSubmitting(true)
    try {
      const res = await api.post("/pharmacy/orders", {
        prescriptionId: selectedRx._id,
        patientName: form.patientName.trim(),
        mobile: form.mobile.trim(),
        email: form.email.trim(),
        address: form.address.trim(),
        notes: form.notes.trim(),
        paymentMethod,
        items: cart.map((item) => ({
          medicineId: item.medicine._id,
          quantity: item.quantity,
        })),
      })

      const createdOrder = res.order || res.data
      if (res.razorpayOrder && res.keyId && createdOrder?._id) {
        await launchRazorpayCheckout({
          kind: "pharmacy",
          recordId: createdOrder._id,
          keyId: res.keyId,
          razorpayOrder: res.razorpayOrder,
          description: `MediCare Pharmacy Order (${cart.length} item${cart.length === 1 ? "" : "s"})`,
          prefill: {
            name: form.patientName.trim(),
            email: form.email.trim(),
            contact: form.mobile.trim(),
          },
        })
      }

      setCart([])
      setPrescriptions((prev) => prev.filter((rx) => rx._id !== selectedRx._id))
      setSelectedRxId("")
      setForm((prev) => ({ ...prev, address: "", notes: "" }))
      setOrderSuccess(
        paymentMethod === "Online"
          ? "Payment verified & order confirmed! Track it in My Appointments."
          : "Order placed successfully! Track it in My Appointments."
      )
      loadMedicines(query, selectedCategory)
    } catch (err) {
      setOrderError(err.message || "Could not place order.")
    } finally {
      setSubmitting(false)
    }
  }

  const allCategories = ["All", ...categories]

  return (
    <div className="min-h-screen bg-linear-to-br from-emerald-50/50 via-teal-50/20 to-white py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold uppercase tracking-wider mb-3">
              <Pill className="w-3.5 h-3.5" /> MediCare Pharmacy
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-emerald-950 tracking-tight">
              Medicines & Healthcare Essentials
            </h1>
            <p className="text-emerald-800/75 mt-2 text-sm sm:text-base max-w-2xl">
              Order genuine medicines, vitamins, and first-aid supplies with cash on delivery.
            </p>
          </div>

          <button
            type="button"
            onClick={() => { setCartOpen(true); setOrderError(""); setOrderSuccess("") }}
            className="inline-flex items-center gap-2.5 self-start md:self-auto px-5 py-3 rounded-full bg-emerald-600 text-white font-semibold text-sm shadow-md hover:bg-emerald-700 transition cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Cart</span>
            <span className="px-2 py-0.5 rounded-full bg-white text-emerald-700 text-xs font-bold">
              {cartCount}
            </span>
          </button>
        </div>

        {/* Doctor Prescription Notice Banner */}
        <div className={`mb-6 rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          isAuthenticated && prescriptions.length > 0
            ? "bg-emerald-50 border-emerald-200 text-emerald-900"
            : "bg-amber-50 border-amber-200 text-amber-900"
        }`}>
          <div className="flex items-start gap-2.5 text-sm">
            <FileText className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              {!isAuthenticated ? (
                <p>
                  <strong>Doctor permission required:</strong> Sign in and have an active doctor prescription to purchase medicines from the pharmacy.
                </p>
              ) : loadingRx ? (
                <p>Checking your active doctor prescriptions...</p>
              ) : prescriptions.length > 0 ? (
                <p>
                  <strong>{prescriptions.length} active {prescriptions.length === 1 ? "prescription" : "prescriptions"} found!</strong>{" "}
                  Only medicines approved by your doctor can be purchased.
                </p>
              ) : (
                <p>
                  <strong>Prescription required to buy:</strong> You don&apos;t have an active doctor prescription yet. Book a doctor consultation to get permission to order medicines.
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            {isAuthenticated && prescriptions.length > 0 ? (
              <button
                type="button"
                onClick={() => loadPrescribedItemsToCart(selectedRx || prescriptions[0])}
                className="px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition cursor-pointer"
              >
                Load Prescribed Items
              </button>
            ) : (
              <Link
                to="/doctors"
                className="px-4 py-2 rounded-full bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition"
              >
                Consult a Doctor
              </Link>
            )}
          </div>
        </div>

        {/* Search */}
        <div className="max-w-xl mb-6">
          <div className="relative">
            <Search className="w-5 h-5 text-emerald-500 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search medicines, brands, or categories..."
              className="w-full pl-12 pr-10 py-3 rounded-full bg-white border border-emerald-200 shadow-xs text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 transition"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-emerald-700 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Pills */}
        {categories.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-8">
            {allCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold border transition cursor-pointer ${
                  selectedCategory === cat
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                    : "bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="max-w-md mx-auto text-center bg-rose-50 border border-rose-200 rounded-2xl p-6 mb-8">
            <p className="text-rose-700 text-sm mb-3">{error}</p>
            <button
              onClick={() => loadMedicines(query, selectedCategory)}
              className="px-5 py-2 rounded-full bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Medicine Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="bg-white rounded-3xl border border-emerald-100 p-5 animate-pulse">
                <div className="w-full h-36 rounded-2xl bg-emerald-50 mb-4" />
                <div className="h-4 w-3/4 bg-emerald-50 rounded mb-2" />
                <div className="h-3 w-1/2 bg-gray-100 rounded mb-4" />
                <div className="h-9 w-full bg-emerald-50 rounded-full" />
              </div>
            ))}
          </div>
        ) : medicines.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-3xl border border-emerald-100 max-w-lg mx-auto px-6">
            <Package className="w-12 h-12 text-emerald-200 mx-auto mb-3" />
            <p className="text-gray-600 font-medium">
              {query || selectedCategory !== "All"
                ? "No medicines match your filter."
                : "No medicines available yet."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {medicines.map((med) => {
              const outOfStock = med.stock <= 0
              const qtyInCart = getCartQty(med._id)

              return (
                <div
                  key={med._id}
                  className="bg-white rounded-3xl border border-emerald-100 shadow-xs hover:shadow-md transition overflow-hidden flex flex-col"
                >
                  <div className="relative h-40 bg-emerald-50/70 flex items-center justify-center overflow-hidden">
                    {med.imageUrl ? (
                      <img src={med.imageUrl} alt={med.name} className="w-full h-full object-cover" />
                    ) : (
                      <Pill className="w-12 h-12 text-emerald-400" />
                    )}

                    <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/95 text-emerald-800 border border-emerald-200">
                      {med.category}
                    </span>

                    {med.requiresPrescription && (
                      <span
                        className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200"
                        title="Prescription required"
                      >
                        <FileText className="w-3 h-3" /> Rx
                      </span>
                    )}
                  </div>

                  <div className="p-5 flex-1 flex flex-col">
                    <h2 className="text-base font-bold text-emerald-950 leading-snug">{med.name}</h2>
                    <p className="text-xs text-gray-500 mt-1">
                      {med.unit || "Standard pack"}
                      {med.manufacturer ? ` · ${med.manufacturer}` : ""}
                    </p>
                    {med.description && (
                      <p className="text-xs text-gray-600 mt-2 line-clamp-2">{med.description}</p>
                    )}

                    <div className="flex items-center justify-between mt-4 mb-4">
                      <span className="text-lg font-extrabold text-emerald-900">{currency(med.price)}</span>
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                          outOfStock
                            ? "bg-rose-50 text-rose-600 border border-rose-200"
                            : med.stock <= 10
                              ? "bg-amber-50 text-amber-700 border border-amber-200"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        }`}
                      >
                        {outOfStock ? "Out of stock" : med.stock <= 10 ? `Only ${med.stock} left` : "In stock"}
                      </span>
                    </div>

                    <div className="mt-auto">
                      {outOfStock ? (
                        <button
                          type="button"
                          disabled
                          className="w-full py-2.5 rounded-full bg-gray-100 text-gray-400 text-sm font-semibold cursor-not-allowed"
                        >
                          Out of Stock
                        </button>
                      ) : qtyInCart > 0 ? (
                        <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-full p-1">
                          <button
                            type="button"
                            onClick={() => updateCartQty(med._id, -1)}
                            className="w-8 h-8 rounded-full bg-white text-emerald-700 flex items-center justify-center shadow-xs hover:bg-emerald-100 cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="text-sm font-bold text-emerald-900">{qtyInCart}</span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(med._id, 1)}
                            disabled={qtyInCart >= med.stock}
                            className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => addToCart(med)}
                          className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition cursor-pointer"
                        >
                          <Plus className="w-4 h-4" /> Add to Cart
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Cart & Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
          <div className="bg-white w-full max-w-md h-full shadow-2xl flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-emerald-100">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-emerald-600" />
                <h2 className="text-lg font-extrabold text-emerald-950">Your Cart ({cartCount})</h2>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="p-2 rounded-full hover:bg-gray-100 text-gray-500 cursor-pointer"
                aria-label="Close cart"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
              {orderSuccess && (
                <div className="flex items-start gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-3.5 text-sm">
                  <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
                  <div>
                    <p className="font-semibold">{orderSuccess}</p>
                    <Link
                      to="/my-appointments"
                      onClick={() => setCartOpen(false)}
                      className="text-xs font-bold underline mt-1 inline-block"
                    >
                      View My Orders
                    </Link>
                  </div>
                </div>
              )}

              {cart.length === 0 ? (
                <div className="text-center py-12">
                  <ShoppingCart className="w-12 h-12 text-emerald-100 mx-auto mb-3" />
                  <p className="text-sm text-gray-500">Your pharmacy cart is empty.</p>
                </div>
              ) : (
                <>
                  {/* Items list */}
                  <div className="space-y-3">
                    {cart.map(({ medicine, quantity }) => (
                      <div
                        key={medicine._id}
                        className="flex items-center gap-3 p-3 rounded-2xl border border-emerald-100 bg-emerald-50/30"
                      >
                        <div className="w-12 h-12 rounded-xl bg-white border border-emerald-100 flex items-center justify-center overflow-hidden shrink-0">
                          {medicine.imageUrl ? (
                            <img src={medicine.imageUrl} alt={medicine.name} className="w-full h-full object-cover" />
                          ) : (
                            <Pill className="w-5 h-5 text-emerald-400" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-gray-900 truncate">{medicine.name}</p>
                          <p className="text-xs text-gray-500">
                            {currency(medicine.price)} × {quantity} ={" "}
                            <strong className="text-emerald-800">
                              {currency(medicine.price * quantity)}
                            </strong>
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateCartQty(medicine._id, -1)}
                            className="w-6 h-6 rounded-full bg-white border border-emerald-200 flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs font-bold w-5 text-center">{quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(medicine._id, 1)}
                            disabled={quantity >= medicine.stock}
                            className="w-6 h-6 rounded-full bg-white border border-emerald-200 flex items-center justify-center disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFromCart(medicine._id)}
                            className="p-1 text-rose-500 hover:bg-rose-50 rounded-full ml-1 cursor-pointer"
                            aria-label="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {hasRxItem && (
                    <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-3 text-xs">
                      <FileText className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        One or more items require a prescription. Please keep a valid doctor&apos;s prescription ready at delivery.
                      </span>
                    </div>
                  )}

                  {/* Doctor Prescription Selection (Required) */}
                  <div className={`rounded-2xl border p-3.5 space-y-2 ${
                    selectedRx
                      ? "bg-emerald-50 border-emerald-200"
                      : "bg-amber-50 border-amber-200"
                  }`}>
                    <label className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 text-gray-800">
                      <FileText className="w-3.5 h-3.5" /> Doctor Prescription (Required)
                    </label>
                    {!isAuthenticated ? (
                      <p className="text-xs text-amber-800">Sign in to select your doctor&apos;s prescription.</p>
                    ) : prescriptions.length === 0 ? (
                      <div className="text-xs text-amber-900 space-y-1.5">
                        <p>No active prescription found. You cannot buy items without a doctor&apos;s permission.</p>
                        <Link
                          to="/doctors"
                          onClick={() => setCartOpen(false)}
                          className="inline-block font-bold underline"
                        >
                          Book a Doctor Consultation →
                        </Link>
                      </div>
                    ) : (
                      <>
                        <select
                          className="input text-xs py-2"
                          value={selectedRxId}
                          onChange={(e) => { setSelectedRxId(e.target.value); setOrderError("") }}
                        >
                          <option value="">Select a prescription...</option>
                          {prescriptions.map((rx) => (
                            <option key={rx._id} value={rx._id}>
                              Dr. {rx.doctorName} — {(rx.items || []).length} med(s) (valid till {new Date(rx.expiresAt).toLocaleDateString()})
                            </option>
                          ))}
                        </select>
                        {selectedRx && (
                          <p className="text-[11px] text-emerald-800">
                            Approved: {(selectedRx.items || []).map((i) => `${i.name} (max ${i.maxQuantity})`).join(", ")}
                          </p>
                        )}
                      </>
                    )}
                    {cartViolations.length > 0 && (
                      <ul className="text-xs text-rose-700 font-medium list-disc pl-4 space-y-0.5 pt-1">
                        {cartViolations.map((msg, i) => <li key={i}>{msg}</li>)}
                      </ul>
                    )}
                  </div>

                  {/* Checkout Form */}
                  <form id="pharmacy-checkout-form" onSubmit={handleCheckout} noValidate className="space-y-3 pt-2 border-t border-emerald-100">
                    <h3 className="text-sm font-bold text-emerald-950">Delivery & Payment Details</h3>

                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { value: "Cash", label: "Cash on Delivery" },
                        { value: "Online", label: "Pay Online (Razorpay)" },
                      ].map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => { setPaymentMethod(opt.value); setOrderError("") }}
                          className={`py-2 px-3 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                            paymentMethod === opt.value
                              ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                              : "bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <div>
                      <input
                        className={`input ${fieldErrors.patientName ? "input-error" : ""}`}
                        placeholder="Full name *"
                        value={form.patientName}
                        onChange={(e) => updateField("patientName", e.target.value)}
                      />
                      {fieldErrors.patientName && <p className="text-xs text-rose-600 mt-1">{fieldErrors.patientName}</p>}
                    </div>

                    <div>
                      <input
                        type="tel"
                        inputMode="tel"
                        maxLength={20}
                        className={`input ${fieldErrors.mobile ? "input-error" : ""}`}
                        placeholder="Mobile number *"
                        value={form.mobile}
                        onChange={(e) => updateField("mobile", e.target.value)}
                      />
                      {fieldErrors.mobile && <p className="text-xs text-rose-600 mt-1">{fieldErrors.mobile}</p>}
                    </div>

                    <div>
                      <input
                        type="email"
                        className={`input ${fieldErrors.email ? "input-error" : ""}`}
                        placeholder="Email (optional)"
                        value={form.email}
                        onChange={(e) => updateField("email", e.target.value)}
                      />
                      {fieldErrors.email && <p className="text-xs text-rose-600 mt-1">{fieldErrors.email}</p>}
                    </div>

                    <div>
                      <textarea
                        rows={2}
                        className={`input resize-none ${fieldErrors.address ? "input-error" : ""}`}
                        placeholder="Delivery address *"
                        value={form.address}
                        onChange={(e) => updateField("address", e.target.value)}
                      />
                      {fieldErrors.address && <p className="text-xs text-rose-600 mt-1">{fieldErrors.address}</p>}
                    </div>

                    <input
                      className="input"
                      placeholder="Order notes (optional)"
                      value={form.notes}
                      onChange={(e) => updateField("notes", e.target.value)}
                    />

                    {orderError && (
                      <div className="flex items-start gap-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-3 text-xs">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{orderError}</span>
                      </div>
                    )}
                  </form>
                </>
              )}
            </div>

            {cart.length > 0 && (
              <div className="px-6 py-4 border-t border-emerald-100 bg-emerald-50/40 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-gray-700">
                    Total ({paymentMethod === "Online" ? "Razorpay Online" : "Cash on Delivery"})
                  </span>
                  <span className="text-xl font-extrabold text-emerald-950">{currency(cartTotal)}</span>
                </div>

                {isAuthenticated ? (
                  <button
                    type="submit"
                    form="pharmacy-checkout-form"
                    disabled={submitting || !selectedRx || cartViolations.length > 0}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-full bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    {submitting
                      ? "Placing Order..."
                      : !selectedRx
                        ? "Doctor Prescription Required"
                        : cartViolations.length > 0
                          ? "Cart Not Approved by Prescription"
                          : paymentMethod === "Online"
                            ? `Pay Online (${currency(cartTotal)})`
                            : `Place Order (${currency(cartTotal)})`}
                  </button>
                ) : (
                  <Link
                    to="/login"
                    state={{ from: "/pharmacy" }}
                    onClick={() => setCartOpen(false)}
                    className="w-full inline-flex items-center justify-center py-3 rounded-full bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 transition"
                  >
                    Sign in to Place Order
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default Pharmacy
