
const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const os = require("os");
const bcrypt = require("bcryptjs");

const app = require("../app");
const User = require("../models/User");
const Event = require("../models/Event");
const Booking = require("../models/Booking");

jest.setTimeout(60000);

process.env.JWT_SECRET = "test-secret-key-for-jest";
process.env.JWT_EXPIRES_IN = "1d";

let mongoServer;
let userToken;
let testEvent;
let testUser;

beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();

    await mongoose.connect(mongoServer.getUri(), {
        runtimeAdapters: {
            os: os
        }
    });
});

beforeEach(async () => {
    await User.deleteMany({});
    await Event.deleteMany({});
    await Booking.deleteMany({});

    const hashedPassword = await bcrypt.hash("User123", 10);

    testUser = await User.create({
        name: "Test User",
        email: "user@example.com",
        password: hashedPassword,
        role: "customer"
    });

    const loginResponse = await request(app)
        .post("/api/auth/login")
        .send({
            email: "user@example.com",
            password: "User123"
        });

    userToken = loginResponse.body.token;

    testEvent = await Event.create({
        eventCode: "BOOK001",
        name: "Technology Conference",
        venue: "Delhi",
        category: "Technology",
        date: "2027-10-15T10:00:00.000Z",
        ticketPrice: 500,
        seatsAvailable: 10
    });
});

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
// TICKET BOOKING API TESTS
// ========================================

describe("Ticket Booking API", () => {

    test("should allow a user to book tickets", async () => {
        const response = await request(app)
            .post("/api/bookings")
            .set("Authorization", `Bearer ${userToken}`)
            .send({
                eventId: testEvent._id,
                tickets: 2
            });

        expect(response.statusCode).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.booking.tickets).toBe(2);
        expect(response.body.booking.ticketPrice).toBe(500);
        expect(response.body.booking.totalPrice).toBe(1000);

        const updatedEvent = await Event.findById(testEvent._id);

        expect(updatedEvent.seatsAvailable).toBe(8);
    });

    test("should reject booking without authentication", async () => {
        const response = await request(app)
            .post("/api/bookings")
            .send({
                eventId: testEvent._id,
                tickets: 2
            });

        expect(response.statusCode).toBe(401);
        expect(response.body.success).toBe(false);
    });

    test("should reject booking when ticket quantity is invalid", async () => {
        const response = await request(app)
            .post("/api/bookings")
            .set("Authorization", `Bearer ${userToken}`)
            .send({
                eventId: testEvent._id,
                tickets: 0
            });

        expect(response.statusCode).toBe(400);
        expect(response.body.success).toBe(false);
    });

    test("should reject booking when requested tickets exceed available seats", async () => {
        const response = await request(app)
            .post("/api/bookings")
            .set("Authorization", `Bearer ${userToken}`)
            .send({
                eventId: testEvent._id,
                tickets: 15
            });

        expect(response.statusCode).toBe(400);
        expect(response.body.success).toBe(false);

        const unchangedEvent = await Event.findById(testEvent._id);

        expect(unchangedEvent.seatsAvailable).toBe(10);
    });

    test("should reject booking for an event that has already passed", async () => {
        const pastEvent = await Event.create({
            eventCode: "PAST001",
            name: "Old Technology Conference",
            venue: "Delhi",
            category: "Technology",
            date: "2020-01-15T10:00:00.000Z",
            ticketPrice: 500,
            seatsAvailable: 50
        });

        const response = await request(app)
            .post("/api/bookings")
            .set("Authorization", `Bearer ${userToken}`)
            .send({
                eventId: pastEvent._id,
                tickets: 2
            });

        expect(response.statusCode).toBe(400);
        expect(response.body.success).toBe(false);
    });
});

// ========================================
// MY BOOKINGS API TESTS
// ========================================

describe("My Bookings API", () => {

    test("should return bookings belonging to the logged-in user", async () => {
        await request(app)
            .post("/api/bookings")
            .set("Authorization", `Bearer ${userToken}`)
            .send({
                eventId: testEvent._id,
                tickets: 2
            });

        const response = await request(app)
            .get("/api/bookings/my-bookings")
            .set("Authorization", `Bearer ${userToken}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.bookings).toHaveLength(1);
        expect(response.body.bookings[0].tickets).toBe(2);
        expect(response.body.bookings[0].event).toBeDefined();
        expect(response.body.bookings[0].event.name).toBe("Technology Conference");
        expect(response.body.bookings[0].event.venue).toBe("Delhi");
        expect(response.body.bookings[0].event.category).toBe("Technology");
        expect(response.body.bookings[0].event.date).toBeDefined();
    });

    test("should return only the authenticated user's bookings sorted newest first", async () => {
        const secondEvent = await Event.create({
            eventCode: "BOOK002",
            name: "Music Night",
            venue: "Mumbai",
            category: "Music",
            date: "2027-11-15T18:00:00.000Z",
            ticketPrice: 800,
            seatsAvailable: 20
        });

        const hashedPassword = await bcrypt.hash("Other123", 10);
        await User.create({
            name: "Other User",
            email: "other@example.com",
            password: hashedPassword,
            role: "customer"
        });
        const otherLogin = await request(app)
            .post("/api/auth/login")
            .send({ email: "other@example.com", password: "Other123" });

        await request(app)
            .post("/api/bookings")
            .set("Authorization", `Bearer ${userToken}`)
            .send({ eventId: testEvent._id, tickets: 1 });

        await request(app)
            .post("/api/bookings")
            .set("Authorization", `Bearer ${otherLogin.body.token}`)
            .send({ eventId: secondEvent._id, tickets: 3 });

        await request(app)
            .post("/api/bookings")
            .set("Authorization", `Bearer ${userToken}`)
            .send({ eventId: secondEvent._id, tickets: 2 });

        const response = await request(app)
            .get("/api/bookings/my-bookings")
            .set("Authorization", `Bearer ${userToken}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.bookings).toHaveLength(2);
        expect(response.body.bookings[0].event.name).toBe("Music Night");
        expect(response.body.bookings[1].event.name).toBe("Technology Conference");
    });

    test("should reject access to my bookings without authentication", async () => {
        const response = await request(app)
            .get("/api/bookings/my-bookings");

        expect(response.statusCode).toBe(401);
        expect(response.body.success).toBe(false);
    });
});

// ========================================
// BOOKING CANCELLATION API TESTS
// ========================================

describe("Booking Cancellation API", () => {

    test("should allow the booking owner to cancel a booking", async () => {
        const bookingResponse = await request(app)
            .post("/api/bookings")
            .set("Authorization", `Bearer ${userToken}`)
            .send({
                eventId: testEvent._id,
                tickets: 2
            });

        const bookingId = bookingResponse.body.booking._id;

        const response = await request(app)
            .patch(`/api/bookings/${bookingId}/cancel`)
            .set("Authorization", `Bearer ${userToken}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.booking.status).toBe("cancelled");

        const updatedEvent = await Event.findById(testEvent._id);

        expect(updatedEvent.seatsAvailable).toBe(10);
    });

    test("should reject cancellation by another user", async () => {
        const bookingResponse = await request(app)
            .post("/api/bookings")
            .set("Authorization", `Bearer ${userToken}`)
            .send({
                eventId: testEvent._id,
                tickets: 2
            });

        const bookingId = bookingResponse.body.booking._id;

        const hashedPassword = await bcrypt.hash("Other123", 10);

        await User.create({
            name: "Other User",
            email: "other@example.com",
            password: hashedPassword,
            role: "customer"
        });

        const otherLogin = await request(app)
            .post("/api/auth/login")
            .send({
                email: "other@example.com",
                password: "Other123"
            });

        const response = await request(app)
            .patch(`/api/bookings/${bookingId}/cancel`)
            .set("Authorization", `Bearer ${otherLogin.body.token}`);

        expect(response.statusCode).toBe(403);
        expect(response.body.success).toBe(false);

        const unchangedEvent = await Event.findById(testEvent._id);

        expect(unchangedEvent.seatsAvailable).toBe(8);
    });

    test("should reject cancellation after the event has started", async () => {
        const pastEvent = await Event.create({
            eventCode: "PAST002",
            name: "Completed Conference",
            venue: "Delhi",
            category: "Technology",
            date: "2020-01-15T10:00:00.000Z",
            ticketPrice: 500,
            seatsAvailable: 8
        });

        const booking = await Booking.create({
            user: testUser._id,
            event: pastEvent._id,
            tickets: 2,
            ticketPrice: 500,
            totalPrice: 1000
        });

        const response = await request(app)
            .patch(`/api/bookings/${booking._id}/cancel`)
            .set("Authorization", `Bearer ${userToken}`);

        expect(response.statusCode).toBe(400);
        expect(response.body.success).toBe(false);

        const unchangedEvent = await Event.findById(pastEvent._id);

        expect(unchangedEvent.seatsAvailable).toBe(8);
    });

    test("should reject cancelling the same booking twice", async () => {
        const bookingResponse = await request(app)
            .post("/api/bookings")
            .set("Authorization", `Bearer ${userToken}`)
            .send({
                eventId: testEvent._id,
                tickets: 2
            });

        const bookingId = bookingResponse.body.booking._id;

        await request(app)
            .patch(`/api/bookings/${bookingId}/cancel`)
            .set("Authorization", `Bearer ${userToken}`);

        const secondResponse = await request(app)
            .patch(`/api/bookings/${bookingId}/cancel`)
            .set("Authorization", `Bearer ${userToken}`);

        expect(secondResponse.statusCode).toBe(400);
        expect(secondResponse.body.success).toBe(false);

        const unchangedEvent = await Event.findById(testEvent._id);

        expect(unchangedEvent.seatsAvailable).toBe(10);
    });
});


// ========================================
// PDF ROUTE COMPATIBILITY TESTS
// ========================================

describe("PDF Booking Route Compatibility", () => {
    test("should allow booking via POST /api/events/:id/book", async () => {
        const response = await request(app)
            .post(`/api/events/${testEvent._id}/book`)
            .set("Authorization", `Bearer ${userToken}`)
            .send({ tickets: 3 });

        expect(response.statusCode).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.booking.tickets).toBe(3);

        const updatedEvent = await Event.findById(testEvent._id);
        expect(updatedEvent.seatsAvailable).toBe(7);
    });

    test("should return user bookings via GET /api/bookings/me", async () => {
        await request(app)
            .post(`/api/events/${testEvent._id}/book`)
            .set("Authorization", `Bearer ${userToken}`)
            .send({ tickets: 2 });

        const response = await request(app)
            .get("/api/bookings/me")
            .set("Authorization", `Bearer ${userToken}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.bookings).toHaveLength(1);
        expect(response.body.bookings[0].tickets).toBe(2);
    });

    test("should allow cancelling a booking via POST /api/bookings/:id/cancel", async () => {
        const bookingRes = await request(app)
            .post(`/api/events/${testEvent._id}/book`)
            .set("Authorization", `Bearer ${userToken}`)
            .send({ tickets: 2 });

        const bookingId = bookingRes.body.booking._id;

        const cancelRes = await request(app)
            .post(`/api/bookings/${bookingId}/cancel`)
            .set("Authorization", `Bearer ${userToken}`);

        expect(cancelRes.statusCode).toBe(200);
        expect(cancelRes.body.success).toBe(true);
        expect(cancelRes.body.booking.status).toBe("cancelled");

        const updatedEvent = await Event.findById(testEvent._id);
        expect(updatedEvent.seatsAvailable).toBe(10);
    });
});
