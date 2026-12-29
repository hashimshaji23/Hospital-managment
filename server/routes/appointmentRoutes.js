import express from "express";
import { protect, authorize } from "../middleware/authMiddleware.js";
import doctorAuth from "../middleware/doctorAuth.js";
import adminOrDoctorAuth from "../middleware/adminOrDoctorAuth.js";

import { cancelAppointment, confirmPayment, creatAppointment, deleteAppointment, getAppointments, getAppointmentsByDoctor, getDoctorAppointmentStats, getAppointmentsByPatient, getRegisterUserCount, getStats, updateAppointment } from "../controllers/AppointmentController.js";

const appointmentRouter = express.Router();

appointmentRouter.get("/", protect, authorize("admin"), getAppointments);
appointmentRouter.get("/confirm", confirmPayment);
appointmentRouter.get("/stats/summary", protect, authorize("admin"), getStats);


// Authenticated routes

appointmentRouter.post("/", protect, creatAppointment);
appointmentRouter.get("/me", protect, getAppointmentsByPatient);

appointmentRouter.get("/doctor/:doctorId/stats", doctorAuth, getDoctorAppointmentStats);
appointmentRouter.get("/doctor/:doctorId", doctorAuth, getAppointmentsByDoctor);

appointmentRouter.post("/:id/cancel", protect, cancelAppointment);
appointmentRouter.get("/paitents/count", protect, authorize("admin"), getRegisterUserCount);
appointmentRouter.put("/:id", adminOrDoctorAuth, updateAppointment);
appointmentRouter.delete("/:id", adminOrDoctorAuth, deleteAppointment);

export default appointmentRouter;