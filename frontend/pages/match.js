const params = new URLSearchParams(window.location.search);

const matchId = params.get("matchId");

const tossWinnerSelect = document.getElementById("tossWinner");
const matchInfo = document.getElementById("matchInfo");

async function loadMatch() {
  if (!matchId) {
    matchInfo.innerHTML = "<p>Error: Match ID missing.</p>";
    tossWinnerSelect.innerHTML = `<option value="">Select a team</option>`;
    return;
  }

  try {
    const response = await fetch(`/api/matches/details/${matchId}`);
    if (!response.ok) {
      throw new Error("Failed to load match details");
    }

    const match = await response.json();
    if (!match || !match.team1_id || !match.team2_id) {
      throw new Error("Match teams not found");
    }

    matchInfo.innerHTML = `
      <h2>${match.team1} VS ${match.team2}</h2>
    `;

    tossWinnerSelect.innerHTML = `
      <option value="">Select toss winner</option>
      <option value="${match.team1_id}">${match.team1}</option>
      <option value="${match.team2_id}">${match.team2}</option>
    `;
  } catch (error) {
    console.error(error);
    matchInfo.innerHTML =
      "<p>Error loading match details. Please try again.</p>";
    tossWinnerSelect.innerHTML = `<option value="">Unable to load teams</option>`;
  }
}

async function startMatch() {
  const tossWinner = document.getElementById("tossWinner").value;

  const tossDecision = document.getElementById("tossDecision").value;

  await fetch("/api/matches/start", {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify({
      match_id: matchId,

      toss_winner_id: tossWinner,

      toss_decision: tossDecision,
    }),
  });

  window.location.href = `/pages/scoreboard.html?matchId=${matchId}`;
}

loadMatch();
