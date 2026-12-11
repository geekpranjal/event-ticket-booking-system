const express = require("express");
const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const os = require("os");
const bcrypt = require("bcryptjs");

const app = require("../app");
const User = require("../models/User");
const { protect } = require("../middleware/authMiddleware");
const { admin } = require("../middleware/adminMiddleware");

jest.setTimeout(60000);

// Provide JWT configuration for the test environment
process.env.JWT_SECRET = "test-secret-key-for-jest";
process.env.JWT_EXPIRES_IN = "1d";

let mongoServer;

// Create a separate Express application for middleware testing
const protectedApp = express();

// Protected test endpoint
protectedApp.get("/api/protected", protect, (req, res) => {
    res.status(200).json({
        success: true,
        message: "Access granted",
        user: req.user
    });
});
// Admin-only test endpoint
protectedApp.get("/api/admin", protect, admin, (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome, Admin!"
    });
});

// Connect to in-memory MongoDB before tests
beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();

    await mongoose.connect(mongoServer.getUri(), {
        runtimeAdapters: {
            os: os
        }
    });
});

// Close database connection after tests
afterAll(async () => {
    if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.dropDatabase();
        await mongoose.connection.close();
    }

    if (mongoServer) {
        await mongoServer.stop();
    }
});


// ========================================
// USER REGISTRATION TESTS
// ========================================

describe("User Registration API", () => {

    // Test 1: Successful registration
    test("should register a new user successfully", async () => {
        const response = await request(app)
            .post("/api/auth/register")
            .send({
                name: "Pranjal",
                email: "pranjal@example.com",
                password: "Password123"
            });

        expect(response.statusCode).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.user.email).toBe("pranjal@example.com");
        expect(response.body.user.password).toBeUndefined();
    });

    // Test 2: Reject duplicate email
    test("should not register a user with an existing email", async () => {
        const userData = {
            name: "Pranjal",
            email: "duplicate@example.com",
            password: "Password123"
        };

        await request(app)
            .post("/api/auth/register")
            .send(userData);

        const response = await request(app)
            .post("/api/auth/register")
            .send(userData);

        expect(response.statusCode).toBe(409);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe("User already exists");
    });

    // Test 3: Reject missing required fields
    test("should reject registration when required fields are missing", async () => {
        const response = await request(app)
            .post("/api/auth/register")
            .send({
                name: "Pranjal",
                email: "pranjal@example.com"
            });

        expect(response.statusCode).toBe(400);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe(
            "Please provide name, email and password"
        );
    });

    // Test 4: Verify password hashing
    test("should store the password as a hash", async () => {
        const response = await request(app)
            .post("/api/auth/register")
            .send({
                name: "Test User",
                email: "hash@example.com",
                password: "Password123"
            });

        const savedUser = await User.findOne({
            email: "hash@example.com"
        });

        expect(response.statusCode).toBe(201);
        expect(savedUser.password).not.toBe("Password123");

        const isPasswordCorrect = await bcrypt.compare(
            "Password123",
            savedUser.password
        );

        expect(isPasswordCorrect).toBe(true);
    });

});


// ========================================
// USER LOGIN TESTS
// ========================================

describe("User Login API", () => {

    // Test 1: Successful login
    test("should login a user with valid credentials", async () => {

        await request(app)
            .post("/api/auth/register")
            .send({
                name: "Login User",
                email: "login@example.com",
                password: "Password123"
            });

        const response = await request(app)
            .post("/api/auth/login")
            .send({
                email: "login@example.com",
                password: "Password123"
            });

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.message).toBe("Login successful");
        expect(response.body.token).toBeDefined();
    });

    // Test 2: Reject incorrect password
    test("should reject login with an incorrect password", async () => {

        await request(app)
            .post("/api/auth/register")
            .send({
                name: "Login User",
                email: "wrongpass@example.com",
                password: "Password123"
            });

        const response = await request(app)
            .post("/api/auth/login")
            .send({
                email: "wrongpass@example.com",
                password: "WrongPassword123"
            });

        expect(response.statusCode).toBe(401);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe(
            "Invalid email or password"
        );
    });

    // Test 3: Reject unregistered user
    test("should reject login for an unregistered user", async () => {

        const response = await request(app)
            .post("/api/auth/login")
            .send({
                email: "unknown@example.com",
                password: "Password123"
            });

        expect(response.statusCode).toBe(401);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe(
            "Invalid email or password"
        );
    });

});


// ========================================
// JWT AUTHENTICATION MIDDLEWARE TESTS
// ========================================

describe("JWT Authentication Middleware", () => {

    // Test 1: Allow access with a valid token
    test("should allow access with a valid JWT token", async () => {

        // Register a user
        await request(app)
            .post("/api/auth/register")
            .send({
                name: "Protected User",
                email: "protected@example.com",
                password: "Password123"
            });

        // Login to obtain JWT
        const loginResponse = await request(app)
            .post("/api/auth/login")
            .send({
                email: "protected@example.com",
                password: "Password123"
            });

        const token = loginResponse.body.token;

        // Access protected endpoint
        const response = await request(protectedApp)
            .get("/api/protected")
            .set("Authorization", `Bearer ${token}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.message).toBe("Access granted");
        expect(response.body.user.role).toBe("customer");
    });

    // Test 2: Reject invalid token
    test("should reject an invalid JWT token", async () => {

        const response = await request(protectedApp)
            .get("/api/protected")
            .set("Authorization", "Bearer invalid-token");

        expect(response.statusCode).toBe(401);
        expect(response.body.success).toBe(false);
    });

    // Test 3: Reject request without token
    test("should reject a request without a JWT token", async () => {

        const response = await request(protectedApp)
            .get("/api/protected");

        expect(response.statusCode).toBe(401);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe(
            "Not authorized. No token provided."
        );
    });

});

// ========================================
// ADMIN AUTHORIZATION MIDDLEWARE TESTS
// ========================================

describe("Admin Authorization Middleware", () => {

    // Test 1: Allow admin access
    test("should allow an admin to access admin-only routes", async () => {

        // Create an admin user directly in the test database
        const hashedPassword = await bcrypt.hash("Admin123", 10);

        await User.create({
            name: "Admin User",
            email: "admin@example.com",
            password: hashedPassword,
            role: "admin"
        });

        // Login as admin
        const loginResponse = await request(app)
            .post("/api/auth/login")
            .send({
                email: "admin@example.com",
                password: "Admin123"
            });

        const token = loginResponse.body.token;

        // Access admin-only endpoint
        const response = await request(protectedApp)
            .get("/api/admin")
            .set("Authorization", `Bearer ${token}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.message).toBe("Welcome, Admin!");
    });


    // Test 2: Reject customer access
    test("should deny a customer access to admin-only routes", async () => {

        // Register a normal customer
        await request(app)
            .post("/api/auth/register")
            .send({
                name: "Customer User",
                email: "customer@example.com",
                password: "Password123"
            });

        // Login as customer
        const loginResponse = await request(app)
            .post("/api/auth/login")
            .send({
                email: "customer@example.com",
                password: "Password123"
            });

        const token = loginResponse.body.token;

        // Try to access admin-only endpoint
        const response = await request(protectedApp)
            .get("/api/admin")
            .set("Authorization", `Bearer ${token}`);

        expect(response.statusCode).toBe(403);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe(
            "Access denied. Admin privileges required."
        );
    });

});