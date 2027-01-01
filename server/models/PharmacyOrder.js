// Defines a customer order placed in the hospital Pharmacy.

import mongoose from "mongoose";

const orderItemSchema = new mongoose.Schema(
  {
    medicineId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Medicine",
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    unit: {
      type: String,
      default: "",
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    imageUrl: {
      type: String,
      default: "",
    },
  },
  { _id: false }
);

const pharmacyOrderSchema = new mongoose.Schema(
  {
    createdBy: {
      type: String,
      required: true,
      index: true,
    },
    prescriptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Prescription",
      required: true,
      index: true,
    },
    prescribedByDoctorName: {
      type: String,
      default: "",
      trim: true,
    },
    patientName: {
      type: String,
      required: true,
      trim: true,
    },
    mobile: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      default: "",
      trim: true,
    },
    address: {
      type: String,
      required: true,
      trim: true,
    },
    notes: {
      type: String,
      default: "",
      trim: true,
    },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: [(arr) => Array.isArray(arr) && arr.length > 0, "Order must contain at least one item"],
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    payment: {
      method: {
        type: String,
        enum: ["Cash", "Online"],
        default: "Cash",
      },
      status: {
        type: String,
        enum: ["Pending", "Paid", "Failed", "Refunded"],
        default: "Pending",
      },
      orderId: {
        type: String,
        default: "",
      },
      providerId: {
        type: String,
        default: "",
      },
      paidAt: {
        type: Date,
        default: null,
      },
    },
    status: {
      type: String,
      enum: ["Pending", "Confirmed", "Packed", "Dispatched", "Delivered", "Canceled"],
      default: "Pending",
      index: true,
    },
  },
  { timestamps: true }
);

const PharmacyOrder =
  mongoose.models.PharmacyOrder || mongoose.model("PharmacyOrder", pharmacyOrderSchema);

export default PharmacyOrder;
