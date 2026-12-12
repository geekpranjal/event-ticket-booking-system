import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import API from "../services/api";
import { useAuth } from "../context/useAuth";

function MyBookings() {
    const { token } = useAuth();
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [cancellingId, setCancellingId] = useState(null);

    const loadBookings = useCallback(async () => {
        const response = await API.get("/bookings/my-bookings");
        return response.data.bookings || [];
    }, []);

    const fetchBookings = async () => {
        setLoading(true);
        setError("");
        try {
            const data = await loadBookings();
            setBookings(data);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    "Unable to load your bookings."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let isMounted = true;

        if (!token) {
            return undefined;
        }

        loadBookings()
            .then((data) => {
                if (isMounted) {
                    setBookings(data);
                    setError("");
                }
            })
            .catch((err) => {
                if (isMounted) {
                    setError(
                        err.response?.data?.message ||
                            "Unable to load your bookings."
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
    }, [token, loadBookings]);

    // Cancel a booking
    const handleCancel = async (bookingId) => {
        const confirmed = window.confirm(
            "Are you sure you want to cancel this booking?"
        );

        if (!confirmed) return;

        setCancellingId(bookingId);
        setMessage("");
        setError("");

        try {
            const response = await API.patch(
                `/bookings/${bookingId}/cancel`
            );

            setMessage(
                response.data.message ||
                    "Booking cancelled successfully."
            );

            const data = await loadBookings();
            setBookings(data);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    "Unable to cancel booking."
            );
        } finally {
            setCancellingId(null);
        }
    };

    if (loading) {
        return (
            <main className="page-container">
                <h1>My Bookings</h1>
                <div className="state-card">
                    <p>Loading your bookings...</p>
                </div>
            </main>
        );
    }

    if (error && bookings.length === 0) {
        return (
            <main className="page-container">
                <h1>My Bookings</h1>
                <div className="state-card error-card">
                    <p>{error}</p>
                    <button
                        type="button"
                        onClick={fetchBookings}
                        className="btn btn-primary"
                    >
                        Retry
                    </button>
                </div>
            </main>
        );
    }

    return (
        <main className="page-container">
            <div className="page-header">
                <div>
                    <h1>My Bookings</h1>
                    <p className="page-subtitle">
                        View your booked tickets and manage upcoming reservations.
                    </p>
                </div>
                <Link to="/events" className="btn btn-outline">
                    Browse Events
                </Link>
            </div>

            {message && (
                <div className="alert alert-success" role="status">
                    {message}
                </div>
            )}

            {error && (
                <div className="alert alert-error" role="alert">
                    {error}
                </div>
            )}

            {bookings.length === 0 ? (
                <div className="state-card">
                    <p>You haven't booked any tickets yet.</p>
                    <Link to="/events" className="btn btn-primary">
                        Browse Upcoming Events
                    </Link>
                </div>
            ) : (
                <div className="cards-grid">
                    {bookings.map((booking) => {
                        const eventDate = booking.event?.date
                            ? new Date(booking.event.date)
                            : null;
                        const isPastEvent =
                            eventDate && eventDate <= new Date();

                        return (
                            <article key={booking._id} className="card">
                                <div className="card-header">
                                    <h2>
                                        {booking.event?.name ||
                                            "Event no longer available"}
                                    </h2>
                                    <span
                                        className={`status-badge status-${booking.status}`}
                                    >
                                        {booking.status}
                                    </span>
                                </div>

                                <div className="card-details">
                                    <p>
                                        <strong>Venue:</strong>{" "}
                                        {booking.event?.venue || "Not available"}
                                    </p>
                                    <p>
                                        <strong>Category:</strong>{" "}
                                        {booking.event?.category ||
                                            "Not available"}
                                    </p>
                                    <p>
                                        <strong>Event Date:</strong>{" "}
                                        {eventDate
                                            ? eventDate.toLocaleString()
                                            : "Not available"}
                                    </p>
                                    <p>
                                        <strong>Booked On:</strong>{" "}
                                        {new Date(
                                            booking.bookingDate ||
                                                booking.createdAt
                                        ).toLocaleString()}
                                    </p>
                                    <p>
                                        <strong>Tickets:</strong>{" "}
                                        {booking.tickets}
                                    </p>
                                    <p>
                                        <strong>Ticket Price:</strong> ₹
                                        {booking.ticketPrice}
                                    </p>
                                    <p>
                                        <strong>Total Price:</strong> ₹
                                        {booking.totalPrice}
                                    </p>
                                </div>

                                {booking.status === "confirmed" &&
                                    booking.event &&
                                    !isPastEvent && (
                                        <div className="card-actions">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleCancel(booking._id)
                                                }
                                                disabled={
                                                    cancellingId === booking._id
                                                }
                                                className="btn btn-danger"
                                            >
                                                {cancellingId === booking._id
                                                    ? "Cancelling..."
                                                    : "Cancel Booking"}
                                            </button>
                                        </div>
                                    )}
                            </article>
                        );
                    })}
                </div>
            )}
        </main>
    );
}

export default MyBookings;
