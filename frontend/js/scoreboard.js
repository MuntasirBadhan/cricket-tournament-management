const params = new URLSearchParams(window.location.search);
const matchId = params.get("matchId");

if (!matchId) {
  window.location.href = "/pages/dashboard.html";
}

let liveState = null;

async function loadScore() {
  try {
    const response = await fetch(`/api/score/${matchId}`);
    if (!response.ok) {
      alert("Error loading scoreboard details.");
      window.location.href = "/pages/dashboard.html";
      return;
    }
    
    const data = await response.json();
    liveState = data;

    if (data.match_status === "COMPLETED") {
      renderCompletedSummary(data);
    } else {
      renderLiveScoring(data);
    }
  } catch (err) {
    console.error(err);
  }
}

function renderLiveScoring(data) {
  document.getElementById("liveScoringSection").style.display = "block";
  document.getElementById("completedSummarySection").style.display = "none";

  // Match Header
  document.getElementById("matchHeader").innerHTML = `
    <span class="live-indicator"><span class="live-dot"></span>Live Match</span>
    <span style="margin-left:15px; font-weight:600; font-size:1.1rem; color:var(--text-secondary);">
      ${data.team1_name} vs ${data.team2_name} (Innings ${data.innings_no})
    </span>
  `;

  // Scoreboard
  document.getElementById("battingTeamName").innerText = data.batting_team_name;
  document.getElementById("runsDisplay").innerText = data.runs;
  document.getElementById("wicketsDisplay").innerText = data.wickets;
  
  const oversStr = Math.floor(data.balls / 6) + "." + (data.balls % 6);
  document.getElementById("oversDisplay").innerText = `${oversStr} / ${data.overs_per_match}`;
  document.getElementById("extrasDisplay").innerText = data.extras;

  // Target and runs needed
  const targetAlert = document.getElementById("targetContainer");
  if (data.target) {
    const runsNeeded = data.target - data.runs;
    const totalBalls = data.overs_per_match * 6;
    const ballsRemaining = Math.max(0, totalBalls - data.balls);
    
    targetAlert.style.display = "block";
    targetAlert.innerHTML = `
      Target: <strong>${data.target}</strong> &nbsp;|&nbsp; 
      Need <strong>${runsNeeded}</strong> runs from <strong>${ballsRemaining}</strong> balls
    `;
  } else {
    targetAlert.style.display = "none";
  }

  // Check if player selection is needed
  const strikerNeed = !data.striker;
  const nonStrikerNeed = !data.nonStriker;
  const bowlerNeed = !data.bowler;

  if (strikerNeed || nonStrikerNeed || bowlerNeed) {
    // Show selection panel, hide action controls
    document.getElementById("selectionPanel").style.display = "block";
    document.getElementById("scorerActionsPanel").style.display = "none";
    document.getElementById("activePlayersSection").style.display = "none";

    // Striker select
    const strikerBox = document.getElementById("strikerSelectBox");
    const strikerSel = document.getElementById("strikerSelect");
    if (strikerNeed) {
      strikerBox.style.display = "block";
      populateBatsmanDropdown(strikerSel, data.yetToBat, null);
    } else {
      strikerBox.style.display = "none";
    }

    // Non-striker select
    const nonStrikerBox = document.getElementById("nonStrikerSelectBox");
    const nonStrikerSel = document.getElementById("nonStrikerSelect");
    if (nonStrikerNeed) {
      nonStrikerBox.style.display = "block";
      // Exclude striker if we're picking both or if striker is already set on the match
      const excludeId = strikerNeed ? (strikerSel.value ? parseInt(strikerSel.value, 10) : null) : data.striker.player_id;
      populateBatsmanDropdown(nonStrikerSel, data.yetToBat, excludeId);
      
      // Update non-striker dropdown when striker changes
      if (strikerNeed) {
        strikerSel.onchange = () => {
          populateBatsmanDropdown(nonStrikerSel, data.yetToBat, parseInt(strikerSel.value, 10));
        };
      }
    } else {
      nonStrikerBox.style.display = "none";
    }

    // Bowler select
    const bowlerBox = document.getElementById("bowlerSelectBox");
    const bowlerSel = document.getElementById("bowlerSelect");
    if (bowlerNeed) {
      bowlerBox.style.display = "block";
      populateBowlerDropdown(bowlerSel, data.bowlingPlayers, data.prev_bowler_id);
    } else {
      bowlerBox.style.display = "none";
    }
  } else {
    // Show live scoring board and hide selections
    document.getElementById("selectionPanel").style.display = "none";
    document.getElementById("scorerActionsPanel").style.display = "block";
    document.getElementById("activePlayersSection").style.display = "grid";

    // Batsmen live table
    const batsmenBody = document.getElementById("batsmenLiveBody");
    const b1 = data.striker;
    const b2 = data.nonStriker;

    const sr1 = b1.balls_faced > 0 ? ((b1.runs / b1.balls_faced) * 100).toFixed(1) : "0.0";
    const sr2 = b2.balls_faced > 0 ? ((b2.runs / b2.balls_faced) * 100).toFixed(1) : "0.0";

    batsmenBody.innerHTML = `
      <tr>
        <td class="batsman-name-col on-strike">${b1.player_name}</td>
        <td style="text-align:center;">${b1.runs}</td>
        <td style="text-align:center;">${b1.balls_faced}</td>
        <td style="text-align:center;">${b1.fours}</td>
        <td style="text-align:center;">${b1.sixes}</td>
        <td style="text-align:center; color: var(--text-secondary);">${sr1}</td>
      </tr>
      <tr>
        <td class="batsman-name-col">${b2.player_name}</td>
        <td style="text-align:center;">${b2.runs}</td>
        <td style="text-align:center;">${b2.balls_faced}</td>
        <td style="text-align:center;">${b2.fours}</td>
        <td style="text-align:center;">${b2.sixes}</td>
        <td style="text-align:center; color: var(--text-secondary);">${sr2}</td>
      </tr>
    `;

    // Bowler live section
    const bowl = data.bowler;
    const bowlOvers = Math.floor(bowl.balls_bowled / 6) + "." + (bowl.balls_bowled % 6);
    document.getElementById("bowlerName").innerText = bowl.player_name;
    document.getElementById("bowlerStats").innerHTML = `
      ${bowl.wickets} - ${bowl.runs_conceded} 
      <span style="font-size: 0.9rem; color: var(--text-secondary); font-weight: normal;">(${bowlOvers} ov)</span>
    `;
  }
}

function populateBatsmanDropdown(selectEl, players, excludeId) {
  let html = "";
  let count = 0;
  players.forEach(p => {
    if (p.id !== excludeId) {
      const roleStr = p.player_role ? ` (${p.player_role})` : "";
      html += `<option value="${p.id}">${p.player_name}${roleStr}</option>`;
      count++;
    }
  });
  if (count === 0) {
    html = `<option value="">No players remaining</option>`;
  }
  selectEl.innerHTML = html;
}

function populateBowlerDropdown(selectEl, players, prevBowlerId) {
  let html = "";
  let count = 0;
  players.forEach(p => {
    if (p.id !== prevBowlerId) {
      const roleStr = p.player_role ? ` (${p.player_role})` : "";
      html += `<option value="${p.id}">${p.player_name}${roleStr}</option>`;
      count++;
    }
  });
  // If no other bowler is available (e.g. squad has only 1 bowler), allow prevBowler as fallback
  if (count === 0 && prevBowlerId) {
    players.forEach(p => {
      const roleStr = p.player_role ? ` (${p.player_role})` : "";
      html += `<option value="${p.id}">${p.player_name}${roleStr}</option>`;
    });
  }
  selectEl.innerHTML = html;
}

async function submitPlayerSelection() {
  const body = { match_id: matchId };

  if (document.getElementById("strikerSelectBox").style.display !== "none") {
    const val = document.getElementById("strikerSelect").value;
    if (!val || val === "") { alert("Select a striker"); return; }
    body.striker_id = parseInt(val, 10);
  }

  if (document.getElementById("nonStrikerSelectBox").style.display !== "none") {
    const val = document.getElementById("nonStrikerSelect").value;
    if (!val || val === "") { alert("Select a non-striker"); return; }
    body.non_striker_id = parseInt(val, 10);
  }

  // Validate that striker and non-striker are different players
  if (body.striker_id && body.non_striker_id && body.striker_id === body.non_striker_id) {
    alert("Striker and Non-Striker cannot be the same player!");
    return;
  }

  if (document.getElementById("bowlerSelectBox").style.display !== "none") {
    const val = document.getElementById("bowlerSelect").value;
    if (!val || val === "") { alert("Select a bowler"); return; }
    body.current_bowler_id = parseInt(val, 10);
  }

  try {
    const response = await fetch("/api/score/select-players", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (response.ok) {
      await loadScore();
    } else {
      alert("Failed to confirm selections");
    }
  } catch (err) {
    console.error(err);
  }
}

async function recordRuns(runs) {
  try {
    const response = await fetch("/api/score/add-run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ match_id: matchId, runs }),
    });

    const data = await response.json();
    if (response.ok) {
      if (data.ended) {
        alert(data.message || "Innings/Match completed!");
      }
      await loadScore();
    } else {
      alert(data.message || "Failed to add runs");
    }
  } catch (err) {
    console.error(err);
  }
}

async function recordWicket() {
  try {
    const response = await fetch("/api/score/add-wicket", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ match_id: matchId }),
    });

    const data = await response.json();
    if (response.ok) {
      if (data.ended) {
        alert(data.message || "Innings/Match completed!");
      }
      await loadScore();
    } else {
      alert(data.message || "Failed to add wicket");
    }
  } catch (err) {
    console.error(err);
  }
}

async function recordWide() {
  try {
    const response = await fetch("/api/score/add-extra", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ match_id: matchId, extra_type: "WIDE" }),
    });

    const data = await response.json();
    if (response.ok) {
      if (data.ended) {
        alert(data.message || "Innings/Match completed!");
      }
      await loadScore();
    } else {
      alert(data.message || "Failed to record wide");
    }
  } catch (err) {
    console.error(err);
  }
}

function openNoBallPopup() {
  document.getElementById("noBallPopup").style.display = "block";
}

function closeNoBallPopup() {
  document.getElementById("noBallPopup").style.display = "none";
}

async function submitNoBall(runsOffBat) {
  closeNoBallPopup();
  try {
    const response = await fetch("/api/score/add-extra", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        match_id: matchId,
        extra_type: "NO_BALL",
        runs_off_bat: runsOffBat
      }),
    });

    const data = await response.json();
    if (response.ok) {
      if (data.ended) {
        alert(data.message || "Innings/Match completed!");
      }
      await loadScore();
    } else {
      alert(data.message || "Failed to record no-ball");
    }
  } catch (err) {
    console.error(err);
  }
}

async function triggerEndInnings() {
  if (!confirm("Are you sure you want to end this innings early?")) return;

  try {
    const response = await fetch("/api/score/end-innings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ match_id: matchId }),
    });

    const data = await response.json();
    alert(data.message);
    await loadScore();
  } catch (err) {
    console.error(err);
  }
}

function renderCompletedSummary(data) {
  document.getElementById("liveScoringSection").style.display = "none";
  document.getElementById("completedSummarySection").style.display = "block";

  // Winner header
  const headerText = `${data.team1} vs ${data.team2}`;
  document.getElementById("matchHeader").innerHTML = `
    <span style="font-weight:700; font-size:1.15rem; color: var(--text-secondary);">${headerText}</span>
    <span class="badge success" style="margin-left: 15px;">Completed</span>
  `;

  let winnerName = "Match Tied";
  if (data.winner_id) {
    winnerName = data.winner_id == parseInt(data.innings[0].batting_team_id) 
      ? `Winner: ${data.innings[0].team_name}`
      : `Winner: ${data.innings[1].team_name}`;
  }
  document.getElementById("winnerAnnouncement").innerText = winnerName;

  // Scorecards HTML
  let html = "";
  data.innings.forEach(inn => {
    const innOvers = Math.floor(inn.balls / 6) + "." + (inn.balls % 6);
    const innTarget = inn.target ? `(Target: ${inn.target})` : "";
    
    html += `
      <div class="innings-summary-card">
        <div class="innings-summary-header">
          <h3 style="color: var(--accent-info); font-size: 1.15rem;">${inn.team_name} - Innings ${inn.innings_no}</h3>
          <strong style="font-size: 1.25rem;">${inn.runs} / ${inn.wickets} <span style="font-size: 0.95rem; color: var(--text-secondary); font-weight: normal;">(${innOvers} ov) ${innTarget}</span></strong>
        </div>
        
        <h4 style="font-size: 0.9rem; color: var(--text-secondary); margin-bottom: 10px; margin-top: 15px;">Batting</h4>
        <table class="stats-table">
          <thead>
            <tr>
              <th>Batsman</th>
              <th style="text-align:center; width:60px;">R</th>
              <th style="text-align:center; width:60px;">B</th>
              <th style="text-align:center; width:60px;">4s</th>
              <th style="text-align:center; width:60px;">6s</th>
              <th style="text-align:center; width:80px;">SR</th>
            </tr>
          </thead>
          <tbody>
    `;

    // Filter batsmen of this innings
    const innBatsmen = data.batsmen.filter(b => b.innings_no === inn.innings_no);
    innBatsmen.forEach(b => {
      const sr = b.balls_faced > 0 ? ((b.runs / b.balls_faced) * 100).toFixed(1) : "0.0";
      const statusLabel = b.out_status === 'OUT' 
        ? '<span style="color: var(--accent-danger); font-size:0.75rem;">out</span>' 
        : (b.out_status === 'NOT_OUT' ? '<span style="color: var(--accent-success); font-size:0.75rem;">*not out</span>' : '<span style="color: var(--text-secondary); font-size:0.75rem;">dnb</span>');
        
      html += `
        <tr>
          <td>
            <strong>${b.player_name}</strong> &nbsp; ${statusLabel}
          </td>
          <td style="text-align:center;">${b.runs}</td>
          <td style="text-align:center;">${b.balls_faced}</td>
          <td style="text-align:center;">${b.fours}</td>
          <td style="text-align:center;">${b.sixes}</td>
          <td style="text-align:center; color: var(--text-secondary);">${sr}</td>
        </tr>
      `;
    });

    html += `
          </tbody>
        </table>

        <h4 style="font-size: 0.9rem; color: var(--text-secondary); margin-bottom: 10px; margin-top: 20px;">Bowling</h4>
        <table class="stats-table">
          <thead>
            <tr>
              <th>Bowler</th>
              <th style="text-align:center; width:80px;">O</th>
              <th style="text-align:center; width:80px;">R</th>
              <th style="text-align:center; width:80px;">W</th>
              <th style="text-align:center; width:80px;">Econ</th>
            </tr>
          </thead>
          <tbody>
    `;

    // Filter bowlers of this innings
    const innBowlers = data.bowlers.filter(b => b.innings_no === inn.innings_no);
    innBowlers.forEach(b => {
      const oversVal = Math.floor(b.balls_bowled / 6) + "." + (b.balls_bowled % 6);
      const econ = b.balls_bowled > 0 ? ((b.runs_conceded / (b.balls_bowled / 6))).toFixed(2) : "0.00";
      
      html += `
        <tr>
          <td><strong>${b.player_name}</strong></td>
          <td style="text-align:center;">${oversVal}</td>
          <td style="text-align:center;">${b.runs_conceded}</td>
          <td style="text-align:center; color: var(--accent-success); font-weight:700;">${b.wickets}</td>
          <td style="text-align:center; color: var(--text-secondary);">${econ}</td>
        </tr>
      `;
    });

    html += `
          </tbody>
        </table>
      </div>
    `;
  });

  document.getElementById("inningsSummaryContainer").innerHTML = html;
}

// Initial load
loadScore();