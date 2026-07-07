const db = require("../config/db");

// Get top scorers in a tournament
exports.getTopScorers = async (req, res) => {
  try {
    const { tournamentId, limit = 10 } = req.params;

    const [topScorers] = await db.query(
      `
      SELECT 
        mb.player_id,
        p.player_name,
        t.team_name,
        COUNT(DISTINCT mb.match_id) as matches,
        SUM(mb.runs) as total_runs,
        MAX(mb.runs) as highest_score,
        ROUND(AVG(CASE WHEN mb.balls_faced > 0 THEN (mb.runs * 100.0) / mb.balls_faced ELSE 0 END), 2) as avg_strike_rate,
        SUM(mb.balls_faced) as total_balls,
        SUM(mb.fours) as fours,
        SUM(mb.sixes) as sixes,
        ROUND((SUM(mb.runs) * 100.0) / NULLIF(SUM(mb.balls_faced), 0), 2) as overall_strike_rate
      FROM match_batsmen mb
      JOIN players p ON mb.player_id = p.id
      JOIN teams t ON p.team_id = t.id
      JOIN matches m ON mb.match_id = m.id
      WHERE m.tournament_id = ? AND m.match_status = 'COMPLETED'
      GROUP BY mb.player_id, p.player_name, t.team_name
      ORDER BY total_runs DESC, matches DESC
      LIMIT ?
      `,
      [tournamentId, parseInt(limit)],
    );

    res.json(topScorers);
  } catch (error) {
    console.error("Error fetching top scorers:", error);
    res.status(500).json({ error: error.message });
  }
};

// Get top wicket takers in a tournament
exports.getTopWicketTakers = async (req, res) => {
  try {
    const { tournamentId, limit = 10 } = req.params;

    const [topWicketTakers] = await db.query(
      `
      SELECT 
        mbo.player_id,
        p.player_name,
        t.team_name,
        COUNT(DISTINCT mbo.match_id) as matches,
        SUM(mbo.wickets) as total_wickets,
        SUM(mbo.runs_conceded) as runs_conceded,
        SUM(mbo.balls_bowled) as total_balls_bowled,
        ROUND((SUM(mbo.runs_conceded) * 100.0) / NULLIF(SUM(mbo.balls_bowled), 0), 2) as economy_rate,
        ROUND(SUM(mbo.balls_bowled) / NULLIF(SUM(mbo.wickets), 1), 2) as balls_per_wicket,
        ROUND(SUM(mbo.runs_conceded) / NULLIF(SUM(mbo.wickets), 1), 2) as average_runs_per_wicket
      FROM match_bowlers mbo
      JOIN players p ON mbo.player_id = p.id
      JOIN teams t ON p.team_id = t.id
      JOIN matches m ON mbo.match_id = m.id
      WHERE m.tournament_id = ? AND m.match_status = 'COMPLETED'
      GROUP BY mbo.player_id, p.player_name, t.team_name
      ORDER BY total_wickets DESC, economy_rate ASC, matches DESC
      LIMIT ?
      `,
      [tournamentId, parseInt(limit)],
    );

    res.json(topWicketTakers);
  } catch (error) {
    console.error("Error fetching top wicket takers:", error);
    res.status(500).json({ error: error.message });
  }
};

// Get best strike rates
exports.getBestStrikeRates = async (req, res) => {
  try {
    const { tournamentId, limit = 10, minBalls = 20 } = req.params;

    const [bestStrikeRates] = await db.query(
      `
      SELECT 
        mb.player_id,
        p.player_name,
        t.team_name,
        COUNT(DISTINCT mb.match_id) as matches,
        SUM(mb.runs) as total_runs,
        SUM(mb.balls_faced) as total_balls_faced,
        ROUND((SUM(mb.runs) * 100.0) / NULLIF(SUM(mb.balls_faced), 0), 2) as strike_rate,
        SUM(mb.fours) as fours,
        SUM(mb.sixes) as sixes,
        MAX(mb.runs) as highest_score
      FROM match_batsmen mb
      JOIN players p ON mb.player_id = p.id
      JOIN teams t ON p.team_id = t.id
      JOIN matches m ON mb.match_id = m.id
      WHERE m.tournament_id = ? AND m.match_status = 'COMPLETED'
      GROUP BY mb.player_id, p.player_name, t.team_name
      HAVING total_balls_faced >= ?
      ORDER BY strike_rate DESC, total_runs DESC
      LIMIT ?
      `,
      [tournamentId, parseInt(minBalls), parseInt(limit)],
    );

    res.json(bestStrikeRates);
  } catch (error) {
    console.error("Error fetching best strike rates:", error);
    res.status(500).json({ error: error.message });
  }
};

// Get all player statistics for a tournament
exports.getTournamentStats = async (req, res) => {
  try {
    const { tournamentId } = req.params;

    // Get top scorers
    const [topScorers] = await db.query(
      `
      SELECT 
        mb.player_id,
        p.player_name,
        t.team_name,
        'BATTER' as category,
        SUM(mb.runs) as stat_value
      FROM match_batsmen mb
      JOIN players p ON mb.player_id = p.id
      JOIN teams t ON p.team_id = t.id
      JOIN matches m ON mb.match_id = m.id
      WHERE m.tournament_id = ? AND m.match_status = 'COMPLETED'
      GROUP BY mb.player_id
      ORDER BY stat_value DESC
      LIMIT 5
      `,
      [tournamentId],
    );

    // Get top wicket takers
    const [topWicketTakers] = await db.query(
      `
      SELECT 
        mbo.player_id,
        p.player_name,
        t.team_name,
        'BOWLER' as category,
        SUM(mbo.wickets) as stat_value
      FROM match_bowlers mbo
      JOIN players p ON mbo.player_id = p.id
      JOIN teams t ON p.team_id = t.id
      JOIN matches m ON mbo.match_id = m.id
      WHERE m.tournament_id = ? AND m.match_status = 'COMPLETED'
      GROUP BY mbo.player_id
      ORDER BY stat_value DESC
      LIMIT 5
      `,
      [tournamentId],
    );

    // Get best strike rates
    const [bestStrikeRates] = await db.query(
      `
      SELECT 
        mb.player_id,
        p.player_name,
        t.team_name,
        'STRIKE_RATE' as category,
        ROUND((SUM(mb.runs) * 100.0) / NULLIF(SUM(mb.balls_faced), 0), 2) as stat_value
      FROM match_batsmen mb
      JOIN players p ON mb.player_id = p.id
      JOIN teams t ON p.team_id = t.id
      JOIN matches m ON mb.match_id = m.id
      WHERE m.tournament_id = ? AND m.match_status = 'COMPLETED'
      GROUP BY mb.player_id
      HAVING SUM(mb.balls_faced) >= 20
      ORDER BY stat_value DESC
      LIMIT 5
      `,
      [tournamentId],
    );

    res.json({
      topScorers,
      topWicketTakers,
      bestStrikeRates,
    });
  } catch (error) {
    console.error("Error fetching tournament stats:", error);
    res.status(500).json({ error: error.message });
  }
};

// Get player specific statistics
exports.getPlayerStats = async (req, res) => {
  try {
    const { playerId, tournamentId } = req.params;

    const [playerInfo] = await db.query("SELECT * FROM players WHERE id = ?", [
      playerId,
    ]);

    if (!playerInfo.length) {
      return res.status(404).json({ error: "Player not found" });
    }

    // Batting stats
    const [battingStats] = await db.query(
      `
      SELECT 
        COUNT(DISTINCT match_id) as matches_batted,
        SUM(runs) as total_runs,
        MAX(runs) as highest_score,
        SUM(balls_faced) as total_balls,
        ROUND((SUM(runs) * 100.0) / NULLIF(SUM(balls_faced), 0), 2) as strike_rate,
        SUM(fours) as fours,
        SUM(sixes) as sixes,
        COUNT(CASE WHEN out_status = 'NOT_OUT' THEN 1 END) as not_outs,
        COUNT(CASE WHEN out_status = 'OUT' THEN 1 END) as outs
      FROM match_batsmen
      WHERE player_id = ? AND match_id IN (
        SELECT id FROM matches WHERE tournament_id = ? AND match_status = 'COMPLETED'
      )
      `,
      [playerId, tournamentId],
    );

    // Bowling stats
    const [bowlingStats] = await db.query(
      `
      SELECT 
        COUNT(DISTINCT match_id) as matches_bowled,
        SUM(wickets) as total_wickets,
        SUM(runs_conceded) as runs_conceded,
        SUM(balls_bowled) as total_balls_bowled,
        ROUND((SUM(runs_conceded) * 100.0) / NULLIF(SUM(balls_bowled), 0), 2) as economy_rate,
        ROUND(SUM(balls_bowled) / NULLIF(SUM(wickets), 1), 2) as balls_per_wicket
      FROM match_bowlers
      WHERE player_id = ? AND match_id IN (
        SELECT id FROM matches WHERE tournament_id = ? AND match_status = 'COMPLETED'
      )
      `,
      [playerId, tournamentId],
    );

    res.json({
      playerInfo: playerInfo[0],
      battingStats: battingStats[0],
      bowlingStats: bowlingStats[0],
    });
  } catch (error) {
    console.error("Error fetching player stats:", error);
    res.status(500).json({ error: error.message });
  }
};

// Get highest individual score in tournament
exports.getHighestScore = async (req, res) => {
  try {
    const { tournamentId } = req.params;

    const [highestScores] = await db.query(
      `
      SELECT 
        mb.player_id,
        p.player_name,
        t.team_name,
        mb.match_id,
        m.team1,
        m.team2,
        mb.runs as highest_score,
        mb.balls_faced,
        mb.fours,
        mb.sixes,
        ROUND((mb.runs * 100.0) / NULLIF(mb.balls_faced, 0), 2) as strike_rate,
        DATE(m.created_at) as match_date
      FROM match_batsmen mb
      JOIN players p ON mb.player_id = p.id
      JOIN teams t ON p.team_id = t.id
      JOIN matches m ON mb.match_id = m.id
      WHERE m.tournament_id = ? AND m.match_status = 'COMPLETED'
      ORDER BY mb.runs DESC
      LIMIT 10
      `,
      [tournamentId],
    );

    res.json(highestScores);
  } catch (error) {
    console.error("Error fetching highest scores:", error);
    res.status(500).json({ error: error.message });
  }
};

// Get best bowling figures in tournament
exports.getBestBowlingFigures = async (req, res) => {
  try {
    const { tournamentId } = req.params;

    const [bestFigures] = await db.query(
      `
      SELECT 
        mbo.player_id,
        p.player_name,
        t.team_name,
        mbo.match_id,
        m.team1,
        m.team2,
        mbo.wickets,
        mbo.runs_conceded,
        mbo.balls_bowled,
        ROUND((mbo.runs_conceded * 6.0) / NULLIF(mbo.balls_bowled, 0), 2) as economy_rate,
        CONCAT(mbo.wickets, '/', mbo.runs_conceded) as bowling_figures,
        DATE(m.created_at) as match_date
      FROM match_bowlers mbo
      JOIN players p ON mbo.player_id = p.id
      JOIN teams t ON p.team_id = t.id
      JOIN matches m ON mbo.match_id = m.id
      WHERE m.tournament_id = ? AND m.match_status = 'COMPLETED'
      ORDER BY mbo.wickets DESC, mbo.runs_conceded ASC
      LIMIT 10
      `,
      [tournamentId],
    );

    res.json(bestFigures);
  } catch (error) {
    console.error("Error fetching best bowling figures:", error);
    res.status(500).json({ error: error.message });
  }
};
