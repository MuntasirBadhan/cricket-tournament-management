# Cricket Tournament Management System

A complete web-based cricket tournament management system with real-time scoring, points table updates, and comprehensive statistics tracking.

## Features

### ✅ Completed Features (v1.0)

#### Tournament Management

- ✅ Create tournaments with custom configurations
- ✅ Generate groups for group-stage tournaments
- ✅ Automatic fixture generation (round-robin)
- ✅ Real-time points table updates after every match
- ✅ Semifinal generation based on points table standings
- ✅ Final match creation
- ✅ Tournament winner declaration

#### Scoring System

- ✅ Live match scoring with toss management
- ✅ Innings tracking (1st and 2nd innings)
- ✅ Wicket management
- ✅ Over-by-over scoring
- ✅ Match completion and result recording

#### Statistics & Awards

- ✅ **Top Scorer**: Based on total runs across tournament
- ✅ **Top Wicket Taker**: Based on total wickets with economy consideration
- ✅ **Best Strike Rate**: Based on runs/balls ratio (minimum 20 balls)
- ✅ Player-specific detailed statistics
- ✅ Real-time statistics updates

#### User Interface

- ✅ Dashboard for tournament management
- ✅ Points table display with group standings
- ✅ Statistics dashboard with leaderboards
- ✅ Tournament summary with final results
- ✅ Responsive design for mobile and desktop
- ✅ Beautiful UI with animations

## Project Structure

```
short-tournament/
├── backend/
│   ├── config/
│   │   └── db.js                          # Database connection
│   ├── controllers/
│   │   ├── tourController.js              # Tournament CRUD
│   │   ├── teamController.js              # Team management
│   │   ├── playerController.js            # Player management
│   │   ├── groupController.js             # Group generation
│   │   ├── fixtureController.js           # Fixture + Semifinal + Final
│   │   ├── matchController.js             # Match details
│   │   ├── scoreController.js             # Live scoring
│   │   ├── pointsTableController.js       # Points table (NEW)
│   │   └── statisticsController.js        # Statistics (NEW)
│   ├── routes/
│   │   ├── tourRoutes.js
│   │   ├── teamRoutes.js
│   │   ├── playerRoutes.js
│   │   ├── groupRoutes.js
│   │   ├── fixtureRoutes.js
│   │   ├── matchRoutes.js
│   │   ├── scoreRoutes.js
│   │   ├── pointsTableRoutes.js           # Points table routes (NEW)
│   │   └── statisticsRoutes.js            # Statistics routes (NEW)
│   ├── server.js
│   ├── schema.sql
│   ├── package.json
│   └── .env
├── frontend/
│   ├── pages/
│   │   ├── dashboard.html
│   │   ├── createTournament.html
│   │   ├── match.html
│   │   ├── scoreboard.html
│   │   ├── standings.html                 # Points table page (NEW)
│   │   ├── statistics.html                # Statistics page (NEW)
│   │   └── tournament-summary.html        # Results page (NEW)
│   ├── js/
│   │   ├── dashboard.js
│   │   ├── createTournament.js
│   │   ├── match.js
│   │   └── scoreboard.js
│   ├── css/
│   │   ├── style.css
│   │   └── dashboard.css
│   └── index.html
├── TOURNAMENT_GUIDE.md                    # Complete user guide (NEW)
├── API_REFERENCE.md                       # API documentation (NEW)
├── README.md                              # This file
└── schema.sql
```

## Installation & Setup

### Prerequisites

- Node.js (v14 or higher)
- MySQL (v5.7 or higher)
- npm or yarn

### Step 1: Backend Setup

```bash
cd backend
npm install
```

### Step 2: Database Setup

```bash
# Create a MySQL database
mysql -u root -p
CREATE DATABASE cricket_tournament;
USE cricket_tournament;
source schema.sql;
```

### Step 3: Environment Configuration

Create `.env` file in backend directory:

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=cricket_tournament
PORT=5000
NODE_ENV=development
```

### Step 4: Start the Server

```bash
npm start
```

Server will run on `http://localhost:5000`

## Database Schema

### Core Tables

- `tournaments` - Tournament configuration
- `teams` - Team information
- `players` - Player details
- `groups` - Group divisions

### Match Tables

- `matches` - Match records (GROUP, SEMI_FINAL, FINAL stages)
- `match_setup` - Toss and innings setup
- `match_scores` - Innings and scoring data
- `match_batsmen` - Batting statistics
- `match_bowlers` - Bowling statistics

### Points Table

- `points_table` - Tournament standings (auto-updated after matches)

All tables have proper foreign key relationships and constraints.

## API Endpoints Overview

### Points Table API

```
GET    /api/points-table/group/:tournamentId/:groupId
GET    /api/points-table/standings/:tournamentId
GET    /api/points-table/qualified/:tournamentId
GET    /api/points-table/completion-status/:tournamentId
```

### Fixture API

```
POST   /api/fixtures/generate/:tournamentId
POST   /api/fixtures/generate-semifinals/:tournamentId (NEW)
POST   /api/fixtures/generate-finals/:tournamentId (NEW)
GET    /api/fixtures/winner/:tournamentId (NEW)
GET    /api/fixtures/status/:tournamentId (NEW)
```

### Statistics API

```
GET    /api/statistics/top-scorers/:tournamentId/:limit
GET    /api/statistics/top-wicket-takers/:tournamentId/:limit
GET    /api/statistics/best-strike-rates/:tournamentId/:limit/:minBalls
GET    /api/statistics/tournament/:tournamentId
GET    /api/statistics/player/:playerId/:tournamentId
```

See [API_REFERENCE.md](API_REFERENCE.md) for complete documentation.

## Usage Guide

### 1. Create a Tournament

1. Go to Homepage
2. Click "Create Tournament"
3. Enter tournament details:
   - Name
   - Number of teams
   - Overs per match
   - Type (Group Stage or Knockout)
4. Click "Create"

### 2. Register Teams & Players

1. From Dashboard, enter team name
2. Click "Register Team"
3. Click "Add Player" for each team
4. Enter player details (name, role)

### 3. Generate Groups & Fixtures

1. Click "Generate Groups" (if group stage)
2. Click "Generate Fixtures"
3. All group matches are created automatically

### 4. Play Matches

1. Click on a match to open scoring interface
2. Enter toss details
3. Select batsmen and bowlers
4. Score runs, extras, wickets
5. End innings when complete
6. Complete match to update points table

### 5. View Standings & Statistics

1. **Click "View Standings"** to see points table
   - Shows team rankings by group
   - Click "Generate Semifinals" when group stage completes

2. **Click "View Statistics"** to see player awards
   - Top Scorers
   - Top Wicket Takers
   - Best Strike Rates

### 6. Tournament Progression

**After Group Stage:**

- All group matches must be completed
- Click "Generate Semifinals" on standings page
- Semifinals created: SF1 (A1 vs B2), SF2 (B1 vs A2)

**After Semifinals:**

- Click "Generate Finals"
- Final created: Winner1 vs Winner2

**Final Match:**

- Play the final
- Tournament winner automatically declared
- View on "Tournament Summary" page

### 7. View Tournament Results

1. Click "Tournament Summary"
2. See:
   - Tournament winner with trophy animation
   - Final match result
   - Top performers
   - Tournament progress

## File Descriptions

### New Files Added (June 24, 2026)

**Backend Controllers:**

- `pointsTableController.js` - Manages points table queries
- `statisticsController.js` - Calculates and retrieves statistics

**Backend Routes:**

- `pointsTableRoutes.js` - Routes for points table endpoints
- `statisticsRoutes.js` - Routes for statistics endpoints

**Frontend Pages:**

- `standings.html` - Points table display
- `statistics.html` - Statistics and leaderboards
- `tournament-summary.html` - Final results

**Documentation:**

- `TOURNAMENT_GUIDE.md` - Complete user guide
- `API_REFERENCE.md` - API documentation

## Key Features Explained

### Points Table Auto-Update

When a match completes, points are automatically updated:

- **Win**: +2 points, +1 to wins
- **Tie**: +1 point, +1 to ties
- **Loss**: +0 points, +1 to losses

Standings are immediately recalculated and sorted.

### Semifinal Bracket

Based on group standings:

- **SF1**: 1st of Group A vs 2nd of Group B
- **SF2**: 1st of Group B vs 2nd of Group A

Ensures fair cross-group matchups.

### Statistics Calculation

All statistics are calculated in real-time from match data:

- **Strike Rate** = (Runs × 100) / Balls (min 20 balls)
- **Economy** = (Runs × 6) / Balls Bowled
- **Average** = Runs / Outs or Wickets / Matches

## Troubleshooting

### Database Connection Error

```
Error: connect ECONNREFUSED 127.0.0.1:3306
Solution: Ensure MySQL is running and .env has correct credentials
```

### Port Already in Use

```
Error: listen EADDRINUSE: address already in use :::5000
Solution: Change PORT in .env or kill process using port 5000
```

### Semifinals Cannot be Generated

```
Error: Not all group stage matches have been completed
Solution: Complete all remaining group matches first
```

### Statistics Not Showing

```
No data in statistics page
Solution: Ensure matches are completed and scoring data exists
```

## Performance Considerations

- Points table queries: ~50-100ms
- Statistics calculations: ~100-200ms
- Large tournaments (20+ teams): Consider indexing
- Database backups recommended before major stages

## Security Considerations

⚠️ **Current Version**: No authentication implemented

For production, add:

1. User authentication (JWT)
2. Input validation
3. SQL injection prevention (already using prepared statements)
4. Rate limiting
5. CORS configuration
6. HTTPS enforcement

## Future Enhancements

Potential features to add:

- [ ] Man of the Match awards
- [ ] Player performance ratings
- [ ] Tournament records/history
- [ ] Live commentary
- [ ] Mobile app (React Native)
- [ ] Real-time notifications
- [ ] Historical data export
- [ ] Advanced statistics (partnerships, bowling figures)
- [ ] Team comparisons
- [ ] Venue management
- [ ] Weather integration

## Contributing

To contribute to this project:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

This project is open source and available under the MIT License.

## Support

For issues or questions:

1. Check [TOURNAMENT_GUIDE.md](TOURNAMENT_GUIDE.md) for usage help
2. Check [API_REFERENCE.md](API_REFERENCE.md) for API details
3. Check browser console for errors
4. Check server logs for backend issues

## Version History

### v1.0 (June 24, 2026)

- Complete tournament management system
- Points table with auto-updates
- Semifinal and final generation
- Statistics and leaderboards
- Tournament summary page
- Complete API documentation
- Responsive UI design

### v0.5 (Previous)

- Basic tournament setup
- Team and player management
- Match scoring
- Fixture generation

## Database Backup

```bash
# Backup database
mysqldump -u root -p cricket_tournament > backup.sql

# Restore database
mysql -u root -p cricket_tournament < backup.sql
```

## Performance Tips

1. **Indexing**: Add indexes on frequently queried columns
2. **Caching**: Implement Redis for standings cache
3. **Pagination**: Add limit/offset for large datasets
4. **Database Optimization**: Regular maintenance and optimization

## Contact & Credits

Created as a comprehensive cricket tournament management solution.
Perfect for college tournaments, club championships, and local cricket leagues.

---

**Last Updated**: June 24, 2026
**Version**: 1.0
