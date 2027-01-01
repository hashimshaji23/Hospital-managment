import express from "express";
import multer from "multer";
import os from "os";
import { protect, authorize } from "../middleware/authMiddleware.js";
import {
  getDepartments,
  getDepartmentById,
  createDepartment,
  updateDepartment,
  toggleDepartmentStatus,
  deleteDepartment,
} from "../controllers/departmentController.js";

const router = express.Router();
const upload = multer({ dest: os.tmpdir() });

// Public routes — patients can browse departments
router.get("/", getDepartments);
router.get("/:id", getDepartmentById);

// Admin-only routes
router.post("/", protect, authorize("admin"), upload.single("image"), createDepartment);
router.put("/:id", protect, authorize("admin"), upload.single("image"), updateDepartment);
router.post("/:id/toggle-status", protect, authorize("admin"), toggleDepartmentStatus);
router.delete("/:id", protect, authorize("admin"), deleteDepartment);

export default router;
