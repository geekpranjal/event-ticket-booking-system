const express = require("express");

const {
    createBooking,
    getMyBookings,
    cancelBooking
} = require("../controllers/bookingController");

const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

// Get bookings of the logged-in user (PDF path + existing compatible path)
router.get("/me", protect, getMyBookings);
router.get("/my-bookings", protect, getMyBookings);

// Cancel a booking (PDF POST method + existing PATCH method)
router.post("/:id/cancel", protect, cancelBooking);
router.patch("/:id/cancel", protect, cancelBooking);

// Create a booking
router.post("/", protect, createBooking);

module.exports = router;
