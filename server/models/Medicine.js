// Defines a medicine/product available in the hospital Pharmacy.

import mongoose from "mongoose";

export const MEDICINE_CATEGORIES = [
  "Tablets",
  "Capsules",
  "Syrups",
  "Injections",
  "Vitamins",
  "Skin Care",
  "First Aid",
  "Equipment",
  "Other",
];

const medicineSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: MEDICINE_CATEGORIES,
      default: "Tablets",
    },
    manufacturer: {
      type: String,
      default: "",
      trim: true,
    },
    unit: {
      type: String,
      default: "Strip of 10",
      trim: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    stock: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    requiresPrescription: {
      type: Boolean,
      default: false,
    },
    expiryDate: {
      type: String,
      default: "",
      trim: true,
    },
    imageUrl: {
      type: String,
      default: null,
    },
    imagePublicId: {
      type: String,
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

medicineSchema.index({ name: "text", manufacturer: "text", description: "text" });

const Medicine = mongoose.models.Medicine || mongoose.model("Medicine", medicineSchema);

export default Medicine;
