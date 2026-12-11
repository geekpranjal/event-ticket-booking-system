
const express = require("express");

// Create a router
const router = express.Router();

// Define the health-check route
router.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "API is working successfully",
        project: "Event Ticket Booking System"
    });
});

// Export the router
module.exports = router;


router.post("/test", (req, res) => {
    // Read data sent by the client
    const userData = req.body;

    // Send the received data back
    res.status(200).json({
        success: true,
        message: "Data received successfully",
        receivedData: userData
    });
});
