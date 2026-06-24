const db = require("../config/db");

exports.createPlayer = async (req, res) => {
  try {
    const { team_id, player_name, player_role } = req.body;

    if (!team_id || !player_name) {
      return res.status(400).json({ message: "Team ID and Player Name are required" });
    }

    const [result] = await db.query(
      `
      INSERT INTO players (team_id, player_name, player_role)
      VALUES (?, ?, ?)
      `,
      [team_id, player_name, player_role || 'Batsman']
    );

    res.status(201).json({
      message: "Player added successfully",
      playerId: result.insertId,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getPlayersByTeam = async (req, res) => {
  try {
    const { teamId } = req.params;

    const [players] = await db.query(
      `
      SELECT id, team_id, player_name, player_role
      FROM players
      WHERE team_id = ?
      ORDER BY id
      `,
      [teamId]
    );

    res.json(players);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.updatePlayer = async (req, res) => {
  try {
    const { id } = req.params;
    const { player_name, player_role } = req.body;

    await db.query(
      `
      UPDATE players
      SET player_name = ?, player_role = ?
      WHERE id = ?
      `,
      [player_name, player_role, id]
    );

    res.json({ message: "Player updated successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.deletePlayer = async (req, res) => {
  try {
    const { id } = req.params;

    await db.query(
      `
      DELETE FROM players
      WHERE id = ?
      `,
      [id]
    );

    res.json({ message: "Player deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getTopScorers = async (req, res) => {
  try {
    const tournamentId = req.params.tournamentId;

    const [rows] = await db.query(
      `
      SELECT
        p.id AS player_id,
        p.player_name,
        t.team_name,
        (
          SELECT COUNT(DISTINCT m.id)
          FROM matches m
          WHERE m.tournament_id = ? AND m.match_status = 'COMPLETED' AND (m.team1_id = t.id OR m.team2_id = t.id)
        ) AS matches_played,
        IFNULL(SUM(mb.runs), 0) AS total_runs,
        IFNULL(SUM(mb.balls_faced), 0) AS total_balls,
        CASE
          WHEN IFNULL(SUM(mb.balls_faced), 0) > 0 THEN ROUND((IFNULL(SUM(mb.runs), 0) / IFNULL(SUM(mb.balls_faced), 0)) * 100, 1)
          ELSE 0.0
        END AS strike_rate
      FROM players p
      JOIN teams t ON p.team_id = t.id
      LEFT JOIN match_batsmen mb ON p.id = mb.player_id
      LEFT JOIN matches m ON mb.match_id = m.id AND m.match_status = 'COMPLETED'
      WHERE t.tournament_id = ?
      GROUP BY p.id, p.player_name, t.team_name, t.id
      HAVING total_runs > 0
      ORDER BY total_runs DESC, strike_rate DESC
      LIMIT 10
      `,
      [tournamentId, tournamentId]
    );

    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getTopWicketTakers = async (req, res) => {
  try {
    const tournamentId = req.params.tournamentId;

    const [rows] = await db.query(
      `
      SELECT
        p.id AS player_id,
        p.player_name,
        t.team_name,
        (
          SELECT COUNT(DISTINCT m.id)
          FROM matches m
          WHERE m.tournament_id = ? AND m.match_status = 'COMPLETED' AND (m.team1_id = t.id OR m.team2_id = t.id)
        ) AS matches_played,
        IFNULL(SUM(mbo.wickets), 0) AS total_wickets,
        IFNULL(SUM(mbo.runs_conceded), 0) AS total_runs_conceded,
        IFNULL(SUM(mbo.balls_bowled), 0) AS total_balls_bowled,
        CASE
          WHEN IFNULL(SUM(mbo.balls_bowled), 0) > 0 THEN ROUND((IFNULL(SUM(mbo.runs_conceded), 0) / (IFNULL(SUM(mbo.balls_bowled), 0) / 6)), 2)
          ELSE 0.00
        END AS economy
      FROM players p
      JOIN teams t ON p.team_id = t.id
      LEFT JOIN match_bowlers mbo ON p.id = mbo.player_id
      LEFT JOIN matches m ON mbo.match_id = m.id AND m.match_status = 'COMPLETED'
      WHERE t.tournament_id = ?
      GROUP BY p.id, p.player_name, t.team_name, t.id
      HAVING total_wickets > 0 OR total_balls_bowled > 0
      ORDER BY total_wickets DESC, economy ASC
      LIMIT 10
      `,
      [tournamentId, tournamentId]
    );

    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
