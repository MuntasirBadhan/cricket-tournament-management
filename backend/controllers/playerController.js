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
