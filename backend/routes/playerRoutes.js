const express = require("express");
const router = express.Router();
const {
  createPlayer,
  getPlayersByTeam,
  updatePlayer,
  deletePlayer,
  getTopScorers,
  getTopWicketTakers,
} = require("../controllers/playerController");

router.post("/", createPlayer);
router.get("/team/:teamId", getPlayersByTeam);
router.get("/stats/top-scorers/:tournamentId", getTopScorers);
router.get("/stats/top-bowlers/:tournamentId", getTopWicketTakers);
router.put("/:id", updatePlayer);
router.delete("/:id", deletePlayer);

module.exports = router;
