const db = require("../config/db");

exports.createTournament = (req, res) => {

    const {
        name,
        university,
        description,
        start_date
    } = req.body;

    const sql = `
    INSERT INTO tournaments
    (name, university, description, start_date)
    VALUES (?, ?, ?, ?)
    `;

    db.query(
        sql,
        [
            name,
            university,
            description,
            start_date
        ],
        (err, result) => {

            if (err) {
                return res.status(500).json(err);
            }

            res.json({
                message: "Tournament Created"
            });
        }
    );
};

exports.getTournaments = (req, res) => {

    db.query(
        "SELECT * FROM tournaments ORDER BY id DESC",
        (err, result) => {

            if (err) {
                return res.status(500).json(err);
            }

            res.json(result);
        }
    );
};