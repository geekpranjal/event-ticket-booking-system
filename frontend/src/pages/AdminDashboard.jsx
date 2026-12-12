import { useCallback, useEffect, useState } from "react";
import API from "../services/api";

const INITIAL_EVENT_FORM = {
    eventCode: "",
    name: "",
    venue: "",
    category: "",
    date: "",
    ticketPrice: "",
    seatsAvailable: ""
};

const toDateTimeLocalValue = (isoDate) => {
    if (!isoDate) return "";
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) return "";

    const pad = (value) => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
        date.getDate()
    )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

function AdminDashboard() {
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [feedback, setFeedback] = useState({ type: "", text: "" });

    const [createForm, setCreateForm] = useState(INITIAL_EVENT_FORM);
    const [creating, setCreating] = useState(false);

    const [editingId, setEditingId] = useState(null);
    const [editForm, setEditForm] = useState(INITIAL_EVENT_FORM);
    const [savingEdit, setSavingEdit] = useState(false);

    const [seatInputs, setSeatInputs] = useState({});
    const [addingSeatsId, setAddingSeatsId] = useState(null);
    const [deletingId, setDeletingId] = useState(null);

    const loadEvents = useCallback(async () => {
        const response = await API.get("/events");
        return response.data.events || [];
    }, []);

    useEffect(() => {
        let isMounted = true;

        loadEvents()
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
                            "Unable to load events."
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

    const handleCreateChange = (e) => {
        const { name, value } = e.target;
        setCreateForm((prev) => ({ ...prev, [name]: value }));
    };

    const handleCreateEvent = async (e) => {
        e.preventDefault();
        setFeedback({ type: "", text: "" });

        const parsedPrice = Number(createForm.ticketPrice);
        const parsedSeats = Number(createForm.seatsAvailable);

        if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
            setFeedback({
                type: "error",
                text: "Ticket price must be a non-negative number."
            });
            return;
        }

        if (!Number.isInteger(parsedSeats) || parsedSeats < 0) {
            setFeedback({
                type: "error",
                text: "Available seats must be a non-negative whole number."
            });
            return;
        }

        setCreating(true);
        try {
            const response = await API.post("/events", {
                eventCode: createForm.eventCode.trim().toUpperCase(),
                name: createForm.name.trim(),
                venue: createForm.venue.trim(),
                category: createForm.category.trim(),
                date: new Date(createForm.date).toISOString(),
                ticketPrice: parsedPrice,
                seatsAvailable: parsedSeats
            });

            setFeedback({
                type: "success",
                text: response.data.message || "Event created successfully."
            });
            setCreateForm(INITIAL_EVENT_FORM);

            const refreshed = await loadEvents();
            setEvents(refreshed);
        } catch (err) {
            setFeedback({
                type: "error",
                text:
                    err.response?.data?.message ||
                    "Failed to create event."
            });
        } finally {
            setCreating(false);
        }
    };

    const startEditing = (event) => {
        setFeedback({ type: "", text: "" });
        setEditingId(event._id);
        setEditForm({
            eventCode: event.eventCode,
            name: event.name,
            venue: event.venue,
            category: event.category,
            date: toDateTimeLocalValue(event.date),
            ticketPrice: String(event.ticketPrice),
            seatsAvailable: String(event.seatsAvailable)
        });
    };

    const cancelEditing = () => {
        setEditingId(null);
        setEditForm(INITIAL_EVENT_FORM);
    };

    const handleEditChange = (e) => {
        const { name, value } = e.target;
        setEditForm((prev) => ({ ...prev, [name]: value }));
    };

    const handleUpdateEvent = async (e) => {
        e.preventDefault();
        setFeedback({ type: "", text: "" });

        const parsedPrice = Number(editForm.ticketPrice);
        const parsedSeats = Number(editForm.seatsAvailable);

        if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
            setFeedback({
                type: "error",
                text: "Ticket price must be a non-negative number."
            });
            return;
        }

        if (!Number.isInteger(parsedSeats) || parsedSeats < 0) {
            setFeedback({
                type: "error",
                text: "Available seats must be a non-negative whole number."
            });
            return;
        }

        setSavingEdit(true);
        try {
            const response = await API.put(`/events/${editingId}`, {
                name: editForm.name.trim(),
                venue: editForm.venue.trim(),
                category: editForm.category.trim(),
                date: new Date(editForm.date).toISOString(),
                ticketPrice: parsedPrice,
                seatsAvailable: parsedSeats
            });

            setFeedback({
                type: "success",
                text: response.data.message || "Event updated successfully."
            });
            cancelEditing();

            const refreshed = await loadEvents();
            setEvents(refreshed);
        } catch (err) {
            setFeedback({
                type: "error",
                text:
                    err.response?.data?.message ||
                    "Failed to update event."
            });
        } finally {
            setSavingEdit(false);
        }
    };

    const handleSeatInputChange = (eventId, value) => {
        setSeatInputs((prev) => ({ ...prev, [eventId]: value }));
    };

    const handleAddSeats = async (eventId) => {
        setFeedback({ type: "", text: "" });
        const seats = Number(seatInputs[eventId]);

        if (!Number.isInteger(seats) || seats <= 0) {
            setFeedback({
                type: "error",
                text: "Please enter a positive whole number of seats to add."
            });
            return;
        }

        setAddingSeatsId(eventId);
        try {
            const response = await API.post(`/events/${eventId}/add-seats`, {
                seats
            });

            setFeedback({
                type: "success",
                text: response.data.message || "Seats added successfully."
            });
            setSeatInputs((prev) => ({ ...prev, [eventId]: "" }));

            const refreshed = await loadEvents();
            setEvents(refreshed);
        } catch (err) {
            setFeedback({
                type: "error",
                text:
                    err.response?.data?.message ||
                    "Failed to add seats."
            });
        } finally {
            setAddingSeatsId(null);
        }
    };

    const handleDeleteEvent = async (event) => {
        const confirmed = window.confirm(
            `Are you sure you want to delete "${event.name}" (${event.eventCode})?`
        );
        if (!confirmed) return;

        setFeedback({ type: "", text: "" });
        setDeletingId(event._id);

        try {
            const response = await API.delete(`/events/${event._id}`);
            setFeedback({
                type: "success",
                text: response.data.message || "Event deleted successfully."
            });

            if (editingId === event._id) {
                cancelEditing();
            }

            const refreshed = await loadEvents();
            setEvents(refreshed);
        } catch (err) {
            setFeedback({
                type: "error",
                text:
                    err.response?.data?.message ||
                    "Failed to delete event."
            });
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <main className="page-container">
            <div className="page-header">
                <div>
                    <h1>Admin Dashboard</h1>
                    <p className="page-subtitle">
                        Create events, update event details, add seats, and manage upcoming listings.
                    </p>
                </div>
            </div>

            {feedback.text && (
                <div
                    role="status"
                    className={`alert ${
                        feedback.type === "error"
                            ? "alert-error"
                            : "alert-success"
                    }`}
                >
                    {feedback.text}
                </div>
            )}

            {error && (
                <div className="alert alert-error" role="alert">
                    {error}
                </div>
            )}

            <section className="admin-panel" aria-label="Create new event">
                <h2>Create New Event</h2>
                <form onSubmit={handleCreateEvent} className="admin-form">
                    <div className="filter-grid">
                        <div className="filter-field">
                            <label htmlFor="create-eventCode">Event Code</label>
                            <input
                                id="create-eventCode"
                                name="eventCode"
                                type="text"
                                placeholder="e.g. TECH2027"
                                value={createForm.eventCode}
                                onChange={handleCreateChange}
                                required
                            />
                        </div>

                        <div className="filter-field">
                            <label htmlFor="create-name">Event Name</label>
                            <input
                                id="create-name"
                                name="name"
                                type="text"
                                placeholder="e.g. AI Summit 2027"
                                value={createForm.name}
                                onChange={handleCreateChange}
                                required
                            />
                        </div>

                        <div className="filter-field">
                            <label htmlFor="create-venue">Venue</label>
                            <input
                                id="create-venue"
                                name="venue"
                                type="text"
                                placeholder="e.g. Bengaluru"
                                value={createForm.venue}
                                onChange={handleCreateChange}
                                required
                            />
                        </div>

                        <div className="filter-field">
                            <label htmlFor="create-category">Category</label>
                            <input
                                id="create-category"
                                name="category"
                                type="text"
                                placeholder="e.g. Technology"
                                value={createForm.category}
                                onChange={handleCreateChange}
                                required
                            />
                        </div>

                        <div className="filter-field">
                            <label htmlFor="create-date">Date &amp; Time</label>
                            <input
                                id="create-date"
                                name="date"
                                type="datetime-local"
                                value={createForm.date}
                                onChange={handleCreateChange}
                                required
                            />
                        </div>

                        <div className="filter-field">
                            <label htmlFor="create-ticketPrice">
                                Ticket Price (₹)
                            </label>
                            <input
                                id="create-ticketPrice"
                                name="ticketPrice"
                                type="number"
                                min="0"
                                step="1"
                                placeholder="500"
                                value={createForm.ticketPrice}
                                onChange={handleCreateChange}
                                required
                            />
                        </div>

                        <div className="filter-field">
                            <label htmlFor="create-seatsAvailable">
                                Available Seats
                            </label>
                            <input
                                id="create-seatsAvailable"
                                name="seatsAvailable"
                                type="number"
                                min="0"
                                step="1"
                                placeholder="100"
                                value={createForm.seatsAvailable}
                                onChange={handleCreateChange}
                                required
                            />
                        </div>
                    </div>

                    <div className="filter-actions">
                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={creating}
                        >
                            {creating ? "Creating Event..." : "Create Event"}
                        </button>
                    </div>
                </form>
            </section>

            {editingId && (
                <section className="admin-panel edit-panel" aria-label="Edit event">
                    <h2>Edit Event ({editForm.eventCode})</h2>
                    <form onSubmit={handleUpdateEvent} className="admin-form">
                        <div className="filter-grid">
                            <div className="filter-field">
                                <label htmlFor="edit-name">Event Name</label>
                                <input
                                    id="edit-name"
                                    name="name"
                                    type="text"
                                    value={editForm.name}
                                    onChange={handleEditChange}
                                    required
                                />
                            </div>

                            <div className="filter-field">
                                <label htmlFor="edit-venue">Venue</label>
                                <input
                                    id="edit-venue"
                                    name="venue"
                                    type="text"
                                    value={editForm.venue}
                                    onChange={handleEditChange}
                                    required
                                />
                            </div>

                            <div className="filter-field">
                                <label htmlFor="edit-category">Category</label>
                                <input
                                    id="edit-category"
                                    name="category"
                                    type="text"
                                    value={editForm.category}
                                    onChange={handleEditChange}
                                    required
                                />
                            </div>

                            <div className="filter-field">
                                <label htmlFor="edit-date">Date &amp; Time</label>
                                <input
                                    id="edit-date"
                                    name="date"
                                    type="datetime-local"
                                    value={editForm.date}
                                    onChange={handleEditChange}
                                    required
                                />
                            </div>

                            <div className="filter-field">
                                <label htmlFor="edit-ticketPrice">
                                    Ticket Price (₹)
                                </label>
                                <input
                                    id="edit-ticketPrice"
                                    name="ticketPrice"
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={editForm.ticketPrice}
                                    onChange={handleEditChange}
                                    required
                                />
                            </div>

                            <div className="filter-field">
                                <label htmlFor="edit-seatsAvailable">
                                    Available Seats
                                </label>
                                <input
                                    id="edit-seatsAvailable"
                                    name="seatsAvailable"
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={editForm.seatsAvailable}
                                    onChange={handleEditChange}
                                    required
                                />
                            </div>
                        </div>

                        <div className="filter-actions">
                            <button
                                type="submit"
                                className="btn btn-primary"
                                disabled={savingEdit}
                            >
                                {savingEdit ? "Saving..." : "Save Changes"}
                            </button>
                            <button
                                type="button"
                                onClick={cancelEditing}
                                className="btn btn-outline"
                                disabled={savingEdit}
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                </section>
            )}

            <section className="admin-events-section" aria-label="Manage events">
                <h2>Upcoming Events &amp; Seat Inventory ({events.length})</h2>

                {loading ? (
                    <div className="state-card">
                        <p>Loading events...</p>
                    </div>
                ) : events.length === 0 ? (
                    <div className="state-card">
                        <p>No upcoming events found. Create one above to get started.</p>
                    </div>
                ) : (
                    <div className="cards-grid">
                        {events.map((event) => (
                            <article key={event._id} className="card">
                                <div className="card-header">
                                    <div>
                                        <span className="event-code">
                                            {event.eventCode}
                                        </span>
                                        <h2>{event.name}</h2>
                                    </div>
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
                                        <span className="seat-count">
                                            {event.seatsAvailable}
                                        </span>
                                    </p>
                                </div>

                                <div className="admin-seat-box">
                                    <label htmlFor={`add-seats-${event._id}`}>
                                        Add Seats:
                                    </label>
                                    <input
                                        id={`add-seats-${event._id}`}
                                        type="number"
                                        min="1"
                                        step="1"
                                        placeholder="e.g. 25"
                                        value={seatInputs[event._id] ?? ""}
                                        onChange={(e) =>
                                            handleSeatInputChange(
                                                event._id,
                                                e.target.value
                                            )
                                        }
                                        className="qty-input"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => handleAddSeats(event._id)}
                                        disabled={addingSeatsId === event._id}
                                        className="btn btn-secondary btn-sm"
                                    >
                                        {addingSeatsId === event._id
                                            ? "Adding..."
                                            : "Add Seats"}
                                    </button>
                                </div>

                                <div className="card-actions admin-card-actions">
                                    <button
                                        type="button"
                                        onClick={() => startEditing(event)}
                                        className="btn btn-outline btn-sm"
                                    >
                                        Edit Event
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDeleteEvent(event)}
                                        disabled={deletingId === event._id}
                                        className="btn btn-danger btn-sm"
                                    >
                                        {deletingId === event._id
                                            ? "Deleting..."
                                            : "Delete Event"}
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>
        </main>
    );
}

export default AdminDashboard;
