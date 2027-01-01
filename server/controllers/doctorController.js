import bcrypt from "bcrypt";
import mongoose from "mongoose";
import Doctor from "../models/Doctor.js";
import User from "../models/User.js";
import Department from "../models/Department.js";
import { uploadToCloudinary, deleteFromCloudinary } from "../utils/cloudinary.js";
import JWT from 'jsonwebtoken';

const isBcryptHash = (value) => typeof value === "string" && /^\$2[aby]\$\d{2}\$/.test(value);

const parseTimeToMinutes = (t = "") => {
  const [time = "0:00", ampm = ""] = (t || "").split(" ");
  const [hh = 0, mm = 0] = time.split(":").map(Number);
  let h = hh % 12;
  if ((ampm || "").toUpperCase() === "PM") h += 12;
  return h * 60 + (mm || 0);
};

function dedupeAndSortSchedule(schedule = {}) {
  const out = {};
  Object.entries(schedule).forEach(([date, slots]) => {
    if (!Array.isArray(slots)) return;
    const uniq = Array.from(new Set(slots));
    uniq.sort((a, b) => parseTimeToMinutes(a) - parseTimeToMinutes(b));
    out[date] = uniq;
  });
  return out;
}

function parseScheduleInput(s) {
  if (!s) return {};
  if (typeof s === "string") {
    try {
      s = JSON.parse(s);
    } catch {
      return {};
    }
  }
  return dedupeAndSortSchedule(s || {});
}

function normalizeDocForClient(raw = {}) {
  const doc = { ...raw };

  // convert Mongoose Map to plain object
  if (doc.schedule && typeof doc.schedule.forEach === "function") {
    const obj = {};
    doc.schedule.forEach((val, key) => {
      obj[key] = Array.isArray(val) ? val : [];
    });
    doc.schedule = obj;
  } else if (!doc.schedule || typeof doc.schedule !== "object") {
    doc.schedule = {};
  }

  doc.availability = doc.availability === undefined ? "Available" : doc.availability;
  doc.patients = doc.patients ?? "";
  doc.rating = doc.rating ?? 0;
  doc.fee = doc.fee ?? doc.fees ?? 0;

  return doc;
}

// to create a doctor 

export async function createDoctor(req, res) {

  try {
    const body = req.body || {};
    if (!body.email || !body.password || !body.name) {
      return res.status(400).json({
        success: false,
        message: "name, email and password are required"
      })
    }

    const numericFee = body.fee !== undefined && body.fee !== "" ? Number(body.fee) : 0;
    if (!Number.isFinite(numericFee) || numericFee < 0) {
      return res.status(400).json({
        success: false,
        message: "Fee must be a valid non-negative number"
      })
    }
    const numericRating = body.rating !== undefined && body.rating !== "" ? Number(body.rating) : 0;
    if (!Number.isFinite(numericRating) || numericRating < 0 || numericRating > 5) {
      return res.status(400).json({
        success: false,
        message: "Rating must be between 0 and 5"
      })
    }
    if (String(body.password).length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters"
      })
    }

    const emailLc = (body.email || "").trim().toLowerCase();
    const [existingDoctor, existingUser] = await Promise.all([
      Doctor.findOne({ email: emailLc }),
      User.findOne({ email: emailLc }),
    ]);
    if (existingDoctor || existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already in use"
      })
    }

    let imageUrl = body.imageUrl || null;
    let imagePublicId = body.imagePublicId || null;
    if (req.file?.path) {
      const uploded = await uploadToCloudinary(req.file.path, "medicare");
      imageUrl = uploded?.secure_url || uploded?.url || imageUrl;
      imagePublicId = uploded?.public_id || uploded?.public_id || imagePublicId;
    }

    let departmentId = null;
    if (body.department && String(body.department).trim()) {
      if (!mongoose.isValidObjectId(body.department)) {
        return res.status(400).json({ success: false, message: "Invalid department selected" });
      }
      const deptExists = await Department.exists({ _id: body.department });
      if (!deptExists) {
        return res.status(404).json({ success: false, message: "Selected department not found" });
      }
      departmentId = body.department;
    }

    const hashedPassword = await bcrypt.hash(String(body.password), 10);
    const schedule = parseScheduleInput(body.schedule);
    const doc = new Doctor({
      email: emailLc,
      password: hashedPassword,
      name: body.name,
      specialization: body.specialization || "",
      department: departmentId,
      imageUrl,
      imagePublicId,
      availability: body.availability || "Available",
      experience: body.experience || "",
      qualifications: body.qualifications || "",
      location: body.location || "",
      about: body.about || "",
      fee: numericFee,
      schedule,
      success: body.success || "",
      patients: body.patients || "",
      rating: numericRating,
    });

    await doc.save();
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      console.warn("JWT_SECRET is not define");
      return res.status(500).json({
        success: false,
        message: "server Missconfigured"
      });
    }

    const token = JWT.sign({
      id: doc._id.toString(), email: doc.email,
      role: "doctor"
    }, secret, { expiresIn: "7d" });

    const out = normalizeDocForClient(doc.toObject());
    delete out.password;

    return res.status(201).json({
      success: true,
      data: out,
      token
    });

  } catch (err) {
    console.error("CreateDoctor error :", err);
    return res.status(500).json({
      success: false,
      message: err.message || "Server Error"
    })
  }

}

// To get doctors

export const getDoctors = async (req, res) => {
  try {
    const { q = "", department = "", limit: limitRaw = 200, page: pageRaw = 1 } = req.query;
    const limit = Math.min(500, Math.max(1, parseInt(limitRaw, 10) || 200));
    const page = Math.max(1, parseInt(pageRaw, 10) || 1);
    const skip = (page - 1) * limit;

    const match = {};
    if (q && typeof q === "string" && q.trim()) {
      const re = new RegExp(q.trim(), "i");
      match.$or = [{ name: re }, { specialization: re }, { speciality: re }, { email: re }];
    }
    if (department && mongoose.isValidObjectId(department)) {
      match.department = new mongoose.Types.ObjectId(department);
    }

    const docs = await Doctor.aggregate([
      { $match: match },
      {
        $lookup: {
          from: "departments",
          localField: "department",
          foreignField: "_id",
          as: "departmentInfo",
        },
      },
      {
        $lookup: {
          from: "appointments",
          localField: "_id",
          foreignField: "doctorId",
          as: "appointments",
        },
      },
      {
        $addFields: {
          departmentDoc: { $arrayElemAt: ["$departmentInfo", 0] },
          appointmentsTotal: { $size: "$appointments" },
          appointmentsCompleted: {
            $size: {
              $filter: { input: "$appointments", as: "a", cond: { $in: ["$$a.status", ["Confirmed", "Completed"]] } }
            }
          },
          appointmentsCanceled: {
            $size: {
              $filter: { input: "$appointments", as: "a", cond: { $eq: ["$$a.status", "Canceled"] } }
            }
          },
          earnings: {
            $sum: {
              $map: {
                input: {
                  $filter: { input: "$appointments", as: "a", cond: { $in: ["$$a.status", ["Confirmed", "Completed"]] } }
                },
                as: "p",
                in: { $ifNull: ["$$p.fees", 0] }
              }
            }
          }
        }
      },
      { $project: { appointments: 0, departmentInfo: 0, password: 0 } },
      { $sort: { name: 1 } },
      { $skip: skip },
      { $limit: limit }
    ]);

    const normalized = docs.map((d) => ({
      _id: d._id,
      id: d._id,
      name: d.name || "",
      email: d.email || "",
      specialization: d.specialization || d.speciality || "",
      department: d.departmentDoc
        ? { _id: d.departmentDoc._id, name: d.departmentDoc.name, code: d.departmentDoc.code }
        : null,
      fee: d.fee ?? d.fees ?? d.consultationFee ?? 0,
      imageUrl: d.imageUrl || d.image || d.avatar || null,
      appointmentsTotal: d.appointmentsTotal || 0,
      appointmentsCompleted: d.appointmentsCompleted || 0,
      appointmentsCanceled: d.appointmentsCanceled || 0,
      earnings: d.earnings || 0,
      availability: d.availability ?? "Available",
      schedule: (d.schedule && typeof d.schedule === "object") ? d.schedule : {},
      patients: d.patients ?? "",
      rating: d.rating ?? 0,
      about: d.about ?? "",
      experience: d.experience ?? "",
      qualifications: d.qualifications ?? "",
      location: d.location ?? "",
      success: d.success ?? "",
      raw: d,
    }));

    const total = await Doctor.countDocuments(match); // total number of doctors in DB
    return res.json({ success: true, data: normalized, doctors: normalized, meta: { page, limit, total } });
  } catch (err) {
    console.error("getDoctors:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// TO get doctor by id 

export async function getDoctorById(req, res) {

  try {
    const { id } = req.params;
    const doc = await Doctor.findById(id)
      .select("-password")
      .populate("department", "name code")
      .lean();
    if (!doc) return res.status(404).json({
      success: false,
      message: "doctor not found"
    });

    return res.json({
      success: true,
      data: normalizeDocForClient(doc)
    })

  } catch (err) {
    console.error("getDoctors:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }

}

// TO update a doctor

export async function updateDoctor(req, res) {
  try {
    const { id } = req.params;
    const body = req.body || {};

    if (!req.isAdmin && (!req.doctor || String(req.doctor._id || req.doctor.id) !== String(id))) {
      return res.status(403).json({ success: false, message: "Not authorized to update this doctor" });
    }

    const existing = await Doctor.findById(id);
    if (!existing) return res.status(404).json({ success: false, message: "Doctor not found" });

    if (req.file?.path) {
      const uploaded = await uploadToCloudinary(req.file.path, "doctors");
      if (uploaded) {
        const previousPublicId = existing.imagePublicId;
        existing.imageUrl = uploaded.secure_url || uploaded.url || existing.imageUrl;
        existing.imagePublicId = uploaded.public_id || uploaded.publicId || existing.imagePublicId;
        if (previousPublicId && previousPublicId !== existing.imagePublicId) {
          deleteFromCloudinary(previousPublicId).catch((e) => console.warn("deleteFromCloudinary warning:", e?.message || e));
        }
      }
    } else if (body.imageUrl) {
      existing.imageUrl = body.imageUrl;
    }

    if (body.schedule) existing.schedule = parseScheduleInput(body.schedule);

    const updatable = ["name", "specialization", "experience", "qualifications", "location", "about", "availability", "success", "patients"];
    updatable.forEach((k) => { if (body[k] !== undefined) existing[k] = typeof body[k] === "string" ? body[k].trim() : body[k]; });

    if (body.department !== undefined) {
      const deptVal = String(body.department || "").trim();
      if (!deptVal) {
        existing.department = null;
      } else {
        if (!mongoose.isValidObjectId(deptVal)) {
          return res.status(400).json({ success: false, message: "Invalid department selected" });
        }
        const deptExists = await Department.exists({ _id: deptVal });
        if (!deptExists) {
          return res.status(404).json({ success: false, message: "Selected department not found" });
        }
        existing.department = deptVal;
      }
    }

    if (body.fee !== undefined && body.fee !== "") {
      const numericFee = Number(body.fee);
      if (!Number.isFinite(numericFee) || numericFee < 0) {
        return res.status(400).json({ success: false, message: "Fee must be a valid non-negative number" });
      }
      existing.fee = numericFee;
    }

    if (body.rating !== undefined && body.rating !== "") {
      const numericRating = Number(body.rating);
      if (!Number.isFinite(numericRating) || numericRating < 0 || numericRating > 5) {
        return res.status(400).json({ success: false, message: "Rating must be between 0 and 5" });
      }
      existing.rating = numericRating;
    }

    if (body.email && body.email.trim().toLowerCase() !== existing.email) {
      const nextEmail = body.email.trim().toLowerCase();
      const [otherDoctor, otherUser] = await Promise.all([
        Doctor.findOne({ email: nextEmail }),
        User.findOne({ email: nextEmail }),
      ]);
      if ((otherDoctor && otherDoctor._id.toString() !== id) || otherUser) {
        return res.status(409).json({ success: false, message: "Email already in use" });
      }
      existing.email = nextEmail;
    }

    if (body.password) {
      if (String(body.password).length < 6) {
        return res.status(400).json({ success: false, message: "Password must be at least 6 characters" });
      }
      existing.password = await bcrypt.hash(String(body.password), 10);
    }

    await existing.save();

    const out = normalizeDocForClient(existing.toObject());
    delete out.password;
    return res.json({ success: true, data: out });
  } catch (err) {
    console.error("updateDoctor error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

// TO delete a doctor 

export async function deleteDoctor(req, res) {

  try {
    const { id } = req.params;
    const existing = await Doctor.findById(id);
    if (!existing) return res.status(404).json({
      success: false,
      message: "Doctor not found"
    });

    if (existing.imagePublicId) {
      try {
        await deleteFromCloudinary(existing.imagePublicId);
      } catch (e) {
        console.warn("Delete from cloudinary warning:", e?.message || e);
      }
    }

    await Doctor.findByIdAndDelete(id);
    return res.json({
      success: true,
      message: "Doctor Removed"
    })

  } catch (err) {
    console.error("deleteDoctor error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }

}

// to toggle availability

export async function toggleAvilability(req, res) {

  try {
    const { id } = req.params;

    if (!req.isAdmin && (!req.doctor || String(req.doctor._id || req.doctor.id) !== String(id))) {
      return res.status(403).json({ success: false, message: "Not authorized to update this doctor" });
    }

    const doc = await Doctor.findById(id);
    if (!doc) return res.status(404).json({
      success: false,
      message: "Doctor not found"
    });

    if (typeof doc.availability === "boolean") doc.availability = !doc.availability;
    else doc.availability = String(doc.availability).toLowerCase() === "available"
      ? "Unavailable"
      : "Available";

    await doc.save();
    const out = normalizeDocForClient(doc.toObject());
    delete out.password;
    return res.json({ success: true, data: out });

  } catch (err) {
    console.error("togleAvailabilty error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }

}

// To login the doctor

export async function doctorLogin(req, res) {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({
      success: false,
      message: "Email and password are reqired"
    });

    const doc = await Doctor.findOne({ email: email.trim().toLowerCase() }).select("+password");
    if (!doc) return res.status(401).json({
      success: false,
      message: "Invalid credentials"
    });

    let matched = false;
    if (isBcryptHash(doc.password)) {
      matched = await bcrypt.compare(password, doc.password);
    } else if (doc.password === password) {
      matched = true;
      try {
        doc.password = await bcrypt.hash(String(password), 10);
        await doc.save();
      } catch (e) {
        console.warn("Could not upgrade legacy doctor password hash:", e?.message || e);
      }
    }
    if (!matched) return res.status(401).json({
      success: false,
      message: "Invalid credentials"
    });

    const secret = process.env.JWT_SECRET;
    if (!secret) return res.status(500).json({
      success: false,
      message: "server Missconfigured"
    });

    const token = JWT.sign({
      id: doc._id.toString(), email: doc.email,
      role: "doctor"
    }, secret, { expiresIn: "7d" });

    const out = normalizeDocForClient(doc.toObject());
    delete out.password;
    return res.json({ success: true, token, data: out });

  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }

}