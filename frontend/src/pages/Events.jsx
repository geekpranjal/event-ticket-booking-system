import { useCallback, useEffect, useState } from "react";
import API from "../services/api";

const INITIAL_FILTERS = {
    name: "",
    venue: "",
    category: "",
    startDate: "",
    endDate: "",
    minPrice: "",
    maxPrice: ""
};

const buildSearchParams = (filters) => {
    const params = {};

    Object.entries(filters).forEach(([key, value]) => {
        const trimmed = String(value).trim();
        if (trimmed !== "") {
            params[key] = trimmed;
        }
    });

    return params;
};

function Events() {
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searching, setSearching] = useState(false);
    const [error, setError] = useState("");
    const [filterError, setFilterError] = useState("");
    const [quantities, setQuantities] = useState({});
    const [bookingEvent, setBookingEvent] = useState(null);
    const [message, setMessage] = useState("");
    const [messageType, setMessageType] = useState("info");
    const [filters, setFilters] = useState(INITIAL_FILTERS);
    const [appliedFilters, setAppliedFilters] = useState(INITIAL_FILTERS);

    const hasActiveFilters =
        Object.keys(buildSearchParams(appliedFilters)).length > 0;

    const loadEvents = useCallback(async (activeFilters) => {
        const params = buildSearchParams(activeFilters);
        const hasParams = Object.keys(params).length > 0;

        const response = hasParams
            ? await API.get("/events/search", { params })
            : await API.get("/events");

        return response.data.events || response.data || [];
    }, []);

    useEffect(() => {
        let isMounted = true;

        loadEvents(INITIAL_FILTERS)
            .then((data) => {
                if (isMounted) {
                    setEvents(data);
                    setError("");
                }
            })
            .catch((err) => {
                if (isMounted) {
                    setError(
                        err.response?.data?.message ||
                            "Unable to load events. Please try again."
                    );
                }
            })
            .finally(() => {
                if (isMounted) {
                    setLoading(false);
                }
            });

        return () => {
            isMounted = false;
        };
    }, [loadEvents]);

    const handleFilterChange = (e) => {
        const { name, value } = e.target;
        setFilters((prev) => ({
            ...prev,
            [name]: value
        }));
    };

    const handleSearchSubmit = async (e) => {
        e.preventDefault();
        setFilterError("");
        setError("");

        if (
            filters.startDate &&
            filters.endDate &&
            filters.startDate > filters.endDate
        ) {
            setFilterError("Start date cannot be after end date.");
            return;
        }

        if (
            filters.minPrice !== "" &&
            filters.maxPrice !== "" &&
            Number(filters.minPrice) > Number(filters.maxPrice)
        ) {
            setFilterError("Minimum price cannot exceed maximum price.");
            return;
        }

        setSearching(true);
        try {
            const nextFilters = { ...filters };
            const data = await loadEvents(nextFilters);
            setEvents(data);
            setAppliedFilters(nextFilters);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    "Unable to search events. Please try again."
            );
        } finally {
            setSearching(false);
        }
    };

    const handleResetFilters = async () => {
        setFilters(INITIAL_FILTERS);
        setAppliedFilters(INITIAL_FILTERS);
        setFilterError("");
        setError("");
        setSearching(true);

        try {
            const data = await loadEvents(INITIAL_FILTERS);
            setEvents(data);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    "Unable to load events. Please try again."
            );
        } finally {
            setSearching(false);
        }
    };

    // Handle ticket quantity changes
    const handleQuantityChange = (eventId, value) => {
        setQuantities((previous) => ({
            ...previous,
            [eventId]: value
        }));
    };

    // Book tickets
    const handleBooking = async (event) => {
        setMessage("");
        setBookingEvent(event._id);

        const tickets = Number(quantities[event._id] ?? 1);

        if (!Number.isInteger(tickets) || tickets < 1) {
            setMessageType("error");
            setMessage("Please enter a valid ticket quantity.");
            setBookingEvent(null);
            return;
        }

        if (tickets > event.seatsAvailable) {
            setMessageType("error");
            setMessage("You cannot book more tickets than available seats.");
            setBookingEvent(null);
            return;
        }

        if (!localStorage.getItem("token")) {
            setMessageType("error");
            setMessage("Please log in before booking tickets.");
            setBookingEvent(null);
            return;
        }

        try {
            const response = await API.post("/bookings", {
                eventId: event._id,
                tickets
            });

            setMessageType("success");
            setMessage(response.data.message || "Booking successful!");

            setQuantities((previous) => ({
                ...previous,
                [event._id]: 1
            }));

            const refreshed = await loadEvents(appliedFilters);
            setEvents(refreshed);
        } catch (err) {
            setMessageType("error");
            setMessage(
                err.response?.data?.message ||
                    "Booking failed. Please try again."
            );
        } finally {
            setBookingEvent(null);
        }
    };

    if (loading) {
        return (
            <main className="page-container">
                <h1>Upcoming Events</h1>
                <div className="state-card">
                    <p>Loading events...</p>
                </div>
            </main>
        );
    }

    return (
        <main className="page-container">
            <div className="page-header">
                <div>
                    <h1>Upcoming Events</h1>
                    <p className="page-subtitle">
                        Discover events, filter by category, date, or price, and book your seats.
                    </p>
                </div>
            </div>

            <section className="filter-panel" aria-label="Search and filter events">
                <form onSubmit={handleSearchSubmit} className="filter-form">
                    <div className="filter-grid">
                        <div className="filter-field">
                            <label htmlFor="search-name">Event Name</label>
                            <input
                                id="search-name"
                                name="name"
                                type="text"
                                placeholder="e.g. Tech Fest"
                                value={filters.name}
                                onChange={handleFilterChange}
                            />
                        </div>

                        <div className="filter-field">
                            <label htmlFor="search-venue">Venue</label>
                            <input
                                id="search-venue"
                                name="venue"
                                type="text"
                                placeholder="e.g. Delhi"
                                value={filters.venue}
                                onChange={handleFilterChange}
                            />
                        </div>

                        <div className="filter-field">
                            <label htmlFor="search-category">Category</label>
                            <input
                                id="search-category"
                                name="category"
                                type="text"
                                list="event-categories"
                                placeholder="e.g. Technology"
                                value={filters.category}
                                onChange={handleFilterChange}
                            />
                            <datalist id="event-categories">
                                <option value="Technology" />
                                <option value="Music" />
                                <option value="Sports" />
                                <option value="Business" />
                                <option value="Arts" />
                                <option value="Workshop" />
                            </datalist>
                        </div>

                        <div className="filter-field">
                            <label htmlFor="search-startDate">From Date</label>
                            <input
                                id="search-startDate"
                                name="startDate"
                                type="date"
                                value={filters.startDate}
                                onChange={handleFilterChange}
                            />
                        </div>

                        <div className="filter-field">
                            <label htmlFor="search-endDate">To Date</label>
                            <input
                                id="search-endDate"
                                name="endDate"
                                type="date"
                                value={filters.endDate}
                                onChange={handleFilterChange}
                            />
                        </div>

                        <div className="filter-field">
                            <label htmlFor="search-minPrice">Min Price (₹)</label>
                            <input
                                id="search-minPrice"
                                name="minPrice"
                                type="number"
                                min="0"
                                placeholder="0"
                                value={filters.minPrice}
                                onChange={handleFilterChange}
                            />
                        </div>

                        <div className="filter-field">
                            <label htmlFor="search-maxPrice">Max Price (₹)</label>
                            <input
                                id="search-maxPrice"
                                name="maxPrice"
                                type="number"
                                min="0"
                                placeholder="5000"
                                value={filters.maxPrice}
                                onChange={handleFilterChange}
                            />
                        </div>
                    </div>

                    {filterError && (
                        <div className="alert alert-error" role="alert">
                            {filterError}
                        </div>
                    )}

                    <div className="filter-actions">
                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={searching}
                        >
                            {searching ? "Searching..." : "Search & Filter"}
                        </button>
                        <button
                            type="button"
                            onClick={handleResetFilters}
                            className="btn btn-outline"
                            disabled={searching}
                        >
                            Clear Filters
                        </button>
                    </div>
                </form>
            </section>

            {error && (
                <div className="alert alert-error" role="alert">
                    {error}
                </div>
            )}

            {message && (
                <div
                    role="status"
                    className={`alert ${
                        messageType === "error"
                            ? "alert-error"
                            : "alert-success"
                    }`}
                >
                    {message}
                </div>
            )}

            {events.length === 0 ? (
                <div className="state-card">
                    <p>
                        {hasActiveFilters
                            ? "No events match your current search filters."
                            : "No upcoming events available."}
                    </p>
                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={handleResetFilters}
                            className="btn btn-primary"
                        >
                            Reset Filters
                        </button>
                    )}
                </div>
            ) : (
                <div className="cards-grid">
                    {events.map((event) => {
                        const qty = Number(quantities[event._id] ?? 1);
                        const isPastEvent = new Date(event.date) <= new Date();

                        return (
                            <article key={event._id} className="card">
                                <div className="card-header">
                                    <h2>{event.name}</h2>
                                    <span className="category-pill">
                                        {event.category}
                                    </span>
                                </div>

                                <div className="card-details">
                                    <p>
                                        <strong>Venue:</strong> {event.venue}
                                    </p>
                                    <p>
                                        <strong>Date:</strong>{" "}
                                        {new Date(event.date).toLocaleString()}
                                    </p>
                                    <p>
                                        <strong>Ticket Price:</strong> ₹
                                        {event.ticketPrice}
                                    </p>
                                    <p>
                                        <strong>Available Seats:</strong>{" "}
                                        {event.seatsAvailable}
                                    </p>
                                </div>

                                <div className="booking-controls">
                                    <div className="qty-row">
                                        <label htmlFor={`tickets-${event._id}`}>
                                            Tickets:
                                        </label>
                                        <input
                                            id={`tickets-${event._id}`}
                                            type="number"
                                            min="1"
                                            max={Math.max(
                                                1,
                                                event.seatsAvailable
                                            )}
                                            value={quantities[event._id] ?? 1}
                                            onChange={(e) =>
                                                handleQuantityChange(
                                                    event._id,
                                                    e.target.value
                                                )
                                            }
                                            disabled={
                                                event.seatsAvailable === 0 ||
                                                isPastEvent ||
                                                bookingEvent === event._id
                                            }
                                            className="qty-input"
                                        />
                                    </div>

                                    <p className="total-price">
                                        Total: ₹
                                        {event.ticketPrice *
                                            (Number.isNaN(qty) ? 0 : qty)}
                                    </p>

                                    <button
                                        type="button"
                                        onClick={() => handleBooking(event)}
                                        disabled={
                                            event.seatsAvailable === 0 ||
                                            isPastEvent ||
                                            bookingEvent === event._id
                                        }
                                        className="btn btn-primary"
                                    >
                                        {isPastEvent
                                            ? "Event Started"
                                            : event.seatsAvailable === 0
                                            ? "Sold Out"
                                            : bookingEvent === event._id
                                            ? "Booking..."
                                            : "Book Tickets"}
                                    </button>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
        </main>
    );
}

export default Events;
