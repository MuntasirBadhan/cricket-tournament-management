function shuffleArray(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [array[i], array[j]] = [array[j], array[i]];
  }

  return array;
}

const db = require("../config/db");

exports.generateGroups = async (req, res) => {
  try {
    const tournamentId = req.params.tournamentId;

    const [tournament] = await db.query(
      "SELECT * FROM tournaments WHERE id = ?",
      [tournamentId],
    );

    if (!tournament.length) {
      return res.status(404).json({
        message: "Tournament not found",
      });
    }

    const totalGroups = tournament[0].group_count;

    const [teams] = await db.query(
      "SELECT * FROM teams WHERE tournament_id = ?",
      [tournamentId],
    );

    if (!teams.length) {
      return res.status(400).json({
        message: "No teams found",
      });
    }

    const shuffledTeams = shuffleArray([...teams]);

    const groupIds = [];

    for (let i = 0; i < totalGroups; i++) {
      const groupName = `Group ${String.fromCharCode(65 + i)}`;

      const [groupResult] = await db.query(
        `
        INSERT INTO groups
        (tournament_id, group_name)
        VALUES (?, ?)
        `,
        [tournamentId, groupName],
      );

      groupIds.push(groupResult.insertId);
    }

    for (let i = 0; i < shuffledTeams.length; i++) {
      const groupId = groupIds[i % totalGroups];

      await db.query(
        `
        UPDATE teams
        SET group_id = ?
        WHERE id = ?
        `,
        [groupId, shuffledTeams[i].id],
      );

      // Initialize points table entry right after assigning the group
      await db.query(
        `
        INSERT INTO points_table (tournament_id, group_id, team_id)
        VALUES (?, ?, ?)
        ON DUPLICATE KEY UPDATE group_id = VALUES(group_id)
        `,
        [tournamentId, groupId, shuffledTeams[i].id]
      );
    }

    res.json({
      message: "Groups generated successfully",
    });
  } catch (error) {
    res.status(500).json(error);
  }
};

exports.getGroupsByTournament = async (req, res) => {
  try {
    const tournamentId = req.params.tournamentId;

    const [groups] = await db.query(
      `
      SELECT *
      FROM groups
      WHERE tournament_id = ?
      `,
      [tournamentId],
    );

    const result = [];

    for (const group of groups) {
      const [teams] = await db.query(
        `
        SELECT
        id,
        team_name
        FROM teams
        WHERE group_id = ?
        `,
        [group.id],
      );

      result.push({
        group_id: group.id,
        group_name: group.group_name,
        teams,
      });
    }

    res.json(result);
  } catch (error) {
    res.status(500).json(error);
  }
};

exports.getGroupStandings = async (req, res) => {
  try {
    const tournamentId = req.params.tournamentId;

    const [standings] = await db.query(
      `
      SELECT 
        pt.group_id,
        g.group_name,
        pt.team_id,
        t.team_name,
        pt.matches_played,
        pt.wins,
        pt.losses,
        pt.points,
        pt.net_run_rate
      FROM points_table pt
      JOIN teams t ON pt.team_id = t.id
      JOIN groups g ON pt.group_id = g.id
      WHERE pt.tournament_id = ?
      ORDER BY pt.group_id, pt.points DESC, pt.wins DESC, pt.net_run_rate DESC
      `,
      [tournamentId]
    );

    const groupStandings = {};
    standings.forEach(row => {
      if (!groupStandings[row.group_id]) {
        groupStandings[row.group_id] = {
          group_id: row.group_id,
          group_name: row.group_name,
          teams: []
        };
      }
      groupStandings[row.group_id].teams.push({
        team_id: row.team_id,
        team_name: row.team_name,
        matches_played: row.matches_played,
        wins: row.wins,
        losses: row.losses,
        points: row.points,
        net_run_rate: row.net_run_rate
      });
    });

    res.json(Object.values(groupStandings));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};