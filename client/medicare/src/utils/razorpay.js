import { api } from './api'

const RAZORPAY_SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js"

let scriptPromise = null

export function loadRazorpayScript() {
  if (typeof window !== "undefined" && window.Razorpay) {
    return Promise.resolve(true)
  }

  if (scriptPromise) return scriptPromise

  scriptPromise = new Promise((resolve) => {
    const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT_URL}"]`)
    if (existing) {
      existing.addEventListener("load", () => resolve(true))
      existing.addEventListener("error", () => resolve(false))
      return
    }

    const script = document.createElement("script")
    script.src = RAZORPAY_SCRIPT_URL
    script.async = true
    script.onload = () => resolve(true)
    script.onerror = () => {
      scriptPromise = null
      resolve(false)
    }
    document.body.appendChild(script)
  })

  return scriptPromise
}

/**
 * Opens the Razorpay Checkout popup and verifies the payment on the server.
 * Resolves to the verification API response, or rejects with a user-friendly Error.
 */
export async function launchRazorpayCheckout({
  kind, // "appointment" | "service" | "pharmacy"
  recordId,
  keyId,
  razorpayOrder,
  description,
  prefill = {},
}) {
  const loaded = await loadRazorpayScript()
  if (!loaded || !window.Razorpay) {
    await api.post("/payments/cancel", { kind, recordId }).catch(() => {})
    throw new Error("Could not load Razorpay checkout. Please check your internet connection.")
  }

  return new Promise((resolve, reject) => {
    let settled = false

    const rzp = new window.Razorpay({
      key: keyId,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency || "INR",
      name: "MediCare Hospital",
      description: description || "MediCare Payment",
      order_id: razorpayOrder.id,
      prefill: {
        name: prefill.name || "",
        email: prefill.email || "",
        contact: prefill.contact || "",
      },
      theme: {
        color: "#059669",
      },
      handler: async (response) => {
        if (settled) return
        settled = true
        try {
          const verified = await api.post("/payments/verify", {
            kind,
            recordId,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          })
          resolve(verified)
        } catch (err) {
          reject(new Error(err.message || "Payment verification failed. Please contact support."))
        }
      },
      modal: {
        ondismiss: async () => {
          if (settled) return
          settled = true
          await api.post("/payments/cancel", { kind, recordId }).catch(() => {})
          reject(new Error("Payment was canceled. You can try again anytime."))
        },
      },
    })

    rzp.on("payment.failed", async (resp) => {
      if (settled) return
      settled = true
      await api.post("/payments/cancel", { kind, recordId }).catch(() => {})
      const msg = resp?.error?.description || "Payment failed. Please try again."
      reject(new Error(msg))
    })

    rzp.open()
  })
}
