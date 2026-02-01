require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");

const { connectDB } = require("./config/db");
const routes = require("./routes");
const { notFound, errorHandler } = require("./middleware/error");
const { ensureAdminBootstrap } = require("./services/adminBootstrap");

const app = express();

app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN?.split(",").map(s => s.trim()) || "*",
  credentials: true
}));
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan("dev"));

app.use("/api", rateLimit({ windowMs: 60_000, limit: 240 }));

app.get("/health", (req, res) => res.json({ ok: true }));

app.use("/api", routes);

app.use(notFound);
app.use(errorHandler);

(async () => {
  await connectDB();
  await ensureAdminBootstrap();
  const port = Number(process.env.PORT || 8080);
  app.listen(port, () => console.log(`✅ http://localhost:${port}`));
})();
