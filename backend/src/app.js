const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");

const authRoutes = require("./routes/auth.routes");
const clientRoutes = require("./routes/client.routes");
const invoiceRoutes = require("./routes/invoice.routes");
const emailRoutes = require("./routes/email.routes");
const dashboardRoutes = require("./routes/dashboard.routes");
const trashRoutes = require("./routes/trash.routes");
const gamificationRoutes = require("./routes/gamification.routes");
const aiRoutes = require("./routes/ai.routes");

const rateLimit = require("express-rate-limit");

const app = express();

// Render sits behind a proxy, so trust the first proxy to see the real visitor IP
app.set("trust proxy", 1);

// Max 10 login or register tries per 15 minutes from one IP
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts. Please try again in 15 minutes." },
});

const setupSwagger = require("./swagger");
setupSwagger(app);

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL }));
app.use(express.json());
app.use(morgan("dev"));
app.use("/api/ai", aiRoutes);

// Health check API
app.get("/api/health", (req, res) => {
  res.json({ status: "OK", app: "PixelDesk Admin", time: new Date() });
});

app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);
app.use("/api/auth", authRoutes);
app.use("/api/clients", clientRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/email-logs", emailRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/trash", trashRoutes);
app.use("/api/gamification", gamificationRoutes);

// If no route matched
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

module.exports = app;