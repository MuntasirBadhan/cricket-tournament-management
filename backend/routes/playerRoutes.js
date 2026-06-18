const express = require("express");
const router = express.Router();
const {
  createPlayer,
  getPlayersByTeam,
  updatePlayer,
  deletePlayer,
} = require("../controllers/playerController");

router.post("/", createPlayer);
router.get("/team/:teamId", getPlayersByTeam);
router.put("/:id", updatePlayer);
router.delete("/:id", deletePlayer);

module.exports = router;
