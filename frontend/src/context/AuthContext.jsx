import { useEffect, useState } from "react";
import API from "../services/api";
import { AuthContext } from "./useAuth";

const getStoredUser = () => {
    try {
        const savedUser = localStorage.getItem("user");
        return savedUser ? JSON.parse(savedUser) : null;
    } catch {
        localStorage.removeItem("user");
        return null;
    }
};

export const AuthProvider = ({ children }) => {
    const [token, setToken] = useState(() => localStorage.getItem("token"));
    const [user, setUser] = useState(getStoredUser);

    // Logout user
    const logout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        setToken(null);
        setUser(null);
    };

    useEffect(() => {
        const handleUnauthorized = () => {
            setToken(null);
            setUser(null);
        };

        window.addEventListener("auth:unauthorized", handleUnauthorized);
        return () => {
            window.removeEventListener("auth:unauthorized", handleUnauthorized);
        };
    }, []);

    // Register a new user
    const register = async (userData) => {
        const response = await API.post("/auth/register", userData);
        return response.data;
    };

    // Login an existing user
    const login = async (credentials) => {
        const response = await API.post("/auth/login", credentials);

        const { token: userToken, user: userData } = response.data;

        localStorage.setItem("token", userToken);
        localStorage.setItem("user", JSON.stringify(userData));

        setToken(userToken);
        setUser(userData);

        return response.data;
    };

    return (
        <AuthContext.Provider
            value={{
                token,
                user,
                isAuthenticated: Boolean(token),
                register,
                login,
                logout
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};
