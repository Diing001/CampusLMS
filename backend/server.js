require("dotenv").config();

const app = require("./app");
const connectDB = require("./config/db");
const bootstrapAdmin = require("./utils/bootstrapAdmin");

const port = Number(process.env.PORT) || 5000;

async function startServer() {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET must be set in the backend .env file.");
  }
  await connectDB();
  await bootstrapAdmin();
  app.listen(port, () => console.log(`Campus API listening on port ${port}.`));
}

startServer().catch((error) => {
  console.error("Unable to start the campus API:", error.message);
  process.exitCode = 1;
});