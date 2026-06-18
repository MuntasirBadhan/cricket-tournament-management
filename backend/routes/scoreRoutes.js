const express = require("express");
const router = express.Router();
const {
  getScore,
  selectPlayers,
  addRun,
  addExtra,
  addWicket,
  endInnings,
} = require("../controllers/scoreController");

router.get("/:matchId", getScore);
router.post("/select-players", selectPlayers);
router.post("/add-run", addRun);
router.post("/add-extra", addExtra);
router.post("/add-wicket", addWicket);
router.post("/end-innings", endInnings);

module.exports = router;
