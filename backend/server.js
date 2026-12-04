import "./config/bootstrap.js";
import express from "express";
import cors from "cors";
import connectDB, { ensureDBConnection } from "./config/db.js";
import complaintRoutes from "./routes/complaint.js";
import uploadRoutes from "./routes/upload.js";
import aiRoutes from "./routes/ai.js";
import authorityRoutes from "./routes/authority.js";
import userRoutes from "./routes/users.js";
import notificationRoutes from "./routes/notification.js";
import otpRoutes from "./routes/otp.js";
import locationRoutes from "./routes/location.js";
import duplicateRoutes from "./routes/duplicate.js";
import workerRoutes from "./routes/workers.js";
import { registerComplaintSseClient } from "./utils/complaintEvents.js";

console.log("Starting server...");

// Connect DB
connectDB();

const app = express();

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin'],
}));

// Explicit CORS middleware for all responses & preflights
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept, Origin');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

const requireDatabase = async (req, res, next) => {
  const ready = await ensureDBConnection();
  if (!ready) {
    return res.status(503).json({
      message: "Database temporarily unavailable. Reconnecting to MongoDB, please retry in a few seconds.",
    });
  }
  next();
};

app.get(["/api/events/complaints", "/events/complaints"], registerComplaintSseClient);

// Mount routes on both /api/<path> and /<path> for full client compatibility
const routes = [
  { path: "ai", handler: aiRoutes, needsDb: false },
  { path: "complaints", handler: complaintRoutes, needsDb: true },
  { path: "upload", handler: uploadRoutes, needsDb: false },
  { path: "authority", handler: authorityRoutes, needsDb: true },
  { path: "users", handler: userRoutes, needsDb: false },
  { path: "notifications", handler: notificationRoutes, needsDb: true },
  { path: "otp", handler: otpRoutes, needsDb: false },
  { path: "location", handler: locationRoutes, needsDb: false },
  { path: "duplicates", handler: duplicateRoutes, needsDb: true },
  { path: "workers", handler: workerRoutes, needsDb: true },
];

routes.forEach(({ path, handler, needsDb }) => {
  if (needsDb) {
    app.use(`/api/${path}`, requireDatabase, handler);
    app.use(`/${path}`, requireDatabase, handler);
  } else {
    app.use(`/api/${path}`, handler);
    app.use(`/${path}`, handler);
  }
});

app.get("/", (req, res) => {
  res.send("🚀 Backend is running...");
});

// Global error handler with CORS guarantees
app.use((err, req, res, next) => {
  console.error("Unhandled Server Error:", err);
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With, Accept, Origin");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  res.status(err.status || 500).json({
    message: err.message || "Internal server error",
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});