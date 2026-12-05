# Product Requirements Document (PRD): Rojgar Setu

**Version:** 1.0

**Status:** Ready for Development

**Target Environment:** Web Application (Mobile-First Responsive)

**Development Workflow:** Google Stitch (UI/Design System) + Antigravity IDE (Coding Agent)

## 1. Executive Summary & Problem Statement

### 1.1 The Problem

* **For Daily Wage Workers:** Skilled and semi-skilled blue-collar workers (Plumbers, Masons, Electricians, Carpenters, Helpers) lose productive hours every morning waiting at physical *labour chowks* and frequently forfeit 15–30% of their daily earnings to middlemen or sub-contractors.

* **For Employers (Homeowners & Site Supervisors):** Finding verified, available, and nearby daily wage workers for urgent 1–3 day jobs is slow, opaque, and unreliable.

### 1.2 The Solution

**Rojgar Setu** is a hyper-local, real-time daily wage worker discovery and instant hiring platform. Using MongoDB `2dsphere` geospatial indexing (`$nearSphere`) and live Socket.io location streaming, employers can discover available workers within a **3–10 km radius**, view their live location on an interactive map, book them for 1–3 day gigs, and complete transparent payments via Razorpay with zero middleman commissions.

## 2. Target Users & Personas

| Persona | Role | Primary Goals | Key Pain Points | 
| ----- | ----- | ----- | ----- | 
| **Daily Wage Worker** | `worker` | Get hired quickly near home, keep 100% of daily wages, control daily availability. | Unpredictable work, travel costs, middleman cuts, complex apps. | 
| **Employer / Homeowner** | `employer` | Find a nearby, available worker immediately for 1–3 day tasks; pay securely. | Unverified workers, waiting hours for callbacks, unclear daily rates. | 

## 3. Technical Architecture & Stack

* **Frontend:** React.js (Vite), Tailwind CSS, `react-leaflet` + OpenStreetMap (interactive map), `socket.io-client`, Axios.

* **Backend:** Node.js, Express.js, `socket.io`, `bcryptjs`, `jsonwebtoken`, `razorpay`.

* **Database:** MongoDB (Mongoose ODM) with `2dsphere` geospatial indexing on worker coordinates.

* **Payments:** Razorpay Checkout (Test Mode for MVP, HMAC-SHA256 backend signature verification).

* **Design & Build Tools:** Google Stitch (UI screens & `DESIGN.md`), Antigravity IDE (agentic implementation).

## 4. Core Functional Requirements (MVP)

### 4.1 User Authentication & Onboarding

* **Registration & Login:** Users register using Email/Phone + Password and select a role (`worker` or `employer`).

* **Worker Profile Setup:** Workers must select at least one trade from: `Plumber`, `Mason`, `Electrician`, `Carpenter`, `Helper`, and set their **Daily Wage Rate (INR)**.

* **Security:** Passwords hashed with `bcryptjs`; sessions authenticated via signed JWTs. Role-based middleware (`verifyToken`, `requireRole`) restricts access to role-specific routes.

### 4.2 Hyper-Local Geospatial Discovery (Employer)

* **Radius Filter:** Employers can adjust a discovery radius slider between **3 km and 10 km** (default: 5 km).

* **Skill Filter:** Filter live workers by trade category (`All`, `Plumber`, `Mason`, `Electrician`, `Carpenter`, `Helper`).

* **Dual View:** Toggle or split view between an **Interactive Live Map** (showing employer pin, radius circle, and live worker markers) and a **Worker List** (showing name, trade, daily rate, and distance).

* **Query Constraint:** Only workers with `isAvailable: true` are returned via MongoDB `$nearSphere`.

### 4.3 Live Worker Tracking (Socket.io)

* **Availability Toggle:** Workers have a prominent **Go Online / Go Offline** switch on their dashboard.

* **GPS Broadcasting:** While online, the worker's browser uses `navigator.geolocation.watchPosition()` throttled to emit coordinates every **5–10 seconds** (or on significant movement) via `worker:updateLocation`.

* **Real-Time Map Sync:** The server updates MongoDB and broadcasts `map:workerMoved` so nearby employers see worker markers move in real time without refreshing.

* **Auto-Offline Handling:** If a worker toggles offline or disconnects (after a 30-second network grace period), the server sets `isAvailable: false` and emits `map:workerRemoved`.

### 4.4 Instant Booking & Razorpay Payments

* **Booking Flow:** Employer selects an available worker, chooses gig duration (**1, 2, or 3 days**), enters job address/notes, and views the transparent wage calculation (`dailyRate × durationDays`).

* **Order Creation:** Backend computes the total amount in paise (`amount * 100`), creates a Razorpay order, and saves a `pending` booking.

* **Checkout & Verification:** Frontend opens the Razorpay Checkout modal. Upon payment completion, the backend verifies `razorpay_signature` using HMAC-SHA256 before marking the booking `confirmed` and payment `paid`.

## 5. Data Models (MongoDB / Mongoose)

### 5.1 `User` Collection

```
{
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  phone: { type: String, required: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['worker', 'employer'], required: true },
  // Worker-specific fields
  skills: [{ type: String, enum: ['Plumber', 'Mason', 'Electrician', 'Carpenter', 'Helper'] }],
  dailyRate: { type: Number, default: 500 },
  isAvailable: { type: Boolean, default: false },
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], default: [0, 0] } // [longitude, latitude]
  }
}
// Required Index: userSchema.index({ location: '2dsphere' });

```

### 5.2 `Booking` Collection

```
{
  employerId: { type: ObjectId, ref: 'User', required: true },
  workerId: { type: ObjectId, ref: 'User', required: true },
  skillRequested: { type: String, required: true },
  durationDays: { type: Number, enum: [1, 2, 3], required: true },
  dailyRateSnapshot: { type: Number, required: true },
  totalAmount: { type: Number, required: true },
  jobAddress: { type: String, required: true },
  status: {
    type: String,
    enum: ['pending_payment', 'confirmed', 'completed', 'cancelled'],
    default: 'pending_payment'
  },
  razorpayOrderId: { type: String },
  razorpayPaymentId: { type: String },
  createdAt: { type: Date, default: Date.now }
}

```

## 6. API & Socket.io Contract

### 6.1 REST Endpoints

| Method | Endpoint | Access | Description | 
| ----- | ----- | ----- | ----- | 
| `POST` | `/api/auth/register` | Public | Register a new worker or employer. | 
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT + profile. | 
| `GET` | `/api/auth/me` | Auth | Fetch current logged-in user profile. | 
| `PATCH` | `/api/workers/profile` | Worker | Update skills, daily rate, or availability. | 
| `GET` | `/api/workers/nearby` | Employer | Query params: `lat`, `lng`, `radius` (3–10), `skill`. Uses `$nearSphere`. | 
| `POST` | `/api/bookings/create-order` | Employer | Calculate total, create Razorpay order & `pending_payment` booking. | 
| `POST` | `/api/bookings/verify-payment` | Employer | Verify Razorpay HMAC-SHA256 signature & confirm booking. | 
| `GET` | `/api/bookings/my-bookings` | Auth | Fetch booking history for the logged-in employer or worker. | 

### 6.2 Socket.io Events

| Event Name | Direction | Payload | Action | 
| ----- | ----- | ----- | ----- | 
| `worker:updateLocation` | Client → Server | `{ lat, lng }` | Updates worker's GeoJSON coordinates in DB & broadcasts `map:workerMoved`. | 
| `worker:toggleStatus` | Client → Server | `{ isAvailable }` | Updates availability; emits `map:workerRemoved` if `false`. | 
| `map:workerMoved` | Server → Client | `{ workerId, name, skills, dailyRate, lat, lng }` | Updates or adds worker marker on employer's live map. | 
| `map:workerRemoved` | Server → Client | `{ workerId }` | Removes worker marker from employer's live map. | 

## 7. Non-Functional Requirements

* **Mobile-First UX:** Large tap targets, high-contrast typography, and minimal text density so blue-collar workers on budget smartphones can go online in one tap.

* **Geospatial Accuracy:** All coordinates strictly stored as `[longitude, latitude]` in GeoJSON format.

* **Security:** Never trust client-supplied payment amounts; always compute `dailyRate * durationDays` server-side. Authenticate Socket.io connections via JWT handshake.

* **Performance:** Throttle GPS socket emissions to once every 5–10 seconds to prevent excessive database writes.

## 8. Out of Scope for MVP (Future Phases)

* In-app chat or VoIP calling between employer and worker.

* Aadhaar / KYC document verification workflow.

* Multi-language UI (Hindi, regional languages) and voice-assisted onboarding.

* Worker ratings, reviews, and dispute resolution center.

## 9. Project Folder Structure

```
rojgar-setu/
├── PRD.md
├── DESIGN.md
├── client/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── BookingModal.jsx
│   │   │   ├── Navbar.jsx
│   │   │   ├── ProtectedRoute.jsx
│   │   │   ├── RadarMap.jsx
│   │   │   └── WorkerCard.jsx
│   │   ├── context/
│   │   │   ├── AuthContext.jsx
│   │   │   └── SocketContext.jsx
│   │   ├── hooks/
│   │   │   └── useUserLocation.js
│   │   ├── pages/
│   │   │   ├── Auth.jsx
│   │   │   ├── EmployerDashboard.jsx
│   │   │   ├── Landing.jsx
│   │   │   └── WorkerDashboard.jsx
│   │   ├── services/
│   │   │   ├── api.js
│   │   │   └── socket.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── server/
    ├── config/
    │   ├── db.js
    │   └── razorpay.js
    ├── controllers/
    │   ├── authController.js
    │   ├── bookingController.js
    │   └── workerController.js
    ├── middleware/
    │   └── authMiddleware.js
    ├── models/
    │   ├── Booking.js
    │   └── User.js
    ├── routes/
    │   ├── authRoutes.js
    │   ├── bookingRoutes.js
    │   └── workerRoutes.js
    ├── sockets/
    │   └── locationSocket.js
    ├── .env
    ├── package.json
    └── server.js
```