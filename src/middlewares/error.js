/**
 * Global error handler. Mount last, after all routes.
 * Keeps the API's response contract: { success: false, message }.
 */
const errorHandler = (err, req, res, next) => {
  const statusCode =
    err.status || err.statusCode || (res.statusCode !== 200 ? res.statusCode : 500);

  if (statusCode >= 500) {
    console.error(`[error] ${req.method} ${req.originalUrl}:`, err.message);
  }

  res.status(statusCode).json({
    success: false,
    message: err.message || "Internal Server Error",
  });
};

module.exports = errorHandler;
