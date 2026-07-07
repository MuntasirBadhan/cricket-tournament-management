const form = document.getElementById("tournamentForm");

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const total_teams = parseInt(document.getElementById("teams").value, 10);
  const group_count = parseInt(document.getElementById("groups").value, 10);

  if (group_count > Math.floor(total_teams / 2)) {
    alert(`Each group must consist of at least 2 teams. For ${total_teams} teams, you can have at most ${Math.floor(total_teams / 2)} groups.`);
    return;
  }

  const body = {
    name: document.getElementById("name").value,
    total_teams: total_teams,
    overs_per_match: parseInt(document.getElementById("overs").value, 10),
    group_count: group_count,
    qualification_type: document.getElementById("qualification").value,
    tournament_type: "GROUP_STAGE",
  };

  const response = await fetch("/api/tournaments", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = await response.json();
  localStorage.setItem("tournamentId", data.tournamentId);
  window.location.href = "/pages/dashboard.html";
});
