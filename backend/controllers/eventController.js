
const Event = require("../models/Event");

// ========================================
// CREATE EVENT (Admin only)
// ========================================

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

        // Check required fields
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

        // Check whether event code already exists
        const existingEvent = await Event.findOne({
            eventCode: eventCode.trim().toUpperCase()
        });

        if (existingEvent) {
            return res.status(409).json({
                success: false,
                message: "Event code already exists"
            });
        }

        // Create event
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

        return res.status(500).json({
            success: false,
            message: "Failed to create event",
            error: error.message
        });
    }
};


// ========================================
// GET UPCOMING EVENTS (Public API)
// ========================================

const getUpcomingEvents = async (req, res) => {
    try {
        const events = await Event.find({
            date: {
                $gte: new Date()
            }
        }).sort({
            date: 1
        });

        return res.status(200).json({
            success: true,
            count: events.length,
            events
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to fetch upcoming events",
            error: error.message
        });
    }
};


// ========================================
// SEARCH EVENTS BY NAME, VENUE, CATEGORY
// AND DATE RANGE
// ========================================

const searchEvents = async (req, res) => {
    try {
        const {
            name,
            venue,
            category,
            startDate,
            endDate
        } = req.query;

        // Build search filter
        const filter = {};

        // Search event name
        if (name) {
            filter.name = {
                $regex: name,
                $options: "i"
            };
        }

        // Search event venue
        if (venue) {
            filter.venue = {
                $regex: venue,
                $options: "i"
            };
        }

        // Search event category
        if (category) {
            filter.category = {
                $regex: category,
                $options: "i"
            };
        }

        // Only include upcoming events
        const dateFilter = {
            $gte: new Date()
        };

        // Apply starting date
        if (startDate) {
            const parsedStartDate = new Date(startDate);

            if (Number.isNaN(parsedStartDate.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid start date"
                });
            }

            if (parsedStartDate > dateFilter.$gte) {
                dateFilter.$gte = parsedStartDate;
            }
        }

        // Apply ending date (inclusive)
        if (endDate) {
            const parsedEndDate = new Date(endDate);

            if (Number.isNaN(parsedEndDate.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid end date"
                });
            }

            parsedEndDate.setUTCHours(23, 59, 59, 999);
            dateFilter.$lte = parsedEndDate;
        }

        // Add date filter to search query
        filter.date = dateFilter;

        // Fetch matching events sorted by date
        const events = await Event.find(filter).sort({
            date: 1
        });

        return res.status(200).json({
            success: true,
            count: events.length,
            events
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to search events",
            error: error.message
        });
    }
};


// ========================================
// EXPORT CONTROLLERS
// ========================================

module.exports = {
    createEvent,
    getUpcomingEvents,
    searchEvents
};
