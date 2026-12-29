// Middleware = a function that runs BEFORE the actual route handler.
// Checks unified JWT tokens for all roles: admin, doctor, patient, staff.

import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Doctor from "../models/Doctor.js";

// Step 1: check if the user sent a valid JWT token (are they logged in?)
async function protect(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "No token provided. Please login." });
  }

  try {
    const token = authHeader.split(" ")[1];
    const decodedData = jwt.verify(token, process.env.JWT_SECRET);

    if (decodedData.role === "doctor") {
      const doctor = await Doctor.findById(decodedData.id).select("-password");
      if (doctor) {
        req.doctor = doctor;
        req.user = {
          _id: doctor._id,
          id: doctor._id.toString(),
          name: doctor.name,
          email: doctor.email,
          role: "doctor",
        };
        return next();
      }
    }

    const user = await User.findById(decodedData.id).select("-password");
    if (!user) {
      return res.status(401).json({ message: "User not found." });
    }

    req.user = user;
    if (user.role === "admin") req.isAdmin = true;
    return next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token." });
  }
}

// Step 2: check if the logged-in user has the right role
// Example usage: authorize("admin", "doctor")
function authorize(...allowedRoles) {
  return function (req, res, next) {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: "You do not have permission to do this." });
    }
    return next();
  };
}

export { protect, authorize };
