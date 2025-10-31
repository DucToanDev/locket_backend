const express = require("express");
const cookieParser = require("cookie-parser");
const dotenv = require("dotenv");
const envFile =
    process.env.NODE_ENV === "production"
        ? ".env.production"
        : ".env.development";

dotenv.config({ path: envFile });

const cors = require("cors");
const { logInfo } = require("./src/services/logger.service.js");

// Routers
const routes = require("./src/routes");
const errorHandler = require("./src/helpers/error-handler.js");

const app = express();

// Add ngrok skip browser warning header for all responses
app.use((req, res, next) => {
    res.setHeader('ngrok-skip-browser-warning', 'true');
    next();
});

// CORS configuration - simplified for development
app.use(cors({
    origin: [
        "http://localhost:8000",
        "http://127.0.0.1:8000",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://deedee-unfoolable-tanika.ngrok-free.dev"
    ],
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept", "ngrok-skip-browser-warning"],
    credentials: true,
    optionsSuccessStatus: 204
}));

app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Nạp các route vào ứng dụng
routes(app);

// Middleware xử lý lỗi
app.use(errorHandler);

const PORT = process.env.PORT;

const server = app.listen(PORT, () => {
    logInfo("main.js", `Server backend is running at localhost:${PORT}`);
});

// Graceful shutdown - Close port properly before restart
process.on('SIGTERM', () => {
    logInfo("main.js", "SIGTERM signal received: closing HTTP server");
    server.close(() => {
        logInfo("main.js", "HTTP server closed");
        process.exit(0);
    });
    
    // Force close after 5 seconds
    setTimeout(() => {
        logInfo("main.js", "Forcing server close");
        process.exit(1);
    }, 5000);
});

process.on('SIGINT', () => {
    logInfo("main.js", "SIGINT signal received: closing HTTP server");
    server.close(() => {
        logInfo("main.js", "HTTP server closed");
        process.exit(0);
    });
    
    // Force close after 5 seconds
    setTimeout(() => {
        logInfo("main.js", "Forcing server close");
        process.exit(1);
    }, 5000);
});
