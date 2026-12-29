// Unified authentication routes for Patients, Doctors, and Admins

import express from "express";
import { registerUser, loginUser, getCurrentUser } from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// POST /api/auth/register -> register a new patient account
router.post("/register", registerUser);

// POST /api/auth/login -> unified login for patient, doctor, and admin
router.post("/login", loginUser);

// GET /api/auth/me -> get current authenticated user profile & role
router.get("/me", protect, getCurrentUser);

export default router;
