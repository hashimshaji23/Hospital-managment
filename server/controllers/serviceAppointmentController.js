import mongoose from "mongoose";
import Stripe from "stripe";
import ServiceAppointment from "../models/serviceAppointment.js";
import Service from "../models/Service.js";

const stripeKey = process.env.STRIPE_SECRET_KEY || null;
const stripe = stripeKey ? new Stripe(stripeKey, { apiVersion: "2023-10-16" }) : null;

const VALID_STATUSES = ["Pending", "Confirmed", "Rescheduled", "Completed", "Canceled"];
const VALID_PAYMENT_STATUSES = ["Pending", "Paid", "Failed", "Refunded"];

// Helper: return a finite number or null
const safeNumber = (val) => {
    if (val === undefined || val === null || val === "") return null;
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
};

// Helper: parse time string into { hour, minute, ampm }
function parseTimeString(timeStr) {
    if (!timeStr || typeof timeStr !== "string") return null;
    const t = timeStr.trim();
    const m = t.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i) || t.match(/([0-9]{1,2}):?([0-9]{0,2})\s*(AM|PM|am|pm)?/);
    if (!m) return null;
    let hh = parseInt(m[1], 10);
    let mm = m[2] ? parseInt(m[2], 10) : 0;
    const ampm = (m[3] || "").toUpperCase();
    if (Number.isNaN(hh) || Number.isNaN(mm)) return null;

    if (ampm) {
        if (hh < 1 || hh > 12 || mm < 0 || mm > 59) return null;
        return { hour: hh, minute: mm, ampm };
    }

    if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
    if (hh === 0) return { hour: 12, minute: mm, ampm: "AM" };
    if (hh === 12) return { hour: 12, minute: mm, ampm: "PM" };
    if (hh > 12) return { hour: hh - 12, minute: mm, ampm: "PM" };
    return { hour: hh, minute: mm, ampm: "AM" };
}

const buildFrontendBase = (req) => {
    const env = process.env.FRONTEND_URL;
    if (env) return env.replace(/\/$/, "");
    const origin = req.get("origin") || req.get("referer") || null;
    return origin ? origin.replace(/\/$/, "") : null;
};

function resolveUserId(req) {
    return req.user?.id || (req.user?._id ? req.user._id.toString() : null) || null;
}

// Create a service appointment
export const createServiceAppointment = async (req, res) => {
    try {
        const body = req.body || {};
        const userId = resolveUserId(req);
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication is required to create a service appointment",
            });
        }

        const {
            serviceId,
            serviceName: serviceNameFromBody,
            patientName,
            mobile,
            age,
            gender,
            date,
            time,
            hour,
            minute,
            ampm,
            paymentMethod = "Cash",
            amount: amountFromBody,
            fees: feesFromBody,
            email,
            meta = {},
            notes = "",
            serviceImageUrl: serviceImageUrlFromBody,
            serviceImagePublicId: serviceImagePublicIdFromBody,
        } = body;

        if (!serviceId || !mongoose.isValidObjectId(serviceId)) {
            return res.status(400).json({ success: false, message: "Valid serviceId is required" });
        }
        if (!patientName || !String(patientName).trim()) {
            return res.status(400).json({ success: false, message: "Patient name is required" });
        }
        if (!mobile || !String(mobile).trim()) {
            return res.status(400).json({ success: false, message: "Mobile number is required" });
        }
        if (!date || !String(date).trim()) {
            return res.status(400).json({ success: false, message: "Date is required (YYYY-MM-DD)" });
        }

        const numericAge = age !== undefined && age !== null && age !== "" ? Number(age) : undefined;
        if (numericAge !== undefined && (!Number.isFinite(numericAge) || numericAge < 0 || numericAge > 130)) {
            return res.status(400).json({ success: false, message: "Age must be a valid number between 0 and 130" });
        }

        let finalHour = hour !== undefined ? safeNumber(hour) : null;
        let finalMinute = minute !== undefined ? safeNumber(minute) : null;
        let finalAmpm = ampm ? String(ampm).toUpperCase() : null;

        if (time && (finalHour === null || finalMinute === null || !finalAmpm)) {
            const parsed = parseTimeString(time);
            if (!parsed) {
                return res.status(400).json({ success: false, message: "Time string couldn't be parsed" });
            }
            finalHour = parsed.hour;
            finalMinute = parsed.minute;
            finalAmpm = parsed.ampm;
        }

        if (finalHour === null || finalMinute === null || (finalAmpm !== "AM" && finalAmpm !== "PM")) {
            return res.status(400).json({
                success: false,
                message: "Time missing or invalid — provide a valid time slot.",
            });
        }

        // Fetch service snapshot from DB
        const svc = await Service.findById(serviceId).lean();
        if (!svc) {
            return res.status(404).json({ success: false, message: "Service not found" });
        }
        if (svc.available === false) {
            return res.status(400).json({
                success: false,
                message: "This service is currently unavailable for booking.",
            });
        }

        // Duplicate booking check
        const existing = await ServiceAppointment.findOne({
            serviceId,
            createdBy: userId,
            date: String(date),
            hour: Number(finalHour),
            minute: Number(finalMinute),
            ampm: finalAmpm,
            status: { $ne: "Canceled" },
        }).lean();

        if (existing) {
            return res.status(409).json({
                success: false,
                message: "You already have a booking for this service at the selected date and time.",
            });
        }

        // Authoritative price from DB (fall back to body only if service has no price set)
        const servicePrice = safeNumber(svc.price);
        const bodyPrice = safeNumber(amountFromBody ?? feesFromBody ?? 0);
        const numericAmount = servicePrice !== null ? servicePrice : (bodyPrice ?? 0);
        if (numericAmount < 0) {
            return res.status(400).json({ success: false, message: "Invalid service fee" });
        }

        const resolvedServiceName = String(svc.name || serviceNameFromBody || "Service").trim();
        const finalServiceImageUrl = String(svc.imageUrl || serviceImageUrlFromBody || "").trim();
        const finalServiceImagePublicId = String(svc.imagePublicId || serviceImagePublicIdFromBody || "").trim();
        const normalizedMethod = paymentMethod === "Online" ? "Online" : "Cash";

        const base = {
            serviceId: svc._id,
            serviceName: resolvedServiceName,
            serviceImage: { url: finalServiceImageUrl, publicId: finalServiceImagePublicId },
            patientName: String(patientName).trim(),
            mobile: String(mobile).trim(),
            age: numericAge,
            gender: ["Male", "Female", "Other"].includes(gender) ? gender : "",
            date: String(date),
            hour: Number(finalHour),
            minute: Number(finalMinute),
            ampm: finalAmpm,
            fees: numericAmount,
            createdBy: userId,
            notes: String(notes || "").trim(),
        };

        // Free service appointment
        if (numericAmount === 0) {
            const created = await ServiceAppointment.create({
                ...base,
                status: "Confirmed",
                payment: { method: normalizedMethod, status: "Paid", amount: 0, paidAt: new Date() },
            });
            return res.status(201).json({ success: true, appointment: created, checkoutUrl: null });
        }

        // Cash booking
        if (normalizedMethod === "Cash") {
            const created = await ServiceAppointment.create({
                ...base,
                status: "Pending",
                payment: { method: "Cash", status: "Pending", amount: numericAmount, meta },
            });
            return res.status(201).json({ success: true, appointment: created, checkoutUrl: null });
        }

        // Online booking (Stripe)
        if (!stripe) {
            return res.status(400).json({
                success: false,
                message: "Online payment is not configured on the server yet. Please choose Cash payment.",
            });
        }

        const frontendBase = buildFrontendBase(req);
        if (!frontendBase) {
            return res.status(500).json({
                success: false,
                message: "Frontend base URL not available. Set FRONTEND_URL or provide Origin header.",
            });
        }

        const successUrl = `${frontendBase}/service-appointment/success?session_id={CHECKOUT_SESSION_ID}`;
        const cancelUrl = `${frontendBase}/service-appointment/cancel`;

        let session;
        try {
            session = await stripe.checkout.sessions.create({
                payment_method_types: ["card"],
                mode: "payment",
                customer_email: email ? String(email).trim() : undefined,
                line_items: [
                    {
                        price_data: {
                            currency: "inr",
                            product_data: {
                                name: `Service: ${resolvedServiceName.slice(0, 60)}`,
                                description: `Appointment on ${base.date} ${base.hour}:${String(base.minute).padStart(2, "0")} ${base.ampm}`,
                            },
                            unit_amount: Math.round(numericAmount * 100),
                        },
                        quantity: 1,
                    },
                ],
                success_url: successUrl,
                cancel_url: cancelUrl,
                metadata: {
                    serviceId: String(serviceId),
                    serviceName: resolvedServiceName.slice(0, 200),
                    patientName: base.patientName,
                    mobile: base.mobile,
                    userId: base.createdBy || "",
                },
            });
        } catch (stripeErr) {
            console.error("Stripe create session error:", stripeErr);
            const message = stripeErr?.raw?.message || stripeErr?.message || "Stripe error";
            return res.status(502).json({ success: false, message: `Payment provider error: ${message}` });
        }

        const created = await ServiceAppointment.create({
            ...base,
            status: "Pending",
            payment: {
                method: "Online",
                status: "Pending",
                amount: numericAmount,
                sessionId: session.id || "",
            },
        });
        return res.status(201).json({ success: true, appointment: created, checkoutUrl: session.url || null });
    } catch (err) {
        console.error("createServiceAppointment unexpected:", err);
        return res.status(500).json({ success: false, message: err.message || "Server error" });
    }
};

// Confirm Stripe service payment
export const confirmServicePayment = async (req, res) => {
    try {
        const { session_id } = req.query;
        if (!session_id) {
            return res.status(400).json({ success: false, message: "Session ID is required" });
        }

        if (!stripe) {
            return res.status(500).json({ success: false, message: "Stripe is not configured" });
        }

        let session;
        try {
            session = await stripe.checkout.sessions.retrieve(session_id);
        } catch (e) {
            console.error("Stripe Error:", e);
            return res.status(404).json({ success: false, message: "Stripe session not found" });
        }

        if (!session) {
            return res.status(404).json({ success: false, message: "Invalid session" });
        }

        if (session.payment_status !== "paid") {
            return res.status(400).json({ success: false, message: "Payment not completed" });
        }

        let appt = await ServiceAppointment.findOneAndUpdate(
            { "payment.sessionId": session_id },
            {
                $set: {
                    "payment.status": "Paid",
                    "payment.providerId": session.payment_intent || "",
                    "payment.paidAt": new Date(),
                    status: "Confirmed",
                },
            },
            { new: true }
        );

        if (!appt && session.metadata?.appointmentId) {
            appt = await ServiceAppointment.findOneAndUpdate(
                { _id: session.metadata.appointmentId },
                {
                    $set: {
                        "payment.status": "Paid",
                        "payment.providerId": session.payment_intent || "",
                        "payment.paidAt": new Date(),
                        "payment.sessionId": session_id,
                        status: "Confirmed",
                    },
                },
                { new: true }
            );
        }

        if (!appt) {
            return res.status(404).json({ success: false, message: "Service appointment not found" });
        }
        return res.json({ success: true, appointment: appt });
    } catch (err) {
        console.error("confirmServicePayment error:", err);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

// Get all service appointments (Admin)
export const getServiceAppointments = async (req, res) => {
    try {
        const { serviceId, mobile, status, page: pageRaw = 1, limit: limitRaw = 50, search = "" } = req.query;
        const limit = Math.min(200, Math.max(1, parseInt(limitRaw, 10) || 50));
        const page = Math.max(1, parseInt(pageRaw, 10) || 1);
        const skip = (page - 1) * limit;

        const filter = {};
        if (serviceId && mongoose.isValidObjectId(serviceId)) filter.serviceId = serviceId;
        if (mobile) filter.mobile = mobile;
        if (status) filter.status = status;
        if (search && String(search).trim()) {
            const re = new RegExp(String(search).trim(), "i");
            filter.$or = [{ patientName: re }, { mobile: re }, { serviceName: re }, { notes: re }];
        }

        const appointments = await ServiceAppointment.find(filter)
            .populate({ path: "serviceId", model: Service, select: "name imageUrl" })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        const total = await ServiceAppointment.countDocuments(filter);
        return res.json({
            success: true,
            appointments,
            meta: { page, limit, total, count: appointments.length },
        });
    } catch (err) {
        console.error("getServiceAppointments error:", err);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

// Get one service appointment by ID
export const getServiceAppointmentById = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ success: false, message: "Invalid appointment ID" });
        }

        const appt = await ServiceAppointment.findById(id).lean();
        if (!appt) {
            return res.status(404).json({ success: false, message: "Service appointment not found" });
        }

        const userId = resolveUserId(req);
        const isOwner = userId && appt.createdBy && String(appt.createdBy) === String(userId);
        if (!req.isAdmin && !isOwner) {
            return res.status(403).json({
                success: false,
                message: "Not authorized to view this appointment",
            });
        }

        return res.json({ success: true, data: appt });
    } catch (err) {
        console.error("getServiceAppointmentById error:", err);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

// Update a service appointment (Admin)
export const updateServiceAppointment = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ success: false, message: "Invalid appointment ID" });
        }

        const existing = await ServiceAppointment.findById(id);
        if (!existing) {
            return res.status(404).json({ success: false, message: "Service appointment not found" });
        }

        const body = req.body || {};
        const updates = {};

        const isTerminal = existing.status === "Completed" || existing.status === "Canceled";
        if (isTerminal && body.status && body.status !== existing.status) {
            return res.status(400).json({
                success: false,
                message: "Cannot change status of a completed or canceled appointment",
            });
        }

        if (body.status !== undefined) {
            if (!VALID_STATUSES.includes(body.status)) {
                return res.status(400).json({ success: false, message: "Invalid status value" });
            }
            updates.status = body.status;
        }

        if (body.notes !== undefined) {
            updates.notes = String(body.notes || "").trim();
        }

        if (body["payment.status"] !== undefined) {
            const ps = body["payment.status"];
            if (!VALID_PAYMENT_STATUSES.includes(ps)) {
                return res.status(400).json({ success: false, message: "Invalid payment status value" });
            }
            updates["payment.status"] = ps;
            if (ps === "Paid" && !existing.payment?.paidAt) {
                updates["payment.paidAt"] = new Date();
            }
        }

        if (body.payment && typeof body.payment === "object") {
            if (body.payment.method && ["Cash", "Online"].includes(body.payment.method)) {
                updates["payment.method"] = body.payment.method;
            }
            if (body.payment.status) {
                if (!VALID_PAYMENT_STATUSES.includes(body.payment.status)) {
                    return res.status(400).json({ success: false, message: "Invalid payment status value" });
                }
                updates["payment.status"] = body.payment.status;
                if (body.payment.status === "Paid" && !existing.payment?.paidAt) {
                    updates["payment.paidAt"] = new Date();
                }
            }
        }

        if (body.rescheduledTo) {
            if (isTerminal) {
                return res.status(400).json({
                    success: false,
                    message: "Cannot reschedule a completed or canceled appointment",
                });
            }
            const { date, time } = body.rescheduledTo || {};
            if (date) {
                if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
                    return res.status(400).json({ success: false, message: "rescheduledTo.date must be YYYY-MM-DD" });
                }
                updates["rescheduledTo.date"] = date;
                updates.date = date;
            }
            if (time) {
                const parsed = parseTimeString(String(time));
                if (!parsed) {
                    return res.status(400).json({ success: false, message: "rescheduledTo.time couldn't be parsed" });
                }
                updates.hour = parsed.hour;
                updates.minute = parsed.minute;
                updates.ampm = parsed.ampm;
                updates["rescheduledTo.hour"] = parsed.hour;
                updates["rescheduledTo.minute"] = parsed.minute;
                updates["rescheduledTo.ampm"] = parsed.ampm;
            }
            if (!body.status) updates.status = "Rescheduled";
        }

        // Automatically mark payment as Paid when completing an appointment
        if (updates.status === "Completed" && existing.payment?.status !== "Paid") {
            updates["payment.status"] = "Paid";
            updates["payment.paidAt"] = new Date();
        }

        const updated = await ServiceAppointment.findByIdAndUpdate(
            id,
            { $set: updates },
            { new: true, runValidators: true }
        ).populate({ path: "serviceId", model: Service, select: "name imageUrl" });

        return res.json({ success: true, data: updated, appointment: updated });
    } catch (err) {
        console.error("updateServiceAppointment error:", err);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

// Cancel a service appointment (Admin or owning patient)
export const cancelServiceAppointment = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ success: false, message: "Invalid appointment ID" });
        }

        const appt = await ServiceAppointment.findById(id);
        if (!appt) {
            return res.status(404).json({ success: false, message: "Service appointment not found" });
        }

        const userId = resolveUserId(req);
        const isOwner = userId && appt.createdBy && String(appt.createdBy) === String(userId);
        if (!req.isAdmin && !isOwner) {
            return res.status(403).json({
                success: false,
                message: "Not authorized to cancel this appointment",
            });
        }

        if (appt.status === "Completed") {
            return res.status(400).json({
                success: false,
                message: "Cannot cancel a completed appointment",
            });
        }
        if (appt.status === "Canceled") {
            return res.json({ success: true, data: appt, appointment: appt });
        }

        appt.status = "Canceled";
        if (appt.payment && appt.payment.status === "Paid") {
            appt.payment.status = "Refunded";
        }
        await appt.save();

        return res.json({ success: true, data: appt, appointment: appt });
    } catch (err) {
        console.error("cancelServiceAppointment error:", err);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

// Delete a service appointment (Admin)
export const deleteServiceAppointment = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ success: false, message: "Invalid appointment ID" });
        }

        const deleted = await ServiceAppointment.findByIdAndDelete(id);
        if (!deleted) {
            return res.status(404).json({ success: false, message: "Service appointment not found" });
        }

        return res.json({ success: true, message: "Service appointment deleted successfully" });
    } catch (err) {
        console.error("deleteServiceAppointment error:", err);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

// Service appointment statistics (Admin)
export const getServiceAppointmentStats = async (req, res) => {
    try {
        const services = await Service.aggregate([
            {
                $lookup: {
                    from: "serviceappointments",
                    localField: "_id",
                    foreignField: "serviceId",
                    as: "appointments",
                },
            },
            {
                $addFields: {
                    totalAppointments: { $size: "$appointments" },
                    completed: {
                        $size: {
                            $filter: {
                                input: "$appointments",
                                as: "a",
                                cond: { $eq: ["$$a.status", "Completed"] },
                            },
                        },
                    },
                    canceled: {
                        $size: {
                            $filter: {
                                input: "$appointments",
                                as: "a",
                                cond: { $eq: ["$$a.status", "Canceled"] },
                            },
                        },
                    },
                    earning: {
                        $sum: {
                            $map: {
                                input: {
                                    $filter: {
                                        input: "$appointments",
                                        as: "a",
                                        cond: {
                                            $or: [
                                                { $eq: ["$$a.status", "Completed"] },
                                                { $eq: ["$$a.payment.status", "Paid"] },
                                            ],
                                        },
                                    },
                                },
                                as: "p",
                                in: { $ifNull: ["$$p.fees", 0] },
                            },
                        },
                    },
                },
            },
            { $sort: { createdAt: -1 } },
            {
                $project: {
                    name: 1,
                    price: 1,
                    image: "$imageUrl",
                    totalAppointments: 1,
                    completed: 1,
                    canceled: 1,
                    earning: 1,
                },
            },
        ]);

        return res.json({
            success: true,
            services,
            totalServices: services.length,
        });
    } catch (err) {
        console.error("getServiceAppointmentStats error:", err);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

// Get service appointments for the logged-in patient
export const getServiceAppointmentByPatient = async (req, res) => {
    try {
        const userId = resolveUserId(req);
        const { createdBy, mobile } = req.query;
        const resolvedCreatedBy = (req.isAdmin ? createdBy : null) || userId || null;

        if (!resolvedCreatedBy && !mobile) {
            return res.json({
                success: true,
                appointments: [],
                data: [],
            });
        }

        const filter = {};
        if (resolvedCreatedBy) filter.createdBy = resolvedCreatedBy;
        if (mobile) filter.mobile = mobile;

        const list = await ServiceAppointment.find(filter)
            .sort({ createdAt: -1 })
            .lean();

        return res.json({
            success: true,
            appointments: list,
            data: list,
        });
    } catch (err) {
        console.error("getServiceAppointmentByPatient error:", err);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

export default {
    createServiceAppointment,
    confirmServicePayment,
    getServiceAppointments,
    getServiceAppointmentById,
    updateServiceAppointment,
    cancelServiceAppointment,
    deleteServiceAppointment,
    getServiceAppointmentStats,
    getServiceAppointmentByPatient,
};
