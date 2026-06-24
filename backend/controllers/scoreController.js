const db = require("../config/db");

// Helper to update Net Run Rate for all teams in the tournament
async function updateNetRunRate(tournamentId, connection = db) {
  const [teams] = await connection.query("SELECT id FROM teams WHERE tournament_id = ?", [tournamentId]);
  const [tournamentRows] = await connection.query("SELECT overs_per_match FROM tournaments WHERE id = ?", [tournamentId]);
  
  if (!tournamentRows.length) return;
  const maxOvers = tournamentRows[0].overs_per_match;
  const maxBalls = maxOvers * 6;

  for (const team of teams) {
    const teamId = team.id;
    const [matches] = await connection.query(
      `
      SELECT m.id, m.team1_id, m.team2_id
      FROM matches m
      WHERE m.tournament_id = ? AND m.stage = 'GROUP' AND m.match_status = 'COMPLETED'
        AND (m.team1_id = ? OR m.team2_id = ?)
      `,
      [tournamentId, teamId, teamId]
    );

    let totalRunsScored = 0;
    let totalBallsFaced = 0;
    let totalRunsConceded = 0;
    let totalBallsBowled = 0;

    for (const m of matches) {
      const [innings] = await connection.query(
        "SELECT batting_team_id, runs, wickets, balls FROM match_scores WHERE match_id = ? ORDER BY innings_no",
        [m.id]
      );

      if (innings.length < 2) continue;

      const inn1 = innings[0];
      const inn2 = innings[1];

      const [p1Rows] = await connection.query("SELECT COUNT(*) as total FROM players WHERE team_id = ?", [inn1.batting_team_id]);
      const [p2Rows] = await connection.query("SELECT COUNT(*) as total FROM players WHERE team_id = ?", [inn2.batting_team_id]);
      
      const totalPlayers1 = p1Rows[0].total || 11;
      const totalPlayers2 = p2Rows[0].total || 11;

      const maxWickets1 = totalPlayers1 > 1 ? totalPlayers1 - 1 : 10;
      const maxWickets2 = totalPlayers2 > 1 ? totalPlayers2 - 1 : 10;

      const inn1AllOut = inn1.wickets >= maxWickets1;
      const inn2AllOut = inn2.wickets >= maxWickets2;

      if (inn1.batting_team_id === teamId) {
        totalRunsScored += inn1.runs;
        totalBallsFaced += inn1AllOut ? maxBalls : inn1.balls;

        totalRunsConceded += inn2.runs;
        totalBallsBowled += inn2AllOut ? maxBalls : inn2.balls;
      } else {
        totalRunsConceded += inn1.runs;
        totalBallsBowled += inn1AllOut ? maxBalls : inn1.balls;

        totalRunsScored += inn2.runs;
        totalBallsFaced += inn2AllOut ? maxBalls : inn2.balls;
      }
    }

    let nrr = 0.0;
    const oversFaced = totalBallsFaced / 6;
    const oversBowled = totalBallsBowled / 6;

    if (oversFaced > 0) {
      nrr += (totalRunsScored / oversFaced);
    }
    if (oversBowled > 0) {
      nrr -= (totalRunsConceded / oversBowled);
    }

    nrr = Math.round(nrr * 1000) / 1000;

    await connection.query(
      "UPDATE points_table SET net_run_rate = ? WHERE tournament_id = ? AND team_id = ?",
      [nrr, tournamentId, teamId]
    );
  }
}

// Helper to complete the match and update points table if it is group stage
async function completeMatch(matchId, winnerId, connection = db) {
  await connection.query(
    `
    UPDATE matches
    SET match_status = 'COMPLETED', winner_id = ?
    WHERE id = ?
    `,
    [winnerId, matchId]
  );
  
  await connection.query(
    `
    UPDATE match_scores
    SET status = 'COMPLETED'
    WHERE match_id = ? AND status = 'LIVE'
    `,
    [matchId]
  );

  const [matchRows] = await connection.query("SELECT * FROM matches WHERE id = ?", [matchId]);
  const match = matchRows[0];

  if (match.stage === "GROUP" && match.group_id) {
    const team1 = match.team1_id;
    const team2 = match.team2_id;

    const isTeam1Winner = winnerId == team1;
    const isTeam2Winner = winnerId == team2;
    const isTie = winnerId == null;

    // Team 1 Points
    await connection.query(
      `
      UPDATE points_table
      SET matches_played = matches_played + 1,
          wins = wins + ?,
          losses = losses + ?,
          points = points + ?
      WHERE tournament_id = ? AND group_id = ? AND team_id = ?
      `,
      [isTeam1Winner ? 1 : 0, isTeam2Winner ? 1 : 0, isTeam1Winner ? 2 : (isTie ? 1 : 0), match.tournament_id, match.group_id, team1]
    );

    // Team 2 Points
    await connection.query(
      `
      UPDATE points_table
      SET matches_played = matches_played + 1,
          wins = wins + ?,
          losses = losses + ?,
          points = points + ?
      WHERE tournament_id = ? AND group_id = ? AND team_id = ?
      `,
      [isTeam2Winner ? 1 : 0, isTeam1Winner ? 1 : 0, isTeam2Winner ? 2 : (isTie ? 1 : 0), match.tournament_id, match.group_id, team2]
    );

    // Update Net Run Rate for all teams in the tournament
    await updateNetRunRate(match.tournament_id, connection);
  }
}

// Helper to transition from 1st to 2nd innings
async function endInningsHelper(matchId, liveInnings, connection = db) {
  await connection.query(
    `
    UPDATE match_scores
    SET status = 'COMPLETED'
    WHERE id = ?
    `,
    [liveInnings.id]
  );

  const [setupRows] = await connection.query(
    "SELECT second_batting_team_id FROM match_setup WHERE match_id = ?",
    [matchId]
  );
  const secondBattingTeamId = setupRows[0].second_batting_team_id;

  await connection.query(
    `
    INSERT INTO match_scores
    (match_id, innings_no, batting_team_id, target, status)
    VALUES (?, 2, ?, ?, 'LIVE')
    `,
    [matchId, secondBattingTeamId, liveInnings.runs + 1]
  );
}

// Helper to check and handle innings/match completion
async function checkInningsStatus(matchId, liveInnings, tournament, connection = db) {
  const [playerRows] = await connection.query(
    "SELECT COUNT(*) as total FROM players WHERE team_id = ?",
    [liveInnings.batting_team_id]
  );
  const totalPlayers = playerRows[0].total || 11;
  const maxWickets = totalPlayers > 1 ? totalPlayers - 1 : 10;

  const allOut = liveInnings.wickets >= maxWickets;
  const oversCompleted = liveInnings.balls >= tournament.overs_per_match * 6;

  if (liveInnings.innings_no === 2 && liveInnings.target !== null) {
    if (liveInnings.runs >= liveInnings.target) {
      await completeMatch(matchId, liveInnings.batting_team_id, connection);
      return { ended: true, status: "MATCH_COMPLETED", winnerId: liveInnings.batting_team_id };
    }
    
    if (allOut || oversCompleted) {
      let winnerId = null;
      const [setupRows] = await connection.query(
        "SELECT first_batting_team_id FROM match_setup WHERE match_id = ?",
        [matchId]
      );
      const firstBattingTeamId = setupRows[0].first_batting_team_id;

      if (liveInnings.runs === liveInnings.target - 1) {
        await completeMatch(matchId, null, connection);
        return { ended: true, status: "MATCH_COMPLETED", winnerId: null };
      } else {
        await completeMatch(matchId, firstBattingTeamId, connection);
        return { ended: true, status: "MATCH_COMPLETED", winnerId: firstBattingTeamId };
      }
    }
  } else {
    if (allOut || oversCompleted) {
      await endInningsHelper(matchId, liveInnings, connection);
      return { ended: true, status: "INNINGS_COMPLETED" };
    }
  }
  
  return { ended: false };
}

exports.startMatch = async (req, res) => {
  try {
    const { match_id, toss_winner_id, toss_decision } = req.body;

    const [matchRows] = await db.query(
      "SELECT * FROM matches WHERE id = ?",
      [match_id]
    );

    if (!matchRows.length) {
      return res.status(404).json({ message: "Match not found" });
    }
    const match = matchRows[0];

    let firstBattingTeam;
    let secondBattingTeam;

    if (toss_decision === "BAT") {
      firstBattingTeam = toss_winner_id;
      secondBattingTeam = toss_winner_id == match.team1_id ? match.team2_id : match.team1_id;
    } else {
      secondBattingTeam = toss_winner_id;
      firstBattingTeam = toss_winner_id == match.team1_id ? match.team2_id : match.team1_id;
    }

    // Insert setup
    await db.query(
      `
      INSERT INTO match_setup
      (match_id, toss_winner_id, toss_decision, first_batting_team_id, second_batting_team_id)
      VALUES (?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        toss_winner_id = VALUES(toss_winner_id),
        toss_decision = VALUES(toss_decision),
        first_batting_team_id = VALUES(first_batting_team_id),
        second_batting_team_id = VALUES(second_batting_team_id)
      `,
      [match_id, toss_winner_id, toss_decision, firstBattingTeam, secondBattingTeam]
    );

    // Update match status to LIVE
    await db.query(
      "UPDATE matches SET match_status = 'LIVE' WHERE id = ?",
      [match_id]
    );

    // Initialize 1st innings score
    await db.query(
      `
      INSERT INTO match_scores
      (match_id, innings_no, batting_team_id, status)
      VALUES (?, 1, ?, 'LIVE')
      ON DUPLICATE KEY UPDATE
        batting_team_id = VALUES(batting_team_id),
        status = 'LIVE',
        runs = 0,
        wickets = 0,
        balls = 0,
        current_over_balls = 0,
        extras = 0,
        striker_id = NULL,
        non_striker_id = NULL,
        current_bowler_id = NULL,
        prev_bowler_id = NULL
      `,
      [match_id, firstBattingTeam]
    );

    // Clear old match stats if restarting
    await db.query("DELETE FROM match_batsmen WHERE match_id = ?", [match_id]);
    await db.query("DELETE FROM match_bowlers WHERE match_id = ?", [match_id]);

    res.json({ message: "Match Started Successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.selectPlayers = async (req, res) => {
  try {
    const { match_id, striker_id, non_striker_id, current_bowler_id } = req.body;

    const [scoreRows] = await db.query(
      "SELECT * FROM match_scores WHERE match_id = ? AND status = 'LIVE'",
      [match_id]
    );

    if (!scoreRows.length) {
      return res.status(404).json({ message: "No live innings found" });
    }
    const score = scoreRows[0];

    const updates = {};
    const params = [];

    if (striker_id !== undefined) {
      updates.striker_id = striker_id;
      if (striker_id) {
        // Initialize striker stats in match_batsmen
        await db.query(
          `
          INSERT INTO match_batsmen (match_id, player_id, innings_no, out_status)
          VALUES (?, ?, ?, 'NOT_OUT')
          ON DUPLICATE KEY UPDATE out_status = 'NOT_OUT'
          `,
          [match_id, striker_id, score.innings_no]
        );
      }
    }

    if (non_striker_id !== undefined) {
      updates.non_striker_id = non_striker_id;
      if (non_striker_id) {
        // Initialize non_striker stats
        await db.query(
          `
          INSERT INTO match_batsmen (match_id, player_id, innings_no, out_status)
          VALUES (?, ?, ?, 'NOT_OUT')
          ON DUPLICATE KEY UPDATE out_status = 'NOT_OUT'
          `,
          [match_id, non_striker_id, score.innings_no]
        );
      }
    }

    if (current_bowler_id !== undefined) {
      updates.current_bowler_id = current_bowler_id;
      if (current_bowler_id) {
        // Initialize bowler stats in match_bowlers
        await db.query(
          `
          INSERT INTO match_bowlers (match_id, player_id, innings_no)
          VALUES (?, ?, ?)
          ON DUPLICATE KEY UPDATE player_id = player_id
          `,
          [match_id, current_bowler_id, score.innings_no]
        );
      }
    }

    const setClauses = Object.keys(updates).map(k => `\`${k}\` = ?`).join(", ");
    if (setClauses) {
      const sql = `UPDATE match_scores SET ${setClauses} WHERE id = ?`;
      const values = [...Object.values(updates), score.id];
      await db.query(sql, values);
    }

    res.json({ message: "Players selected successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getScore = async (req, res) => {
  try {
    const matchId = req.params.matchId;

    // 1. Fetch live score
    const [scoreRows] = await db.query(
      `
      SELECT ms.*, t.team_name AS batting_team_name
      FROM match_scores ms
      JOIN teams t ON ms.batting_team_id = t.id
      WHERE ms.match_id = ? AND ms.status = 'LIVE'
      `,
      [matchId]
    );

    const [matchDetailsRows] = await db.query(
      `
      SELECT m.*, t1.team_name AS team1, t2.team_name AS team2
      FROM matches m
      JOIN teams t1 ON m.team1_id = t1.id
      JOIN teams t2 ON m.team2_id = t2.id
      WHERE m.id = ?
      `,
      [matchId]
    );
    const matchDetails = matchDetailsRows[0];

    // If match is completed, return completed state
    if (!scoreRows.length) {
      if (matchDetails.match_status === "COMPLETED") {
        // Get all statistics
        const [batsmenStats] = await db.query(
          `
          SELECT mb.*, p.player_name, t.team_name
          FROM match_batsmen mb
          JOIN players p ON mb.player_id = p.id
          JOIN teams t ON p.team_id = t.id
          WHERE mb.match_id = ?
          ORDER BY mb.innings_no, mb.runs DESC
          `,
          [matchId]
        );

        const [bowlersStats] = await db.query(
          `
          SELECT mbo.*, p.player_name, t.team_name
          FROM match_bowlers mbo
          JOIN players p ON mbo.player_id = p.id
          JOIN teams t ON p.team_id = t.id
          WHERE mbo.match_id = ?
          ORDER BY mbo.innings_no, mbo.wickets DESC
          `,
          [matchId]
        );

        const [inningsScores] = await db.query(
          `
          SELECT ms.*, t.team_name
          FROM match_scores ms
          JOIN teams t ON ms.batting_team_id = t.id
          WHERE ms.match_id = ?
          ORDER BY ms.innings_no
          `,
          [matchId]
        );

        return res.json({
          match_status: "COMPLETED",
          winner_id: matchDetails.winner_id,
          team1: matchDetails.team1,
          team2: matchDetails.team2,
          innings: inningsScores,
          batsmen: batsmenStats,
          bowlers: bowlersStats,
        });
      }
      return res.status(404).json({ message: "No live innings found" });
    }

    const score = scoreRows[0];

    // Fetch tournament for overs_per_match
    const [tournaments] = await db.query(
      "SELECT * FROM tournaments WHERE id = ?",
      [matchDetails.tournament_id]
    );
    const tournament = tournaments[0];

    // 2. Fetch striker & non-striker details
    let striker = null;
    let nonStriker = null;

    if (score.striker_id) {
      const [rows] = await db.query(
        `
        SELECT mb.*, p.player_name 
        FROM match_batsmen mb 
        JOIN players p ON mb.player_id = p.id 
        WHERE mb.match_id = ? AND mb.player_id = ? AND mb.innings_no = ?
        `,
        [matchId, score.striker_id, score.innings_no]
      );
      if (rows.length) striker = rows[0];
    }

    if (score.non_striker_id) {
      const [rows] = await db.query(
        `
        SELECT mb.*, p.player_name 
        FROM match_batsmen mb 
        JOIN players p ON mb.player_id = p.id 
        WHERE mb.match_id = ? AND mb.player_id = ? AND mb.innings_no = ?
        `,
        [matchId, score.non_striker_id, score.innings_no]
      );
      if (rows.length) nonStriker = rows[0];
    }

    // 3. Fetch bowler details
    let bowler = null;
    if (score.current_bowler_id) {
      const [rows] = await db.query(
        `
        SELECT mbo.*, p.player_name 
        FROM match_bowlers mbo 
        JOIN players p ON mbo.player_id = p.id 
        WHERE mbo.match_id = ? AND mbo.player_id = ? AND mbo.innings_no = ?
        `,
        [matchId, score.current_bowler_id, score.innings_no]
      );
      if (rows.length) bowler = rows[0];
    }

    // Determine batting & bowling team IDs
    const battingTeamId = score.batting_team_id;
    const bowlingTeamId = battingTeamId == matchDetails.team1_id ? matchDetails.team2_id : matchDetails.team1_id;

    // Fetch lists of players
    const [battingPlayers] = await db.query(
      "SELECT id, player_name, player_role FROM players WHERE team_id = ? ORDER BY id",
      [battingTeamId]
    );

    const [bowlingPlayers] = await db.query(
      "SELECT id, player_name, player_role FROM players WHERE team_id = ? ORDER BY id",
      [bowlingTeamId]
    );

    // Identify who hasn't batted yet in this innings
    const [battedAlreadyRows] = await db.query(
      "SELECT player_id FROM match_batsmen WHERE match_id = ? AND innings_no = ? AND out_status IN ('OUT', 'NOT_OUT')",
      [matchId, score.innings_no]
    );
    const battedAlreadyIds = battedAlreadyRows.map(r => r.player_id);
    const yetToBat = battingPlayers.filter(p => !battedAlreadyIds.includes(p.id));

    res.json({
      match_status: "LIVE",
      match_id: score.match_id,
      innings_no: score.innings_no,
      runs: score.runs,
      wickets: score.wickets,
      balls: score.balls,
      current_over_balls: score.current_over_balls,
      extras: score.extras,
      target: score.target,
      batting_team_id: score.batting_team_id,
      batting_team_name: score.batting_team_name,
      overs_per_match: tournament.overs_per_match,
      striker,
      nonStriker,
      bowler,
      yetToBat,
      bowlingPlayers,
      prev_bowler_id: score.prev_bowler_id,
      team1_name: matchDetails.team1,
      team2_name: matchDetails.team2,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.addRun = async (req, res) => {
  try {
    const { match_id, runs } = req.body;

    const [scoreRows] = await db.query(
      "SELECT * FROM match_scores WHERE match_id = ? AND status = 'LIVE'",
      [match_id]
    );

    if (!scoreRows.length) {
      return res.status(404).json({ message: "No live innings found" });
    }
    const score = scoreRows[0];

    if (!score.striker_id || !score.non_striker_id || !score.current_bowler_id) {
      return res.status(400).json({ message: "Striker, Non-Striker, and Bowler must be selected first." });
    }

    const runsVal = parseInt(runs, 10);
    const isOverEnd = (score.current_over_balls + 1) === 6;

    // 1. Update match_scores (runs, balls, over balls)
    let nextStriker = score.striker_id;
    let nextNonStriker = score.non_striker_id;

    // Strike swap on 1 or 3 runs
    if (runsVal === 1 || runsVal === 3) {
      nextStriker = score.non_striker_id;
      nextNonStriker = score.striker_id;
    }

    let nextBowler = score.current_bowler_id;
    let nextPrevBowler = score.prev_bowler_id;
    let nextOverBalls = score.current_over_balls + 1;

    // Swap strike at the end of the over
    if (isOverEnd) {
      nextOverBalls = 0;
      nextPrevBowler = score.current_bowler_id;
      nextBowler = null; // Forces new bowler selection
      
      // Swap striker and non-striker at end of over
      const temp = nextStriker;
      nextStriker = nextNonStriker;
      nextNonStriker = temp;
    }

    await db.query(
      `
      UPDATE match_scores
      SET runs = runs + ?,
          balls = balls + 1,
          current_over_balls = ?,
          striker_id = ?,
          non_striker_id = ?,
          current_bowler_id = ?,
          prev_bowler_id = ?
      WHERE id = ?
      `,
      [runsVal, nextOverBalls, nextStriker, nextNonStriker, nextBowler, nextPrevBowler, score.id]
    );

    // 2. Update striker stats
    const foursInc = runsVal === 4 ? 1 : 0;
    const sixesInc = runsVal === 6 ? 1 : 0;
    await db.query(
      `
      UPDATE match_batsmen
      SET runs = runs + ?,
          balls_faced = balls_faced + 1,
          fours = fours + ?,
          sixes = sixes + ?
      WHERE match_id = ? AND player_id = ? AND innings_no = ?
      `,
      [runsVal, foursInc, sixesInc, match_id, score.striker_id, score.innings_no]
    );

    // 3. Update bowler stats
    await db.query(
      `
      UPDATE match_bowlers
      SET balls_bowled = balls_bowled + 1,
          runs_conceded = runs_conceded + ?
      WHERE match_id = ? AND player_id = ? AND innings_no = ?
      `,
      [runsVal, match_id, score.current_bowler_id, score.innings_no]
    );

    // Get updated live score for completion checks
    const [updatedScoreRows] = await db.query("SELECT * FROM match_scores WHERE id = ?", [score.id]);
    const updatedScore = updatedScoreRows[0];

    const [tournaments] = await db.query(
      "SELECT t.* FROM tournaments t JOIN matches m ON m.tournament_id = t.id WHERE m.id = ?",
      [match_id]
    );
    
    const result = await checkInningsStatus(match_id, updatedScore, tournaments[0]);

    res.json({
      message: "Run Added successfully",
      isOverEnd,
      ...result
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.addExtra = async (req, res) => {
  try {
    const { match_id, extra_type, runs_off_bat } = req.body;

    const [scoreRows] = await db.query(
      "SELECT * FROM match_scores WHERE match_id = ? AND status = 'LIVE'",
      [match_id]
    );

    if (!scoreRows.length) {
      return res.status(404).json({ message: "No live innings found" });
    }
    const score = scoreRows[0];

    if (!score.striker_id || !score.non_striker_id || !score.current_bowler_id) {
      return res.status(400).json({ message: "Striker, Non-Striker, and Bowler must be selected first." });
    }

    const batRuns = parseInt(runs_off_bat || 0, 10);
    let totalRuns = 1; // 1 run for the extra itself

    if (extra_type === "WIDE") {
      // Wide adds 1 extra run to the score and bowler, no valid balls, strike does not rotate
      await db.query(
        `
        UPDATE match_scores
        SET runs = runs + 1,
            extras = extras + 1
        WHERE id = ?
        `,
        [score.id]
      );

      await db.query(
        `
        UPDATE match_bowlers
        SET runs_conceded = runs_conceded + 1
        WHERE match_id = ? AND player_id = ? AND innings_no = ?
        `,
        [match_id, score.current_bowler_id, score.innings_no]
      );
    } else if (extra_type === "NO_BALL") {
      // No ball adds 1 extra run + runs off the bat
      totalRuns = 1 + batRuns;

      let nextStriker = score.striker_id;
      let nextNonStriker = score.non_striker_id;

      if (batRuns === 1 || batRuns === 3) {
        nextStriker = score.non_striker_id;
        nextNonStriker = score.striker_id;
      }

      await db.query(
        `
        UPDATE match_scores
        SET runs = runs + ?,
            extras = extras + 1,
            striker_id = ?,
            non_striker_id = ?
        WHERE id = ?
        `,
        [totalRuns, nextStriker, nextNonStriker, score.id]
      );

      // Batsman gets the runs scored off the bat, faced balls incremented
      const foursInc = batRuns === 4 ? 1 : 0;
      const sixesInc = batRuns === 6 ? 1 : 0;
      await db.query(
        `
        UPDATE match_batsmen
        SET runs = runs + ?,
            balls_faced = balls_faced + 1,
            fours = fours + ?,
            sixes = sixes + ?
        WHERE match_id = ? AND player_id = ? AND innings_no = ?
        `,
        [batRuns, foursInc, sixesInc, match_id, score.striker_id, score.innings_no]
      );

      // Bowler concedes all runs
      await db.query(
        `
        UPDATE match_bowlers
        SET runs_conceded = runs_conceded + ?
        WHERE match_id = ? AND player_id = ? AND innings_no = ?
        `,
        [totalRuns, match_id, score.current_bowler_id, score.innings_no]
      );
    }

    // Check completion status
    const [updatedScoreRows] = await db.query("SELECT * FROM match_scores WHERE id = ?", [score.id]);
    const updatedScore = updatedScoreRows[0];

    const [tournaments] = await db.query(
      "SELECT t.* FROM tournaments t JOIN matches m ON m.tournament_id = t.id WHERE m.id = ?",
      [match_id]
    );
    
    const result = await checkInningsStatus(match_id, updatedScore, tournaments[0]);

    res.json({
      message: `${extra_type} added successfully`,
      ...result
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.addWicket = async (req, res) => {
  try {
    const { match_id } = req.body;

    const [scoreRows] = await db.query(
      "SELECT * FROM match_scores WHERE match_id = ? AND status = 'LIVE'",
      [match_id]
    );

    if (!scoreRows.length) {
      return res.status(404).json({ message: "No live innings found" });
    }
    const score = scoreRows[0];

    if (!score.striker_id || !score.non_striker_id || !score.current_bowler_id) {
      return res.status(400).json({ message: "Striker, Non-Striker, and Bowler must be selected first." });
    }

    const isOverEnd = (score.current_over_balls + 1) === 6;

    // Update dismissed striker
    await db.query(
      `
      UPDATE match_batsmen
      SET balls_faced = balls_faced + 1,
          out_status = 'OUT'
      WHERE match_id = ? AND player_id = ? AND innings_no = ?
      `,
      [match_id, score.striker_id, score.innings_no]
    );

    // Update bowler wickets & balls
    await db.query(
      `
      UPDATE match_bowlers
      SET balls_bowled = balls_bowled + 1,
          wickets = wickets + 1
      WHERE match_id = ? AND player_id = ? AND innings_no = ?
      `,
      [match_id, score.current_bowler_id, score.innings_no]
    );

    let nextStriker = null; // Striker is dismissed
    let nextNonStriker = score.non_striker_id;
    let nextBowler = score.current_bowler_id;
    let nextPrevBowler = score.prev_bowler_id;
    let nextOverBalls = score.current_over_balls + 1;

    if (isOverEnd) {
      nextOverBalls = 0;
      nextPrevBowler = score.current_bowler_id;
      nextBowler = null; // New bowler needed
      
      // Since striker is dismissed and it's the end of the over:
      // The old non-striker swaps to become the striker.
      // The new batsman (incoming) will take the non-striker position.
      nextStriker = score.non_striker_id;
      nextNonStriker = null;
    }

    // Update match_scores
    await db.query(
      `
      UPDATE match_scores
      SET wickets = wickets + 1,
          balls = balls + 1,
          current_over_balls = ?,
          striker_id = ?,
          non_striker_id = ?,
          current_bowler_id = ?,
          prev_bowler_id = ?
      WHERE id = ?
      `,
      [nextOverBalls, nextStriker, nextNonStriker, nextBowler, nextPrevBowler, score.id]
    );

    // Get updated score for completion checks
    const [updatedScoreRows] = await db.query("SELECT * FROM match_scores WHERE id = ?", [score.id]);
    const updatedScore = updatedScoreRows[0];

    const [tournaments] = await db.query(
      "SELECT t.* FROM tournaments t JOIN matches m ON m.tournament_id = t.id WHERE m.id = ?",
      [match_id]
    );
    
    const result = await checkInningsStatus(match_id, updatedScore, tournaments[0]);

    res.json({
      message: "Wicket Added successfully",
      isOverEnd,
      ...result
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.endInnings = async (req, res) => {
  try {
    const { match_id } = req.body;

    const [scoreRows] = await db.query(
      "SELECT * FROM match_scores WHERE match_id = ? AND status = 'LIVE'",
      [match_id]
    );

    if (!scoreRows.length) {
      return res.status(404).json({ message: "No live innings found" });
    }
    const score = scoreRows[0];

    if (score.innings_no === 1) {
      await endInningsHelper(match_id, score);
      return res.json({ message: "Innings 1 manually ended. Innings 2 started." });
    } else {
      let winnerId = null;
      const [setupRows] = await db.query(
        "SELECT * FROM match_setup WHERE match_id = ?",
        [match_id]
      );
      const setup = setupRows[0];

      // Standard winning logic based on runs vs target
      if (score.runs >= score.target) {
        winnerId = setup.second_batting_team_id;
      } else if (score.runs === score.target - 1) {
        winnerId = null; // Tie
      } else {
        winnerId = setup.first_batting_team_id;
      }

      await completeMatch(match_id, winnerId);
      return res.json({ message: "Match completed", winnerId });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
