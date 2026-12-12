const Event = require("../models/Event");

const escapeRegex = (value) =>
    String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Create a new event (Admin only)
const createEvent = async (req, res) => {
    try {
        const {
            eventCode,
            name,
            venue,
            category,
            date,
            ticketPrice,
            seatsAvailable
        } = req.body;

        if (
            !eventCode ||
            !name ||
            !venue ||
            !category ||
            !date ||
            ticketPrice === undefined ||
            seatsAvailable === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required event details"
            });
        }

        const existingEvent = await Event.findOne({ eventCode });

        if (existingEvent) {
            return res.status(409).json({
                success: false,
                message: "Event code already exists"
            });
        }

        const event = await Event.create({
            eventCode,
            name,
            venue,
            category,
            date,
            ticketPrice,
            seatsAvailable
        });

        return res.status(201).json({
            success: true,
            message: "Event created successfully",
            event
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Event code already exists"
            });
        }

        if (error.name === "ValidationError" || error.name === "CastError") {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        return res.status(500).json({
            success: false,
            message: "Error creating event",
            error: error.message
        });
    }
};

// Get all upcoming events
const getUpcomingEvents = async (req, res) => {
    try {
        const events = await Event.find({
            date: { $gte: new Date() }
        }).sort({ date: 1 });

        return res.status(200).json({
            success: true,
            count: events.length,
            events
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Error fetching events",
            error: error.message
        });
    }
};

// Search events using filters
const searchEvents = async (req, res) => {
    try {
        const {
            name,
            venue,
            category,
            startDate,
            endDate,
            minPrice,
            maxPrice
        } = req.query;

        const now = new Date();
        const filters = {
            date: { $gte: now }
        };

        if (name && String(name).trim()) {
            filters.name = {
                $regex: escapeRegex(String(name).trim()),
                $options: "i"
            };
        }

        if (venue && String(venue).trim()) {
            filters.venue = {
                $regex: escapeRegex(String(venue).trim()),
                $options: "i"
            };
        }

        if (category && String(category).trim()) {
            filters.category = {
                $regex: escapeRegex(String(category).trim()),
                $options: "i"
            };
        }

        const hasStartDate = Boolean(startDate && String(startDate).trim());
        const hasEndDate = Boolean(endDate && String(endDate).trim());

        if (hasStartDate || hasEndDate) {
            filters.date = {};

            if (hasStartDate) {
                const parsedStart = new Date(startDate);
                filters.date.$gte =
                    !Number.isNaN(parsedStart.getTime()) && parsedStart > now
                        ? parsedStart
                        : now;
            } else {
                filters.date.$gte = now;
            }

            if (hasEndDate) {
                const rawEnd = String(endDate).trim();
                const parsedEnd = /^\d{4}-\d{2}-\d{2}$/.test(rawEnd)
                    ? new Date(`${rawEnd}T23:59:59.999Z`)
                    : new Date(rawEnd);

                if (!Number.isNaN(parsedEnd.getTime())) {
                    filters.date.$lte = parsedEnd;
                }
            }
        }

        const hasMinPrice =
            minPrice !== undefined && String(minPrice).trim() !== "";
        const hasMaxPrice =
            maxPrice !== undefined && String(maxPrice).trim() !== "";

        if (hasMinPrice || hasMaxPrice) {
            const priceFilter = {};

            if (hasMinPrice && !Number.isNaN(Number(minPrice))) {
                priceFilter.$gte = Number(minPrice);
            }

            if (hasMaxPrice && !Number.isNaN(Number(maxPrice))) {
                priceFilter.$lte = Number(maxPrice);
            }

            if (Object.keys(priceFilter).length > 0) {
                filters.ticketPrice = priceFilter;
            }
        }

        const events = await Event.find(filters).sort({ date: 1 });

        return res.status(200).json({
            success: true,
            count: events.length,
            events
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Error searching events",
            error: error.message
        });
    }
};

// Update an existing event (Admin only)
const updateEvent = async (req, res) => {
    try {
        const { id } = req.params;

        const allowedFields = [
            "eventCode",
            "name",
            "venue",
            "category",
            "date",
            "ticketPrice",
            "seatsAvailable"
        ];

        const updates = {};

        allowedFields.forEach((field) => {
            if (req.body[field] !== undefined) {
                updates[field] =
                    field === "eventCode"
                        ? String(req.body[field]).trim().toUpperCase()
                        : req.body[field];
            }
        });

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "Please provide at least one field to update"
            });
        }

        if (updates.eventCode) {
            const duplicateEvent = await Event.findOne({
                eventCode: updates.eventCode,
                _id: { $ne: id }
            });

            if (duplicateEvent) {
                return res.status(409).json({
                    success: false,
                    message: "Event code already exists"
                });
            }
        }

        const updatedEvent = await Event.findByIdAndUpdate(
            id,
            updates,
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!updatedEvent) {
            return res.status(404).json({
                success: false,
                message: "Event not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Event updated successfully",
            event: updatedEvent
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Event code already exists"
            });
        }

        return res.status(400).json({
            success: false,
            message: "Invalid event ID or update data"
        });
    }
};

// Delete an event (Admin only)
const deleteEvent = async (req, res) => {
    try {
        const { id } = req.params;

        const deletedEvent = await Event.findByIdAndDelete(id);

        if (!deletedEvent) {
            return res.status(404).json({
                success: false,
                message: "Event not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Event deleted successfully"
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: "Invalid event ID"
        });
    }
};

// Add seats to an existing event (Admin only)
const addSeats = async (req, res) => {
    try {
        const { id } = req.params;
        const { seats } = req.body;

        if (!Number.isInteger(seats) || seats <= 0) {
            return res.status(400).json({
                success: false,
                message: "Seats must be a positive integer"
            });
        }

        const updatedEvent = await Event.findByIdAndUpdate(
            id,
            { $inc: { seatsAvailable: seats } },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!updatedEvent) {
            return res.status(404).json({
                success: false,
                message: "Event not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Seats added successfully",
            event: updatedEvent
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: "Invalid event ID"
        });
    }
};

module.exports = {
    createEvent,
    getUpcomingEvents,
    searchEvents,
    updateEvent,
    deleteEvent,
    addSeats
};
