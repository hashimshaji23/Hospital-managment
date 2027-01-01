import mongoose from "mongoose";
import Appointment from "../models/Appointment.js";
import ServiceAppointment from "../models/serviceAppointment.js";
import PharmacyOrder from "../models/PharmacyOrder.js";
import Medicine from "../models/Medicine.js";
import Prescription from "../models/Prescription.js";
import {
  getRazorpayKeys,
  isRazorpayConfigured,
  verifyRazorpaySignature,
} from "../utils/razorpay.js";

function resolveUserId(req) {
  return req.user?.id || (req.user?._id ? req.user._id.toString() : null) || null;
}

async function restoreOrderStock(items = []) {
  for (const item of items) {
    if (!item?.medicineId || !item?.quantity) continue;
    await Medicine.findByIdAndUpdate(item.medicineId, {
      $inc: { stock: Number(item.quantity) },
    });
  }
}

// GET /api/payments/config (public)
// Exposes only whether Razorpay is enabled and the public Key ID (never the secret).
export function getPaymentConfig(req, res) {
  const { keyId } = getRazorpayKeys();
  const enabled = isRazorpayConfigured();
  return res.json({
    success: true,
    enabled,
    provider: "razorpay",
    keyId: enabled ? keyId : null,
  });
}

// POST /api/payments/verify (authenticated)
// Verifies Razorpay HMAC signature and marks the linked record as Paid + Confirmed.
export async function verifyPayment(req, res) {
  try {
    const userId = resolveUserId(req);
    if (!userId) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }

    const {
      kind, // "appointment" | "service" | "pharmacy"
      recordId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body || {};

    if (!["appointment", "service", "pharmacy"].includes(kind)) {
      return res.status(400).json({ success: false, message: "Invalid payment type." });
    }

    if (!recordId || !mongoose.isValidObjectId(recordId)) {
      return res.status(400).json({ success: false, message: "Invalid record ID." });
    }

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: "Missing Razorpay payment verification details.",
      });
    }

    const isValid = verifyRazorpaySignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });

    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: "Payment verification failed: invalid signature.",
      });
    }

    const now = new Date();

    if (kind === "appointment") {
      const appt = await Appointment.findById(recordId);
      if (!appt) {
        return res.status(404).json({ success: false, message: "Appointment not found." });
      }
      if (!req.isAdmin && String(appt.createdBy) !== String(userId)) {
        return res.status(403).json({ success: false, message: "Not authorized for this appointment." });
      }
      if (appt.sessionId && appt.sessionId !== razorpay_order_id) {
        return res.status(400).json({ success: false, message: "Order ID mismatch." });
      }

      appt.payment.method = "Online";
      appt.payment.status = "Paid";
      appt.payment.providerId = razorpay_payment_id;
      appt.sessionId = razorpay_order_id;
      appt.paidAt = now;
      if (appt.status === "Pending") appt.status = "Confirmed";
      await appt.save();

      return res.json({
        success: true,
        message: "Payment verified and appointment confirmed!",
        appointment: appt,
      });
    }

    if (kind === "service") {
      const svcAppt = await ServiceAppointment.findById(recordId);
      if (!svcAppt) {
        return res.status(404).json({ success: false, message: "Service appointment not found." });
      }
      if (!req.isAdmin && String(svcAppt.createdBy) !== String(userId)) {
        return res.status(403).json({ success: false, message: "Not authorized for this booking." });
      }
      if (svcAppt.payment?.sessionId && svcAppt.payment.sessionId !== razorpay_order_id) {
        return res.status(400).json({ success: false, message: "Order ID mismatch." });
      }

      svcAppt.payment.method = "Online";
      svcAppt.payment.status = "Paid";
      svcAppt.payment.providerId = razorpay_payment_id;
      svcAppt.payment.sessionId = razorpay_order_id;
      svcAppt.payment.paidAt = now;
      if (svcAppt.status === "Pending") svcAppt.status = "Confirmed";
      await svcAppt.save();

      return res.json({
        success: true,
        message: "Payment verified and service booking confirmed!",
        appointment: svcAppt,
      });
    }

    // kind === "pharmacy"
    const order = await PharmacyOrder.findById(recordId);
    if (!order) {
      return res.status(404).json({ success: false, message: "Pharmacy order not found." });
    }
    if (!req.isAdmin && String(order.createdBy) !== String(userId)) {
      return res.status(403).json({ success: false, message: "Not authorized for this order." });
    }
    if (order.payment?.orderId && order.payment.orderId !== razorpay_order_id) {
      return res.status(400).json({ success: false, message: "Order ID mismatch." });
    }

    order.payment.method = "Online";
    order.payment.status = "Paid";
    order.payment.providerId = razorpay_payment_id;
    order.payment.orderId = razorpay_order_id;
    order.payment.paidAt = now;
    if (order.status === "Pending") order.status = "Confirmed";
    await order.save();

    return res.json({
      success: true,
      message: "Payment verified and pharmacy order confirmed!",
      order,
    });
  } catch (err) {
    console.error("verifyPayment error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// POST /api/payments/cancel (authenticated)
// Called when the user dismisses or fails the Razorpay checkout modal.
// Cancels the unpaid record (and for pharmacy orders, restores stock & prescription).
export async function cancelUnpaidPayment(req, res) {
  try {
    const userId = resolveUserId(req);
    if (!userId) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }

    const { kind, recordId } = req.body || {};
    if (!["appointment", "service", "pharmacy"].includes(kind)) {
      return res.status(400).json({ success: false, message: "Invalid payment type." });
    }
    if (!recordId || !mongoose.isValidObjectId(recordId)) {
      return res.status(400).json({ success: false, message: "Invalid record ID." });
    }

    if (kind === "appointment") {
      const appt = await Appointment.findById(recordId);
      if (!appt) return res.json({ success: true });
      if (!req.isAdmin && String(appt.createdBy) !== String(userId)) {
        return res.status(403).json({ success: false, message: "Not authorized." });
      }
      if (appt.payment?.status === "Paid") {
        return res.status(400).json({ success: false, message: "Payment already completed." });
      }
      appt.status = "Canceled";
      appt.payment.status = "Failed";
      await appt.save();
      return res.json({ success: true, message: "Unpaid appointment canceled." });
    }

    if (kind === "service") {
      const svcAppt = await ServiceAppointment.findById(recordId);
      if (!svcAppt) return res.json({ success: true });
      if (!req.isAdmin && String(svcAppt.createdBy) !== String(userId)) {
        return res.status(403).json({ success: false, message: "Not authorized." });
      }
      if (svcAppt.payment?.status === "Paid") {
        return res.status(400).json({ success: false, message: "Payment already completed." });
      }
      svcAppt.status = "Canceled";
      svcAppt.payment.status = "Failed";
      await svcAppt.save();
      return res.json({ success: true, message: "Unpaid service booking canceled." });
    }

    const order = await PharmacyOrder.findById(recordId);
    if (!order) return res.json({ success: true });
    if (!req.isAdmin && String(order.createdBy) !== String(userId)) {
      return res.status(403).json({ success: false, message: "Not authorized." });
    }
    if (order.payment?.status === "Paid") {
      return res.status(400).json({ success: false, message: "Payment already completed." });
    }

    if (order.status !== "Canceled") {
      await restoreOrderStock(order.items);
      if (order.prescriptionId) {
        await Prescription.findOneAndUpdate(
          { _id: order.prescriptionId, status: "Used" },
          { $set: { status: "Active", orderId: null } }
        );
      }
    }
    order.status = "Canceled";
    order.payment.status = "Failed";
    await order.save();

    return res.json({ success: true, message: "Unpaid order canceled and stock restored." });
  } catch (err) {
    console.error("cancelUnpaidPayment error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}
