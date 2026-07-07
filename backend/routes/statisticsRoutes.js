const express = require("express");
const router = express.Router();
const {
  getTopScorers,
  getTopWicketTakers,
  getBestStrikeRates,
  getTournamentStats,
  getPlayerStats,
  getHighestScore,
  getBestBowlingFigures,
} = require("../controllers/statisticsController");

// Get top scorers in a tournament
router.get("/top-scorers/:tournamentId", getTopScorers);
router.get("/top-scorers/:tournamentId/:limit", getTopScorers);

// Get top wicket takers in a tournament
router.get("/top-wicket-takers/:tournamentId", getTopWicketTakers);
router.get("/top-wicket-takers/:tournamentId/:limit", getTopWicketTakers);

// Get best strike rates
router.get("/best-strike-rates/:tournamentId", getBestStrikeRates);
router.get("/best-strike-rates/:tournamentId/:limit", getBestStrikeRates);
router.get(
  "/best-strike-rates/:tournamentId/:limit/:minBalls",
  getBestStrikeRates,
);

// Get highest individual score
router.get("/highest-score/:tournamentId", getHighestScore);

// Get best bowling figures
router.get("/best-bowling/:tournamentId", getBestBowlingFigures);

// Get all tournament statistics (top scorers, wicket takers, strike rates)
router.get("/tournament/:tournamentId", getTournamentStats);

// Get player specific statistics
router.get("/player/:playerId/:tournamentId", getPlayerStats);

module.exports = router;
