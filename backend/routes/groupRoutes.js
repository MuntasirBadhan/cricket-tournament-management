const express = require("express");

const router = express.Router();

const {
  generateGroups,
  getGroupsByTournament,
  getGroupStandings,
} = require("../controllers/groupController");

router.post("/generate/:tournamentId", generateGroups);


router.get("/standings/:tournamentId", getGroupStandings);
router.get("/:tournamentId", getGroupsByTournament);

module.exports = router;
