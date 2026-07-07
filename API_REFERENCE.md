# Tournament Management API Documentation

## Base URL

```
http://localhost:5000/api
```

## Points Table Endpoints

### Get Group Standings

```
GET /points-table/group/:tournamentId/:groupId

Response (200 OK):
[
  {
    "id": 1,
    "tournament_id": 1,
    "group_id": 1,
    "team_id": 1,
    "team_name": "Team A",
    "matches_played": 3,
    "wins": 3,
    "losses": 0,
    "points": 6,
    "win_percentage": 100,
    "updated_at": "2026-06-24T12:00:00Z"
  }
]
```

### Get Tournament Standings (All Groups)

```
GET /points-table/standings/:tournamentId

Response (200 OK):
{
  "Group A": [
    {
      "team_id": 1,
      "team_name": "Team A",
      "matches_played": 3,
      "wins": 3,
      "losses": 0,
      "points": 6,
      "win_percentage": 100
    }
  ],  
  "Group B": [
    {
      "team_id": 3,
      "team_name": "Team C",
      "matches_played": 3,
      "wins": 2,
      "losses": 1,
      "points": 4,
      "win_percentage": 66.67
    }
  ]
}
```

### Get Qualified Teams

```
GET /points-table/qualified/:tournamentId

Response (200 OK):
{
  "Group A": [
    {
      "team_id": 1,
      "team_name": "Team A",
      "points": 6,
      "wins": 3,
      "matches_played": 3,
      "rank": 1
    },
    {
      "team_id": 2,
      "team_name": "Team B",
      "points": 4,
      "wins": 2,
      "matches_played": 3,
      "rank": 2
    }
  ]
}
```

### Check Group Stage Completion

```
GET /points-table/completion-status/:tournamentId

Response (200 OK):
{
  "total_group_matches": 6,
  "completed_group_matches": 6,
  "all_completed": true
}

Response (200 OK - Not Complete):
{
  "total_group_matches": 6,
  "completed_group_matches": 3,
  "all_completed": false
}
```

## Fixture Endpoints

### Generate Semifinals

```
POST /fixtures/generate-semifinals/:tournamentId

Body: None

Response (200 OK):
{
  "message": "Semifinals generated successfully!",
  "total_semifinal_matches": 2,
  "qualified_teams": [
    {
      "groupId": 1,
      "rank1": 1,
      "rank2": 2
    },
    {
      "groupId": 2,
      "rank1": 3,
      "rank2": 4
    }
  ]
}

Response (400 Bad Request):
{
  "error": "Not all group stage matches have been completed.",
  "stats": {
    "total_group_matches": 6,
    "completed_group_matches": 3
  }
}
```

### Generate Finals

```
POST /fixtures/generate-finals/:tournamentId

Body: None

Response (200 OK):
{
  "message": "Final match generated successfully!",
  "finalMatch": {
    "team1_id": 1,
    "team2_id": 3,
    "stage": "FINAL"
  }
}

Response (400 Bad Request):
{
  "error": "Not all semifinal matches have been completed.",
  "stats": {
    "total_matches": 2,
    "completed_matches": 1
  }
}
```

### Get Tournament Winner

```
GET /fixtures/winner/:tournamentId

Response (200 OK - Tournament Complete):
{
  "winner": {
    "team_id": 1,
    "team_name": "Team A"
  },
  "finalMatch": {
    "id": 10,
    "team1": "Team A",
    "team2": "Team C",
    "status": "COMPLETED"
  },
  "message": "Tournament Winner: Team A!"
}

Response (200 OK - Tournament In Progress):
{
  "message": "Final match is not completed yet.",
  "winner": null,
  "matchStatus": "PENDING"
}

Response (404 Not Found):
{
  "message": "No final match found. Tournament is still in progress.",
  "winner": null
}
```

### Get Tournament Status

```
GET /fixtures/status/:tournamentId

Response (200 OK):
{
  "tournament": {
    "id": 1,
    "name": "T20 Championship 2026",
    "total_teams": 4,
    "overs_per_match": 20,
    "tournament_type": "GROUP_STAGE"
  },
  "currentStage": "SEMI_FINAL",
  "stageProgress": {
    "GROUP": {
      "total_matches": 6,
      "completed_matches": 6,
      "live_matches": 0,
      "pending_matches": 0
    },
    "SEMI_FINAL": {
      "total_matches": 2,
      "completed_matches": 1,
      "live_matches": 0,
      "pending_matches": 1
    }
  },
  "overallProgress": {
    "totalMatches": 8,
    "completedMatches": 7
  }
}
```

## Statistics Endpoints

### Get Top Scorers

```
GET /statistics/top-scorers/:tournamentId/:limit?

Query Parameters:
- limit: Number of results (default: 10)

Response (200 OK):
[
  {
    "player_id": 5,
    "player_name": "Shakib Al Hasan",
    "team_name": "Team A",
    "matches": 3,
    "total_runs": 180,
    "highest_score": 65,
    "avg_strike_rate": 145.5,
    "total_balls": 123,
    "fours": 18,
    "sixes": 8,
    "overall_strike_rate": 146.34
  }
]
```

### Get Top Wicket Takers

```
GET /statistics/top-wicket-takers/:tournamentId/:limit?

Query Parameters:
- limit: Number of results (default: 10)

Response (200 OK):
[
  {
    "player_id": 2,
    "player_name": "Mustafizur Rahman",
    "team_name": "Team B",
    "matches": 3,
    "total_wickets": 8,
    "runs_conceded": 145,
    "total_balls_bowled": 108,
    "economy_rate": 8.06,
    "balls_per_wicket": 13.5,
    "average_runs_per_wicket": 18.13
  }
]
```

### Get Best Strike Rates

```
GET /statistics/best-strike-rates/:tournamentId/:limit?/:minBalls?

Query Parameters:
- limit: Number of results (default: 10)
- minBalls: Minimum balls faced (default: 20)

Response (200 OK):
[
  {
    "player_id": 8,
    "player_name": "Mahmudullah",
    "team_name": "Team C",
    "matches": 3,
    "total_runs": 125,
    "total_balls_faced": 75,
    "strike_rate": 166.67,
    "fours": 12,
    "sixes": 6,
    "highest_score": 58
  }
]
```

### Get Tournament Statistics

```
GET /statistics/tournament/:tournamentId

Response (200 OK):
{
  "topScorers": [
    {
      "player_id": 5,
      "player_name": "Shakib Al Hasan",
      "team_name": "Team A",
      "category": "BATTER",
      "stat_value": 180
    }
  ],
  "topWicketTakers": [
    {
      "player_id": 2,
      "player_name": "Mustafizur Rahman",
      "team_name": "Team B",
      "category": "BOWLER",
      "stat_value": 8
    }
  ],
  "bestStrikeRates": [
    {
      "player_id": 8,
      "player_name": "Mahmudullah",
      "team_name": "Team C",
      "category": "STRIKE_RATE",
      "stat_value": 166.67
    }
  ]
}
```

### Get Player Statistics

```
GET /statistics/player/:playerId/:tournamentId

Response (200 OK):
{
  "playerInfo": {
    "id": 5,
    "team_id": 1,
    "player_name": "Shakib Al Hasan",
    "player_role": "All_Rounder"
  },
  "battingStats": {
    "matches_batted": 3,
    "total_runs": 180,
    "highest_score": 65,
    "total_balls": 123,
    "strike_rate": 146.34,
    "fours": 18,
    "sixes": 8,
    "not_outs": 1,
    "outs": 2
  },
  "bowlingStats": {
    "matches_bowled": 3,
    "total_wickets": 5,
    "runs_conceded": 98,
    "total_balls_bowled": 72,
    "economy_rate": 8.17,
    "balls_per_wicket": 14.4
  }
}
```

## Error Responses

### 400 Bad Request

```json
{
  "error": "Invalid request parameters"
}
```

### 404 Not Found

```json
{
  "error": "Tournament not found"
}
```

### 500 Internal Server Error

```json
{
  "error": "Internal server error message"
}
```

## Response Time

- Points table queries: ~50-100ms
- Statistics calculations: ~100-200ms
- Fixture generation: ~200-500ms

## Rate Limiting

No rate limiting currently implemented.
Recommended: Implement rate limiting for production use.

## Authentication

Currently no authentication implemented.
Recommended: Add JWT authentication for production.

## Pagination

Not currently implemented for large datasets.
Recommended: Add offset/limit parameters for scalability.
