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
event