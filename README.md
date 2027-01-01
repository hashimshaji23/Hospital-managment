# MediCare — Hospital Management System

A full-stack hospital management platform built with **React**, **Vite**, **Tailwind CSS**, **Node.js**, **Express**, and **MongoDB**. It features a **single unified role-based login** that automatically routes **Patients**, **Doctors**, and **Admins** to their respective portals, complete with departments, appointment & service booking, a **prescription-gated pharmacy**, and **Razorpay** online payments.

---

## Key Features

### Unified Role-Based Authentication
- One shared login page (`/login`) for **Patients**, **Doctors**, and **Admins** using JWT authentication.
- Automatic redirection based on account role:
  - **Patient** → `/` (public site, booking & orders)
  - **Doctor** → `/doctor/dashboard`
  - **Admin** → `/admin/dashboard`
- Public registration (`/login` → Register) creates `patient` accounts with phone number validation.
- Passwords are securely hashed with `bcrypt`.

### Patient Portal
- **Departments** (`/departments`, `/departments/:id`) — Browse active hospital departments, head doctors, and doctor counts.
- **Doctors** (`/doctors`, `/doctors/:id`) — Search, filter by department, inspect schedules, and book appointments with inline validation.
- **Health Services** (`/services`, `/services/:id`) — View diagnostic/care services, preparation instructions, and book time slots.
- **Pharmacy** (`/pharmacy`) — Browse medicines by category, add to cart, and place orders (**requires an active doctor's prescription**; quantities and items are strictly validated server-side).
- **My Appointments & Orders** (`/my-appointments`) — Track doctor appointments, service bookings, active doctor prescriptions, and pharmacy orders (with cancellation support).

### Doctor Portal (`/doctor/*`)
- **Dashboard** (`/doctor/dashboard`) — Today's appointments, stats, and quick availability toggle.
- **Appointments** (`/doctor/appointments`) — Manage and update patient appointments.
- **Prescriptions** (`/doctor/prescriptions`) — Issue prescriptions granting patients permission to purchase approved medicines (with max quantities, dosage, diagnosis, and expiry), and revoke active prescriptions.
- **Profile & Schedule** (`/doctor/profile`) — Update profile details, photo, and consultation slots.

### Admin Portal (`/admin/*`)
- **Dashboard** (`/admin/dashboard`) — Live overview of appointments, revenue, registered patients, and doctors.
- **Departments** (`/admin/departments`) — Add, edit, toggle active/inactive status, assign head doctors, and delete departments.
- **Doctors** (`/admin/add-doctor`, `/admin/list-doctors`, `/admin/doctors/:id/edit`) — Full CRUD with image upload (Cloudinary), department assignment, and date-grouped schedule builder.
- **Services** (`/admin/add-service`, `/admin/list-services`, `/admin/services/:id/edit`, `/admin/service-dashboard`) — Full CRUD with image upload, instructions builder, slot scheduler, and earnings dashboard.
- **Appointments** (`/admin/appointments`, `/admin/service-appointments`) — Search, filter, update status, cancel, and delete bookings.
- **Pharmacy Inventory & Orders** (`/admin/pharmacy`, `/admin/pharmacy-orders`) — Manage medicine stock/pricing/Rx flags and fulfill customer orders (`Pending` → `Confirmed` → `Packed` → `Dispatched` → `Delivered` / `Canceled`).

### Payments (Razorpay + Cash)
- Supports **Razorpay** online payments (UPI, Cards, Netbanking, Wallets) and **Cash / Cash on Delivery** across:
  - Doctor Appointments
  - Service Appointments
  - Pharmacy Orders
- Server-side HMAC-SHA256 signature verification (`/api/payments/verify`) with automatic cleanup/stock & prescription restoration on canceled/failed online payments (`/api/payments/cancel`).

---

## Tech Stack

- **Frontend (`client/medicare`)**: React 19, Vite, React Router, Tailwind CSS v4, Lucide Icons
- **Backend (`server`)**: Node.js (ESM), Express, Mongoose (MongoDB), JWT, bcrypt, Multer, Cloudinary, Razorpay

---

## Project Structure

```text
hospital-management-full/
├── client/
│   └── medicare/          # Unified React frontend (Patient, Doctor & Admin portals)
│       └── src/
│           ├── components/
│           ├── context/   # AuthContext (unified JWT session)
│           ├── pages/     # Public/patient, doctor/, and admin/ pages
│           └── utils/     # API client, validators, Razorpay helper, formatters
├── server/                # Express + MongoDB REST API
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── scripts/           # Seed scripts (admin, departments, pharmacy)
│   └── utils/             # Cloudinary, JWT, validation, Razorpay helpers
└── Admin/                 # Legacy standalone admin app (consolidated into client/medicare)
```

---

## Getting Started

### Prerequisites
- **Node.js** v18+
- **MongoDB** connection string (Atlas or local)
- **Cloudinary** account (for doctor, service, department, and medicine image uploads)
- **Razorpay** account (Test Mode keys for development)

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd hospital-management-full
```

### 2. Install dependencies

```bash
npm --prefix server install
npm --prefix client/medicare install
```

### 3. Configure environment variables

Create `server/.env`:

```env
PORT=3001
MONGO_URL=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret_key

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxxx
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
```

Create `client/medicare/.env`:

```env
VITE_API_URL=http://localhost:3001/api
```

> **Note:** Never commit `.env` files to GitHub. Make sure `.env` is listed in your `.gitignore`.

### 4. Seed initial data (optional, safe to re-run)

```bash
# Creates default admin account: admin@medicare.com / admin123
npm --prefix server run seed:admin

# Seeds 10 hospital departments and links matching doctors
npm --prefix server run seed:departments

# Seeds 12 sample medicines into the pharmacy catalog
npm --prefix server run seed:pharmacy
```

You can also customize the admin credentials:

```bash
node server/scripts/seedAdmin.js --email you@example.com --password yourPassword --name "Admin Name"
```

### 5. Run the application

Start the backend server:

```bash
npm --prefix server run dev
```

Start the frontend app in a second terminal:

```bash
npm --prefix client/medicare run dev
```

Open the URL printed by Vite (typically `http://localhost:5173`) and sign in at `/login`.

---

## Main API Routes

| Prefix | Description |
| --- | --- |
| `/api/auth` | Unified login (`POST /login`), patient register (`POST /register`), current user (`GET /me`) |
| `/api/departments` | Department listing, details, and admin CRUD |
| `/api/doctors` | Doctor listing (filterable by `?department=`), details, availability toggle, and admin CRUD |
| `/api/services` | Health service listing, details, and admin CRUD |
| `/api/appointments` | Doctor appointment booking, patient history, doctor & admin management |
| `/api/service-appointments` | Service appointment booking, stats, and admin management |
| `/api/pharmacy` | Medicine catalog, doctor prescriptions, prescription-gated orders, and inventory stats |
| `/api/payments` | Razorpay public config (`GET /config`), signature verification (`POST /verify`), unpaid cleanup (`POST /cancel`) |
| `/api/patients` | Staff/admin patient records |

---

## Scripts

| Command | Action |
| --- | --- |
| `npm --prefix server run dev` | Run backend in dev mode with Nodemon |
| `npm --prefix server start` | Run backend in production mode |
| `npm --prefix server run seed:admin` | Seed/promote default admin user |
| `npm --prefix server run seed:departments` | Seed default hospital departments |
| `npm --prefix server run seed:pharmacy` | Seed default pharmacy medicines |
| `npm --prefix client/medicare run dev` | Run frontend dev server |
| `npm --prefix client/medicare run build` | Build frontend for production |

---

## License

This project is open source and available for learning and customization.
