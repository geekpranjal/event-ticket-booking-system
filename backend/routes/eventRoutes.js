
const express = require("express");

// Import event controllers
const {
    createEvent,
    getUpcomingEvents,
    searchEvents
} = require("../controllers/eventController");

// Import authentication middleware
const { protect } = require("../middleware/authMiddleware");
const { admin } = require("../middleware/adminMiddleware");

// Create router
const router = express.Router();

// Search events (Public API)
router.get("/search", searchEvents);

// Get all upcoming events (Public API)
router.get("/", getUpcomingEvents);

// Create a new event (Admin only)
router.post("/", protect, admin, createEvent);

module.exports = router;
