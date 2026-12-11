
const admin = (req, res, next) => {

    // Check whether the authenticated user is an admin
    if (req.user && req.user.role === "admin") {
        return next();
    }

    // Reject customers and unauthenticated requests
    return res.status(403).json({
        success: false,
        message: "Access denied. Admin privileges required."
    });
};

module.exports = { admin };
