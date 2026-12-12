import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";

function Navbar() {
    const { isAuthenticated, user, logout } = useAuth();
    const navigate = useNavigate();

    if (!isAuthenticated) {
        return null;
    }

    const handleLogout = () => {
        logout();
        navigate("/login");
    };

    return (
        <header className="navbar">
            <div className="navbar-inner">
                <NavLink to="/events" className="navbar-brand">
                    Event Ticket Booking
                </NavLink>

                <nav className="navbar-links" aria-label="Primary navigation">
                    <NavLink
                        to="/events"
                        className={({ isActive }) =>
                            `nav-link${isActive ? " active" : ""}`
                        }
                    >
                        Upcoming Events
                    </NavLink>

                    <NavLink
                        to="/my-bookings"
                        className={({ isActive }) =>
                            `nav-link${isActive ? " active" : ""}`
                        }
                    >
                        My Bookings
                    </NavLink>

                    {user?.role === "admin" && (
                        <NavLink
                            to="/admin"
                            className={({ isActive }) =>
                                `nav-link${isActive ? " active" : ""}`
                            }
                        >
                            Admin Dashboard
                        </NavLink>
                    )}
                </nav>

                <div className="navbar-user">
                    <span className="user-greeting">
                        {user?.name || user?.email || "User"}
                        {user?.role === "admin" && (
                            <span className="role-badge">Admin</span>
                        )}
                    </span>
                    <button
                        type="button"
                        onClick={handleLogout}
                        className="btn btn-outline btn-sm"
                    >
                        Logout
                    </button>
                </div>
            </div>
        </header>
    );
}

export default Navbar;
