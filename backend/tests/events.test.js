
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


    // Test 5: Update an existing event (Admin only)
    test("should allow an admin to update an event", async () => {
        const createResponse = await request(app)
            .post("/api/events")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                eventCode: "UPDATE001",
                name: "Original Tech Conference",
                venue: "Delhi",
                category: "Technology",
                date: "2027-08-15T10:00:00.000Z",
                ticketPrice: 500,
                seatsAvailable: 100
            });

        const eventId = createResponse.body.event._id;

        const updateData = {
            name: "Updated Tech Conference",
            venue: "Mumbai",
            ticketPrice: 800
        };

        const response = await request(app)
            .put(`/api/events/${eventId}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send(updateData);

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.event.name).toBe(
            "Updated Tech Conference"
        );
        expect(response.body.event.venue).toBe("Mumbai");
        expect(response.body.event.ticketPrice).toBe(800);
    });


    // Test 6: Delete an existing event (Admin only)
    test("should allow an admin to delete an event", async () => {
        const createResponse = await request(app)
            .post("/api/events")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                eventCode: "DELETE001",
                name: "Event to Delete",
                venue: "Delhi",
                category: "Technology",
                date: "2027-09-15T10:00:00.000Z",
                ticketPrice: 500,
                seatsAvailable: 100
            });

        const eventId = createResponse.body.event._id;

        const response = await request(app)
            .delete(`/api/events/${eventId}`)
            .set("Authorization", `Bearer ${adminToken}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);

        const deletedEvent = await Event.findById(eventId);
        expect(deletedEvent).toBeNull();
    });


    // Test 7: Add seats to an existing event (Admin only)
    test("should allow an admin to add seats to an existing event", async () => {
        const createResponse = await request(app)
            .post("/api/events")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                eventCode: "ADDSEATS001",
                name: "Technology Conference",
                venue: "Delhi",
                category: "Technology",
                date: "2027-10-15T10:00:00.000Z",
                ticketPrice: 500,
                seatsAvailable: 100
            });

        const eventId = createResponse.body.event._id;

        const response = await request(app)
            .post(`/api/events/${eventId}/add-seats`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                seats: 50
            });

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.event.seatsAvailable).toBe(150);

        const updatedEvent = await Event.findById(eventId);

        expect(updatedEvent.seatsAvailable).toBe(150);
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


    // Test 5: Search events by price range
    test("should search events within a price range", async () => {
        await Event.create([
            {
                eventCode: "PRICE001",
                name: "Budget Conference",
                venue: "Delhi",
                category: "Technology",
                date: "2027-04-15T10:00:00.000Z",
                ticketPrice: 200,
                seatsAvailable: 100
            },
            {
                eventCode: "PRICE002",
                name: "Standard Conference",
                venue: "Mumbai",
                category: "Technology",
                date: "2027-05-15T10:00:00.000Z",
                ticketPrice: 500,
                seatsAvailable: 100
            },
            {
                eventCode: "PRICE003",
                name: "Premium Conference",
                venue: "Noida",
                category: "Technology",
                date: "2027-06-15T10:00:00.000Z",
                ticketPrice: 1000,
                seatsAvailable: 100
            }
        ]);

        const response = await request(app)
            .get("/api/events/search?minPrice=300&maxPrice=800");

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.events).toHaveLength(1);
        expect(response.body.events[0].name).toBe(
            "Standard Conference"
        );
        expect(response.body.events[0].ticketPrice).toBe(500);
    });

    // Test 6: Ignore empty filter parameters
    test("should ignore empty filter parameters in search query", async () => {
        await Event.create({
            eventCode: "EMPTY001",
            name: "Open Air Concert",
            venue: "Bengaluru",
            category: "Music",
            date: "2027-06-15T10:00:00.000Z",
            ticketPrice: 500,
            seatsAvailable: 100
        });

        const response = await request(app)
            .get("/api/events/search?name=&venue=&category=&startDate=&endDate=&minPrice=&maxPrice=");

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.events).toHaveLength(1);
    });

    // Test 7: Inclusive YYYY-MM-DD endDate filtering
    test("should include events occurring on the endDate day when endDate is YYYY-MM-DD", async () => {
        await Event.create({
            eventCode: "INCL001",
            name: "Daytime Tech Fest",
            venue: "Ghaziabad",
            category: "Technology",
            date: "2027-02-15T10:00:00.000Z",
            ticketPrice: 499,
            seatsAvailable: 50
        });

        const response = await request(app)
            .get("/api/events/search?startDate=2027-02-15&endDate=2027-02-15");

        expect(response.statusCode).toBe(200);
        expect(response.body.events).toHaveLength(1);
        expect(response.body.events[0].name).toBe("Daytime Tech Fest");
    });

    // Test 8: Safely handle regex special characters in search text
    test("should safely search when query contains regex special characters", async () => {
        await Event.create({
            eventCode: "SPEC001",
            name: "C++ Summit (2027)",
            venue: "Delhi",
            category: "Technology",
            date: "2027-06-15T10:00:00.000Z",
            ticketPrice: 300,
            seatsAvailable: 40
        });

        const response = await request(app)
            .get("/api/events/search?name=C%2B%2B");

        expect(response.statusCode).toBe(200);
        expect(response.body.events).toHaveLength(1);
        expect(response.body.events[0].name).toBe("C++ Summit (2027)");
    });
});

describe("Event Admin Authorization & Validation", () => {
    test("should reject customer from creating, updating, deleting, or adding seats", async () => {
        const hashedPassword = await bcrypt.hash("Cust123", 10);
        await User.create({
            name: "Customer User",
            email: "cust@example.com",
            password: hashedPassword,
            role: "customer"
        });
        const custLogin = await request(app)
            .post("/api/auth/login")
            .send({ email: "cust@example.com", password: "Cust123" });
        const custToken = custLogin.body.token;

        const created = await Event.create({
            eventCode: "ADM001",
            name: "Admin Event",
            venue: "Delhi",
            category: "Technology",
            date: "2027-09-15T10:00:00.000Z",
            ticketPrice: 500,
            seatsAvailable: 50
        });

        const createRes = await request(app)
            .post("/api/events")
            .set("Authorization", `Bearer ${custToken}`)
            .send({
                eventCode: "ADM002",
                name: "Blocked",
                venue: "Delhi",
                category: "Tech",
                date: "2027-09-15T10:00:00.000Z",
                ticketPrice: 100,
                seatsAvailable: 10
            });
        expect(createRes.statusCode).toBe(403);

        const updateRes = await request(app)
            .put(`/api/events/${created._id}`)
            .set("Authorization", `Bearer ${custToken}`)
            .send({ name: "Hacked" });
        expect(updateRes.statusCode).toBe(403);

        const addSeatsRes = await request(app)
            .post(`/api/events/${created._id}/add-seats`)
            .set("Authorization", `Bearer ${custToken}`)
            .send({ seats: 10 });
        expect(addSeatsRes.statusCode).toBe(403);

        const deleteRes = await request(app)
            .delete(`/api/events/${created._id}`)
            .set("Authorization", `Bearer ${custToken}`);
        expect(deleteRes.statusCode).toBe(403);
    });

    test("should reject negative price or seats when creating an event", async () => {
        const response = await request(app)
            .post("/api/events")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                eventCode: "NEG001",
                name: "Invalid Price Event",
                venue: "Delhi",
                category: "Technology",
                date: "2027-09-15T10:00:00.000Z",
                ticketPrice: -50,
                seatsAvailable: 10
            });

        expect(response.statusCode).toBe(400);
        expect(response.body.success).toBe(false);
    });
});


describe("Event Unique Code Update Validation", () => {
    test("should reject updating an event with an event code that already exists", async () => {
        const event1 = await Event.create({
            eventCode: "UNIQ001",
            name: "First Event",
            venue: "Delhi",
            category: "Technology",
            date: "2027-09-15T10:00:00.000Z",
            ticketPrice: 500,
            seatsAvailable: 50
        });
        const event2 = await Event.create({
            eventCode: "UNIQ002",
            name: "Second Event",
            venue: "Mumbai",
            category: "Music",
            date: "2027-10-15T10:00:00.000Z",
            ticketPrice: 600,
            seatsAvailable: 50
        });

        const response = await request(app)
            .put(`/api/events/${event2._id}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ eventCode: event1.eventCode });

        expect(response.statusCode).toBe(409);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe("Event code already exists");
    });
});
