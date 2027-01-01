// Defines a hospital "Department" (e.g. Cardiology, Neurology, General Medicine).

import mongoose from "mongoose";

const departmentSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  code: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    trim: true,
  },
  description: {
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
  headDoctor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Doctor",
    default: null,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
}, {
  timestamps: true,
});

departmentSchema.index({ name: "text", code: "text", description: "text" });

const Department = mongoose.models.Department || mongoose.model("Department", departmentSchema);

export default Department;
