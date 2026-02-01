function notFound(req, res, next) {
  res.status(404).json({ error: "Not Found" });
}

function errorHandler(err, req, res, next) {
  console.error(err);
  res.status(err.statusCode || 500).json({ error: err.message || "Server error" });
}

module.exports = { notFound, errorHandler };
