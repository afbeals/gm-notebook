export type Point = { x: number; y: number };

export type Hotspot = {
  id: string;
  name: string;
  note: string;
  points: Point[];
  target?: { kind: 'scene' | 'rule' | 'character'; id: string };
};

export type Asset = {
  id: string;
  name: string;
  description: string;
  mediaType: string;
  fileName: string;
  hotspots: Hotspot[];
};

export type SceneChoice = { id: string; label: string; targetSceneId?: string; requiresChoiceId?: string };
export type PhaseTimerSettings = { start: 'manual' | 'automatic'; durationMs?: number };
export type PacingClock = { accruedMs: number; runningSince?: string };
export type TableTimer = PacingClock & { durationMs?: number };
export type SessionGroup = {
  id: string; name: string; characterIds: string[]; sceneId: string; step: number;
  reminder?: string; sceneClock?: TableTimer; revealed?: Record<string, number>;
};
export type ResourceDefinition = {
  id: string; name: string; ownerKinds: Character['kind'][]; initial: number; minimum?: number; maximum?: number;
};

export const sceneImageRoles = ['Environment', 'Map', 'NPC', 'Enemy', 'Treasure', 'Item', 'Other'] as const;
export type SceneImageRole = (typeof sceneImageRoles)[number];
export type SceneImage = { assetId: string; role: SceneImageRole };
export type SceneObject = { id: string; name: string; kind: 'Item' | 'Treasure'; notes: string };

export type EncounterPlan = {
  phases: { id: string; name: string; notes: string }[];
  tracks: { id: string; name: string; target: number }[];
  trackTurnOrder: boolean;
};

export type EncounterProgress = {
  phaseId?: string;
  values: Record<string, number>;
  turnOrder?: string[];
  turnIndex?: number;
};

export type CharacterSetup = {
  clan?: string;
  motivation?: string;
  vice?: string;
  past?: string;
  taoMove?: string;
  executionerId?: string;
  custom?: Record<string, string>;
};

export type CharacterFieldDefinition = {
  id: string;
  name: string;
  kind: 'text' | 'npc';
};

export type Scene = {
  id: string;
  name: string;
  description: string;
  cue: string;
  steps: string[];
  rich?: { description?: string; cue?: string; steps?: (string | null)[] };
  choices?: SceneChoice[];
  optional?: boolean;
  encounter?: EncounterPlan;
  images?: SceneImage[];
  characterIds?: string[];
  objects?: SceneObject[];
  assetId?: string;
};

export type Character = {
  id: string;
  name: string;
  kind: 'player' | 'npc' | 'enemy';
  description: string;
  dialogue: string;
  player?: string;
  setup?: CharacterSetup;
  assetId?: string;
};

export type Rule = {
  id: string;
  name: string;
  text: string;
  rich?: string;
};

export type DiceRules = {
  mode: 'individual' | 'shared';
  startingDice: number;
  sides: number;
  successFaces: number[];
};

export type RollDetails = {
  count: number;
  ones: number;
  faces: number[] | null;
  successes: number | null;
  ownerId: string;
  previous: number;
  next: number;
  ruleId?: string;
  requestId?: string;
  digital?: boolean;
};

export type AddendumTarget = { kind: 'scene' | 'rule'; id: string };

export type TaoState = { uses: number; stage: number };
export type PoolAction = {
  entryId: string;
  changes: { ownerId: string; previous: number; next: number }[];
  taoChanges?: { characterId: string; previous: TaoState; next: TaoState }[];
};

export type ClashRoll = {
  characterId: string;
  expectedPool: number;
  faces: number[];
  taoFace?: number;
  expectedTaoUses?: number;
  extraLoss?: number;
  isAttack?: boolean;
  side?: 'party' | 'threat';
};

export type ClashInput = {
  kind: 'coop' | 'pvp';
  rolls: ClashRoll[];
  threatFaces: number[];
  taoSixCounts: boolean;
  pvpZeroLossStacks: boolean;
};

export type JournalEntry = {
  id: string;
  kind: 'scene' | 'note' | 'roll' | 'undo' | 'session' | 'resource' | 'addendum' | 'clash' | 'pool';
  text: string;
  at: string;
  sceneId?: string;
  characterId?: string;
  roll?: RollDetails;
  poolAction?: PoolAction;
  clashInput?: ClashInput;
  correctsEntryId?: string;
  target?: AddendumTarget;
};

export type PoolChange = {
  entryId: string;
  ownerId: string;
  previous: number;
  next: number;
};

export type Session = {
  id: string;
  startedAt: string;
  endedAt?: string;
  pacingClock?: PacingClock;
  sceneId: string;
  step: number;
  pools: Record<string, number>;
  revealed?: Record<string, number>;
  journal: JournalEntry[];
  latestRoll?: PoolChange;
  latestPoolAction?: PoolAction;
  tao?: Record<string, TaoState>;
  encounters?: Record<string, EncounterProgress>;
  routeVisits?: Record<string, { name: string; sceneIds: string[] }>;
  groups?: SessionGroup[];
  activeGroupId?: string;
  sceneClock?: TableTimer;
  worldMinutes?: number;
  choiceIds?: string[];
  resourceValues?: Record<string, Record<string, number>>;
  prep?: { scenes: Scene[]; rules: Rule[]; characters: Character[]; dice: DiceRules; resources?: ResourceDefinition[]; phaseTimerSettings?: PhaseTimerSettings; characterFields?: CharacterFieldDefinition[] };
};

export type Campaign = {
  id: string;
  name: string;
  description: string;
  scenes: Scene[];
  characters: Character[];
  rules: Rule[];
  assets: Asset[];
  dice: DiceRules;
  resources?: ResourceDefinition[];
  phaseTimerSettings?: PhaseTimerSettings;
  characterFields?: CharacterFieldDefinition[];
  session?: Session;
  history: Session[];
};

export type CampaignSummary = Pick<Campaign, 'id' | 'name' | 'description'> & { active: boolean };

export type GameplayCommand =
  | { type: 'start' }
  | { type: 'end' }
  | { type: 'goTo'; sceneId: string; step?: number }
  | { type: 'next' }
  | { type: 'back' }
  | { type: 'addendum'; target: AddendumTarget; text: string }
  | { type: 'note'; text: string; characterId?: string }
  | { type: 'roll'; characterId?: string; count: number; ones?: number; faces?: number[]; digital?: boolean; ruleId?: string; expectedPool: number; requestId?: string }
  | { type: 'undoRoll'; entryId: string }
  | { type: 'adjustPool'; ownerId: string; value: number; expectedPool: number; reason: string }
  | ({ type: 'clash' } & ClashInput)
  | { type: 'undoPoolAction'; entryId: string }
  | { type: 'encounter'; action: 'phase'; phaseId: string }
  | { type: 'encounter'; action: 'track'; trackId: string; value: number }
  | { type: 'encounter'; action: 'saveOrder'; participantIds: string[] }
  | { type: 'encounter'; action: 'advanceOrder' }
  | { type: 'converge'; sceneId: string }
  | { type: 'splitGroup'; name: string; characterIds: string[] }
  | { type: 'switchGroup'; groupId: string }
  | { type: 'mergeGroup'; groupId: string }
  | { type: 'groupReminder'; groupId: string; text: string }
  | { type: 'pacingTimer'; action: 'pause' | 'resume' }
  | { type: 'phaseTimer'; action: 'start' | 'pause' | 'reset'; durationMs?: number | null }
  | { type: 'advanceWorldTime'; minutes: number; reason: string }
  | { type: 'choose'; choiceId: string; goToTarget?: boolean }
  | { type: 'followRoute'; choiceId: string }
  | { type: 'setResource'; characterId: string; resourceId: string; value: number; note?: string };

export type CampaignEdit = Pick<Campaign, 'name' | 'description' | 'scenes' | 'characters' | 'rules' | 'dice' | 'resources' | 'phaseTimerSettings' | 'characterFields'>;

export interface NotebookApi {
  copyCampaign(id: string, name: string, description: string): Promise<Campaign>;
  listCampaigns(): Promise<CampaignSummary[]>;
  createCampaign(name: string, description: string): Promise<Campaign>;
  trashCampaign(id: string): Promise<boolean>;
  loadCampaign(id: string): Promise<Campaign>;
  savePrep(id: string, prep: CampaignEdit): Promise<Campaign>;
  play(id: string, command: GameplayCommand): Promise<Campaign>;
  importAsset(id: string): Promise<Campaign | null>;
  replaceAsset(id: string, assetId: string): Promise<Campaign | null>;
  removeAsset(id: string, assetId: string): Promise<Campaign | null>;
  saveAsset(id: string, asset: Pick<Asset, 'id' | 'name' | 'description' | 'hotspots'>): Promise<Campaign>;
  exportCampaign(id: string): Promise<boolean>;
  restoreCampaign(): Promise<Campaign | null>;
}
