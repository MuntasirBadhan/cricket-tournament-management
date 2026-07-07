const tournamentId = localStorage.getItem("tournamentId");
let globalTournament = null;
let isTournamentCompleted = false;

if (!tournamentId) {
  window.location.href = "/";
}

// Helper to open modal
function openModal(modalId) {
  document.getElementById(modalId).style.display = "block";
}

// Helper to close modal
function closeModal(modalId) {
  document.getElementById(modalId).style.display = "none";
}

// Close modal if user clicks outside of it
window.onclick = function(event) {
  if (event.target.classList.contains('modal')) {
    event.target.style.display = "none";
  }
}

async function loadTournament() {
  try {
    const response = await fetch(`/api/tournaments/${tournamentId}`);
    if (!response.ok) {
      alert("Tournament not found");
      window.location.href = "/";
      return;
    }
    
    globalTournament = await response.json();

    document.getElementById("tournamentTitle").innerText = globalTournament.name;

    const typeLabel = globalTournament.tournament_type === "KNOCK_OUT" ? "Knock-out" : "Group Stage";
    let metaHtml = `
      <div class="info-pill">Type: <strong>${typeLabel}</strong></div>
      <div class="info-pill">Overs: <strong>${globalTournament.overs_per_match}</strong></div>
      <div class="info-pill">Total Teams: <strong>${globalTournament.total_teams}</strong></div>
    `;
    if (globalTournament.tournament_type !== "KNOCK_OUT") {
      metaHtml += `<div class="info-pill">Groups: <strong>${globalTournament.group_count}</strong></div>`;
    }
    document.getElementById("tournamentMeta").innerHTML = metaHtml;

    // Toggle Group actions
    if (globalTournament.tournament_type === "KNOCK_OUT") {
      document.getElementById("btnGenGroups").style.display = "none";
      document.getElementById("groupsContainer").style.display = "none";
    }

    // Load matches first to determine if tournament is completed
    const matches = await loadFixtures();
    const finalMatch = matches && matches.find(m => m.stage === "FINAL");
    isTournamentCompleted = !!(finalMatch && finalMatch.match_status === "COMPLETED");

    await loadTeams();
    const groups = await loadGroups();
    
    updateTournamentProgression(matches, groups);
    
    const hasGroups = groups && groups.length > 0;
    const hasMatches = matches && matches.length > 0;
    if (hasGroups || hasMatches) {
      await loadLeaderboards();
    }
  } catch (err) {
    console.error(err);
  }
}

async function loadTeams() {
  if (!globalTournament) return;

  try {
    const response = await fetch(`/api/teams/${tournamentId}`);
    const teams = await response.json();

    const currentCount = teams.length;
    const maxCount = globalTournament.total_teams;
    
    document.getElementById("teamCountBadge").innerText = `${currentCount} / ${maxCount} Teams Registered`;

    // If registrations are full, hide the registration form card
    if (currentCount >= maxCount) {
      document.getElementById("addTeamSection").style.display = "none";
    } else {
      document.getElementById("addTeamSection").style.display = "block";
    }

    let html = "";
    if (currentCount === 0) {
      html = `<p style="grid-column: 1/-1; text-align: center; color: var(--text-secondary); padding: 20px;">No teams registered yet.</p>`;
    } else {
      for (const team of teams) {
        // Fetch squad size
        const squadRes = await fetch(`/api/players/team/${team.id}`);
        const squad = await squadRes.json();
        
        const teamActions = isTournamentCompleted
          ? `<button class="btn-icon" onclick="triggerManagePlayers(${team.id}, '${team.team_name.replace(/'/g, "\\'")}')">View Squad</button>`
          : `
              <button class="btn-icon" onclick="triggerAddPlayer(${team.id}, '${team.team_name.replace(/'/g, "\\'")}')">Add Player</button>
              <button class="btn-icon" onclick="triggerManagePlayers(${team.id}, '${team.team_name.replace(/'/g, "\\'")}')">Squad</button>
            `;

        html += `
          <div class="registered-team-item">
            <div>
              <strong style="font-size: 1.05rem;">${team.team_name}</strong>
              <div style="font-size: 0.8rem; color: var(--text-secondary); margin-top: 4px;">Squad: ${squad.length} players</div>
            </div>
            <div class="team-meta-actions">
              ${teamActions}
            </div>
          </div>
        `;
      }
    }

    document.getElementById("teamsList").innerHTML = html;
  } catch (err) {
    console.error(err);
  }
}

async function addTeam() {
  const teamNameInput = document.getElementById("teamName");
  const teamName = teamNameInput.value.trim();

  if (!teamName) {
    alert("Enter Team Name");
    return;
  }

  try {
    const response = await fetch("/api/teams", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tournament_id: tournamentId,
        team_name: teamName,
      }),
    });

    if (response.ok) {
      teamNameInput.value = "";
      await loadTeams();
    } else {
      const errData = await response.json();
      alert(errData.message || "Failed to register team");
    }
  } catch (err) {
    console.error(err);
  }
}

// Trigger player creation modal
function triggerAddPlayer(teamId, teamName) {
  document.getElementById("addPlayerTeamId").value = teamId;
  document.getElementById("addPlayerTeamName").innerText = `Add Player to ${teamName}`;
  document.getElementById("playerName").value = "";
  document.getElementById("playerRole").value = "Batsman";
  openModal("addPlayerModal");
}

// Trigger player edit modal
async function triggerManagePlayers(teamId, teamName) {
  document.getElementById("editPlayersTeamName").innerText = `${teamName} squad`;
  const modalSubtitle = document.querySelector("#editPlayersModal p");
  if (modalSubtitle) {
    modalSubtitle.innerText = isTournamentCompleted 
      ? "View the registered players in the squad." 
      : "Add, edit, or remove players from the squad.";
  }
  openModal("editPlayersModal");
  await loadPlayersInModal(teamId);
}

async function loadPlayersInModal(teamId) {
  const container = document.getElementById("playersListContainer");
  container.innerHTML = `<p style="text-align: center; color: var(--text-secondary);">Loading squad...</p>`;

  try {
    const response = await fetch(`/api/players/team/${teamId}`);
    const players = await response.json();

    if (players.length === 0) {
      container.innerHTML = `<p style="text-align: center; color: var(--text-secondary); padding: 20px;">No players added to this team yet.</p>`;
      return;
    }

    let html = "";
    players.forEach(p => {
      const actionsHtml = isTournamentCompleted ? '' : `
          <div class="item-list-actions">
            <button class="btn-icon" id="btn-edit-${p.id}" onclick="toggleEditPlayer(${p.id})">Edit</button>
            <button class="btn-icon" id="btn-save-${p.id}" onclick="savePlayer(${teamId}, ${p.id})" style="display:none; color: var(--accent-success);">Save</button>
            <button class="btn-icon" onclick="deletePlayer(${teamId}, ${p.id})" style="color: var(--accent-danger);">Delete</button>
          </div>
      `;

      html += `
        <div class="item-list-row" id="player-row-${p.id}">
          <div id="player-view-${p.id}">
            <strong>${p.player_name}</strong>
            <small>Role: ${p.player_role}</small>
          </div>
          <div id="player-edit-form-${p.id}" style="display:none; flex-grow:1; margin-right: 15px;">
            <input type="text" id="edit-name-${p.id}" value="${p.player_name}" style="margin-top:0; padding:8px 10px;">
            <select id="edit-role-${p.id}" style="margin-top:8px; padding:8px 10px;">
              <option value="Batsman" ${p.player_role === 'Batsman' ? 'selected' : ''}>Batsman</option>
              <option value="Bowler" ${p.player_role === 'Bowler' ? 'selected' : ''}>Bowler</option>
              <option value="All_Rounder" ${p.player_role === 'All_Rounder' ? 'selected' : ''}>All Rounder</option>
              <option value="Wicketkeeper" ${p.player_role === 'Wicketkeeper' ? 'selected' : ''}>Wicketkeeper</option>
            </select>
          </div>
          ${actionsHtml}
        </div>
      `;
    });
    container.innerHTML = html;
  } catch (err) {
    console.error(err);
    container.innerHTML = `<p style="text-align: center; color: var(--accent-danger);">Error loading squad.</p>`;
  }
}

async function submitAddPlayer(e) {
  e.preventDefault();
  const teamId = document.getElementById("addPlayerTeamId").value;
  const name = document.getElementById("playerName").value.trim();
  const role = document.getElementById("playerRole").value;

  if (!name) return;

  try {
    const response = await fetch("/api/players", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        team_id: teamId,
        player_name: name,
        player_role: role,
      }),
    });

    if (response.ok) {
      document.getElementById("playerName").value = "";
      document.getElementById("playerName").focus();
      await loadTeams();
      await loadGroups();
    } else {
      alert("Failed to add player");
    }
  } catch (err) {
    console.error(err);
  }
}

function toggleEditPlayer(id) {
  document.getElementById(`player-view-${id}`).style.display = "none";
  document.getElementById(`player-edit-form-${id}`).style.display = "block";
  document.getElementById(`btn-edit-${id}`).style.display = "none";
  document.getElementById(`btn-save-${id}`).style.display = "inline-block";
}

async function savePlayer(teamId, id) {
  const name = document.getElementById(`edit-name-${id}`).value.trim();
  const role = document.getElementById(`edit-role-${id}`).value;

  if (!name) {
    alert("Player name cannot be empty");
    return;
  }

  try {
    const response = await fetch(`/api/players/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        player_name: name,
        player_role: role,
      }),
    });

    if (response.ok) {
      await loadPlayersInModal(teamId);
      await loadTeams();
      await loadGroups();
    } else {
      alert("Failed to save player info");
    }
  } catch (err) {
    console.error(err);
  }
}

async function deletePlayer(teamId, id) {
  if (!confirm("Are you sure you want to remove this player?")) return;

  try {
    const response = await fetch(`/api/players/${id}`, {
      method: "DELETE",
    });

    if (response.ok) {
      await loadPlayersInModal(teamId);
      await loadTeams();
      await loadGroups();
    } else {
      alert("Failed to delete player");
    }
  } catch (err) {
    console.error(err);
  }
}

async function generateGroups() {
  try {
    const response = await fetch(`/api/groups/generate/${tournamentId}`, {
      method: "POST",
    });
    const data = await response.json();
    if (response.ok) {
      alert(data.message);
      await loadGroups();
      await loadTeams();
    } else {
      alert(data.message || "Failed to generate groups");
    }
  } catch (err) {
    console.error(err);
  }
}

async function loadGroups() {
  if (!globalTournament || globalTournament.tournament_type === "KNOCK_OUT") return null;

  try {
    const response = await fetch(`/api/groups/standings/${tournamentId}`);
    const groups = await response.json();

    if (groups.length === 0) {
      document.getElementById("groupsContainer").style.display = "none";
      return groups;
    }

    document.getElementById("groupsContainer").style.display = "block";
    let html = "";

    for (const group of groups) {
      html += `
        <div class="group-card" style="grid-column: span 2; width: 100%;">
          <h3>${group.group_name} Standings</h3>
          <div class="table-responsive">
            <table class="points-table">
              <thead>
                <tr>
                  <th style="width: 50px; text-align: center;">Pos</th>
                  <th style="text-align: left;">Team</th>
                  <th>P</th>
                  <th>W</th>
                  <th>L</th>
                  <th>NRR</th>
                  <th>Pts</th>
                  ${isTournamentCompleted ? '' : '<th style="width: 150px; text-align: center;">Manage</th>'}
                </tr>
              </thead>
              <tbody>
      `;

      if (group.teams.length === 0) {
        html += `<tr><td colspan="${isTournamentCompleted ? 7 : 8}" style="text-align: center; color: var(--text-secondary); padding: 15px;">No teams assigned yet.</td></tr>`;
      } else {
        let pos = 1;
        for (const team of group.teams) {
          const manageCell = isTournamentCompleted ? '' : `
              <td>
                <div class="team-meta-actions" style="justify-content: center;">
                  <button class="btn-icon" onclick="triggerAddPlayer(${team.team_id}, '${team.team_name.replace(/'/g, "\\'")}')">Add</button>
                  <button class="btn-icon" onclick="triggerManagePlayers(${team.team_id}, '${team.team_name.replace(/'/g, "\\'")}')">Squad</button>
                </div>
              </td>
          `;

          html += `
            <tr>
              <td style="text-align: center; font-weight: 700; color: ${pos <= 2 ? 'var(--accent-success)' : 'var(--text-secondary)'};">${pos}</td>
              <td class="team-name-cell">${team.team_name}</td>
              <td>${team.matches_played}</td>
              <td>${team.wins}</td>
              <td>${team.losses}</td>
              <td style="font-weight: 600; color: ${team.net_run_rate >= 0 ? 'var(--accent-success)' : 'var(--accent-danger)'};">
                ${team.net_run_rate > 0 ? '+' : ''}${team.net_run_rate.toFixed(3)}
              </td>
              <td style="font-weight: 700; color: var(--accent-info);">${team.points}</td>
              ${manageCell}
            </tr>
          `;
          pos++;
        }
      }

      html += `
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    document.getElementById("groupsSection").innerHTML = html;
    return groups;
  } catch (err) {
    console.error(err);
    return null;
  }
}

async function generateFixtures() {
  try {
    const response = await fetch(`/api/fixtures/generate/${tournamentId}`, {
      method: "POST",
    });
    const data = await response.json();
    if (response.ok) {
      alert(data.message);
      await loadFixtures();
    } else {
      alert(data.message || "Failed to generate fixtures");
    }
  } catch (err) {
    console.error(err);
  }
}

async function loadFixtures() {
  try {
    const response = await fetch(`/api/matches/${tournamentId}`);
    const matches = await response.json();

    if (matches.length === 0) {
      document.getElementById("fixturesContainer").style.display = "none";
      return matches;
    }

    document.getElementById("fixturesContainer").style.display = "block";
    let html = "";

    matches.forEach((match) => {
      const statusClass = match.match_status;
      const displayStatus = match.match_status === "PENDING" ? "Play Match" : match.match_status;
      const stageLabel = match.group_name ? `${match.group_name} Match` : match.stage;
      
      // Determine redirection
      let clickAction = "";
      if (match.match_status === "PENDING") {
        clickAction = `window.location.href='/pages/match.html?matchId=${match.id}'`;
      } else {
        clickAction = `window.location.href='/pages/scoreboard.html?matchId=${match.id}'`;
      }

      // If completed, show who won
      let winnerLabel = "";
      if (match.match_status === "COMPLETED") {
        winnerLabel = `<div style="font-size: 0.8rem; color: var(--accent-success); margin-top: 6px; font-weight: 600;">Winner: ${match.winner_name || 'Tied'}</div>`;
      }

      html += `
        <div class="fixture-card" onclick="${clickAction}">
          <div>
            <div class="fixture-stage">${stageLabel.replace("_", " ")}</div>
            <div class="fixture-teams">
              <span>${match.team1}</span>
              <span class="fixture-vs">VS</span>
              <span>${match.team2}</span>
            </div>
            ${winnerLabel}
          </div>
          <div>
            <div class="fixture-status ${statusClass}">${displayStatus}</div>
          </div>
        </div>
      `;
    });

    document.getElementById("fixturesSection").innerHTML = html;
    return matches;
  } catch (err) {
    console.error(err);
    return null;
  }
}

function updateTournamentProgression(matches, groups) {
  const generationActions = document.getElementById("generationActions");
  const winnerBanner = document.getElementById("winnerBannerContainer");

  const hasGroups = groups && groups.length > 0;
  const hasMatches = matches && matches.length > 0;
  
  if (hasGroups || hasMatches) {
    document.getElementById("addTeamSection").style.display = "none";
  }

  // Handle Registered Teams section display
  if (globalTournament.tournament_type === "GROUP_STAGE" && hasGroups) {
    document.getElementById("registrationStatusSection").style.display = "none";
  } else {
    document.getElementById("registrationStatusSection").style.display = "block";
  }

  if (!hasMatches) {
    if (globalTournament.tournament_type === "KNOCK_OUT") {
      generationActions.innerHTML = `
        <button id="btnGenFixtures" onclick="generateFixtures()">
            Generate Fixtures
        </button>
      `;
    } else {
      if (hasGroups) {
        generationActions.innerHTML = `
          <button id="btnGenFixtures" onclick="generateFixtures()">
              Generate Fixtures
          </button>
        `;
      } else {
        generationActions.innerHTML = `
          <button id="btnGenGroups" onclick="generateGroups()" class="secondary">
              Generate Groups
          </button>
          <button id="btnGenFixtures" onclick="generateFixtures()">
              Generate Fixtures
          </button>
        `;
      }
    }
    winnerBanner.style.display = "none";
    return;
  }

  // We have matches. Find the highest stage currently in matches.
  const stagesOrder = ["GROUP", "QUARTER_FINAL", "SEMI_FINAL", "FINAL"];
  let highestStageIdx = -1;
  matches.forEach(m => {
    const idx = stagesOrder.indexOf(m.stage);
    if (idx > highestStageIdx) highestStageIdx = idx;
  });

  const currentStage = stagesOrder[highestStageIdx];
  const stageMatches = matches.filter(m => m.stage === currentStage);
  const incompleteMatches = stageMatches.filter(m => m.match_status !== "COMPLETED");
  const allCompleted = incompleteMatches.length === 0;

  // Check if tournament is completed (Final stage completed)
  const finalMatch = matches.find(m => m.stage === "FINAL");
  const isFinalCompleted = finalMatch && finalMatch.match_status === "COMPLETED";

  if (isFinalCompleted) {
    generationActions.style.display = "none";
    winnerBanner.style.display = "block";
    
    const winnerName = finalMatch.winner_name || "Tied Match";
    winnerBanner.innerHTML = `
      <div class="champion-card">
        <h2>🏆 ${winnerName} is the CHAMPION! 🏆</h2>
        <p>Congratulations to the winning team of the ${globalTournament.name} tournament!</p>
      </div>
    `;
    return;
  }

  generationActions.style.display = "flex";
  
  if (allCompleted) {
    let nextStageLabel = "";
    if (currentStage === "GROUP") {
      const qual = globalTournament.qualification_type;
      if (qual === "QUARTER_FINAL") nextStageLabel = "Quarter-Finals";
      else if (qual === "SEMI_FINAL") nextStageLabel = "Semi-Finals";
      else nextStageLabel = "Finals";
    } else if (currentStage === "QUARTER_FINAL") {
      nextStageLabel = "Semi-Finals";
    } else if (currentStage === "SEMI_FINAL") {
      nextStageLabel = "Finals";
    }

    generationActions.innerHTML = `
      <button id="btnGenFixtures" onclick="generateFixtures()" style="background: linear-gradient(135deg, var(--accent-success) 0%, #059669 100%); box-shadow: 0 4px 12px rgba(16, 185, 129, 0.25);">
          Generate ${nextStageLabel} Fixtures &raquo;
      </button>
    `;
  } else {
    const stageClean = currentStage.replace("_", " ");
    generationActions.innerHTML = `
      <div style="background: rgba(255, 255, 255, 0.03); border: 1px solid var(--border-color); padding: 15px 25px; border-radius: var(--radius-md); width: 100%; display: flex; align-items: center; gap: 12px; color: var(--text-secondary);">
        <span class="badge warning">${incompleteMatches.length} matches pending</span>
        <span>All matches in the <strong>${stageClean}</strong> stage must be completed to progress.</span>
      </div>
    `;
  }
  
  winnerBanner.style.display = "none";
}

async function loadLeaderboards() {
  try {
    // Load Top Scorers
    const runsRes = await fetch(`/api/players/stats/top-scorers/${tournamentId}`);
    const scorers = await runsRes.json();
    
    const scorersBody = document.getElementById("topScorersBody");
    if (scorers.length === 0) {
      scorersBody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-secondary); padding: 15px;">No stats recorded yet.</td></tr>`;
    } else {
      let html = "";
      scorers.forEach((p, idx) => {
        html += `
          <tr>
            <td class="leaderboard-rank">${idx + 1}</td>
            <td class="player-name-cell">${p.player_name}</td>
            <td style="color: var(--text-secondary);">${p.team_name}</td>
            <td>${p.matches_played}</td>
            <td style="font-weight: 700; color: var(--accent-warning);">${p.total_runs}</td>
            <td style="color: var(--text-secondary);">${p.strike_rate}</td>
          </tr>
        `;
      });
      scorersBody.innerHTML = html;
    }

    // Load Top Bowlers
    const wicketsRes = await fetch(`/api/players/stats/top-bowlers/${tournamentId}`);
    const bowlers = await wicketsRes.json();
    
    const bowlersBody = document.getElementById("topBowlersBody");
    if (bowlers.length === 0) {
      bowlersBody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-secondary); padding: 15px;">No stats recorded yet.</td></tr>`;
    } else {
      let html = "";
      bowlers.forEach((p, idx) => {
        html += `
          <tr>
            <td class="leaderboard-rank" style="color: var(--accent-success);">${idx + 1}</td>
            <td class="player-name-cell">${p.player_name}</td>
            <td style="color: var(--text-secondary);">${p.team_name}</td>
            <td>${p.matches_played}</td>
            <td style="font-weight: 700; color: var(--accent-success);">${p.total_wickets}</td>
            <td style="color: var(--text-secondary);">${p.economy}</td>
          </tr>
        `;
      });
      bowlersBody.innerHTML = html;
    }

    document.getElementById("leaderboardsSection").style.display = "block";
  } catch (err) {
    console.error("Error loading leaderboards:", err);
  }
}

// Initial load
loadTournament();
