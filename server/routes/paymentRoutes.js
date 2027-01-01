import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import {
  getPaymentConfig,
  verifyPayment,
  cancelUnpaidPayment,
} from "../controllers/paymentController.js";

const router = express.Router();

// Public config (returns enabled flag + public Key ID only)
router.get("/config", getPaymentConfig);

// Protected payment verification & unpaid cleanup
router.post("/verify", protect, verifyPayment);
router.post("/cancel", protect, cancelUnpaidPayment);

export default router;
