const db = require("../config/db");

exports.createTournament = async (req, res) => {
  try {
    const {
      name,
      total_teams,
      overs_per_match,
      group_count,
      qualification_type,
    } = req.body;

    const actual_tournament_type = "GROUP_STAGE";

    if (group_count > Math.floor(total_teams / 2)) {
      return res.status(400).json({
        message: `Each group must consist of at least 2 teams. For ${total_teams} teams, you can have at most ${Math.floor(total_teams / 2)} groups.`
      });
    }

    const [result] = await db.query(
      `
      INSERT INTO tournaments
      (
        name,
        total_teams,
        overs_per_match,
        group_count,
        qualification_type,
        tournament_type
      )
      VALUES (?, ?, ?, ?, ?, ?)
      `,
      [
        name,
        total_teams,
        overs_per_match,
        group_count,
        qualification_type,
        actual_tournament_type
      ],
    );

    res.status(201).json({
      message: "Tournament Created",
      tournamentId: result.insertId,
    });
  } catch (error) {
    res.status(500).json(error);
  }
};

exports.getTournamentById = async (req, res) => {
  try {
    const { id } = req.params;

    const [tournament] = await db.query(
      `
      SELECT *
      FROM tournaments
      WHERE id = ?
      `,
      [id],
    );

    if (!tournament.length) {
      return res.status(404).json({
        message: "Tournament not found",
      });
    }

    res.json(tournament[0]);
  } catch (error) {
    res.status(500).json(error);
  }
};

exports.getAllTournaments = async (req, res) => {
  try {
    const [rows] = await db.query(
      `
      SELECT t.*,
        (SELECT COUNT(*) 
         FROM matches m 
         WHERE m.tournament_id = t.id 
           AND m.stage = 'FINAL' 
           AND m.match_status = 'COMPLETED') > 0 AS is_completed
      FROM tournaments t
      ORDER BY t.created_at DESC
      `
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json(error);
  }
};