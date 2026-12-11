
# Event Ticket Booking System

A full-stack Event Ticket Booking System built using the MERN stack as part of the Incubyte TDD Kata assessment.

## Project Overview

This application allows users to explore upcoming events, search for events, book tickets, and manage their bookings.

Administrators can manage events, update event details, delete events, and add available seats.

## Technology Stack

- MongoDB – Database
- Express.js – Backend framework
- React.js – Frontend framework
- Node.js – JavaScript runtime
- Tailwind CSS – UI styling
- JWT – Authentication
- bcrypt – Password hashing
- Jest and Supertest – Backend testing

## Planned Features

### User Features
- User registration and login
- Browse upcoming events
- Search and filter events
- Book event tickets
- View personal bookings
- Cancel eligible bookings

### Admin Features
- Create events
- Update events
- Delete events
- Add seats to existing events

### Business Rules
- Event codes must be unique.
- Ticket quantity must be at least one.
- Users cannot book more seats than available.
- Past events cannot be booked.
- Users can only cancel their own bookings.
- Cancelled tickets are returned to available seats.
- A booking cannot be cancelled twice.

## Project Structure

```text
event-ticket-booking-system/
├── backend/
├── frontend/
├── prompts/
├── screenshots/
├── .gitignore
└── README.md
```

## Installation and Setup

Installation and execution instructions will be updated as the backend and frontend are developed.

## Testing

The project will follow Test-Driven Development (TDD), using the Red-Green-Refactor cycle.

Test results will be documented after implementation.

## My AI Usage

I am using ChatGPT as an AI assistant during development.

I use AI assistance for:
- Understanding project requirements and architecture.
- Learning MERN stack concepts.
- Planning REST API endpoints.
- Understanding database design.
- Writing and reviewing test cases.
- Debugging errors and improving code quality.
- Preparing project documentation.

I review, understand, test, and validate the code before incorporating it into the project.

AI assistance is used as a development aid, while I remain responsible for the implementation and technical decisions.

## Author

Pranjal Singh

GitHub: https://github.com/geekpranjal
