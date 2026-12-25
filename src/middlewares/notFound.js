/**
 * 404 handler for unmatched routes. Mount after all routes, before the
 * error handler.
 */
const notFound = (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

module.exports = notFound;
