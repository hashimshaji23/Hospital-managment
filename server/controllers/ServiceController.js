import Service from "../models/Service.js";
import { uploadToCloudinary, deleteFromCloudinary } from "../utils/cloudinary.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const parseTimeToMinutes = (t = "") => {
    const [time = "0:00", ampm = ""] = String(t).trim().split(/\s+/);
    const [hh = 0, mm = 0] = time.split(":").map(Number);
    let h = hh % 12;
    if (ampm.toUpperCase() === "PM") h += 12;
    return h * 60 + (mm || 0);
};

// Helper Function
const parseJsonArrayField = (field) => {
    if (!field) return [];
    if (Array.isArray(field)) return field;
    if (typeof field === "string") {
        try {
            const parsed = JSON.parse(field);
            if (Array.isArray(parsed)) return parsed;
            return typeof parsed === "string" ? [parsed] : [];
        } catch {
            return field
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean);
        }
    }
    return [];
};

function normalizeSlotsToMap(slotStrings = []) {
    const map = {};
    slotStrings.forEach((raw) => {
        const str = String(raw || "").trim();
        if (!str) return;
        const m = str.match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})\s*•\s*(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
        if (!m) {
            return;
        }
        const [, day, monShort, year, hour, minute, ampm] = m;
        const monthIdx = MONTHS.findIndex((x) => x.toLowerCase() === monShort.toLowerCase());
        const hr = Number(hour);
        const min = Number(minute);
        if (monthIdx < 0 || hr < 1 || hr > 12 || min < 0 || min > 59) {
            return;
        }
        const mm = String(monthIdx + 1).padStart(2, "0");
        const dd = String(Number(day)).padStart(2, "0");
        const dateKey = `${year}-${mm}-${dd}`; // YYYY-MM-DD
        const timeStr = `${hr}:${String(min).padStart(2, "0")} ${ampm.toUpperCase()}`;
        map[dateKey] = map[dateKey] || [];
        if (!map[dateKey].includes(timeStr)) {
            map[dateKey].push(timeStr);
        }
    });

    Object.keys(map).forEach((dateKey) => {
        map[dateKey].sort((a, b) => parseTimeToMinutes(a) - parseTimeToMinutes(b));
    });
    return map;
}

const sanitizePrice = (v) => {
    const n = Number(String(v ?? "0").replace(/[^\d.-]/g, ""));
    return Number.isFinite(n) ? n : NaN;
};

const parseAvailability = (v) => {
    const s = String(v ?? "available").toLowerCase();
    return s === "available" || s === "true";
};

// Create a service
export async function createService(req, res) {
    try {
        const b = req.body || {};
        const name = String(b.name || "").trim();
        if (!name) {
            return res.status(400).json({
                success: false,
                message: "Service name is required",
            });
        }

        const instructions = parseJsonArrayField(b.instructions)
            .map((s) => String(s || "").trim())
            .filter(Boolean);
        const rawSlots = parseJsonArrayField(b.slots);
        const slots = normalizeSlotsToMap(rawSlots);
        const numericPrice = sanitizePrice(b.price);
        if (Number.isNaN(numericPrice) || numericPrice < 0) {
            return res.status(400).json({
                success: false,
                message: "Price must be a valid non-negative number",
            });
        }
        const available = parseAvailability(b.availability);

        let imageUrl = null;
        let imagePublicId = null;
        if (req.file) {
            try {
                const up = await uploadToCloudinary(req.file.path, "services");
                imageUrl = up?.secure_url || null;
                imagePublicId = up?.public_id || null;
            } catch (err) {
                console.error("Cloudinary upload error:", err);
                return res.status(502).json({
                    success: false,
                    message: "Failed to upload service image. Please try again.",
                });
            }
        }

        const service = new Service({
            name,
            about: String(b.about || "").trim(),
            shortDescription: String(b.shortDescription || "").trim(),
            price: numericPrice,
            available,
            instructions,
            slots,
            dates: Object.keys(slots).sort(),
            imageUrl,
            imagePublicId,
        });
        const saved = await service.save();
        return res.status(201).json({
            success: true,
            data: saved,
            message: "Service created",
        });
    } catch (err) {
        console.error("CreateService Error:", err);
        return res.status(500).json({
            success: false,
            message: "Server Error",
        });
    }
}

// Get all services
export async function getServices(req, res) {
    try {
        const list = await Service.find().sort({ createdAt: -1 }).lean();
        return res.status(200).json({
            success: true,
            data: list,
        });
    } catch (err) {
        console.error("GetService Error:", err);
        return res.status(500).json({
            success: false,
            message: "Server Error",
        });
    }
}

// Get service by id
export async function getServiceById(req, res) {
    try {
        const { id } = req.params;
        const service = await Service.findById(id).lean();

        if (!service) {
            return res.status(404).json({
                success: false,
                message: "Service not found",
            });
        }

        return res.status(200).json({
            success: true,
            data: service,
        });
    } catch (err) {
        console.error("GetServiceById Error:", err);
        return res.status(500).json({
            success: false,
            message: "Server Error",
        });
    }
}

// Update a service
export async function updateService(req, res) {
    try {
        const { id } = req.params;
        const existing = await Service.findById(id);

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Service not found",
            });
        }

        const b = req.body || {};
        const updateData = {};

        if (b.name !== undefined) {
            const name = String(b.name || "").trim();
            if (!name) {
                return res.status(400).json({
                    success: false,
                    message: "Service name cannot be empty",
                });
            }
            updateData.name = name;
        }
        if (b.about !== undefined) updateData.about = String(b.about || "").trim();
        if (b.shortDescription !== undefined) updateData.shortDescription = String(b.shortDescription || "").trim();
        if (b.price !== undefined) {
            const numericPrice = sanitizePrice(b.price);
            if (Number.isNaN(numericPrice) || numericPrice < 0) {
                return res.status(400).json({
                    success: false,
                    message: "Price must be a valid non-negative number",
                });
            }
            updateData.price = numericPrice;
        }
        if (b.availability !== undefined) updateData.available = parseAvailability(b.availability);
        if (b.instructions !== undefined) {
            updateData.instructions = parseJsonArrayField(b.instructions)
                .map((s) => String(s || "").trim())
                .filter(Boolean);
        }
        if (b.slots !== undefined) {
            updateData.slots = normalizeSlotsToMap(parseJsonArrayField(b.slots));
            updateData.dates = Object.keys(updateData.slots).sort();
        }

        if (req.file) {
            try {
                const up = await uploadToCloudinary(req.file.path, "services");
                if (up?.secure_url) {
                    updateData.imageUrl = up.secure_url;
                    updateData.imagePublicId = up.public_id || null;
                    if (existing.imagePublicId) {
                        try {
                            await deleteFromCloudinary(existing.imagePublicId);
                        } catch (err) {
                            console.warn("Cloudinary delete failed:", err?.message || err);
                        }
                    }
                }
            } catch (err) {
                console.error("Cloudinary upload error:", err);
                return res.status(502).json({
                    success: false,
                    message: "Failed to upload service image. Please try again.",
                });
            }
        }

        const updated = await Service.findByIdAndUpdate(id, updateData, {
            new: true,
            runValidators: true,
        });

        return res.status(200).json({
            success: true,
            data: updated,
            message: "Service updated",
        });
    } catch (err) {
        console.error("UpdateService Error:", err);
        return res.status(500).json({
            success: false,
            message: "Server Error",
        });
    }
}

// Delete a service
export async function deleteService(req, res) {
    try {
        const { id } = req.params;
        const existing = await Service.findById(id);

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Service not found",
            });
        }

        if (existing.imagePublicId) {
            try {
                await deleteFromCloudinary(existing.imagePublicId);
            } catch (err) {
                console.warn("Failed to delete image from cloudinary", err?.message || err);
            }
        }

        await existing.deleteOne();
        return res.status(200).json({
            success: true,
            message: "Service deleted",
        });
    } catch (err) {
        console.error("DeleteService Error:", err);
        return res.status(500).json({
            success: false,
            message: "Server Error",
        });
    }
}
