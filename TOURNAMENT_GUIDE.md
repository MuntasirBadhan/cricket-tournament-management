# Tournament Management System - Complete Guide

## Overview

This cricket tournament management system now includes complete tournament lifecycle management from group stage through finals, with comprehensive statistics tracking and real-time points table updates.

## Features

### 1. Points Table Management

The points table is automatically updated after every match completes during the group stage.

**API Endpoints:**

```
GET /api/points-table/group/:tournamentId/:groupId
- Returns points table for a specific group
- Sorted by points, then wins
- Includes team statistics and win percentage

GET /api/points-table/standings/:tournamentId
- Returns standings for all groups in a tournament
- Grouped by group name
- Shows complete rankings

GET /api/points-table/qualified/:tournamentId
- Returns top 2 teams from each group
- Used for semifinal bracket generation

GET /api/points-table/completion-status/:tournamentId
- Checks if all group matches are completed
- Returns match counts and completion status
```

### 2. Tournament Progression

#### Phase 1: Group Stage

- All matches are played in the group stage
- Points table automatically updates after each match
- Teams earn 2 points for a win, 1 for a tie, 0 for a loss

#### Phase 2: Semifinals

**Qualification Logic:**

- Top team from Group A plays Runner-up from Group B (SF1)
- Top team from Group B plays Runner-up from Group A (SF2)
- Winners of both semifinals advance to finals

**API Endpoint:**

```
POST /api/fixtures/generate-semifinals/:tournamentId
- Generates SF1 and SF2 after group stage completion
- Checks that all group matches are done
- Returns qualified teams and semifinal matchups
```

#### Phase 3: Finals

- Winner of SF1 plays Winner of SF2
- Tournament winner is determined

**API Endpoint:**

```
POST /api/fixtures/generate-finals/:tournamentId
- Generates final match after semifinals complete
- Checks that all semifinal matches are done
- Returns final matchup details
```

### 3. Tournament Winner

```
GET /api/fixtures/winner/:tournamentId
- Returns the tournament winner details
- Shows final match result
- Includes winner's team information
- Returns null if final is not completed
```

### 4. Tournament Status

```
GET /api/fixtures/status/:tournamentId
- Current stage (GROUP, SEMI_FINAL, FINAL)
- Match counts per stage
- Completed vs pending matches
- Overall progress
```

### 5. Player Statistics

#### Top Scorers

```
GET /api/statistics/top-scorers/:tournamentId/:limit
- Returns top run scorers
- Includes: matches, total runs, highest score, strike rate, 4s, 6s
- Default limit: 10
```

#### Top Wicket Takers

```
GET /api/statistics/top-wicket-takers/:tournamentId/:limit
- Returns top wicket takers
- Includes: matches, wickets, economy rate, balls per wicket
- Default limit: 10
```

#### Best Strike Rates

```
GET /api/statistics/best-strike-rates/:tournamentId/:limit/:minBalls
- Returns players with best strike rates
- Minimum 20 balls faced (configurable)
- Includes: runs, balls, SR, 4s, 6s
```

#### Tournament Statistics

```
GET /api/statistics/tournament/:tournamentId
- Returns top 5 in each category:
  - Top Scorers
  - Top Wicket Takers
  - Best Strike Rates
```

#### Player Details

```
GET /api/statistics/player/:playerId/:tournamentId
- Detailed stats for a specific player
- Batting: matches, runs, highest, SR, 4s, 6s, not-outs
- Bowling: matches, wickets, economy, average
```

## Frontend Pages

### Dashboard (`/pages/dashboard.html`)

**Features:**

- Tournament overview with team listing
- Group and fixture management
- Action buttons for all tournament stages

**New Buttons:**

- "View Standings" - Opens points table page
- "View Statistics" - Opens statistics dashboard
- "Tournament Summary" - Opens final results page

### Standings Page (`/pages/standings.html`)

**Features:**

- Points table for each group
- Team rankings with detailed statistics
- Qualified teams display
- "Generate Semifinals" button (appears when group stage completes)

**Display:**

- Rank badge, Team name
- Matches played, Wins, Losses, Points
- Win percentage
- Top team highlighted in gold

### Statistics Page (`/pages/statistics.html`)

**Features:**

- Top 5 displays:
  - Top Scorers (with runs and averages)
  - Top Wicket Takers (with economy rate)
  - Best Strike Rates (minimum 20 balls)
- Detailed extended statistics tables:
  - Top 10 scorers with full stats
  - Top 10 wicket takers with bowling details
  - Top 10 strike rates with batting details

### Tournament Summary Page (`/pages/tournament-summary.html`)

**Features:**

- **Winner Display** (with trophy animation)
  - Winner name
  - Final match details
  - Team comparison
- **Tournament Progress**
  - Stage-wise progress bars
  - Match completion status
- **Tournament Details**
  - Type, Teams, Overs
  - Current Stage
  - Match Statistics
- **Top Performers**
  - Top 3 Scorers
  - Top 3 Wicket Takers
  - Top 3 Strike Rates

## Workflow Example

### Creating and Running a Tournament

#### 1. Setup

```
POST /api/tournaments
Create tournament with 4 teams, 2 groups, 20 overs

POST /api/groups/generate/:tournamentId
Generate 2 groups (A and B)

POST /api/teams
Register 4 teams (2 per group)

POST /api/players
Add players to each team
```

#### 2. Generate Fixtures

```
POST /api/fixtures/generate/:tournamentId
- Creates Group Stage matches (round-robin within groups)
- Initializes points table for all teams
- Group A: Team1 vs Team2 (1 match)
- Group B: Team3 vs Team4 (1 match)
```

#### 3. Play Group Matches

```
For each match:
  POST /api/score/select-players - Select batting and bowling players
  POST /api/score/add-run - Update runs
  POST /api/score/add-wicket - Update wickets
  POST /api/score/end-innings - Complete innings
  → Points table automatically updates
```

#### 4. View Standings

```
GET /api/points-table/standings/:tournamentId
- Team1: 2 points (1 win)
- Team2: 0 points
- Team3: 2 points (1 win)
- Team4: 0 points
```

#### 5. Generate Semifinals

```
POST /api/fixtures/generate-semifinals/:tournamentId
- SF1: Team1 vs Team4
- SF2: Team3 vs Team2
```

#### 6. Play Semifinals

- Continue with same scoring process
- Winners automatically qualify for finals

#### 7. Generate Finals

```
POST /api/fixtures/generate-finals/:tournamentId
- Final: Winner1 vs Winner2
```

#### 8. Play Final & Declare Winner

```
Complete final match
GET /api/fixtures/winner/:tournamentId
- Returns tournament winner
- Shows final statistics
```

## Data Flow: Match Completion to Points Update

### Group Stage Match Completion

```
1. Match concludes with a winner
2. completeMatch() function called in scoreController
3. Points table updated:
   - Winner: +2 points, +1 win, +1 match played
   - Loser: +0 points, +1 loss, +1 match played
4. Rankings recalculated
5. Standings page reflects changes immediately
```

### Statistics Update

```
1. Player batting/bowling stats recorded in:
   - match_batsmen table (runs, SR, 4s, 6s)
   - match_bowlers table (wickets, economy, avg)
2. Statistics calculated on demand via API
3. Displayed in statistics and summary pages
```

## Key Algorithms

### Semifinal Generation

```
1. Get top 2 teams from each group (by points, then wins)
2. Create semifinals:
   - SF1: GroupA[1st] vs GroupB[2nd]
   - SF2: GroupB[1st] vs GroupA[2nd]
3. Store in matches table with stage='SEMI_FINAL'
```

### Final Generation

```
1. Fetch winners of both semifinals
2. Create final match
3. Stage set to 'FINAL'
4. Tournament winner determined after final
```

### Points Calculation

```
Win: 2 points
Tie: 1 point each
Loss: 0 points

Tiebreaker: Head-to-head record, then wins
```

## Statistics Calculations

### Strike Rate

```
(Total Runs × 100) / Total Balls Faced
Minimum 20 balls for inclusion in rankings
```

### Bowling Economy Rate

```
(Runs Conceded × 6) / Balls Bowled
Lower is better (runs per over)
```

### Win Percentage

```
((Wins × 2 + Ties) × 100) / (Matches × 2)
```

## Error Handling

### Group Stage Incomplete

```
Error: "Cannot generate semifinals - not all group matches completed"
Solution: Complete remaining group matches first
```

### Insufficient Teams

```
Error: "Not enough teams in groups for semifinals"
Solution: Ensure minimum 2 teams per group
```

### Duplicate Generation

```
Error: "Semifinals have already been generated"
Solution: Cannot regenerate - use existing semifinals
```

## Best Practices

1. **Always complete group stage before semifinals**
   - Check completion status via `GET /api/points-table/completion-status/`

2. **View standings before generating semifinals**
   - Verify qualified teams are as expected

3. **Check statistics in real-time**
   - Monitor top performers as matches progress

4. **Use tournament summary for final announcements**
   - Beautiful presentation of results

5. **Backup tournament data**
   - Keep database backups before advancing stages

## Future Enhancements

Potential additions:

- Man of the Match awards
- Toss decision tracking
- Weather/venue information
- Player milestones (50-run mark, 5-wicket haul)
- Tournament-wide records
- Mobile app integration
- Live commentary features
- Betting/prediction system
