const db = require("../config/db");

exports.generateFixtures = async (req, res) => {
  try {
    const tournamentId = req.params.tournamentId;

    // 1. Fetch tournament
    const [tournaments] = await db.query(
      "SELECT * FROM tournaments WHERE id = ?",
      [tournamentId]
    );

    if (!tournaments.length) {
      return res.status(404).json({ message: "Tournament not found" });
    }
    const tournament = tournaments[0];

    // 2. Fetch existing matches to check if we are creating new fixtures or progressing
    const [existingMatches] = await db.query(
      "SELECT * FROM matches WHERE tournament_id = ? ORDER BY id",
      [tournamentId]
    );

    // Case A: No fixtures exist yet. We need to generate the first round.
    if (existingMatches.length === 0) {
      const [teams] = await db.query(
        "SELECT * FROM teams WHERE tournament_id = ?",
        [tournamentId]
      );

      if (teams.length < 2) {
        return res.status(400).json({ message: "Need at least 2 teams to generate fixtures" });
      }

      if (tournament.tournament_type === "KNOCK_OUT") {
        // Generate initial knockout round
        let stage = "FINAL";
        if (teams.length >= 8) {
          stage = "QUARTER_FINAL";
        } else if (teams.length >= 4) {
          stage = "SEMI_FINAL";
        }

        let totalMatches = 0;
        // Pair teams sequentially: 1 vs 2, 3 vs 4, etc.
        for (let i = 0; i < teams.length - 1; i += 2) {
          await db.query(
            `
            INSERT INTO matches (tournament_id, team1_id, team2_id, stage, match_status)
            VALUES (?, ?, ?, ?, 'PENDING')
            `,
            [tournamentId, teams[i].id, teams[i + 1].id, stage]
          );
          totalMatches++;
        }

        return res.json({
          message: `Initial Knockout Fixtures (${stage}) Generated Successfully`,
          totalMatches,
        });
      } else {
        // Group Stage Round-Robin
        const [groups] = await db.query(
          "SELECT * FROM groups WHERE tournament_id = ?",
          [tournamentId]
        );

        if (!groups.length) {
          return res.status(400).json({ message: "No groups found. Please generate groups first." });
        }

        let totalMatches = 0;

        for (const group of groups) {
          const [groupTeams] = await db.query(
            "SELECT * FROM teams WHERE group_id = ?",
            [group.id]
          );

          // Standard round robin: every team plays every other team in the group
          for (let i = 0; i < groupTeams.length; i++) {
            for (let j = i + 1; j < groupTeams.length; j++) {
              await db.query(
                `
                INSERT INTO matches (tournament_id, group_id, team1_id, team2_id, stage, match_status)
                VALUES (?, ?, ?, ?, 'GROUP', 'PENDING')
                `,
                [tournamentId, group.id, groupTeams[i].id, groupTeams[j].id]
              );
              totalMatches++;
            }
          }
        }

        // Initialize points table for each team
        const [allTeams] = await db.query(
          "SELECT * FROM teams WHERE tournament_id = ?",
          [tournamentId]
        );
        for (const team of allTeams) {
          if (team.group_id) {
            const [exists] = await db.query(
              "SELECT * FROM points_table WHERE team_id = ?",
              [team.id]
            );
            if (exists.length === 0) {
              await db.query(
                `
                INSERT INTO points_table (tournament_id, group_id, team_id)
                VALUES (?, ?, ?)
                `,
                [tournamentId, team.group_id, team.id]
              );
            }
          }
        }

        return res.json({
          message: "Group Stage Fixtures Generated Successfully",
          totalMatches,
        });
      }
    }

    // Case B: Fixtures already exist. Check if we can progress to the next round.
    // Find the highest stage currently in matches
    const stagesOrder = ["GROUP", "QUARTER_FINAL", "SEMI_FINAL", "FINAL"];
    let highestStageIdx = -1;
    existingMatches.forEach(m => {
      const idx = stagesOrder.indexOf(m.stage);
      if (idx > highestStageIdx) highestStageIdx = idx;
    });

    const currentStage = stagesOrder[highestStageIdx];

    // Check if all matches in the current stage are completed
    const incompleteMatches = existingMatches.filter(
      m => m.stage === currentStage && m.match_status !== "COMPLETED"
    );

    if (incompleteMatches.length > 0) {
      return res.status(400).json({
        message: `Cannot generate next round. There are still ${incompleteMatches.length} pending matches in the ${currentStage} stage.`,
      });
    }

    // Proceed to generate next stage
    if (currentStage === "FINAL") {
      // Find final winner
      const finalMatch = existingMatches.find(m => m.stage === "FINAL");
      const winnerName = finalMatch.winner_id ? "Winner ID " + finalMatch.winner_id : "No winner";
      return res.status(400).json({
        message: `The tournament has already concluded! Winner: ${winnerName}`,
      });
    }

    let nextStage = "";
    let nextStageTeams = [];

    if (currentStage === "GROUP") {
      // Transition from GROUP STAGE to KNOCKOUT
      nextStage = tournament.qualification_type; // 'QUARTER_FINAL', 'SEMI_FINAL', or 'DIRECT_FINAL' (which is 'FINAL')
      if (nextStage === "DIRECT_FINAL") nextStage = "FINAL";

      // Fetch points standings grouped by group_id
      const [standings] = await db.query(
        `
        SELECT team_id, group_id, wins, points, net_run_rate 
        FROM points_table 
        WHERE tournament_id = ?
        ORDER BY group_id, points DESC, wins DESC, net_run_rate DESC
        `,
        [tournamentId]
      );

      // Group standings by group
      const groupStandings = {};
      standings.forEach(row => {
        if (!groupStandings[row.group_id]) {
          groupStandings[row.group_id] = [];
        }
        groupStandings[row.group_id].push(row.team_id);
      });

      const groupIds = Object.keys(groupStandings);

      if (groupIds.length >= 2) {
        const groupA = groupStandings[groupIds[0]];
        const groupB = groupStandings[groupIds[1]];

        if (nextStage === "FINAL") {
          // Top 1 from Group A vs Top 1 from Group B
          nextStageTeams = [groupA[0], groupB[0]];
        } else if (nextStage === "SEMI_FINAL") {
          // A1 vs B2, B1 vs A2
          if (groupA.length >= 2 && groupB.length >= 2) {
            nextStageTeams = [groupA[0], groupB[1], groupB[0], groupA[1]];
          } else {
            return res.status(400).json({ message: "Not enough teams in groups to form Semi-Finals" });
          }
        } else if (nextStage === "QUARTER_FINAL") {
          // A1 vs B4, A2 vs B3, A3 vs B2, A4 vs B1
          if (groupA.length >= 4 && groupB.length >= 4) {
            nextStageTeams = [
              groupA[0], groupB[3],
              groupA[1], groupB[2],
              groupA[2], groupB[1],
              groupA[3], groupB[0]
            ];
          } else {
            return res.status(400).json({ message: "Not enough teams in groups to form Quarter-Finals" });
          }
        }
      } else {
        // Fallback for 1 group or odd cases
        const allSortedTeams = standings.map(row => row.team_id);
        let count = 2;
        if (nextStage === "SEMI_FINAL") count = 4;
        if (nextStage === "QUARTER_FINAL") count = 8;
        
        nextStageTeams = allSortedTeams.slice(0, count);
        // Pair crossover: 1 vs 4, 2 vs 3, etc.
        const paired = [];
        for (let i = 0; i < nextStageTeams.length / 2; i++) {
          paired.push(nextStageTeams[i]);
          paired.push(nextStageTeams[nextStageTeams.length - 1 - i]);
        }
        nextStageTeams = paired;
      }
    } else if (currentStage === "QUARTER_FINAL") {
      nextStage = "SEMI_FINAL";
      // Fetch winners of Quarter Finals
      const [winners] = await db.query(
        "SELECT winner_id FROM matches WHERE tournament_id = ? AND stage = 'QUARTER_FINAL' ORDER BY id",
        [tournamentId]
      );
      nextStageTeams = winners.map(w => w.winner_id);
    } else if (currentStage === "SEMI_FINAL") {
      nextStage = "FINAL";
      // Fetch winners of Semi Finals
      const [winners] = await db.query(
        "SELECT winner_id FROM matches WHERE tournament_id = ? AND stage = 'SEMI_FINAL' ORDER BY id",
        [tournamentId]
      );
      nextStageTeams = winners.map(w => w.winner_id);
    }

    // Insert next stage fixtures
    let totalMatches = 0;
    for (let i = 0; i < nextStageTeams.length - 1; i += 2) {
      if (nextStageTeams[i] && nextStageTeams[i + 1]) {
        await db.query(
          `
          INSERT INTO matches (tournament_id, team1_id, team2_id, stage, match_status)
          VALUES (?, ?, ?, ?, 'PENDING')
          `,
          [tournamentId, nextStageTeams[i], nextStageTeams[i + 1], nextStage]
        );
        totalMatches++;
      }
    }

    res.json({
      message: `Next stage (${nextStage}) fixtures generated successfully!`,
      totalMatches,
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
};
