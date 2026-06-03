const API_URL =
    "http://localhost:5000/api/tournaments";

const form =
    document.getElementById(
        "tournamentForm"
    );

const list =
    document.getElementById(
        "tournamentList"
    );

form.addEventListener(
    "submit",
    async (e) => {

        e.preventDefault();

        const data = {

            name:
                document.getElementById(
                    "name"
                ).value,

            university:
                document.getElementById(
                    "university"
                ).value,

            description:
                document.getElementById(
                    "description"
                ).value,

            start_date:
                document.getElementById(
                    "start_date"
                ).value
        };

        await fetch(
            API_URL,
            {
                method: "POST",

                headers: {
                    "Content-Type":
                        "application/json"
                },

                body:
                    JSON.stringify(data)
            }
        );

        form.reset();

        loadTournaments();
    }
);

async function loadTournaments() {

    const response =
        await fetch(API_URL);

    const tournaments =
        await response.json();

    list.innerHTML = "";

    tournaments.forEach((t) => {

        list.innerHTML += `
        <div class="card">

            <h3>${t.name}</h3>

            <p>
                ${t.university}
            </p>

            <p>
                ${t.description}
            </p>

            <p>
                ${t.start_date}
            </p>

        </div>
        `;
    });
}

loadTournaments();