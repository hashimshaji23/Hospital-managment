import mongoose from "mongoose";
import Department from "../models/Department.js";
import Doctor from "../models/Doctor.js";
import { uploadToCloudinary, deleteFromCloudinary } from "../utils/cloudinary.js";

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parseBool = (val, fallback = true) => {
  if (val === undefined || val === null || val === "") return fallback;
  if (typeof val === "boolean") return val;
  const s = String(val).toLowerCase();
  if (s === "true" || s === "active" || s === "1") return true;
  if (s === "false" || s === "inactive" || s === "0") return false;
  return fallback;
};

// GET /api/departments (public)
export async function getDepartments(req, res) {
  try {
    const { q = "", active } = req.query;
    const match = {};

    if (active === "true") match.isActive = true;
    else if (active === "false") match.isActive = false;

    if (q && String(q).trim()) {
      const re = new RegExp(escapeRegex(String(q).trim()), "i");
      match.$or = [{ name: re }, { code: re }, { description: re }];
    }

    const departments = await Department.aggregate([
      { $match: match },
      {
        $lookup: {
          from: "doctors",
          localField: "_id",
          foreignField: "department",
          as: "doctorsList",
        },
      },
      {
        $lookup: {
          from: "doctors",
          localField: "headDoctor",
          foreignField: "_id",
          as: "headDoctorArr",
        },
      },
      {
        $addFields: {
          doctorCount: { $size: "$doctorsList" },
          availableDoctorCount: {
            $size: {
              $filter: {
                input: "$doctorsList",
                as: "d",
                cond: { $ne: ["$$d.availability", "Unavailable"] },
              },
            },
          },
          headDoctorInfo: { $arrayElemAt: ["$headDoctorArr", 0] },
        },
      },
      {
        $project: {
          name: 1,
          code: 1,
          description: 1,
          imageUrl: 1,
          isActive: 1,
          headDoctor: {
            $cond: {
              if: { $ifNull: ["$headDoctorInfo._id", false] },
              then: {
                _id: "$headDoctorInfo._id",
                name: "$headDoctorInfo.name",
                specialization: "$headDoctorInfo.specialization",
                imageUrl: "$headDoctorInfo.imageUrl",
              },
              else: null,
            },
          },
          doctorCount: 1,
          availableDoctorCount: 1,
          createdAt: 1,
          updatedAt: 1,
        },
      },
      { $sort: { name: 1 } },
    ]);

    return res.json({
      success: true,
      data: departments,
      departments,
      total: departments.length,
    });
  } catch (err) {
    console.error("getDepartments error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// GET /api/departments/:id (public)
export async function getDepartmentById(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid department ID" });
    }

    const department = await Department.findById(id)
      .populate("headDoctor", "name specialization imageUrl experience availability fee")
      .lean();

    if (!department) {
      return res.status(404).json({ success: false, message: "Department not found" });
    }

    const doctors = await Doctor.find({ department: id })
      .select("-password")
      .sort({ name: 1 })
      .lean();

    return res.json({
      success: true,
      data: {
        ...department,
        doctorCount: doctors.length,
        availableDoctorCount: doctors.filter((d) => d.availability !== "Unavailable").length,
        doctors,
      },
    });
  } catch (err) {
    console.error("getDepartmentById error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// POST /api/departments (admin only)
export async function createDepartment(req, res) {
  try {
    const body = req.body || {};
    const name = String(body.name || "").trim();
    const code = String(body.code || "").trim().toUpperCase();
    const description = String(body.description || "").trim();

    if (!name) {
      return res.status(400).json({ success: false, message: "Department name is required." });
    }
    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ success: false, message: "Department name must be between 2 and 80 characters." });
    }
    if (!code) {
      return res.status(400).json({ success: false, message: "Department code is required." });
    }
    if (!/^[A-Z0-9-]{2,15}$/.test(code)) {
      return res.status(400).json({
        success: false,
        message: "Department code must be 2–15 characters (letters, numbers, or hyphens).",
      });
    }

    const [dupName, dupCode] = await Promise.all([
      Department.findOne({ name: new RegExp(`^${escapeRegex(name)}$`, "i") }),
      Department.findOne({ code }),
    ]);

    if (dupName) {
      return res.status(409).json({ success: false, message: "A department with this name already exists." });
    }
    if (dupCode) {
      return res.status(409).json({ success: false, message: "A department with this code already exists." });
    }

    let headDoctor = null;
    if (body.headDoctor && String(body.headDoctor).trim()) {
      if (!mongoose.isValidObjectId(body.headDoctor)) {
        return res.status(400).json({ success: false, message: "Invalid head doctor selected." });
      }
      const docExists = await Doctor.exists({ _id: body.headDoctor });
      if (!docExists) {
        return res.status(404).json({ success: false, message: "Selected head doctor not found." });
      }
      headDoctor = body.headDoctor;
    }

    let imageUrl = null;
    let imagePublicId = null;
    if (req.file?.path) {
      try {
        const uploaded = await uploadToCloudinary(req.file.path, "departments");
        imageUrl = uploaded?.secure_url || uploaded?.url || null;
        imagePublicId = uploaded?.public_id || null;
      } catch (uploadErr) {
        console.error("Department image upload failed:", uploadErr);
        return res.status(502).json({
          success: false,
          message: "Failed to upload department image. Please try again.",
        });
      }
    }

    const department = await Department.create({
      name,
      code,
      description,
      headDoctor,
      isActive: parseBool(body.isActive, true),
      imageUrl,
      imagePublicId,
    });

    return res.status(201).json({
      success: true,
      data: department,
      message: "Department created successfully.",
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ success: false, message: "Department name or code already exists." });
    }
    console.error("createDepartment error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// PUT /api/departments/:id (admin only)
export async function updateDepartment(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid department ID" });
    }

    const existing = await Department.findById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: "Department not found" });
    }

    const body = req.body || {};

    if (body.name !== undefined) {
      const name = String(body.name || "").trim();
      if (!name || name.length < 2 || name.length > 80) {
        return res.status(400).json({ success: false, message: "Department name must be between 2 and 80 characters." });
      }
      const dupName = await Department.findOne({
        _id: { $ne: id },
        name: new RegExp(`^${escapeRegex(name)}$`, "i"),
      });
      if (dupName) {
        return res.status(409).json({ success: false, message: "A department with this name already exists." });
      }
      existing.name = name;
    }

    if (body.code !== undefined) {
      const code = String(body.code || "").trim().toUpperCase();
      if (!/^[A-Z0-9-]{2,15}$/.test(code)) {
        return res.status(400).json({
          success: false,
          message: "Department code must be 2–15 characters (letters, numbers, or hyphens).",
        });
      }
      const dupCode = await Department.findOne({ _id: { $ne: id }, code });
      if (dupCode) {
        return res.status(409).json({ success: false, message: "A department with this code already exists." });
      }
      existing.code = code;
    }

    if (body.description !== undefined) {
      existing.description = String(body.description || "").trim();
    }

    if (body.isActive !== undefined) {
      existing.isActive = parseBool(body.isActive, existing.isActive);
    }

    if (body.headDoctor !== undefined) {
      const hd = String(body.headDoctor || "").trim();
      if (!hd) {
        existing.headDoctor = null;
      } else {
        if (!mongoose.isValidObjectId(hd)) {
          return res.status(400).json({ success: false, message: "Invalid head doctor selected." });
        }
        const docExists = await Doctor.exists({ _id: hd });
        if (!docExists) {
          return res.status(404).json({ success: false, message: "Selected head doctor not found." });
        }
        existing.headDoctor = hd;
      }
    }

    if (req.file?.path) {
      try {
        const uploaded = await uploadToCloudinary(req.file.path, "departments");
        if (uploaded?.secure_url) {
          const prevPublicId = existing.imagePublicId;
          existing.imageUrl = uploaded.secure_url;
          existing.imagePublicId = uploaded.public_id || null;
          if (prevPublicId && prevPublicId !== existing.imagePublicId) {
            deleteFromCloudinary(prevPublicId).catch((e) =>
              console.warn("deleteFromCloudinary warning:", e?.message || e)
            );
          }
        }
      } catch (uploadErr) {
        console.error("Department image upload failed:", uploadErr);
        return res.status(502).json({
          success: false,
          message: "Failed to upload department image. Please try again.",
        });
      }
    }

    await existing.save();
    return res.json({
      success: true,
      data: existing,
      message: "Department updated successfully.",
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ success: false, message: "Department name or code already exists." });
    }
    console.error("updateDepartment error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// POST /api/departments/:id/toggle-status (admin only)
export async function toggleDepartmentStatus(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid department ID" });
    }

    const existing = await Department.findById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: "Department not found" });
    }

    existing.isActive = !existing.isActive;
    await existing.save();

    return res.json({
      success: true,
      data: existing,
      message: `Department marked as ${existing.isActive ? "Active" : "Inactive"}.`,
    });
  } catch (err) {
    console.error("toggleDepartmentStatus error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// DELETE /api/departments/:id (admin only)
export async function deleteDepartment(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid department ID" });
    }

    const existing = await Department.findById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: "Department not found" });
    }

    // Unassign doctors linked to this department so no dangling references remain
    await Doctor.updateMany({ department: id }, { $set: { department: null } });

    if (existing.imagePublicId) {
      try {
        await deleteFromCloudinary(existing.imagePublicId);
      } catch (e) {
        console.warn("Failed to delete department image:", e?.message || e);
      }
    }

    await existing.deleteOne();

    return res.json({
      success: true,
      message: "Department deleted successfully.",
    });
  } catch (err) {
    console.error("deleteDepartment error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}
