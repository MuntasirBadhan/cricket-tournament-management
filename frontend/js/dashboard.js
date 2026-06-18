const tournamentId = localStorage.getItem("tournamentId");
let globalTournament = null;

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

    await loadTeams();
    await loadGroups();
    await loadFixtures();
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
        
        html += `
          <div class="registered-team-item">
            <div>
              <strong style="font-size: 1.05rem;">${team.team_name}</strong>
              <div style="font-size: 0.8rem; color: var(--text-secondary); margin-top: 4px;">Squad: ${squad.length} players</div>
            </div>
            <div class="team-meta-actions">
              <button class="btn-icon" onclick="triggerAddPlayer(${team.id}, '${team.team_name}')">Add Player</button>
              <button class="btn-icon" onclick="triggerManagePlayers(${team.id}, '${team.team_name}')">Squad</button>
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
          <div class="item-list-actions">
            <button class="btn-icon" id="btn-edit-${p.id}" onclick="toggleEditPlayer(${p.id})">Edit</button>
            <button class="btn-icon" id="btn-save-${p.id}" onclick="savePlayer(${teamId}, ${p.id})" style="display:none; color: var(--accent-success);">Save</button>
            <button class="btn-icon" onclick="deletePlayer(${teamId}, ${p.id})" style="color: var(--accent-danger);">Delete</button>
          </div>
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
      closeModal("addPlayerModal");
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
  if (!globalTournament || globalTournament.tournament_type === "KNOCK_OUT") return;

  try {
    const response = await fetch(`/api/groups/${tournamentId}`);
    const groups = await response.json();

    if (groups.length === 0) {
      document.getElementById("groupsContainer").style.display = "none";
      return;
    }

    document.getElementById("groupsContainer").style.display = "block";
    let html = "";

    for (const group of groups) {
      html += `
        <div class="group-card">
          <h3>${group.group_name}</h3>
      `;

      if (group.teams.length === 0) {
        html += `<p style="text-align: center; color: var(--text-secondary); padding: 10px;">No teams assigned yet.</p>`;
      } else {
        for (const team of group.teams) {
          // Fetch squad details
          const squadRes = await fetch(`/api/players/team/${team.id}`);
          const squad = await squadRes.json();
          
          html += `
            <div class="group-team">
              <div>
                <strong>${team.team_name}</strong>
                <span style="font-size:0.75rem; color: var(--text-secondary); display:block;">Squad: ${squad.length} players</span>
              </div>
              <div class="team-meta-actions">
                <button class="btn-icon" onclick="triggerAddPlayer(${team.id}, '${team.team_name}')">Add Player</button>
                <button class="btn-icon" onclick="triggerManagePlayers(${team.id}, '${team.team_name}')">Squad</button>
              </div>
            </div>
          `;
        }
      }

      html += `</div>`;
    }

    document.getElementById("groupsSection").innerHTML = html;
  } catch (err) {
    console.error(err);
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
      return;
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

      html += `
        <div class="fixture-card" onclick="${clickAction}">
          <div>
            <div class="fixture-stage">${stageLabel.replace("_", " ")}</div>
            <div class="fixture-teams">
              <span>${match.team1}</span>
              <span class="fixture-vs">VS</span>
              <span>${match.team2}</span>
            </div>
          </div>
          <div>
            <div class="fixture-status ${statusClass}">${displayStatus}</div>
          </div>
        </div>
      `;
    });

    document.getElementById("fixturesSection").innerHTML = html;
  } catch (err) {
    console.error(err);
  }
}

// Initial load
loadTournament();
