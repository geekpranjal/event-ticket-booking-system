const express = require("express");

const {
    createEvent,
    getUpcomingEvents,
    searchEvents,
    updateEvent,
    deleteEvent,
    addSeats
} = require("../controllers/eventController");
const { createBooking } = require("../controllers/bookingController");

const { protect } = require("../middleware/authMiddleware");
const { admin } = require("../middleware/adminMiddleware");

const router = express.Router();

// Search events
router.get("/search", searchEvents);

// Get all upcoming events
router.get("/", getUpcomingEvents);

// Create an event (Admin only)
router.post("/", protect, admin, createEvent);

// Book tickets for an event
router.post("/:id/book", protect, createBooking);

// Add seats to an existing event (Admin only)
router.post("/:id/add-seats", protect, admin, addSeats);

// Update an event (Admin only)
router.put("/:id", protect, admin, updateEvent);

// Delete an event (Admin only)
router.delete("/:id", protect, admin, deleteEvent);

module.exports = router;
