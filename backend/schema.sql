-- CRICKET TOURNAMENT MANAGEMENT DATABASE SCHEMA
-- Run this script in your phpMyAdmin SQL tab to create/update all tables.
-- This is the complete schema for the Cricket Tournament Management System
-- Tables are ordered by their dependencies to avoid foreign key constraint errors

-- 1. Create tournaments table (no dependencies)
CREATE TABLE IF NOT EXISTS `tournaments` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `total_teams` int(11) NOT NULL,
  `overs_per_match` int(11) NOT NULL DEFAULT 20,
  `group_count` int(11) DEFAULT 0,
  `qualification_type` varchar(50),
  `tournament_type` enum('GROUP_STAGE','KNOCK_OUT') DEFAULT 'GROUP_STAGE',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. Create groups table 
CREATE TABLE IF NOT EXISTS `groups` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `tournament_id` int(11) NOT NULL,
  `group_name` varchar(50) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `tournament_id` (`tournament_id`),
  CONSTRAINT `fk_groups_tournament` FOREIGN KEY (`tournament_id`) REFERENCES `tournaments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Create teams table (depends on tournaments and groups)
CREATE TABLE IF NOT EXISTS `teams` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `tournament_id` int(11) NOT NULL,
  `team_name` varchar(255) NOT NULL,
  `group_id` int(11) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `tournament_id` (`tournament_id`),
  KEY `group_id` (`group_id`),
  CONSTRAINT `fk_teams_tournament` FOREIGN KEY (`tournament_id`) REFERENCES `tournaments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_teams_group` FOREIGN KEY (`group_id`) REFERENCES `groups` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Create players table (depends on teams)
CREATE TABLE IF NOT EXISTS `players` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `team_id` int(11) NOT NULL,
  `player_name` varchar(255) NOT NULL,
  `player_role` varchar(50) DEFAULT 'Batsman',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `team_id` (`team_id`),
  CONSTRAINT `fk_players_team` FOREIGN KEY (`team_id`) REFERENCES `teams` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. Create matches table (depends on tournaments, groups, and teams)
CREATE TABLE IF NOT EXISTS `matches` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `tournament_id` int(11) NOT NULL,
  `group_id` int(11) DEFAULT NULL,
  `team1_id` int(11) NOT NULL,
  `team2_id` int(11) NOT NULL,
  `stage` varchar(50) DEFAULT 'GROUP',
  `match_status` enum('PENDING','LIVE','COMPLETED') DEFAULT 'PENDING',
  `winner_id` int(11) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `tournament_id` (`tournament_id`),
  KEY `group_id` (`group_id`),
  KEY `team1_id` (`team1_id`),
  KEY `team2_id` (`team2_id`),
  KEY `winner_id` (`winner_id`),
  CONSTRAINT `fk_matches_tournament` FOREIGN KEY (`tournament_id`) REFERENCES `tournaments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_matches_group` FOREIGN KEY (`group_id`) REFERENCES `groups` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_matches_team1` FOREIGN KEY (`team1_id`) REFERENCES `teams` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_matches_team2` FOREIGN KEY (`team2_id`) REFERENCES `teams` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_matches_winner` FOREIGN KEY (`winner_id`) REFERENCES `teams` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 6. Create match_setup table (depends on matches and teams)
CREATE TABLE IF NOT EXISTS `match_setup` (
  `match_id` int(11) NOT NULL PRIMARY KEY,
  `toss_winner_id` int(11) DEFAULT NULL,
  `toss_decision` varchar(10),
  `first_batting_team_id` int(11) DEFAULT NULL,
  `second_batting_team_id` int(11) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  CONSTRAINT `fk_match_setup_match` FOREIGN KEY (`match_id`) REFERENCES `matches` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_match_setup_toss_winner` FOREIGN KEY (`toss_winner_id`) REFERENCES `teams` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_match_setup_first_batting` FOREIGN KEY (`first_batting_team_id`) REFERENCES `teams` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_match_setup_second_batting` FOREIGN KEY (`second_batting_team_id`) REFERENCES `teams` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 7. Create match_scores table
CREATE TABLE IF NOT EXISTS `match_scores` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `match_id` int(11) NOT NULL,
  `innings_no` int(11) NOT NULL,
  `batting_team_id` int(11) NOT NULL,
  `runs` int(11) DEFAULT 0,
  `wickets` int(11) DEFAULT 0,
  `balls` int(11) DEFAULT 0,
  `current_over_balls` int(11) DEFAULT 0,
  `extras` int(11) DEFAULT 0,
  `target` int(11) DEFAULT NULL,
  `striker_id` int(11) DEFAULT NULL,
  `non_striker_id` int(11) DEFAULT NULL,
  `current_bowler_id` int(11) DEFAULT NULL,
  `prev_bowler_id` int(11) DEFAULT NULL,
  `status` enum('LIVE','COMPLETED') DEFAULT 'LIVE',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `match_id` (`match_id`),
  KEY `batting_team_id` (`batting_team_id`),
  KEY `fk_score_striker` (`striker_id`),
  KEY `fk_score_non_striker` (`non_striker_id`),
  KEY `fk_score_bowler` (`current_bowler_id`),
  KEY `fk_score_prev_bowler` (`prev_bowler_id`),
  CONSTRAINT `fk_match_scores_match` FOREIGN KEY (`match_id`) REFERENCES `matches` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_match_scores_batting_team` FOREIGN KEY (`batting_team_id`) REFERENCES `teams` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_score_striker` FOREIGN KEY (`striker_id`) REFERENCES `players` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_score_non_striker` FOREIGN KEY (`non_striker_id`) REFERENCES `players` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_score_bowler` FOREIGN KEY (`current_bowler_id`) REFERENCES `players` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_score_prev_bowler` FOREIGN KEY (`prev_bowler_id`) REFERENCES `players` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 8. Create match_batsmen table (depends on matches and players)
CREATE TABLE IF NOT EXISTS `match_batsmen` (
  `match_id` int(11) NOT NULL,
  `player_id` int(11) NOT NULL,
  `innings_no` int(11) NOT NULL,
  `runs` int(11) DEFAULT 0,
  `balls_faced` int(11) DEFAULT 0,
  `fours` int(11) DEFAULT 0,
  `sixes` int(11) DEFAULT 0,
  `out_status` enum('NOT_OUT','OUT','DID_NOT_BAT') DEFAULT 'DID_NOT_BAT',
  PRIMARY KEY (`match_id`,`player_id`,`innings_no`),
  KEY `player_id` (`player_id`),
  CONSTRAINT `fk_match_batsmen_match` FOREIGN KEY (`match_id`) REFERENCES `matches` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_match_batsmen_player` FOREIGN KEY (`player_id`) REFERENCES `players` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 9. Create match_bowlers table (depends on matches and players)
CREATE TABLE IF NOT EXISTS `match_bowlers` (
  `match_id` int(11) NOT NULL,
  `player_id` int(11) NOT NULL,
  `innings_no` int(11) NOT NULL,
  `balls_bowled` int(11) DEFAULT 0,
  `runs_conceded` int(11) DEFAULT 0,
  `wickets` int(11) DEFAULT 0,
  PRIMARY KEY (`match_id`,`player_id`,`innings_no`),
  KEY `player_id` (`player_id`),
  CONSTRAINT `fk_match_bowlers_match` FOREIGN KEY (`match_id`) REFERENCES `matches` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_match_bowlers_player` FOREIGN KEY (`player_id`) REFERENCES `players` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 10. Create points_table (depends on tournaments, groups, and teams)
CREATE TABLE IF NOT EXISTS `points_table` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `tournament_id` int(11) NOT NULL,
  `group_id` int(11) NOT NULL,
  `team_id` int(11) NOT NULL,
  `matches_played` int(11) DEFAULT 0,
  `wins` int(11) DEFAULT 0,
  `losses` int(11) DEFAULT 0,
  `points` int(11) DEFAULT 0,
  `net_run_rate` double DEFAULT 0.0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_tournament_group_team` (`tournament_id`, `group_id`, `team_id`),
  KEY `tournament_id` (`tournament_id`),
  KEY `group_id` (`group_id`),
  KEY `team_id` (`team_id`),
  CONSTRAINT `fk_points_tournament` FOREIGN KEY (`tournament_id`) REFERENCES `tournaments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_points_group` FOREIGN KEY (`group_id`) REFERENCES `groups` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_points_team` FOREIGN KEY (`team_id`) REFERENCES `teams` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
