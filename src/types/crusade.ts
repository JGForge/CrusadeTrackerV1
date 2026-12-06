export type Alliance = "Gatebreakers" | "Marauders" | "Desecrators";

export type CrusadeRank =
  | "Battle-ready"
  | "Blooded"
  | "Battle-hardened"
  | "Heroic"
  | "Legendary"
  | string;

export interface Profile {
  id: string;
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

/** Global campaign phase row (optional table; see schema_v2_1_campaign_state.sql) */
export interface CampaignState {
  id: number;
  campaign_name: string;
  current_phase: number;
  final_conflict_active: boolean;
  updated_at?: string;
}

export interface CrusadeForce {
  id: string;
  user_id?: string;
  owner_id: string;
  name: string;
  faction: string;
  subfaction: string | null;
  alliance: Alliance;
  detachments: string[];
  detachment_points: number;
  supply_limit: number;
  rp_bank: number;
  wins: number;
  losses: number;
  battles_played: number;
  faction_notes: string | null;
  endeavors?: ForceEndeavor[];
  oathsworn_campaign?: ForceOathswornCampaign | null;
  narrative_notes?: string | null;
  created_at?: string;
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
  points: number;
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

export interface MissionRecord {
  id: string;
  table_name: string;
  mission_number: string;
  title: string;
  layout_name: string | null;
  layout_image_url: string | null;
  briefing: string | null;
  allowed_phases: number[];
  roll_code?: string;
  phase?: number;
}

export interface FactionCrusadeEntry {
  id: string;
  faction: string;
  entry_type:
    | "Agenda"
    | "Faction Rule"
    | "Battle Honour"
    | "Crusade Relic"
    | "Oathsworn Campaign"
    | "Endeavour Imperative";
  title: string;
  unit_filter: string;
  cp_bonus: number;
  description: string;
}

/** Custodes Magisterium Lex Ultima endeavor on a force */
export interface ForceEndeavor {
  title: string;
  imperative?: string; // First / Second / Third
  status: "active" | "completed" | "failed" | "locked";
  description: string;
}

/** Active SM / SW Oathsworn campaign on a force */
export interface ForceOathswornCampaign {
  name: string;
  faction: string;
  status: "active" | "completed" | "failed";
  battles_required: number;
  battles_completed: number;
  description: string;
  bonus_agendas?: string[];
}

export interface LiveUnitTracker {
  warp: number;
  kills: number;
  destroyed: boolean;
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
  battle_log: string[];
  victor_force_id: string | null;
  created_at?: string;
}
