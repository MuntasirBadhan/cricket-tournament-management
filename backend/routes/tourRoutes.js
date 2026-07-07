const express = require("express");

const router = express.Router();

const {
  createTournament,
  getTournamentById,
  getAllTournaments,
} = require("../controllers/tourController");

router.post("/", createTournament);
router.get("/", getAllTournaments);
router.get("/:id", getTournamentById);

module.exports = router;