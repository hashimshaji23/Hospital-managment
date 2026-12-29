// Unified authentication controller for Patients, Doctors, and Admins.

import bcrypt from "bcrypt";
import User from "../models/User.js";
import Doctor from "../models/Doctor.js";
import generateToken from "../utils/generateToken.js";

function normalizeDoctor(doc) {
  const raw = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
  delete raw.password;

  if (raw.schedule && typeof raw.schedule.forEach === "function") {
    const obj = {};
    raw.schedule.forEach((val, key) => {
      obj[key] = Array.isArray(val) ? val : [];
    });
    raw.schedule = obj;
  } else if (!raw.schedule || typeof raw.schedule !== "object") {
    raw.schedule = {};
  }

  return {
    ...raw,
    id: raw._id,
    _id: raw._id,
    role: "doctor",
    availability: raw.availability ?? "Available",
    patients: raw.patients ?? "",
    rating: raw.rating ?? 0,
    fee: raw.fee ?? raw.fees ?? 0,
  };
}

function normalizeUser(user) {
  return {
    id: user._id,
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone || "",
  };
}

function isBcryptHash(value) {
  return typeof value === "string" && /^\$2[aby]\$\d{2}\$/.test(value);
}

async function verifyDoctorPassword(doctor, enteredPassword) {
  if (!doctor?.password || typeof enteredPassword !== "string") return false;
  if (isBcryptHash(doctor.password)) {
    return bcrypt.compare(enteredPassword, doctor.password);
  }
  // Legacy plaintext compatibility: match and upgrade to bcrypt hash
  if (doctor.password === enteredPassword) {
    try {
      const salt = await bcrypt.genSalt(10);
      doctor.password = await bcrypt.hash(enteredPassword, salt);
      await doctor.save();
    } catch (err) {
      console.warn("Could not upgrade legacy doctor password hash:", err?.message || err);
    }
    return true;
  }
  return false;
}

function isValidPhoneNumber(raw) {
  const value = String(raw || "").trim();
  if (!value) return true; // optional field
  if (!/^\+?[\d\s\-()]+$/.test(value)) return false;
  const digits = value.replace(/\D/g, "");
  if (/^(\d)\1+$/.test(digits)) return false;

  if (value.startsWith("+")) {
    if (digits.startsWith("91")) return /^91[6-9]\d{9}$/.test(digits);
    return /^[1-9]\d{9,14}$/.test(digits);
  }

  if (digits.length === 12 && digits.startsWith("91")) {
    return /^91[6-9]\d{9}$/.test(digits);
  }
  return /^[6-9]\d{9}$/.test(digits);
}

// REGISTER a new patient user (public signup always creates role: "patient")
async function registerUser(req, res) {
  try {
    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = req.body?.password;
    const phone = String(req.body?.phone || "").trim();

    if (!name || !email || !password) {
      return res.status(400).json({ message: "Please fill all required fields." });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters." });
    }

    if (phone && !isValidPhoneNumber(phone)) {
      return res.status(400).json({
        message: "Please enter a valid phone number (e.g. 9876543210 or +91 98765 43210).",
      });
    }

    const [existingUser, existingDoctor] = await Promise.all([
      User.findOne({ email }),
      Doctor.findOne({ email }),
    ]);

    if (existingUser || existingDoctor) {
      return res.status(409).json({ message: "This email is already registered." });
    }

    // Public registration always assigns the "patient" role
    const newUser = await User.create({
      name,
      email,
      password,
      phone,
      role: "patient",
    });

    const token = generateToken(newUser._id.toString(), newUser.role);

    return res.status(201).json({
      message: "Registration successful",
      token,
      user: normalizeUser(newUser),
    });
  } catch (error) {
    return res.status(500).json({ message: "Something went wrong", error: error.message });
  }
}

// UNIFIED LOGIN for patient, doctor, and admin
async function loginUser(req, res) {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = req.body?.password;

    if (!email || !password) {
      return res.status(400).json({ message: "Please enter email and password." });
    }

    // 1. Check User collection (patients, admins, staff)
    const user = await User.findOne({ email });
    if (user) {
      const isPasswordCorrect = await user.comparePassword(password);
      if (!isPasswordCorrect) {
        return res.status(401).json({ message: "Invalid email or password." });
      }

      const token = generateToken(user._id.toString(), user.role);

      return res.status(200).json({
        message: "Login successful",
        token,
        user: normalizeUser(user),
      });
    }

    // 2. Check Doctor collection
    const doctor = await Doctor.findOne({ email }).select("+password");
    if (doctor) {
      const isDoctorPasswordCorrect = await verifyDoctorPassword(doctor, password);
      if (!isDoctorPasswordCorrect) {
        return res.status(401).json({ message: "Invalid email or password." });
      }

      const token = generateToken(doctor._id.toString(), "doctor");
      const doctorUser = normalizeDoctor(doctor);

      return res.status(200).json({
        message: "Login successful",
        token,
        user: doctorUser,
      });
    }

    return res.status(401).json({ message: "Invalid email or password." });
  } catch (error) {
    return res.status(500).json({ message: "Something went wrong", error: error.message });
  }
}

// GET /api/auth/me — returns the currently logged-in user (patient, doctor, or admin)
async function getCurrentUser(req, res) {
  try {
    if (req.user?.role === "doctor" && req.doctor) {
      return res.status(200).json({
        success: true,
        user: normalizeDoctor(req.doctor),
      });
    }

    if (!req.user) {
      return res.status(401).json({ message: "Not authenticated." });
    }

    return res.status(200).json({
      success: true,
      user: normalizeUser(req.user),
    });
  } catch (error) {
    return res.status(500).json({ message: "Something went wrong", error: error.message });
  }
}

export { registerUser, loginUser, getCurrentUser };
