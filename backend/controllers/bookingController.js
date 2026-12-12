
const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Event = require("../models/Event");

// Create a new booking
const createBooking = async (req, res) => {
    try {
        const eventId = req.params.id || req.body.eventId;
        const { tickets } = req.body;

        if (!mongoose.Types.ObjectId.isValid(eventId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid event ID"
            });
        }

        if (!Number.isInteger(tickets) || tickets < 1) {
            return res.status(400).json({
                success: false,
                message: "Tickets must be a positive integer"
            });
        }

        const event = await Event.findById(eventId);

        if (!event) {
            return res.status(404).json({
                success: false,
                message: "Event not found"
            });
        }

        if (new Date(event.date) <= new Date()) {
            return res.status(400).json({
                success: false,
                message: "Cannot book tickets for a past event"
            });
        }

        if (tickets > event.seatsAvailable) {
            return res.status(400).json({
                success: false,
                message: "Not enough seats available"
            });
        }

        // Atomically reserve seats to prevent overbooking.
        const updatedEvent = await Event.findOneAndUpdate(
            {
                _id: eventId,
                date: { $gt: new Date() },
                seatsAvailable: { $gte: tickets }
            },
            {
                $inc: { seatsAvailable: -tickets }
            },
            {
                returnDocument: "after"
            }
        );

        if (!updatedEvent) {
            return res.status(400).json({
                success: false,
                message: "Not enough seats available or event has started"
            });
        }

        try {
            const booking = await Booking.create({
                user: req.user.id,
                event: eventId,
                tickets,
                ticketPrice: event.ticketPrice,
                totalPrice: event.ticketPrice * tickets
            });

            return res.status(201).json({
                success: true,
                message: "Booking created successfully",
                booking
            });
        } catch (error) {
            // Restore seats if booking creation fails.
            await Event.findByIdAndUpdate(eventId, {
                $inc: { seatsAvailable: tickets }
            });

            throw error;
        }
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to create booking",
            error: error.message
        });
    }
};

// Get bookings belonging to the logged-in user
const getMyBookings = async (req, res) => {
    try {
        const bookings = await Booking.find({
            user: req.user.id
        }).populate("event", "name venue date category").sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: bookings.length,
            bookings
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to fetch bookings",
            error: error.message
        });
    }
};

// Cancel a booking
const cancelBooking = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID"
            });
        }

        const booking = await Booking.findById(id);

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found"
            });
        }

        // Only the booking owner can cancel it.
        if (booking.user.toString() !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to cancel this booking"
            });
        }

        if (booking.status === "cancelled") {
            return res.status(400).json({
                success: false,
                message: "Booking has already been cancelled"
            });
        }

        const event = await Event.findById(booking.event);

        if (!event) {
            return res.status(404).json({
                success: false,
                message: "Event not found"
            });
        }

        if (new Date(event.date) <= new Date()) {
            return res.status(400).json({
                success: false,
                message: "Cannot cancel booking after the event has started"
            });
        }

        // Atomically change confirmed to cancelled.
        // This prevents two simultaneous cancellation requests
        // from restoring seats twice.
        const cancelledBooking = await Booking.findOneAndUpdate(
            {
                _id: id,
                user: req.user.id,
                status: "confirmed"
            },
            {
                $set: { status: "cancelled" }
            },
            {
                returnDocument: "after"
            }
        );

        if (!cancelledBooking) {
            return res.status(400).json({
                success: false,
                message: "Booking has already been cancelled"
            });
        }

        // Restore the reserved seats.
        try {
            await Event.findByIdAndUpdate(booking.event, {
                $inc: { seatsAvailable: booking.tickets }
            });
        } catch (error) {
            // Revert the booking status if restoring seats fails.
            await Booking.findByIdAndUpdate(id, {
                $set: { status: "confirmed" }
            });

            throw error;
        }

        return res.status(200).json({
            success: true,
            message: "Booking cancelled successfully",
            booking: cancelledBooking
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to cancel booking",
            error: error.message
        });
    }
};

module.exports = {
    createBooking,
    getMyBookings,
    cancelBooking
};
