const form = document.getElementById("tournamentForm");

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const body = {
    name: document.getElementById("name").value,
    total_teams: parseInt(document.getElementById("teams").value, 10),
    overs_per_match: parseInt(document.getElementById("overs").value, 10),
    group_count: parseInt(document.getElementById("groups").value, 10),
    qualification_type: document.getElementById("qualification").value,
    tournament_type: document.getElementById("tournamentType").value,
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
