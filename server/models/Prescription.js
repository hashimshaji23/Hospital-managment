// Defines a doctor-issued prescription that grants a patient permission to buy medicines from the Pharmacy.

import mongoose from "mongoose";

const prescribedItemSchema = new mongoose.Schema(
  {
    medicineId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Medicine",
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    unit: {
      type: String,
      default: "",
      trim: true,
    },
    maxQuantity: {
      type: Number,
      required: true,
      min: 1,
    },
    dosage: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { _id: false }
);

const prescriptionSchema = new mongoose.Schema(
  {
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
      index: true,
    },
    doctorName: {
      type: String,
      required: true,
      trim: true,
    },
    patientUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    patientName: {
      type: String,
      required: true,
      trim: true,
    },
    patientEmail: {
      type: String,
      default: "",
      trim: true,
      lowercase: true,
    },
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      default: null,
    },
    items: {
      type: [prescribedItemSchema],
      required: true,
      validate: [(arr) => Array.isArray(arr) && arr.length > 0, "Prescription must include at least one medicine"],
    },
    diagnosis: {
      type: String,
      default: "",
      trim: true,
    },
    notes: {
      type: String,
      default: "",
      trim: true,
    },
    status: {
      type: String,
      enum: ["Active", "Used", "Revoked"],
      default: "Active",
      index: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PharmacyOrder",
      default: null,
    },
  },
  { timestamps: true }
);

const Prescription =
  mongoose.models.Prescription || mongoose.model("Prescription", prescriptionSchema);

export default Prescription;
