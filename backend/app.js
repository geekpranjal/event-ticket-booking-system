const express = require("express");

// Import routes
const healthRoutes = require("./routes/healthRoutes");
const authRoutes = require("./routes/authRoutes");
const eventRoutes = require("./routes/eventRoutes");

// Create Express application
const app = express();

// Middleware to parse JSON request bodies
app.use(express.json());

// Root endpoint
app.get("/", (req, res) => {
    res.send("Event Ticket Booking System Backend is Running!");
});

// Health check routes
app.use("/api/health", healthRoutes);

// Authentication routes
app.use("/api/auth", authRoutes);

// Event management routes
app.use("/api/events", eventRoutes);

module.exports = app;