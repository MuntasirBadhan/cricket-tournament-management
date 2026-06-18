const express = require("express");

const router = express.Router();

const {
  getFixtures,
  getMatchDetails,
} = require("../controllers/matchController");
const { startMatch } = require("../controllers/scoreController");

router.get("/details/:matchId", getMatchDetails);
router.get("/:tournamentId", getFixtures);
router.post("/start", startMatch);

module.exports = router;
