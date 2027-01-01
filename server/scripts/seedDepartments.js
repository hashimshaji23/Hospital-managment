// Seeds default hospital departments and optionally links existing unassigned doctors
// based on their specialization. Safe to re-run (idempotent).
//
// Usage:
//   node scripts/seedDepartments.js
//   npm run seed:departments

import "dotenv/config";
import mongoose from "mongoose";
import Department from "../models/Department.js";
import Doctor from "../models/Doctor.js";

const DEFAULT_DEPARTMENTS = [
  {
    name: "Cardiology",
    code: "CARD",
    description:
      "Comprehensive heart and vascular care including ECG, echocardiography, arrhythmia management, and preventive cardiology.",
    keywords: ["cardio", "heart"],
  },
  {
    name: "Neurology",
    code: "NEUR",
    description:
      "Diagnosis and treatment of disorders of the brain, spine, and nervous system such as migraines, stroke, and epilepsy.",
    keywords: ["neuro", "brain", "nerve"],
  },
  {
    name: "Orthopedics",
    code: "ORTH",
    description:
      "Care for bones, joints, ligaments, and sports injuries including fracture care, arthritis management, and joint replacement.",
    keywords: ["ortho", "bone", "joint", "spine"],
  },
  {
    name: "Pediatrics",
    code: "PEDS",
    description:
      "Dedicated healthcare for infants, children, and adolescents covering immunizations, growth tracking, and childhood illnesses.",
    keywords: ["pediat", "paediat", "child"],
  },
  {
    name: "Dermatology",
    code: "DERM",
    description:
      "Medical and cosmetic care for skin, hair, and nail conditions including eczema, acne, allergies, and skin screenings.",
    keywords: ["derma", "skin"],
  },
  {
    name: "Gynecology & Obstetrics",
    code: "GYN",
    description:
      "Complete women's health services covering prenatal care, maternal wellness, reproductive health, and routine screenings.",
    keywords: ["gynec", "gynaec", "obstet", "women"],
  },
  {
    name: "General Medicine",
    code: "GMED",
    description:
      "Primary care for adults including routine checkups, fever and infection management, diabetes, hypertension, and chronic illness care.",
    keywords: ["general", "physician", "internal", "medicine"],
  },
  {
    name: "ENT (Ear, Nose & Throat)",
    code: "ENT",
    description:
      "Specialized diagnosis and treatment for hearing loss, sinus issues, tonsillitis, voice disorders, and balance conditions.",
    keywords: ["ent", "ear", "nose", "throat", "otolaryng"],
  },
  {
    name: "Ophthalmology",
    code: "OPHT",
    description:
      "Full-spectrum eye care including vision exams, cataract evaluation, glaucoma management, and retinal diagnostics.",
    keywords: ["ophthalm", "eye", "vision"],
  },
  {
    name: "Gastroenterology",
    code: "GAST",
    description:
      "Expert care for digestive tract, liver, gallbladder, and pancreatic disorders including endoscopy and nutrition guidance.",
    keywords: ["gastro", "digest", "stomach", "liver"],
  },
];

async function run() {
  if (!process.env.MONGO_URL) {
    console.error("MONGO_URL is not set in .env");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URL);

  let createdCount = 0;
  let existingCount = 0;
  const deptDocs = [];

  for (const item of DEFAULT_DEPARTMENTS) {
    const existing = await Department.findOne({
      $or: [{ code: item.code }, { name: item.name }],
    });

    if (existing) {
      existingCount += 1;
      deptDocs.push({ doc: existing, keywords: item.keywords });
      console.log(`Skipped (already exists): ${existing.name} (${existing.code})`);
    } else {
      const created = await Department.create({
        name: item.name,
        code: item.code,
        description: item.description,
        isActive: true,
      });
      createdCount += 1;
      deptDocs.push({ doc: created, keywords: item.keywords });
      console.log(`Created: ${created.name} (${created.code})`);
    }
  }

  // Link any existing doctors without a department whose specialization matches
  let linkedDoctors = 0;
  const unassignedDoctors = await Doctor.find({
    $or: [{ department: null }, { department: { $exists: false } }],
  });

  for (const doctor of unassignedDoctors) {
    const spec = String(doctor.specialization || "").toLowerCase();
    if (!spec) continue;
    const match = deptDocs.find((d) =>
      d.keywords.some((kw) => spec.includes(kw))
    );
    if (match) {
      doctor.department = match.doc._id;
      await doctor.save();
      linkedDoctors += 1;
      console.log(`Linked doctor "${doctor.name}" -> ${match.doc.name}`);
    }
  }

  console.log(
    `\nDone! Created: ${createdCount}, Already existed: ${existingCount}, Linked doctors: ${linkedDoctors}`
  );

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error("Seed departments failed:", err);
  process.exit(1);
});
