const express = require("express");

const router = express.Router();

const {
  createTeam,
  getTeamsByTournament,
} = require("../controllers/teamController");

router.post("/", createTeam);
router.get("/:tournamentId", getTeamsByTournament);

module.exports = router;