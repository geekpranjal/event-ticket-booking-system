
// Load environment variables
require("dotenv").config();

const connectDB = require("./config/db");
const app = require("./app");

// Define port
const PORT = process.env.PORT || 5000;

// Start the server after connecting to MongoDB
const startServer = async () => {
    try {
        await connectDB();

        app.listen(PORT, () => {
            console.log(`Server is running on http://localhost:${PORT}`);
        });

    } catch (error) {
        console.error("Failed to start server:", error.message);
        process.exit(1);
    }
};

startServer();
