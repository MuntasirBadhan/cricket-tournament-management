require("dotenv").config();

const express = require("express");
const cors = require("cors");

const path = require("path");
const app = express();

app.use(cors());
app.use(express.json());

// Serve frontend files from the frontend directory
app.use(express.static(path.join(__dirname, "../frontend")));

const tournamentRoutes = require("./routes/tourRoutes");
const teamRoutes = require("./routes/teamRoutes");
const playerRoutes = require("./routes/playerRoutes");
const groupRoutes = require("./routes/groupRoutes");
const fixtureRoutes = require("./routes/fixtureRoutes");
const matchRoutes = require("./routes/matchRoutes");
const scoreRoutes = require("./routes/scoreRoutes");

app.use("/api/tournaments", tournamentRoutes);
app.use("/api/teams", teamRoutes);
app.use("/api/players", playerRoutes);
app.use("/api/groups", groupRoutes);
app.use("/api/fixtures", fixtureRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/score", scoreRoutes);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
