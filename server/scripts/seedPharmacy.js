// Seeds default medicines into the Pharmacy catalog. Safe to re-run (idempotent).
//
// Usage:
//   node scripts/seedPharmacy.js
//   npm run seed:pharmacy

import "dotenv/config";
import mongoose from "mongoose";
import Medicine from "../models/Medicine.js";

const DEFAULT_MEDICINES = [
  {
    name: "Paracetamol 500mg",
    category: "Tablets",
    manufacturer: "Cipla",
    unit: "Strip of 15",
    description: "Effective relief for fever, headache, and mild to moderate body pain.",
    price: 30,
    stock: 150,
    requiresPrescription: false,
    expiryDate: "2028-06",
  },
  {
    name: "Amoxicillin 500mg",
    category: "Capsules",
    manufacturer: "Sun Pharma",
    unit: "Strip of 10",
    description: "Broad-spectrum antibiotic used for bacterial infections as directed by a doctor.",
    price: 95,
    stock: 80,
    requiresPrescription: true,
    expiryDate: "2028-03",
  },
  {
    name: "Cetirizine 10mg",
    category: "Tablets",
    manufacturer: "Dr. Reddy's",
    unit: "Strip of 10",
    description: "Fast relief from sneezing, runny nose, itchy eyes, and seasonal allergies.",
    price: 25,
    stock: 120,
    requiresPrescription: false,
    expiryDate: "2028-09",
  },
  {
    name: "Cough Relief Syrup",
    category: "Syrups",
    manufacturer: "Himalaya",
    unit: "Bottle 100ml",
    description: "Soothing herbal syrup for dry and productive coughs with throat comfort.",
    price: 110,
    stock: 60,
    requiresPrescription: false,
    expiryDate: "2028-01",
  },
  {
    name: "Vitamin D3 60000 IU",
    category: "Vitamins",
    manufacturer: "Abbott",
    unit: "Pack of 4",
    description: "Supports bone strength, calcium absorption, and immune health.",
    price: 140,
    stock: 75,
    requiresPrescription: false,
    expiryDate: "2028-11",
  },
  {
    name: "Daily Multivitamin",
    category: "Vitamins",
    manufacturer: "GSK",
    unit: "Bottle of 30",
    description: "Balanced daily vitamins and minerals for energy and overall wellness.",
    price: 260,
    stock: 90,
    requiresPrescription: false,
    expiryDate: "2028-08",
  },
  {
    name: "Azithromycin 500mg",
    category: "Tablets",
    manufacturer: "Lupin",
    unit: "Strip of 5",
    description: "Prescription antibiotic for respiratory and throat bacterial infections.",
    price: 120,
    stock: 50,
    requiresPrescription: true,
    expiryDate: "2028-04",
  },
  {
    name: "Antiseptic First Aid Cream",
    category: "Skin Care",
    manufacturer: "Dettol",
    unit: "Tube 30g",
    description: "Protects minor cuts, scrapes, and burns against infection.",
    price: 65,
    stock: 100,
    requiresPrescription: false,
    expiryDate: "2028-12",
  },
  {
    name: "Sterile Bandage Roll",
    category: "First Aid",
    manufacturer: "Johnson & Johnson",
    unit: "Pack of 2",
    description: "Soft, breathable sterile gauze bandages for safe wound dressing.",
    price: 55,
    stock: 140,
    requiresPrescription: false,
    expiryDate: "2029-05",
  },
  {
    name: "Digital Thermometer",
    category: "Equipment",
    manufacturer: "Omron",
    unit: "1 Piece",
    description: "Fast and accurate digital body temperature measurement for home use.",
    price: 320,
    stock: 40,
    requiresPrescription: false,
    expiryDate: "",
  },
  {
    name: "Electrolyte ORS Powder",
    category: "Other",
    manufacturer: "FDC",
    unit: "Pack of 5 sachets",
    description: "Oral rehydration salts to quickly restore fluids and electrolytes.",
    price: 105,
    stock: 110,
    requiresPrescription: false,
    expiryDate: "2028-07",
  },
  {
    name: "Insulin Pen Needle 4mm",
    category: "Injections",
    manufacturer: "BD",
    unit: "Box of 10",
    description: "Ultra-fine sterile pen needles for comfortable insulin administration.",
    price: 185,
    stock: 8,
    requiresPrescription: true,
    expiryDate: "2029-02",
  },
];

async function run() {
  if (!process.env.MONGO_URL) {
    console.error("MONGO_URL is not set in .env");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URL);

  let created = 0;
  let skipped = 0;

  for (const item of DEFAULT_MEDICINES) {
    const existing = await Medicine.findOne({ name: item.name });
    if (existing) {
      skipped += 1;
      console.log(`Skipped (already exists): ${item.name}`);
    } else {
      await Medicine.create({ ...item, isActive: true });
      created += 1;
      console.log(`Created: ${item.name} (${item.category})`);
    }
  }

  console.log(`\nDone! Created: ${created}, Already existed: ${skipped}`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error("Seed pharmacy failed:", err);
  process.exit(1);
});
