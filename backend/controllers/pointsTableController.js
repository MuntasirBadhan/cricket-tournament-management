const db = require("../config/db");

// Get points table for a specific group
exports.getGroupPointsTable = async (req, res) => {
  try {
    const { tournamentId, groupId } = req.params;

    const [pointsTable] = await db.query(
      `
      SELECT 
        pt.id,
        pt.tournament_id,
        pt.group_id,
        pt.team_id,
        t.team_name,
        pt.matches_played,
        pt.wins,
        pt.losses,
        pt.points,
        CASE 
          WHEN pt.matches_played > 0 
          THEN ROUND(((pt.wins * 2 + (pt.matches_played - pt.wins - pt.losses)) * 100.0) / (pt.matches_played * 2), 2)
          ELSE 0 
        END as win_percentage,
        pt.updated_at
      FROM points_table pt
      JOIN teams t ON pt.team_id = t.id
      WHERE pt.tournament_id = ? AND pt.group_id = ?
      ORDER BY pt.points DESC, pt.wins DESC
      `,
      [tournamentId, groupId],
    );

    res.json(pointsTable);
  } catch (error) {
    console.error("Error fetching points table:", error);
    res.status(500).json({ error: error.message });
  }
};

// Get all groups standings for a tournament
exports.getTournamentStandings = async (req, res) => {
  try {
    const { tournamentId } = req.params;

    const [groups] = await db.query(
      "SELECT id, group_name FROM groups WHERE tournament_id = ?",
      [tournamentId],
    );

    const standings = {};

    for (const group of groups) {
      const [pointsTable] = await db.query(
        `
        SELECT 
          pt.id,
          pt.tournament_id,
          pt.group_id,
          pt.team_id,
          t.team_name,
          pt.matches_played,
          pt.wins,
          pt.losses,
          pt.points,
          CASE 
            WHEN pt.matches_played > 0 
            THEN ROUND(((pt.wins * 2 + (pt.matches_played - pt.wins - pt.losses)) * 100.0) / (pt.matches_played * 2), 2)
            ELSE 0 
          END as win_percentage,
          pt.updated_at
        FROM points_table pt
        JOIN teams t ON pt.team_id = t.id
        WHERE pt.tournament_id = ? AND pt.group_id = ?
        ORDER BY pt.points DESC, pt.wins DESC
        `,
        [tournamentId, group.id],
      );

      standings[group.group_name] = pointsTable;
    }

    res.json(standings);
  } catch (error) {
    console.error("Error fetching tournament standings:", error);
    res.status(500).json({ error: error.message });
  }
};

// Get qualified teams for knockouts
exports.getQualifiedTeams = async (req, res) => {
  try {
    const { tournamentId } = req.params;

    const [groups] = await db.query(
      "SELECT id, group_name FROM groups WHERE tournament_id = ? ORDER BY group_name",
      [tournamentId],
    );

    const qualifiedTeams = {};

    for (const group of groups) {
      const [topTeams] = await db.query(
        `
        SELECT 
          pt.team_id,
          t.team_name,
          pt.points,
          pt.wins,
          pt.matches_played,
          ROW_NUMBER() OVER (PARTITION BY pt.group_id ORDER BY pt.points DESC, pt.wins DESC) as rank
        FROM points_table pt
        JOIN teams t ON pt.team_id = t.id
        WHERE pt.tournament_id = ? AND pt.group_id = ?
        ORDER BY pt.points DESC, pt.wins DESC
        LIMIT 2
        `,
        [tournamentId, group.id],
      );

      qualifiedTeams[group.group_name] = topTeams;
    }

    res.json(qualifiedTeams);
  } catch (error) {
    console.error("Error fetching qualified teams:", error);
    res.status(500).json({ error: error.message });
  }
};

// Check if all group stage matches are completed
exports.checkGroupStageCompletion = async (req, res) => {
  try {
    const { tournamentId } = req.params;

    // Get total group stage matches and completed group stage matches
    const [matchStats] = await db.query(
      `
      SELECT 
        COUNT(*) as total_group_matches,
        SUM(CASE WHEN match_status = 'COMPLETED' THEN 1 ELSE 0 END) as completed_group_matches
      FROM matches
      WHERE tournament_id = ? AND stage = 'GROUP'
      `,
      [tournamentId],
    );

    const stats = matchStats[0];
    const allCompleted =
      stats.total_group_matches > 0 &&
      stats.total_group_matches === stats.completed_group_matches;

    res.json({
      total_group_matches: stats.total_group_matches,
      completed_group_matches: stats.completed_group_matches || 0,
      all_completed: allCompleted,
    });
  } catch (error) {
    console.error("Error checking group stage completion:", error);
    res.status(500).json({ error: error.message });
  }
};
