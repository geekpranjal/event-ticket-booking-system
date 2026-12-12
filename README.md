# Event Ticket Booking System

A full-stack Event Ticket Booking System built using the MERN stack as part of the **Incubyte TDD Kata** assessment.

## Project Overview

This application allows customers to register, log in, explore upcoming events, search and filter events by multiple criteria, book tickets with real-time seat updates, view personal booking records, and cancel eligible reservations. Administrators have access to an Admin Dashboard to create events, update event details, add available seats, and delete events.

## Implemented Features

### User Features
- User registration and login with JWT authentication
- Browse upcoming events sorted by date
- Search and filter events by name, venue, category, date range, and price range, with reset and empty states
- Select ticket quantity and book tickets (disabled when sold out or event has already started)
- View personal bookings on the **My Bookings** page with populated event details, pricing, and status
- Cancel eligible confirmed bookings and automatically restore available seats

### Admin Features
- Role-protected **Admin Dashboard** (`/admin`)
- Create new events with unique event codes
- View upcoming events and available seat inventory
- Update existing event details (name, venue, category, date/time, price, seats, unique event code validation)
- Add seats to existing events
- Delete events

### Business Rules Enforced
- Event codes must be unique on both creation and update.
- Ticket quantity must be a positive integer (`>= 1`) and cannot exceed `seatsAvailable`.
- Past events cannot be booked.
- Booking records store `user`, `event`, `tickets`, `ticketPrice`, `totalPrice`, `bookingDate`, and `status` (`confirmed` / `cancelled`).
- Only the booking owner can cancel a booking, and only before the event starts.
- Cancelled tickets are atomically restored to `seatsAvailable`, and a booking cannot be cancelled twice.

## Technology Stack

- **Backend:** Node.js, Express.js, MongoDB Atlas, Mongoose, JWT (`jsonwebtoken`), `bcryptjs`
- **Frontend:** React, React Router, Axios, HTML5, CSS3, Vite
- **Testing & Quality:** Jest, Supertest, MongoDB Memory Server, ESLint

## Project Structure

```text
event-ticket-booking-system/
├── backend/
│   ├── config/          # MongoDB connection setup
│   ├── controllers/     # Auth, Event, and Booking request handlers
│   ├── middleware/      # JWT protect and admin authorization middleware
│   ├── models/          # Mongoose schemas (User, Event, Booking)
│   ├── routes/          # Express API route definitions
│   ├── tests/           # Jest + Supertest TDD test suites
│   ├── app.js           # Express app configuration & CORS
│   └── server.js        # Entry point connecting DB and starting server
├── frontend/
│   ├── src/
│   │   ├── components/  # Navbar component
│   │   ├── context/     # AuthProvider and useAuth hook
│   │   ├── pages/       # Login, Register, Events, MyBookings, AdminDashboard
│   │   ├── services/    # Axios instance with JWT interceptors
│   │   ├── App.jsx      # Route definitions & ProtectedRoute / AdminRoute
│   │   └── index.css    # Application styles
│   └── package.json
├── prompts/             # Exported AI conversation logs
├── screenshots/         # Application screenshots
├── TEST_REPORT.md       # Actual backend, frontend, and E2E test results
└── README.md
```

## Installation and Setup

### Prerequisites
- Node.js (v18+ recommended)
- MongoDB Atlas connection string (or local MongoDB URI)

### 1. Backend Setup

```bash
cd backend
npm install
```

Create a `backend/.env` file with the following environment variables (do not commit `.env`):

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_strong_jwt_secret
JWT_EXPIRES_IN=1d
FRONTEND_URL=http://localhost:5173
```

Start the backend server:

```bash
node server.js
```

The backend runs on `http://localhost:5000`.

### 2. Frontend Setup

```bash
cd frontend
npm install
```

Optionally configure `VITE_API_URL` in `frontend/.env` (defaults to `http://localhost:5000/api`):

```env
VITE_API_URL=http://localhost:5000/api
```

Start the frontend development server:

```bash
npm run dev
```

The React SPA runs on `http://localhost:5173`.

## API Documentation

### Authentication
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new customer account |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT + user profile |

### Events
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/events` | Public | List all upcoming events sorted by date |
| `GET` | `/api/events/search` | Public | Filter upcoming events (`name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`) |
| `POST` | `/api/events` | Admin | Create a new event (`eventCode`, `name`, `venue`, `category`, `date`, `ticketPrice`, `seatsAvailable`) |
| `PUT` | `/api/events/:id` | Admin | Update event details (enforces unique `eventCode`) |
| `DELETE` | `/api/events/:id` | Admin | Delete an event |
| `POST` | `/api/events/:id/add-seats` | Admin | Add seats to an existing event (`{ "seats": 50 }`) |

### Bookings
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/events/:id/book` | Protected | Book tickets for an event (`{ "tickets": 2 }`) |
| `POST` | `/api/bookings` | Protected | Book tickets (`{ "eventId": "...", "tickets": 2 }`) |
| `GET` | `/api/bookings/me` | Protected | Get logged-in user's bookings (sorted newest first) |
| `GET` | `/api/bookings/my-bookings` | Protected | Alias for logged-in user's bookings |
| `POST` | `/api/bookings/:id/cancel` | Protected | Cancel user's own booking before event starts and restore seats |
| `PATCH` | `/api/bookings/:id/cancel` | Protected | Alias for cancelling a booking |

### Health Check
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Check backend service status |

## Screenshots

### Login Page
![Login Page](screenshots/01-login.png)

### Upcoming Events & Search/Filter UI
![Events Dashboard](screenshots/02-events-dashboard.png)

### My Bookings Page
![My Bookings](screenshots/03-my-bookings.png)

### Admin Dashboard
![Admin Dashboard](screenshots/04-admin-dashboard.png)

## Testing

The backend follows Test-Driven Development (Red-Green-Refactor) using Jest, Supertest, and `mongodb-memory-server`.

Run backend tests:

```bash
cd backend
npm test
```

Run frontend lint and production build:

```bash
cd frontend
npm run lint
npm run build
```

See [TEST_REPORT.md](TEST_REPORT.md) for the complete test execution output (`3` suites, `45` passing backend tests, clean ESLint + Vite build, and headless Chrome E2E verification).

## My AI Usage

I used AI coding assistants transparently throughout this assessment:

- **ChatGPT:** Used during initial project planning, MERN architecture design, REST endpoint planning, Mongoose schema design, and initial test-case drafting.
- **Antigravity (Gemini):** Used to diagnose the My Bookings state/navigation gaps, harden backend search/validation logic with TDD tests, implement the event search and filter UI, build the Admin Dashboard, resolve the React Fast Refresh context/hook export warning, add PDF endpoint compatibility routes, capture application screenshots, and generate the verified test report.

**Reflection:**
Using AI tools accelerated boilerplate setup, edge-case discovery (such as empty query parameter coercion, inclusive `YYYY-MM-DD` date filtering, and React Fast Refresh module boundaries), and verification. Every AI-suggested change was reviewed against the assessment requirements and validated by running the Jest test suite, ESLint, Vite production build, and browser end-to-end checks.

## Author

Pranjal Singh

GitHub: https://github.com/geekpranjal
