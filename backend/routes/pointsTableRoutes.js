const express = require("express");
const router = express.Router();
const {
  getGroupPointsTable,
  getTournamentStandings,
  getQualifiedTeams,
  checkGroupStageCompletion,
} = require("../controllers/pointsTableController");

// Get points table for a specific group
router.get("/group/:tournamentId/:groupId", getGroupPointsTable);

// Get all tournament standings (all groups)
router.get("/standings/:tournamentId", getTournamentStandings);

// Get top qualified teams from each group
router.get("/qualified/:tournamentId", getQualifiedTeams);

// Check if all group stage matches are completed
router.get("/completion-status/:tournamentId", checkGroupStageCompletion);

module.exports = router;
