
const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const os = require("os");
const bcrypt = require("bcryptjs");

const app = require("../app");
const User = require("../models/User");
const Event = require("../models/Event");

jest.setTimeout(60000);

process.env.JWT_SECRET = "test-secret-key-for-jest";
process.env.JWT_EXPIRES_IN = "1d";

let mongoServer;
let adminToken;

// Connect to test database
beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();

    await mongoose.connect(mongoServer.getUri(), {
        runtimeAdapters: {
            os: os
        }
    });
});

// Create admin and generate JWT before each test
beforeEach(async () => {
    await User.deleteMany({});
    await Event.deleteMany({});

    const hashedPassword = await bcrypt.hash("Admin123", 10);

    await User.create({
        name: "Admin User",
        email: "admin@example.com",
        password: hashedPassword,
        role: "admin"
    });

    const loginResponse = await request(app)
        .post("/api/auth/login")
        .send({
            email: "admin@example.com",
            password: "Admin123"
        });

    adminToken = loginResponse.body.token;
});

// Close test database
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
// EVENT CREATION AND LISTING TESTS
// ========================================

describe("Event Creation API", () => {

    // Test 1: Successfully create an event
    test("should allow an admin to create an event", async () => {

        const eventData = {
            eventCode: "EVT001",
            name: "Tech Conference 2027",
            venue: "Delhi",
            category: "Technology",
            date: "2027-06-15T10:00:00.000Z",
            ticketPrice: 500,
            seatsAvailable: 100
        };

        const response = await request(app)
            .post("/api/events")
            .set("Authorization", `Bearer ${adminToken}`)
            .send(eventData);

        expect(response.statusCode).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.event.name).toBe("Tech Conference 2027");
        expect(response.body.event.seatsAvailable).toBe(100);
    });


    // Test 2: Reject duplicate event codes
    test("should reject an event with an existing event code", async () => {

        const eventData = {
            eventCode: "EVT002",
            name: "Music Festival",
            venue: "Mumbai",
            category: "Music",
            date: "2027-07-15T10:00:00.000Z",
            ticketPrice: 800,
            seatsAvailable: 200
        };

        await request(app)
            .post("/api/events")
            .set("Authorization", `Bearer ${adminToken}`)
            .send(eventData);

        const response = await request(app)
            .post("/api/events")
            .set("Authorization", `Bearer ${adminToken}`)
            .send(eventData);

        expect(response.statusCode).toBe(409);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe("Event code already exists");
    });


    // Test 3: Reject incomplete event data
    test("should reject an event with missing required fields", async () => {

        const eventData = {
            eventCode: "EVT003",
            name: "Incomplete Event"
        };

        const response = await request(app)
            .post("/api/events")
            .set("Authorization", `Bearer ${adminToken}`)
            .send(eventData);

        expect(response.statusCode).toBe(400);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe(
            "Please provide all required event details"
        );
    });


    // Test 4: Get upcoming events sorted by date
    test("should return only upcoming events sorted by date", async () => {

        await Event.create([
            {
                eventCode: "EVT101",
                name: "Future Event 2",
                venue: "Delhi",
                category: "Technology",
                date: "2027-08-15T10:00:00.000Z",
                ticketPrice: 500,
                seatsAvailable: 100
            },
            {
                eventCode: "EVT102",
                name: "Past Event",
                venue: "Mumbai",
                category: "Music",
                date: "2020-01-15T10:00:00.000Z",
                ticketPrice: 300,
                seatsAvailable: 50
            },
            {
                eventCode: "EVT103",
                name: "Future Event 1",
                venue: "Noida",
                category: "Sports",
                date: "2027-07-15T10:00:00.000Z",
                ticketPrice: 400,
                seatsAvailable: 80
            }
        ]);

        const response = await request(app)
            .get("/api/events");

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.events).toHaveLength(2);

        expect(response.body.events[0].name).toBe("Future Event 1");
        expect(response.body.events[1].name).toBe("Future Event 2");
    });

});


// ========================================
// EVENT SEARCH API TESTS
// ========================================

describe("Event Search API", () => {

    // Test 1: Search events by name
    test("should search events by name", async () => {

        await Event.create([
            {
                eventCode: "SRCH001",
                name: "Java Developer Conference",
                venue: "Delhi",
                category: "Technology",
                date: "2027-09-15T10:00:00.000Z",
                ticketPrice: 500,
                seatsAvailable: 100
            },
            {
                eventCode: "SRCH002",
                name: "Music Festival",
                venue: "Mumbai",
                category: "Music",
                date: "2027-10-15T10:00:00.000Z",
                ticketPrice: 800,
                seatsAvailable: 200
            }
        ]);

        const response = await request(app)
            .get("/api/events/search?name=Java");

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.events).toHaveLength(1);
        expect(response.body.events[0].name).toBe(
            "Java Developer Conference"
        );
    });


    // Test 2: Search events by venue
    test("should search events by venue", async () => {

        await Event.create([
            {
                eventCode: "VEN001",
                name: "Tech Conference",
                venue: "Delhi",
                category: "Technology",
                date: "2027-09-15T10:00:00.000Z",
                ticketPrice: 500,
                seatsAvailable: 100
            },
            {
                eventCode: "VEN002",
                name: "Music Festival",
                venue: "Mumbai",
                category: "Music",
                date: "2027-10-15T10:00:00.000Z",
                ticketPrice: 800,
                seatsAvailable: 200
            }
        ]);

        const response = await request(app)
            .get("/api/events/search?venue=Delhi");

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.events).toHaveLength(1);
        expect(response.body.events[0].venue).toBe("Delhi");
    });


    // Test 3: Search events by category
    test("should search events by category", async () => {

        await Event.create([
            {
                eventCode: "CAT001",
                name: "Java Conference",
                venue: "Delhi",
                category: "Technology",
                date: "2027-09-15T10:00:00.000Z",
                ticketPrice: 500,
                seatsAvailable: 100
            },
            {
                eventCode: "CAT002",
                name: "Music Festival",
                venue: "Mumbai",
                category: "Music",
                date: "2027-10-15T10:00:00.000Z",
                ticketPrice: 800,
                seatsAvailable: 200
            }
        ]);

        const response = await request(app)
            .get("/api/events/search?category=Technology");

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.events).toHaveLength(1);
        expect(response.body.events[0].category).toBe("Technology");
    });


    // Test 4: Search events by date range
    test("should search events within a date range", async () => {

        await Event.create([
            {
                eventCode: "DATE001",
                name: "January Conference",
                venue: "Delhi",
                category: "Technology",
                date: "2027-01-15T10:00:00.000Z",
                ticketPrice: 500,
                seatsAvailable: 100
            },
            {
                eventCode: "DATE002",
                name: "February Conference",
                venue: "Mumbai",
                category: "Technology",
                date: "2027-02-15T10:00:00.000Z",
                ticketPrice: 600,
                seatsAvailable: 100
            },
            {
                eventCode: "DATE003",
                name: "March Conference",
                venue: "Noida",
                category: "Technology",
                date: "2027-03-15T10:00:00.000Z",
                ticketPrice: 700,
                seatsAvailable: 100
            }
        ]);

        const response = await request(app)
            .get(
                "/api/events/search?startDate=2027-02-01&endDate=2027-02-28"
            );

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.events).toHaveLength(1);
        expect(response.body.events[0].name).toBe(
            "February Conference"
        );
    });

});
