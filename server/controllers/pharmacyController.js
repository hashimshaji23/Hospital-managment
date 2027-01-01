import mongoose from "mongoose";
import Medicine, { MEDICINE_CATEGORIES } from "../models/Medicine.js";
import PharmacyOrder from "../models/PharmacyOrder.js";
import Prescription from "../models/Prescription.js";
import User from "../models/User.js";
import Appointment from "../models/Appointment.js";
import { uploadToCloudinary, deleteFromCloudinary } from "../utils/cloudinary.js";
import { validateBookingDetails } from "../utils/validation.js";
import {
  createRazorpayOrder,
  getRazorpayKeys,
  isRazorpayConfigured,
} from "../utils/razorpay.js";

const ORDER_STATUSES = ["Pending", "Confirmed", "Packed", "Dispatched", "Delivered", "Canceled"];
const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parseBool = (val, fallback = false) => {
  if (val === undefined || val === null || val === "") return fallback;
  if (typeof val === "boolean") return val;
  const s = String(val).toLowerCase();
  if (s === "true" || s === "1" || s === "yes" || s === "active") return true;
  if (s === "false" || s === "0" || s === "no" || s === "inactive") return false;
  return fallback;
};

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

// =====================================================================
// MEDICINES CATALOG
// =====================================================================

// GET /api/pharmacy/medicines (public)
export async function getMedicines(req, res) {
  try {
    const { q = "", category = "", active, inStock } = req.query;
    const match = {};

    if (active === "true") match.isActive = true;
    else if (active === "false") match.isActive = false;

    if (inStock === "true") match.stock = { $gt: 0 };

    if (category && category !== "All" && MEDICINE_CATEGORIES.includes(category)) {
      match.category = category;
    }

    if (q && String(q).trim()) {
      const re = new RegExp(escapeRegex(String(q).trim()), "i");
      match.$or = [{ name: re }, { manufacturer: re }, { description: re }, { category: re }];
    }

    const medicines = await Medicine.find(match).sort({ name: 1 }).lean();

    return res.json({
      success: true,
      data: medicines,
      medicines,
      categories: MEDICINE_CATEGORIES,
      total: medicines.length,
    });
  } catch (err) {
    console.error("getMedicines error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// GET /api/pharmacy/medicines/:id (public)
export async function getMedicineById(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid medicine ID" });
    }

    const medicine = await Medicine.findById(id).lean();
    if (!medicine) {
      return res.status(404).json({ success: false, message: "Medicine not found" });
    }

    return res.json({ success: true, data: medicine });
  } catch (err) {
    console.error("getMedicineById error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// POST /api/pharmacy/medicines (admin)
export async function createMedicine(req, res) {
  try {
    const b = req.body || {};
    const name = String(b.name || "").trim();
    if (!name || name.length < 2) {
      return res.status(400).json({ success: false, message: "Medicine name is required (min 2 characters)." });
    }

    const price = Number(b.price);
    if (!Number.isFinite(price) || price < 0) {
      return res.status(400).json({ success: false, message: "Price must be a valid non-negative number." });
    }

    const stock = Number(b.stock ?? 0);
    if (!Number.isInteger(stock) || stock < 0) {
      return res.status(400).json({ success: false, message: "Stock must be a valid non-negative whole number." });
    }

    const category = MEDICINE_CATEGORIES.includes(b.category) ? b.category : "Other";

    let imageUrl = null;
    let imagePublicId = null;
    if (req.file?.path) {
      try {
        const up = await uploadToCloudinary(req.file.path, "pharmacy");
        imageUrl = up?.secure_url || up?.url || null;
        imagePublicId = up?.public_id || null;
      } catch (uploadErr) {
        console.error("Medicine image upload error:", uploadErr);
        return res.status(502).json({ success: false, message: "Failed to upload medicine image." });
      }
    }

    const medicine = await Medicine.create({
      name,
      category,
      manufacturer: String(b.manufacturer || "").trim(),
      unit: String(b.unit || "Strip of 10").trim(),
      description: String(b.description || "").trim(),
      price,
      stock,
      requiresPrescription: parseBool(b.requiresPrescription, false),
      expiryDate: String(b.expiryDate || "").trim(),
      isActive: parseBool(b.isActive, true),
      imageUrl,
      imagePublicId,
    });

    return res.status(201).json({
      success: true,
      data: medicine,
      message: "Medicine added successfully.",
    });
  } catch (err) {
    console.error("createMedicine error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// PUT /api/pharmacy/medicines/:id (admin)
export async function updateMedicine(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid medicine ID" });
    }

    const existing = await Medicine.findById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: "Medicine not found" });
    }

    const b = req.body || {};

    if (b.name !== undefined) {
      const name = String(b.name || "").trim();
      if (!name || name.length < 2) {
        return res.status(400).json({ success: false, message: "Medicine name must be at least 2 characters." });
      }
      existing.name = name;
    }

    if (b.category !== undefined && MEDICINE_CATEGORIES.includes(b.category)) {
      existing.category = b.category;
    }
    if (b.manufacturer !== undefined) existing.manufacturer = String(b.manufacturer || "").trim();
    if (b.unit !== undefined) existing.unit = String(b.unit || "").trim() || "Strip of 10";
    if (b.description !== undefined) existing.description = String(b.description || "").trim();
    if (b.expiryDate !== undefined) existing.expiryDate = String(b.expiryDate || "").trim();

    if (b.price !== undefined && b.price !== "") {
      const price = Number(b.price);
      if (!Number.isFinite(price) || price < 0) {
        return res.status(400).json({ success: false, message: "Price must be a valid non-negative number." });
      }
      existing.price = price;
    }

    if (b.stock !== undefined && b.stock !== "") {
      const stock = Number(b.stock);
      if (!Number.isInteger(stock) || stock < 0) {
        return res.status(400).json({ success: false, message: "Stock must be a valid non-negative whole number." });
      }
      existing.stock = stock;
    }

    if (b.requiresPrescription !== undefined) {
      existing.requiresPrescription = parseBool(b.requiresPrescription, existing.requiresPrescription);
    }
    if (b.isActive !== undefined) {
      existing.isActive = parseBool(b.isActive, existing.isActive);
    }

    if (req.file?.path) {
      try {
        const up = await uploadToCloudinary(req.file.path, "pharmacy");
        if (up?.secure_url) {
          const prevPublicId = existing.imagePublicId;
          existing.imageUrl = up.secure_url;
          existing.imagePublicId = up.public_id || null;
          if (prevPublicId && prevPublicId !== existing.imagePublicId) {
            deleteFromCloudinary(prevPublicId).catch((e) =>
              console.warn("deleteFromCloudinary warning:", e?.message || e)
            );
          }
        }
      } catch (uploadErr) {
        console.error("Medicine image upload error:", uploadErr);
        return res.status(502).json({ success: false, message: "Failed to upload medicine image." });
      }
    }

    await existing.save();

    return res.json({
      success: true,
      data: existing,
      message: "Medicine updated successfully.",
    });
  } catch (err) {
    console.error("updateMedicine error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// POST /api/pharmacy/medicines/:id/toggle-status (admin)
export async function toggleMedicineStatus(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid medicine ID" });
    }

    const existing = await Medicine.findById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: "Medicine not found" });
    }

    existing.isActive = !existing.isActive;
    await existing.save();

    return res.json({
      success: true,
      data: existing,
      message: `Medicine marked as ${existing.isActive ? "Active" : "Inactive"}.`,
    });
  } catch (err) {
    console.error("toggleMedicineStatus error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// DELETE /api/pharmacy/medicines/:id (admin)
export async function deleteMedicine(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid medicine ID" });
    }

    const existing = await Medicine.findById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: "Medicine not found" });
    }

    if (existing.imagePublicId) {
      try {
        await deleteFromCloudinary(existing.imagePublicId);
      } catch (e) {
        console.warn("Failed to delete medicine image:", e?.message || e);
      }
    }

    await existing.deleteOne();
    return res.json({ success: true, message: "Medicine deleted successfully." });
  } catch (err) {
    console.error("deleteMedicine error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// =====================================================================
// PHARMACY ORDERS
// =====================================================================

// POST /api/pharmacy/orders (authenticated user)
export async function createPharmacyOrder(req, res) {
  const decremented = [];
  try {
    const userId = resolveUserId(req);
    if (!userId) {
      return res.status(401).json({ success: false, message: "Please sign in to place an order." });
    }

    const {
      patientName,
      mobile,
      email = "",
      address = "",
      notes = "",
      items = [],
      prescriptionId,
      paymentMethod = "Cash",
    } = req.body || {};

    const normalizedMethod = paymentMethod === "Online" ? "Online" : "Cash";

    // Require valid doctor prescription / permission before placing any order
    if (!prescriptionId || !mongoose.isValidObjectId(prescriptionId)) {
      return res.status(403).json({
        success: false,
        message: "A valid doctor prescription is required to buy medicines from the pharmacy.",
      });
    }

    const prescription = await Prescription.findById(prescriptionId);
    if (!prescription) {
      return res.status(403).json({
        success: false,
        message: "Prescription not found. Please request a prescription from a doctor.",
      });
    }

    const isOwner = String(prescription.patientUserId) === String(userId);
    if (!isOwner) {
      return res.status(403).json({
        success: false,
        message: "You can only use your own doctor prescription.",
      });
    }

    if (prescription.status !== "Active") {
      return res.status(403).json({
        success: false,
        message: `This prescription is ${prescription.status.toLowerCase()} and cannot be used for a new order.`,
      });
    }

    if (prescription.expiresAt && new Date(prescription.expiresAt) < new Date()) {
      return res.status(403).json({
        success: false,
        message: "This prescription has expired. Please consult a doctor for a new one.",
      });
    }

    const validationError = validateBookingDetails({ patientName, mobile, email });
    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }

    const trimmedAddress = String(address || "").trim();
    if (trimmedAddress.length < 5) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid delivery address (at least 5 characters).",
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: "Your cart is empty." });
    }

    // Build lookup of allowed medicines and max quantities from the prescription
    const allowedMap = new Map();
    for (const pItem of prescription.items) {
      allowedMap.set(String(pItem.medicineId), pItem);
    }

    for (const raw of items) {
      const medId = String(raw?.medicineId || "");
      const qty = Number(raw?.quantity);
      const allowed = allowedMap.get(medId);
      if (!allowed) {
        return res.status(403).json({
          success: false,
          message: "One or more items in your cart are not approved in the selected prescription.",
        });
      }
      if (!Number.isInteger(qty) || qty < 1) {
        return res.status(400).json({ success: false, message: "Quantity must be a positive whole number." });
      }
      if (qty > allowed.maxQuantity) {
        return res.status(403).json({
          success: false,
          message: `Quantity for "${allowed.name}" exceeds the doctor's prescribed limit (${allowed.maxQuantity}).`,
        });
      }
    }

    // If Online payment requested, verify Razorpay is configured before touching stock/prescription
    if (normalizedMethod === "Online" && !isRazorpayConfigured()) {
      return res.status(400).json({
        success: false,
        message:
          "Online payment (Razorpay) is not configured on the server yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to server/.env, or choose Cash on Delivery.",
      });
    }

    // Build authoritative order items and reserve stock atomically
    const orderItems = [];
    let totalAmount = 0;

    for (const raw of items) {
      const medicineId = raw?.medicineId;
      const qty = Number(raw?.quantity);

      if (!medicineId || !mongoose.isValidObjectId(medicineId)) {
        await restoreOrderStock(decremented);
        return res.status(400).json({ success: false, message: "Invalid medicine in cart." });
      }
      if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
        await restoreOrderStock(decremented);
        return res.status(400).json({ success: false, message: "Quantity must be between 1 and 50." });
      }

      const updatedMed = await Medicine.findOneAndUpdate(
        { _id: medicineId, isActive: true, stock: { $gte: qty } },
        { $inc: { stock: -qty } },
        { new: true }
      );

      if (!updatedMed) {
        await restoreOrderStock(decremented);
        const check = await Medicine.findById(medicineId).lean();
        const reason = !check
          ? "One of the medicines in your cart is no longer available."
          : !check.isActive
            ? `"${check.name}" is currently unavailable.`
            : `Insufficient stock for "${check.name}" (available: ${check.stock}).`;
        return res.status(400).json({ success: false, message: reason });
      }

      decremented.push({ medicineId: updatedMed._id, quantity: qty });
      const subtotal = Number(updatedMed.price) * qty;
      totalAmount += subtotal;

      orderItems.push({
        medicineId: updatedMed._id,
        name: updatedMed.name,
        unit: updatedMed.unit || "",
        price: Number(updatedMed.price),
        quantity: qty,
        subtotal,
        imageUrl: updatedMed.imageUrl || "",
      });
    }

    // Atomically mark prescription as Used so it cannot be reused simultaneously
    const claimedPrescription = await Prescription.findOneAndUpdate(
      { _id: prescription._id, status: "Active" },
      { $set: { status: "Used" } },
      { new: true }
    );
    if (!claimedPrescription) {
      await restoreOrderStock(decremented);
      return res.status(409).json({
        success: false,
        message: "This prescription has already been used.",
      });
    }

    let razorpayOrder = null;
    if (normalizedMethod === "Online" && totalAmount > 0) {
      try {
        razorpayOrder = await createRazorpayOrder({
          amountInInr: totalAmount,
          receipt: `pharm_${Date.now()}`,
          notes: {
            kind: "pharmacy",
            patientName: String(patientName).trim(),
            mobile: String(mobile).trim(),
          },
        });
      } catch (rzpErr) {
        await restoreOrderStock(decremented);
        await Prescription.findOneAndUpdate(
          { _id: prescription._id, status: "Used" },
          { $set: { status: "Active", orderId: null } }
        );
        console.error("Razorpay create order error:", rzpErr);
        const message = rzpErr?.error?.description || rzpErr?.message || "Payment gateway error";
        return res.status(502).json({ success: false, message: `Payment provider error: ${message}` });
      }
    }

    const order = await PharmacyOrder.create({
      createdBy: userId,
      prescriptionId: prescription._id,
      prescribedByDoctorName: prescription.doctorName,
      patientName: String(patientName).trim(),
      mobile: String(mobile).trim(),
      email: String(email || "").trim(),
      address: trimmedAddress,
      notes: String(notes || "").trim(),
      items: orderItems,
      totalAmount,
      payment: {
        method: normalizedMethod,
        status: totalAmount === 0 ? "Paid" : "Pending",
        orderId: razorpayOrder?.id || "",
        paidAt: totalAmount === 0 ? new Date() : null,
      },
      status: totalAmount === 0 ? "Confirmed" : "Pending",
    });

    await Prescription.findByIdAndUpdate(prescription._id, { $set: { orderId: order._id } });

    return res.status(201).json({
      success: true,
      data: order,
      order,
      razorpayOrder,
      keyId: razorpayOrder ? getRazorpayKeys().keyId : null,
      message: razorpayOrder ? "Order created. Complete payment to confirm." : "Order placed successfully!",
    });
  } catch (err) {
    await restoreOrderStock(decremented);
    console.error("createPharmacyOrder error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// GET /api/pharmacy/orders/me (authenticated user)
export async function getMyPharmacyOrders(req, res) {
  try {
    const userId = resolveUserId(req);
    if (!userId) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }

    const orders = await PharmacyOrder.find({ createdBy: userId }).sort({ createdAt: -1 }).lean();
    return res.json({ success: true, data: orders, orders });
  } catch (err) {
    console.error("getMyPharmacyOrders error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// GET /api/pharmacy/orders (admin)
export async function getAllPharmacyOrders(req, res) {
  try {
    const { q = "", status = "" } = req.query;
    const filter = {};

    if (status && ORDER_STATUSES.includes(status)) filter.status = status;
    if (q && String(q).trim()) {
      const re = new RegExp(escapeRegex(String(q).trim()), "i");
      filter.$or = [{ patientName: re }, { mobile: re }, { address: re }, { "items.name": re }];
    }

    const orders = await PharmacyOrder.find(filter).sort({ createdAt: -1 }).lean();
    return res.json({ success: true, data: orders, orders, total: orders.length });
  } catch (err) {
    console.error("getAllPharmacyOrders error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// PUT /api/pharmacy/orders/:id (admin)
export async function updatePharmacyOrderStatus(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid order ID" });
    }

    const order = await PharmacyOrder.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    const { status } = req.body || {};
    if (!ORDER_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid order status." });
    }

    const isTerminal = order.status === "Delivered" || order.status === "Canceled";
    if (isTerminal && status !== order.status) {
      return res.status(400).json({
        success: false,
        message: "Cannot change the status of a delivered or canceled order.",
      });
    }

    if (status === "Canceled" && order.status !== "Canceled") {
      await restoreOrderStock(order.items);
      if (order.prescriptionId) {
        await Prescription.findOneAndUpdate(
          { _id: order.prescriptionId, status: "Used" },
          { $set: { status: "Active", orderId: null } }
        );
      }
      if (order.payment?.status === "Paid") {
        order.payment.status = "Refunded";
      }
    }

    if (status === "Delivered" && order.payment?.status !== "Paid") {
      order.payment.status = "Paid";
      order.payment.paidAt = new Date();
    }

    order.status = status;
    await order.save();

    return res.json({ success: true, data: order, order, message: `Order marked as ${status}.` });
  } catch (err) {
    console.error("updatePharmacyOrderStatus error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// POST /api/pharmacy/orders/:id/cancel (owner or admin)
export async function cancelPharmacyOrder(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid order ID" });
    }

    const order = await PharmacyOrder.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    const userId = resolveUserId(req);
    const isOwner = userId && String(order.createdBy) === String(userId);
    if (!req.isAdmin && !isOwner) {
      return res.status(403).json({ success: false, message: "Not authorized to cancel this order." });
    }

    if (order.status === "Delivered" || order.status === "Dispatched") {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel an order that is already ${order.status.toLowerCase()}.`,
      });
    }

    if (order.status === "Canceled") {
      return res.json({ success: true, data: order, order });
    }

    await restoreOrderStock(order.items);
    if (order.prescriptionId) {
      await Prescription.findOneAndUpdate(
        { _id: order.prescriptionId, status: "Used" },
        { $set: { status: "Active", orderId: null } }
      );
    }
    order.status = "Canceled";
    if (order.payment?.status === "Paid") {
      order.payment.status = "Refunded";
    }
    await order.save();

    return res.json({ success: true, data: order, order, message: "Order canceled." });
  } catch (err) {
    console.error("cancelPharmacyOrder error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// DELETE /api/pharmacy/orders/:id (admin)
export async function deletePharmacyOrder(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid order ID" });
    }

    const order = await PharmacyOrder.findByIdAndDelete(id);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    return res.json({ success: true, message: "Order deleted successfully." });
  } catch (err) {
    console.error("deletePharmacyOrder error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// GET /api/pharmacy/stats (admin)
export async function getPharmacyStats(req, res) {
  try {
    const [totalMedicines, inStock, lowStock, totalOrders, pendingOrders, revenueAgg] =
      await Promise.all([
        Medicine.countDocuments(),
        Medicine.countDocuments({ stock: { $gt: 0 }, isActive: true }),
        Medicine.countDocuments({ stock: { $lte: 10 }, isActive: true }),
        PharmacyOrder.countDocuments(),
        PharmacyOrder.countDocuments({ status: "Pending" }),
        PharmacyOrder.aggregate([
          { $match: { status: "Delivered" } },
          { $group: { _id: null, revenue: { $sum: "$totalAmount" } } },
        ]),
      ]);

    return res.json({
      success: true,
      stats: {
        totalMedicines,
        inStock,
        lowStock,
        totalOrders,
        pendingOrders,
        revenue: revenueAgg[0]?.revenue || 0,
      },
    });
  } catch (err) {
    console.error("getPharmacyStats error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// =====================================================================
// PRESCRIPTIONS / DOCTOR PERMISSION FOR PHARMACY
// =====================================================================

// GET /api/pharmacy/prescriptions/patients (doctor or admin)
// Returns registered patient accounts so doctors can select who to prescribe to
export async function getPrescriptionPatients(req, res) {
  try {
    const patients = await User.find({ role: "patient" })
      .select("name email phone")
      .sort({ name: 1 })
      .lean();

    // If a doctor is requesting, also enrich with their appointment patients for convenience
    let recentAppointmentPatientIds = new Set();
    if (req.doctor?._id) {
      const appts = await Appointment.find({ doctorId: String(req.doctor._id) })
        .select("createdBy")
        .lean();
      recentAppointmentPatientIds = new Set(
        appts.map((a) => String(a.createdBy || "")).filter(Boolean)
      );
    }

    const list = patients.map((p) => ({
      _id: p._id,
      name: p.name,
      email: p.email,
      phone: p.phone || "",
      hasAppointment: recentAppointmentPatientIds.has(String(p._id)),
    }));

    // Sort patients with appointments first
    list.sort((a, b) => Number(b.hasAppointment) - Number(a.hasAppointment));

    return res.json({ success: true, data: list, patients: list });
  } catch (err) {
    console.error("getPrescriptionPatients error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// POST /api/pharmacy/prescriptions (doctor only)
export async function createPrescription(req, res) {
  try {
    const doctor = req.doctor;
    if (!doctor) {
      return res.status(403).json({ success: false, message: "Only doctors can issue prescriptions." });
    }

    const {
      patientUserId,
      appointmentId = null,
      items = [],
      diagnosis = "",
      notes = "",
      validDays = 30,
    } = req.body || {};

    if (!patientUserId || !mongoose.isValidObjectId(patientUserId)) {
      return res.status(400).json({ success: false, message: "Please select a valid patient." });
    }

    const patient = await User.findOne({ _id: patientUserId, role: "patient" })
      .select("name email")
      .lean();
    if (!patient) {
      return res.status(404).json({ success: false, message: "Patient account not found." });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: "Add at least one medicine to the prescription." });
    }

    const normalizedItems = [];
    const seenIds = new Set();

    for (const raw of items) {
      const medId = raw?.medicineId;
      if (!medId || !mongoose.isValidObjectId(medId)) {
        return res.status(400).json({ success: false, message: "Invalid medicine selected." });
      }
      if (seenIds.has(String(medId))) continue;
      seenIds.add(String(medId));

      const qty = Number(raw?.maxQuantity ?? raw?.quantity ?? 1);
      if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
        return res.status(400).json({
          success: false,
          message: "Prescribed quantity must be a whole number between 1 and 50.",
        });
      }

      const med = await Medicine.findById(medId).lean();
      if (!med) {
        return res.status(404).json({ success: false, message: "Selected medicine not found." });
      }

      normalizedItems.push({
        medicineId: med._id,
        name: med.name,
        unit: med.unit || "",
        maxQuantity: qty,
        dosage: String(raw?.dosage || "").trim(),
      });
    }

    const days = Math.min(365, Math.max(1, parseInt(validDays, 10) || 30));
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    const prescription = await Prescription.create({
      doctorId: doctor._id,
      doctorName: doctor.name,
      patientUserId: patient._id,
      patientName: patient.name,
      patientEmail: patient.email || "",
      appointmentId: appointmentId && mongoose.isValidObjectId(appointmentId) ? appointmentId : null,
      items: normalizedItems,
      diagnosis: String(diagnosis || "").trim(),
      notes: String(notes || "").trim(),
      status: "Active",
      expiresAt,
    });

    return res.status(201).json({
      success: true,
      data: prescription,
      prescription,
      message: `Prescription issued for ${patient.name}.`,
    });
  } catch (err) {
    console.error("createPrescription error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// GET /api/pharmacy/prescriptions/me (patient)
export async function getMyPrescriptions(req, res) {
  try {
    const userId = resolveUserId(req);
    if (!userId) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }

    const prescriptions = await Prescription.find({ patientUserId: userId })
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      data: prescriptions,
      prescriptions,
    });
  } catch (err) {
    console.error("getMyPrescriptions error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// GET /api/pharmacy/prescriptions/doctor (doctor)
export async function getDoctorPrescriptions(req, res) {
  try {
    if (!req.doctor?._id) {
      return res.status(403).json({ success: false, message: "Doctor access required." });
    }

    const prescriptions = await Prescription.find({ doctorId: req.doctor._id })
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      data: prescriptions,
      prescriptions,
    });
  } catch (err) {
    console.error("getDoctorPrescriptions error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// POST /api/pharmacy/prescriptions/:id/revoke (issuing doctor or admin)
export async function revokePrescription(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid prescription ID" });
    }

    const prescription = await Prescription.findById(id);
    if (!prescription) {
      return res.status(404).json({ success: false, message: "Prescription not found" });
    }

    const isIssuingDoctor = req.doctor && String(prescription.doctorId) === String(req.doctor._id);
    if (!req.isAdmin && !isIssuingDoctor) {
      return res.status(403).json({ success: false, message: "Not authorized to revoke this prescription." });
    }

    if (prescription.status === "Used") {
      return res.status(400).json({ success: false, message: "Cannot revoke a prescription that has already been used." });
    }

    prescription.status = "Revoked";
    await prescription.save();

    return res.json({
      success: true,
      data: prescription,
      message: "Prescription revoked.",
    });
  } catch (err) {
    console.error("revokePrescription error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}
