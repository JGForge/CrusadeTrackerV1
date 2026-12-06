export type Alliance = "Gatebreakers" | "Marauders" | "Desecrators";

export type ScoringMode = "fixed" | "tactical" | "primary" | string;

export type ActiveTab =
  | "overview"
  | "forces"
  | "setup"
  | "live"
  | "postbattle"
  | "admin";

export interface Profile {
  id: string;
  /** Primary display field used by SPA components */
  display_name?: string | null;
  discord_username: string | null;
  discord_id: string | null;
  avatar_url: string | null;
  alliance: Alliance;
  is_admin: boolean;
}

export interface HellscapeRuleItem {
  id: string;
  title: string;
  effect: string;
}

export interface CampaignAgendaItem {
  id: string;
  name: string;
  xpReward: number;
  description: string;
}

export interface CampaignState {
  id: number;
  campaign_name: string;
  current_phase: number;
  final_conflict_active: boolean;
  /** Optional — tile ownership lives on campaign_tiles in schema_v2 */
  munitorium_owner?: Alliance | null;
  comms_center_owner?: Alliance | null;
  launch_tower_owner?: Alliance | null;
  crash_landing_owner?: Alliance | null;
  hellscape_rules?: HellscapeRuleItem[];
  agendas?: CampaignAgendaItem[];
  updated_at?: string;
}

export interface CrusadeForce {
  id: string;
  user_id?: string;
  owner_id: string;
  name: string;
  force_name?: string;
  faction: string;
  subfaction: string | null;
  alliance: Alliance;
  detachments: string[];
  detachment_points: number;
  supply_limit: number;
  /** Canonical column in schema_v2 */
  rp_bank: number;
  /** Alias used by SPA ForceManager / PostBattleWizard */
  requisition_points?: number;
  /** Canonical column */
  wins: number;
  /** Alias used by SPA components */
  victories?: number;
  losses: number;
  battles_played: number;
  faction_notes: string | null;
}

export interface HonourOrRelic {
  title: string;
  description: string;
  cp_value: number;
}

export interface CrusadeUnit {
  id: string;
  force_id: string;
  name: string;
  unit_type: string;
  faction_keywords: string[];
  /** Alias used by SPA components */
  keywords?: string[];
  points: number;
  /** Alias used by SPA components */
  total_pts?: number;
  xp: number;
  rank: string;
  crusade_points: number;
  kills: number;
  battles_survived: number;
  is_warlord: boolean;
  is_epic_hero: boolean;
  is_titanic: boolean;
  is_unbound_adversary: boolean;
  battle_honours: HonourOrRelic[];
  battle_scars: HonourOrRelic[];
  relics: HonourOrRelic[];
  equipment_notes: string | null;
}

/** Alias preferred by SPA components (ForceManager, PostBattleWizard, etc.) */
export type UnitRecord = CrusadeUnit;

export interface MissionRecord {
  id: string;
  table_name: string;
  mission_number: string;
  title: string;
  layout_name: string | null;
  layout_image_url: string | null;
  briefing: string | null;
  allowed_phases: number[];
  /** Optional roll code used by mission roller */
  roll_code?: string;
  phase?: number;
}

export interface FactionCrusadeEntry {
  id: string;
  faction: string;
  entry_type: "Agenda" | "Faction Rule" | "Battle Honour" | "Crusade Relic";
  title: string;
  unit_filter: string;
  cp_bonus: number;
  description: string;
}

export interface LiveUnitTracker {
  warp: number;
  kills: number;
  destroyed: boolean;
}

/** Richer live-unit shape used by LiveTableCompanion */
export interface LiveUnitState {
  unitId: string;
  name?: string;
  warpCounters: number;
  kills: number;
  destroyed: boolean;
  isUnboundAdversary?: boolean;
  forceSide?: "attacker" | "defender";
}

export interface MatchLiveState {
  units: Record<string, LiveUnitState>;
  attackerPrimary: number;
  attackerSecondary: number;
  defenderPrimary: number;
  defenderSecondary: number;
  attackerCp: number;
  defenderCp: number;
  events?: string[];
  hotseatEnabled?: boolean;
}

export interface MatchRecord {
  id: string;
  match_code: string;
  status: "setup" | "live" | "completed";
  phase: number;
  points_cap: number;
  attacker_force_id: string;
  defender_force_id: string;
  mission_id: string | null;
  mission_snapshot: MissionRecord | null;
  tile_flags: {
    munitorum: boolean;
    comms: boolean;
    launchTower: boolean;
    crashLanding: boolean;
  };
  attacker_agendas: FactionCrusadeEntry[];
  defender_agendas: FactionCrusadeEntry[];
  hotseat_enabled: boolean;
  attacker_cp: number;
  defender_cp: number;
  attacker_primary: number;
  attacker_secondary: number;
  defender_primary: number;
  defender_secondary: number;
  unit_live_state: Record<string, LiveUnitTracker>;
  /** SPA live table shape */
  live_state?: MatchLiveState | null;
  scoring_mode?: ScoringMode | null;
  battle_log: string[];
  victor_force_id: string | null;
  created_at?: string;
}
