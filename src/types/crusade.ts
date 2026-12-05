export type Alliance = "Gatebreakers" | "Marauders" | "Desecrators";

export type CrusadeRank =
  | "Battle-Ready"
  | "Blooded"
  | "Battle-Hardened"
  | "Heroic"
  | "Legendary";

export type ScoringMode = "Mission Scoring" | "11e Cards" | "Tandem [150 VP Cap]";

export interface HellscapeRule {
  id: string;
  title: string;
  effect: string;
}

export interface CampaignAgenda {
  id: string;
  name: string;
  xpReward: number;
  description: string;
}

export interface Profile {
  id: string;
  discord_id: string | null;
  display_name: string;
  username: string;
  avatar_url: string | null;
  alliance: Alliance | null;
  is_admin: boolean;
}

export interface CampaignState {
  id: number;
  campaign_name: string;
  current_phase: number;
  final_conflict_active: boolean;
  munitorium_owner: Alliance | null;
  comms_center_owner: Alliance | null;
  launch_tower_owner: Alliance | null;
  crash_landing_owner: Alliance | null;
  hellscape_rules: HellscapeRule[];
  agendas: CampaignAgenda[];
  updated_at: string;
}

export interface MissionRecord {
  id: string;
  phase: number;
  table_type: "Symmetrical" | "Table A" | "Table B";
  roll_code: string;
  name: string;
  layout: string;
  scoring_method: string;
  briefing: string;
}

export interface CrusadeForce {
  id: string;
  user_id: string;
  force_name: string;
  alliance: Alliance;
  faction: string;
  detachment: string;
  detachment_points: number;
  force_disposition: string;
  armageddon_enabled: boolean;
  supply_limit: number;
  requisition_points: number;
  battles_played: number;
  victories: number;
  crash_landing_phase2_uses: number;
  crash_landing_phase3_uses: number;
}

export interface UnitRecord {
  id: string;
  force_id: string;
  user_id: string;
  name: string;
  custom_name: string | null;
  keywords: string[];
  base_pts: number;
  total_pts: number;
  wargear: string[];
  enhancements: string[];
  crusade_stats: Record<string, number | string>;
  attached_to_name: string | null;
  xp: number;
  rank: CrusadeRank;
  battles_played: number;
  battles_survived: number;
  kills: number;
  crusade_points: number;
  battle_honours: string[];
  relics: string[];
  battle_scars: string[];
  is_unbound_adversary: boolean;
}

export interface LiveUnitState {
  unitId: string;
  name: string;
  warpCounters: number;
  killsInMatch: number;
  destroyed: boolean;
  markedForGreatness: boolean;
  isUnboundAdversary: boolean;
}

export interface MatchEvent {
  id: string;
  round: number;
  text: string;
  timestamp: string;
}

export interface MatchLiveState {
  battleRound: number;
  attackerCP: number;
  defenderCP: number;
  attackerPrimaryVP: number;
  attackerSecondaryVP: number;
  defenderPrimaryVP: number;
  defenderSecondaryVP: number;
  unitStates: Record<string, LiveUnitState>;
  eventLog: MatchEvent[];
}

export interface MatchRecord {
  id: string;
  created_by: string | null;
  attacker_force_id: string | null;
  defender_force_id: string | null;
  attacker_name: string;
  defender_name: string;
  attacker_alliance: Alliance;
  defender_alliance: Alliance;
  phase: number;
  points_cap: number;
  launch_tower_challenge: boolean;
  crash_landing_battle: boolean;
  mission_id: string | null;
  mission_name: string;
  mission_layout: string;
  roll_log: string[];
  scoring_mode: ScoringMode;
  attacker_agendas: string[];
  defender_agendas: string[];
  status: "setup" | "live" | "post_battle" | "completed";
  live_state: MatchLiveState;
  post_battle_summary: Record<string, unknown> | null;
  created_at: string;
}
