import express from "express";
import multer from "multer";
import os from "os";
import { protect, authorize } from "../middleware/authMiddleware.js";
import {
  getMedicines,
  getMedicineById,
  createMedicine,
  updateMedicine,
  toggleMedicineStatus,
  deleteMedicine,
  createPharmacyOrder,
  getMyPharmacyOrders,
  getAllPharmacyOrders,
  updatePharmacyOrderStatus,
  cancelPharmacyOrder,
  deletePharmacyOrder,
  getPharmacyStats,
  getPrescriptionPatients,
  createPrescription,
  getMyPrescriptions,
  getDoctorPrescriptions,
  revokePrescription,
} from "../controllers/pharmacyController.js";

const router = express.Router();
const upload = multer({ dest: os.tmpdir() });

// Public medicine catalog
router.get("/medicines", getMedicines);
router.get("/medicines/:id", getMedicineById);

// Admin medicine management
router.post("/medicines", protect, authorize("admin"), upload.single("image"), createMedicine);
router.put("/medicines/:id", protect, authorize("admin"), upload.single("image"), updateMedicine);
router.post("/medicines/:id/toggle-status", protect, authorize("admin"), toggleMedicineStatus);
router.delete("/medicines/:id", protect, authorize("admin"), deleteMedicine);

// Stats (admin)
router.get("/stats", protect, authorize("admin"), getPharmacyStats);

// Prescriptions (doctor permission required to purchase medicines)
router.get("/prescriptions/patients", protect, authorize("doctor", "admin"), getPrescriptionPatients);
router.get("/prescriptions/me", protect, getMyPrescriptions);
router.get("/prescriptions/doctor", protect, authorize("doctor"), getDoctorPrescriptions);
router.post("/prescriptions", protect, authorize("doctor"), createPrescription);
router.post("/prescriptions/:id/revoke", protect, authorize("doctor", "admin"), revokePrescription);

// Orders
router.post("/orders", protect, createPharmacyOrder);
router.get("/orders/me", protect, getMyPharmacyOrders);
router.get("/orders", protect, authorize("admin"), getAllPharmacyOrders);
router.put("/orders/:id", protect, authorize("admin"), updatePharmacyOrderStatus);
router.post("/orders/:id/cancel", protect, cancelPharmacyOrder);
router.delete("/orders/:id", protect, authorize("admin"), deletePharmacyOrder);

export default router;
