
const express = require("express");

// Import authentication controllers
const {
    registerUser,
    loginUser
} = require("../controllers/authController");

// Create router
const router = express.Router();

// Registration endpoint
router.post("/register", registerUser);

// Login endpoint
router.post("/login", loginUser);

module.exports = router;
