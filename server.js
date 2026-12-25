/**
 * Entry point. Exports the Express app so it can be hosted by Vercel
 * (@vercel/node), Render, or any Node host, and listens when run directly.
 */
require("dotenv").config();

const app = require("./src/app.js");

const PORT = process.env.PORT || 3000;

process.on("unhandledRejection", (err) => {
  console.error("Unhandled Rejection:", err);
});

module.exports = app;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`anime-api server running on port ${PORT}`);
  });
}
