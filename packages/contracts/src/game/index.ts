export * from './established-roleplay';
import { tokenSizeSchema, footprintCells, hasPosition, type TokenSize } from './battlemap';
export * from './battlemap';
import { npcPlaceholderSchema, type NpcPlaceholder } from './npc-placeholder';
import { portraitFrameSchema, type PortraitFrame } from '../portrait-frame';
export * from './npc-placeholder';
import type { NarrativePreferences } from './narrative-corrections';
export * from './narrative-corrections';
import {
  worldItemDefinitionsSchema,
  worldItemRulesSchema,
  worldItemStateSchema,
  npcItemStockSchema,
  type WorldItemDefinition,
  type WorldItemRules,
  type WorldItemState,
  type NpcItemStock,
} from './world-items';
import {
  turnRulesSchema,
  turnFenceSchema,
  turnProjectionSchema,
  movementTraceSchema,
  actorFeedbackSchema,
  type TurnRules,
  type TurnController,
  type TurnProjection,
} from './turns';
export * from './turns';
import {
  sceneCompositionSchema,
  characterAnimationSchema,
  type SceneComposition,
  type CharacterAnimation,
} from './visual-authoring';
export * from './visual-authoring';
import {
  narrativeConstraintsSchema,
  narrativePublicTurnSchema,
  type NarrativeConstraints,
  type NarrativePremise,
  type NarrativeCanon,
  type NarrativePublicTurn,
} from './narrative';
export * from './narrative';
import {
  supportingNpcPolicySchema,
  supportingNpcCardSchema,
  type SupportingNpcPolicy,
  type SupportingNpcCard,
} from './supporting';
export * from './supporting';
import { frozenArtBindingsSchema, type FrozenArtBinding } from './art';
export * from './art';
import {
  npcCognitionSchema,
  npcSocialReactionSchema,
  npcPersonalitySchema,
  npcNoticeSchema,
  npcUtteranceSchema,
  npcAuthoredFactSchema,
  npcGoalDefinitionSchema,
  npcPromiseTemplateSchema,
  npcBeliefRevisionSchema,
  npcPromisedActionSchema,
} from './living';
import type {
  LivingNpcMemory,
  NpcNotice,
  PrivateNpcNotice,
  NpcUtterance,
  PrivateNpcUtterance,
} from './living';
export * from './living';
import { z } from 'zod';
export const bundledGameAssetManifest = {
  id: 'observatory-prototype-atlas-v1',
  sha256: 'dbfdb127d64aabc022b094d261ecb3825a1760e4301e3f2abeb73f9cd0c47886',
} as const;
export const gameAssetManifestSchema = z
  .object({
    id: z.literal(bundledGameAssetManifest.id),
    sha256: z.literal(bundledGameAssetManifest.sha256),
  })
  .strict();

export const gameIdSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[\w-]+$/)
  .refine(
    (id) => !Object.prototype.hasOwnProperty.call(Object.prototype, id),
    'Reserved identifier',
  );
export const gamePointSchema = z
  .object({ x: z.number().int().min(0).max(63), y: z.number().int().min(0).max(63) })
  .strict();
export const gameActionSchema = z
  .object({
    kind: z.enum([
      'move_to',
      'hit',
      'push',
      'wait',
      'inspect',
      'talk',
      'distract',
      'pick_up',
      'drop',
      'consume',
      'give',
      'unlock',
      'open',
      'close',
      'lock',
      'knock',
      'communicate',
      'transition',
      'travel',
      'defend',
      'flee',
    ]),
    targetId: gameIdSchema.optional(),
    itemId: gameIdSchema.optional(),
    target: gamePointSchema.optional(),
    channel: z.enum(['say', 'whisper']).optional(),
    observationIds: z.array(z.string().min(1).max(200)).min(1).max(4).optional(),
  })
  .strict()
  .superRefine((action, ctx) => {
    if (action.kind === 'communicate') {
      if (
        !action.channel ||
        !action.observationIds ||
        new Set(action.observationIds).size !== action.observationIds.length
      )
        ctx.addIssue({
          code: 'custom',
          message: 'Communication requires channel and unique observation references',
        });
    } else if (action.channel !== undefined || action.observationIds !== undefined)
      ctx.addIssue({ code: 'custom', message: 'Only communicate accepts speech references' });
    const noTarget = ['wait', 'defend', 'flee'].includes(action.kind);
    if (
      noTarget &&
      (action.targetId !== undefined || action.itemId !== undefined || action.target !== undefined)
    )
      ctx.addIssue({ code: 'custom', message: 'Action accepts no target' });
    if (action.kind === 'move_to') {
      if (!action.target || action.targetId !== undefined || action.itemId !== undefined)
        ctx.addIssue({ code: 'custom', message: 'Movement requires only a target point' });
    } else if (action.kind === 'drop') {
      if (!action.targetId || !action.target || action.itemId !== undefined)
        ctx.addIssue({
          code: 'custom',
          message: 'Drop requires only an owned item and target point',
        });
    } else if (!noTarget) {
      if (!action.targetId || action.target !== undefined)
        ctx.addIssue({ code: 'custom', message: 'Action requires an entity or exit target' });
      if (action.kind === 'give' && !action.itemId)
        ctx.addIssue({ code: 'custom', message: 'Give requires an item' });
      if (!['give', 'unlock', 'lock'].includes(action.kind) && action.itemId !== undefined)
        ctx.addIssue({ code: 'custom', message: 'Action does not accept an item' });
    }
  });
export type GameAction = z.infer<typeof gameActionSchema>;
export type GamePoint = z.infer<typeof gamePointSchema>;
export const gameMoveSchema = z
  .object({
    turnFence: turnFenceSchema.optional(),
    inputSeq: z.number().int().nonnegative(),
    movementGeneration: z.number().int().nonnegative(),
    target: gamePointSchema,
  })
  .strict();
export type GameMove = z.infer<typeof gameMoveSchema>;
export const gameIntentSchema = z
  .object({
    encounterId: gameIdSchema,
    generation: z.number().int().nonnegative(),
    round: z.number().int().positive(),
    intentRevision: z.number().int().positive(),
    action: gameActionSchema,
    ready: z.boolean(),
  })
  .strict();
export type GameIntentInput = z.infer<typeof gameIntentSchema>;
export type GameError =
  | 'FORBIDDEN'
  | 'STALE_STATE'
  | 'OUT_OF_RANGE'
  | 'PATH_BLOCKED'
  | 'TARGET_UNAVAILABLE'
  | 'WRONG_MODE'
  | 'ROUND_LOCKED'
  | 'RATE_LIMITED'
  | 'INVALID_ACTION';
export const gameLabelTranslationsSchema = z
  .object({
    uk: z.string().trim().min(1).max(120).optional(),
    en: z.string().trim().min(1).max(120).optional(),
    ru: z.string().trim().min(1).max(120).optional(),
  })
  .strict();
export type GameLabelTranslations = z.infer<typeof gameLabelTranslationsSchema>;
export const unresolvedScenePresenceSchema = z
  .object({
    kind: z.literal('unspecified_opening'),
    sourceMapId: gameIdSchema,
    sourceSceneId: gameIdSchema,
    sourceChecksum: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();
export type UnresolvedScenePresence = z.infer<typeof unresolvedScenePresenceSchema>;
/** Planned from the story text: this character is not in the opening scene. Applied when a game starts. */
export const plannedPresenceSchema = z
  .object({ mode: z.enum(['later', 'beyond']), hint: z.string().trim().max(300).optional() })
  .strict();
export type PlannedPresence = z.infer<typeof plannedPresenceSchema>;
export interface GameEntityBase {
  /** Server-private opening provenance. Never part of public projection or NPC knowledge. */
  unresolvedScenePresence?: UnresolvedScenePresence;
  plannedPresence?: PlannedPresence;

  lifeState?: import('./lifecycle').ActorLifeState;
  /** Changes on any lifecycle transition, invalidating pre-incapacity jobs even after revival. */
  lifeRevision?: number;
  npcPlaceholder?: NpcPlaceholder;
  item?: WorldItemState;
  /** Private author-approved provisioning capability. */
  itemStock?: NpcItemStock;
  vitality?: number;
  maxVitality?: number;
  movementTrace?: { sequence: number; points: GamePoint[] };
  feedback?: { kind: 'hit' | 'push'; sequence: number; dx: number; dy: number };
  publicProfile?: {
    role: string;
    description: string;
    appearance: string;
    /** Already-public author presentation, never biography or secrets. */
    personality?: string;
    greeting?: string;
    /** Which part of the portrait to show in round/square frames. */
    portraitFrame?: PortraitFrame;
    /** The author's uploaded portrait; served only through the authorized per-actor endpoint. */
    portraitAssetId?: string;
  };
  tokenSize?: TokenSize;
  characterAnimation?: CharacterAnimation;
  supportingNpc?: SupportingNpcCard;
  id: string;
  kind: 'player' | 'npc' | 'item' | 'door';
  label?: string;
  labelTranslations?: GameLabelTranslations;
  visual?: 'key' | 'token' | 'journal' | 'door' | 'keeper' | 'traveler';
  mapId: string;
  revision: number;
  ownerId?: string;
  publicCondition?: string;
  locked?: boolean;
  open?: boolean;
  keyId?: string;
  inventory?: string[];
  movementGeneration?: number;
  lastInputSeq?: number;
  path?: GamePoint[];
  lastMoveTick?: number;
  encounterId?: string;
  knownIds?: string[];
}
export type PositionedGameEntity = GameEntityBase &
  GamePoint & { spatialMode?: undefined; sceneId?: undefined };
export type LocationOnlyGameEntity = GameEntityBase & {
  spatialMode: 'location_only';
  sceneId: string;
  x?: never;
  y?: never;
};
export type GameEntity = PositionedGameEntity | LocationOnlyGameEntity;
export const scenePresenceSchema = z
  .object({
    version: z.literal(1),
    entrySceneId: gameIdSchema,
    scenes: z
      .array(
        z
          .object({
            id: gameIdSchema,
            participantIds: z.array(gameIdSchema),
            evidence: z
              .object({
                kind: z.enum(['authored_scene', 'accepted_story_plan', 'committed_event']),
                reference: z.string().trim().min(1).max(500),
              })
              .strict(),
          })
          .strict(),
      )
      .min(1)
      .max(50),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (
      new Set(value.scenes.map((s) => s.id)).size !== value.scenes.length ||
      !value.scenes.some((s) => s.id === value.entrySceneId)
    )
      ctx.addIssue({ code: 'custom', message: 'Invalid scene identities' });
    const ids = value.scenes.flatMap((s) => s.participantIds);
    if (new Set(ids).size !== ids.length)
      ctx.addIssue({ code: 'custom', message: 'Duplicate scene participant' });
  });
export type ScenePresence = z.infer<typeof scenePresenceSchema>;
export const locationImageSchema = z
  .object({ revisionId: z.uuid(), sha256: z.string().regex(/^[a-f0-9]{64}$/) })
  .strict();
export interface GameMap {
  spatialMode?: 'location_only';
  scenePresence?: ScenePresence;
  locationImage?: z.infer<typeof locationImageSchema>;

  description?: string;
  composition?: SceneComposition;
  spatialGrounding?: MapSpatialGrounding;
  backgroundMode?: 'schematic';
  sceneProfile?: 'observatory-interior-v1' | 'observatory-roof-v1';
  id: string;
  label?: string;
  labelTranslations?: GameLabelTranslations;
  width: number;
  height: number;
  blocked: GamePoint[];
  spawns: GamePoint[];
  exits: {
    id: string;
    x: number;
    y: number;
    label?: string;
    labelTranslations?: GameLabelTranslations;
    destinationMapId: string;
    destination: GamePoint;
    doorId?: string;
  }[];
  revision: number;
}
export interface RoundIntent {
  revision: number;
  action: GameAction;
  ready: boolean;
}
export interface GameEncounter {
  id: string;
  policy?: { maxRounds: number; planningMs: number };
  pendingJoinIds?: string[];
  endVotes?: string[];
  coordinatorId?: string;
  mapId: string;
  generation: number;
  round: number;
  phase: 'planning' | 'completed';
  participants: string[];
  area: { x: number; y: number; width: number; height: number };
  deadlineMs: number;
  intents: Record<string, RoundIntent>;
}
export const objectiveConditionSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('party_owns_item'), itemId: gameIdSchema }).strict(),
  z.object({ kind: z.literal('door_open'), doorId: gameIdSchema }).strict(),
  z.object({ kind: z.literal('door_unlocked'), doorId: gameIdSchema }).strict(),
  z.object({ kind: z.literal('party_reaches_map'), mapId: gameIdSchema }).strict(),
]);
export type ObjectiveCondition = z.infer<typeof objectiveConditionSchema>;
const objectiveCopySchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().min(1).max(1000),
    epilogue: z.string().trim().min(1).max(2000),
  })
  .strict();
const objectiveLocalesSchema = z
  .object({
    uk: objectiveCopySchema.optional(),
    en: objectiveCopySchema.optional(),
    ru: objectiveCopySchema.optional(),
  })
  .strict();
export const objectiveDefinitionSchema = objectiveCopySchema
  .extend({
    id: gameIdSchema,
    translations: objectiveLocalesSchema.optional(),
    completion: z
      .object({
        mode: z.enum(['all', 'any']),
        conditions: z.array(objectiveConditionSchema).min(1).max(8),
      })
      .strict(),
  })
  .strict();
export const objectiveDefinitionsSchema = z
  .array(objectiveDefinitionSchema)
  .max(8)
  .refine(
    (items) => new Set(items.map((item) => item.id)).size === items.length,
    'Duplicate objective ID',
  );
export type ObjectiveDefinition = z.infer<typeof objectiveDefinitionSchema>;
const publicObjectiveCopySchema = objectiveCopySchema
  .omit({ epilogue: true })
  .extend({ epilogue: z.string().max(2000).optional() })
  .strict();
export const objectiveProjectionSchema = publicObjectiveCopySchema
  .extend({
    id: gameIdSchema,
    status: z.enum(['active', 'achieved']),
    achievedTick: z.number().int().nonnegative().safe().optional(),
    translations: z
      .object({
        uk: publicObjectiveCopySchema.optional(),
        en: publicObjectiveCopySchema.optional(),
        ru: publicObjectiveCopySchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.status === 'achieved'
        ? value.achievedTick !== undefined && value.epilogue !== undefined
        : value.achievedTick === undefined &&
          value.epilogue === undefined &&
          Object.values(value.translations ?? {}).every((copy) => copy.epilogue === undefined),
    'Invalid objective progress projection',
  );
export type ObjectiveProjection = z.infer<typeof objectiveProjectionSchema>;

/** An authored character who is not in the scene (yet): hidden from players until the story brings them in. */
export interface OffstageNpc {
  entity: GameEntity;
  /** What the character carries or sells (entities owned by them), restored on arrival. */
  items?: Record<string, GameEntity>;
  brain?: NpcBrain;
  /** later: arrives through the story; beyond: a god, spirit or voice that never stands in the scene. */
  mode: 'later' | 'beyond';
  /** What the author's text says about when or how they show up (never shown to players). */
  hint?: string;
}
export interface GameState {
  /** Server-private, requester-scoped presentation state; never included in player projections. */
  narrativePreferences?: Record<string, NarrativePreferences>;
  worldItemDefinitions?: WorldItemDefinition[];
  worldItemRules?: WorldItemRules;
  turnController?: TurnController;
  narrativePremise?: NarrativePremise;
  narrativeSource?: { versionId: string; checksum: string };
  narrativeConstraints?: NarrativeConstraints;
  narrativeCanon?: NarrativeCanon;
  supportingNpcPolicy?: SupportingNpcPolicy;
  supportingNpcAdmissions?: Record<string, { npcId: string; actorId: string; requestHash: string }>;
  objectives?: ObjectiveDefinition[];
  objectiveProgress?: Record<string, { achievedTick: number }>;
  artBindings?: FrozenArtBinding[];
  assetManifest?: typeof bundledGameAssetManifest;
  schemaVersion: 1;
  rulesetVersion: 'observatory-v1' | 'hybrid-v2' | 'hybrid-v3';
  startMapId?: string;
  npcBrains?: Record<string, NpcBrain>;
  offstage?: Record<string, OffstageNpc>;
  npcNotices?: PrivateNpcNotice[];
  npcUtterances?: PrivateNpcUtterance[];
  roundPolicy?: { maxRounds: number; planningMs: number };
  seed: number;
  tick: number;
  revision: number;
  maps: Record<string, GameMap>;
  entities: Record<string, GameEntity>;
  encounters: Record<string, GameEncounter>;
}
export interface GameEvent {
  kind: string;
  actorId?: string;
  targetId?: string;
  mapId?: string;
  code?: GameError;
  itemId?: string;
}
export interface GameResult {
  state: GameState;
  events: GameEvent[];
  error?: GameError;
}
export interface GameProjection {
  spatialRecoveryRequired?: boolean;
  turn?: TurnProjection;
  narrative?: { revision: number; turns: NarrativePublicTurn[] };
  /** The story's opening message shown before the first turn: the author's or the narrator's. */
  opening?: string;
  objectives?: ObjectiveProjection[];
  artBindings?: FrozenArtBinding[];
  assetManifest?: typeof bundledGameAssetManifest;
  schemaVersion: 1;
  rulesetVersion: string;
  tick: number;
  revision: number;
  actorId: string;
  map: GameMap;
  locations?: { id: string; label: string; labelTranslations?: GameLabelTranslations }[];
  entities: GameEntity[];
  inventory: GameEntity[];
  encounter?: GameEncounter;
  npcNotices?: NpcNotice[];
  npcUtterances?: NpcUtterance[];
  npcFactTopics?: { npcId: string; id: string; title: string }[];
  npcObligations?: {
    id: string;
    npcId: string;
    itemId?: string;
    promisedAction?: import('./living').NpcPromisedAction;
    status: 'proposed' | 'accepted' | 'fulfilled' | 'broken' | 'cancelled';
    remainingTicks: number;
  }[];
  nearbyEncounters?: {
    id: string;
    mapId: string;
    area: GameEncounter['area'];
    round: number;
    phase: 'planning';
    participantCount: number;
  }[];
}
export const npcProposalSchema = z
  .object({
    contextRevision: z.number().int().nonnegative(),
    mapRevision: z.number().int().nonnegative(),
    entityRevision: z.number().int().nonnegative(),
    deadlineTick: z.number().int().nonnegative(),
    targetRevision: z.number().int().nonnegative().optional(),
    encounterGeneration: z.number().int().nonnegative().optional(),
    round: z.number().int().positive().optional(),
    action: gameActionSchema,
  })
  .strict();
export type NpcProposal = z.infer<typeof npcProposalSchema>;
/** Image observations are advisory in RP play; they constrain initial placement, not free movement. */
export const mapSpatialGroundingSchema = z
  .object({
    version: z.literal(1),
    imageRevisionId: z.uuid(),
    imageSha256: z.string().regex(/^[a-f0-9]{64}$/),
    confidence: z.number().min(0).max(1),
    rows: z.array(z.string().regex(/^[.D#~X?]{24}$/)).length(24),
    doors: z
      .array(
        z
          .object({
            x: z.number().int().min(1).max(22),
            y: z.number().int().min(1).max(22),
            label: z.string().trim().min(1).max(100),
            open: z.boolean(),
          })
          .strict(),
      )
      .max(16)
      .optional(),
    landmarks: z
      .array(
        z
          .object({
            label: z.string().trim().min(1).max(100),
            kind: z.enum(['room', 'door', 'path', 'water', 'rock', 'furniture']),
            x: z.number().int().min(0).max(23),
            y: z.number().int().min(0).max(23),
            width: z.number().int().min(1).max(24),
            height: z.number().int().min(1).max(24),
          })
          .strict(),
      )
      .max(16),
  })
  .strict()
  .superRefine((v, ctx) => {
    for (const r of v.landmarks)
      if (r.x + r.width > 24 || r.y + r.height > 24)
        ctx.addIssue({ code: 'custom', message: 'Landmark outside map' });
  });
export type MapSpatialGrounding = z.infer<typeof mapSpatialGroundingSchema>;
function validateSpatialMap(
  m: {
    spatialMode?: 'location_only';
    scenePresence?: ScenePresence;
    spawns: unknown[];
    blocked: unknown[];
    exits: unknown[];
    spatialGrounding?: unknown;
    composition?: unknown;
  },
  ctx: z.RefinementCtx,
) {
  if (m.spatialMode === 'location_only') {
    if (
      !m.scenePresence ||
      m.spawns.length ||
      m.blocked.length ||
      m.exits.length ||
      m.spatialGrounding ||
      m.composition
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Location-only maps require scene presence and no invented geometry',
      });
  } else if (!m.spawns.length || m.scenePresence)
    ctx.addIssue({
      code: 'custom',
      message: 'Positioned maps require spawns and no scene-presence override',
    });
}
function validateSpatialEntity(
  e: {
    spatialMode?: 'location_only';
    sceneId?: string;
    x?: number;
    y?: number;
    patrolTarget?: unknown;
    movementTrace?: unknown;
  },
  ctx: z.RefinementCtx,
) {
  if (e.spatialMode === 'location_only') {
    if (!e.sceneId || e.x !== undefined || e.y !== undefined || e.patrolTarget || e.movementTrace)
      ctx.addIssue({ code: 'custom', message: 'Location-only entities cannot have coordinates' });
  } else if (e.x === undefined || e.y === undefined || e.sceneId !== undefined)
    ctx.addIssue({ code: 'custom', message: 'Positioned entities require coordinates' });
}
export const gameMapSchema = z
  .object({
    description: z.string().trim().max(6000).optional(),
    id: gameIdSchema,
    label: z.string().trim().min(1).max(120).optional(),
    labelTranslations: gameLabelTranslationsSchema.optional(),
    composition: sceneCompositionSchema.optional(),
    spatialGrounding: mapSpatialGroundingSchema.optional(),
    spatialMode: z.literal('location_only').optional(),
    scenePresence: scenePresenceSchema.optional(),
    locationImage: locationImageSchema.optional(),
    backgroundMode: z.literal('schematic').optional(),
    sceneProfile: z.enum(['observatory-interior-v1', 'observatory-roof-v1']).optional(),
    width: z.number().int().min(1).max(64),
    height: z.number().int().min(1).max(64),
    blocked: z.array(gamePointSchema).max(4096),
    spawns: z.array(gamePointSchema).max(4),
    exits: z
      .array(
        z
          .object({
            id: gameIdSchema,
            x: z.number().int().min(0).max(63),
            y: z.number().int().min(0).max(63),
            label: z.string().trim().min(1).max(120).optional(),
            labelTranslations: gameLabelTranslationsSchema.optional(),
            destinationMapId: gameIdSchema,
            destination: gamePointSchema,
            doorId: gameIdSchema.optional(),
          })
          .strict(),
      )
      .max(32),
    revision: z.number().int().nonnegative(),
  })
  .strict()
  .superRefine((m, ctx) => {
    validateSpatialMap(m, ctx);
    for (const p of [...m.blocked, ...m.spawns, ...m.exits])
      if (p.x >= m.width || p.y >= m.height)
        ctx.addIssue({ code: 'custom', message: 'Coordinate outside map' });
  });
export const playableVersionSchema = z
  .object({
    schemaVersion: z.literal(1),
    rulesetVersion: z.enum(['observatory-v1', 'hybrid-v2', 'hybrid-v3']),
    maps: z.array(gameMapSchema).min(1).max(16),
  })
  .strict()
  .superRefine((v, ctx) => {
    const ids = new Set(v.maps.map((m) => m.id));
    if (ids.size !== v.maps.length) ctx.addIssue({ code: 'custom', message: 'Duplicate map id' });
    for (const m of v.maps)
      for (const e of m.exits)
        if (!ids.has(e.destinationMapId))
          ctx.addIssue({ code: 'custom', message: 'Unknown destination map' });
  });
/** Wire entities deliberately exclude server-only path, memory, and inventory fields. */
export const gamePublicEntitySchema = z
  .object({
    npcPlaceholder: npcPlaceholderSchema.optional(),
    item: worldItemStateSchema.optional(),
    id: gameIdSchema,
    lifeState: z.enum(['conscious', 'unconscious', 'dead']).optional(),
    vitality: z.number().int().min(0).max(100).optional(),
    maxVitality: z.number().int().min(1).max(100).optional(),
    movementTrace: movementTraceSchema.optional(),
    feedback: actorFeedbackSchema.optional(),
    kind: z.enum(['player', 'npc', 'item', 'door']),
    supportingNpc: supportingNpcCardSchema.optional(),
    label: z.string().trim().min(1).max(120).optional(),
    labelTranslations: gameLabelTranslationsSchema.optional(),
    publicProfile: z
      .object({
        role: z.string().max(120),
        description: z.string().max(4000),
        appearance: z.string().max(4000),
        personality: z.string().max(4000).optional(),
        greeting: z.string().max(2000).optional(),
        portraitFrame: portraitFrameSchema.optional(),
        portraitAssetId: z.uuid().optional(),
      })
      .strict()
      .optional(),
    tokenSize: tokenSizeSchema.optional(),
    characterAnimation: characterAnimationSchema.optional(),
    visual: z.enum(['key', 'token', 'journal', 'door', 'keeper', 'traveler']).optional(),
    mapId: gameIdSchema,
    spatialMode: z.literal('location_only').optional(),
    sceneId: gameIdSchema.optional(),
    x: z.number().int().min(0).max(63).optional(),
    y: z.number().int().min(0).max(63).optional(),
    revision: z.number().int().nonnegative(),
    ownerId: gameIdSchema.optional(),
    publicCondition: z.string().max(500).optional(),
    locked: z.boolean().optional(),
    open: z.boolean().optional(),
    keyId: gameIdSchema.optional(),
    movementGeneration: z.number().int().nonnegative().optional(),
    lastInputSeq: z.number().int().nonnegative().optional(),
    encounterId: gameIdSchema.optional(),
  })
  .strict()
  .superRefine(validateSpatialEntity)
  .transform((entity): GameEntity => entity as GameEntity);
export const gamePublicEncounterSchema = z
  .object({
    id: gameIdSchema,
    policy: z
      .object({
        maxRounds: z.number().int().min(2).max(10),
        planningMs: z.number().int().min(5000).max(120000),
      })
      .strict()
      .optional(),
    pendingJoinIds: z.array(gameIdSchema).max(4).optional(),
    endVotes: z.array(gameIdSchema).max(24).optional(),
    coordinatorId: gameIdSchema.optional(),
    mapId: gameIdSchema,
    generation: z.number().int().nonnegative(),
    round: z.number().int().positive(),
    phase: z.enum(['planning', 'completed']),
    participants: z.array(gameIdSchema).min(1).max(24),
    area: z
      .object({
        x: z.number().int().min(0).max(63),
        y: z.number().int().min(0).max(63),
        width: z.number().int().min(1).max(64),
        height: z.number().int().min(1).max(64),
      })
      .strict(),
    deadlineMs: z.number().int().nonnegative().safe(),
    intents: z
      .record(
        gameIdSchema,
        z
          .object({
            revision: z.number().int().positive(),
            action: gameActionSchema,
            ready: z.boolean(),
          })
          .strict(),
      )
      .refine((v) => Object.keys(v).length <= 24),
  })
  .strict();
export const gameProjectionSchema = z
  .object({
    spatialRecoveryRequired: z.boolean().optional(),
    turn: turnProjectionSchema.optional(),
    narrative: z
      .object({
        revision: z.number().int().nonnegative(),
        turns: z.array(narrativePublicTurnSchema).max(16),
      })
      .strict()
      .optional(),
    opening: z.string().max(20000).optional(),
    objectives: z.array(objectiveProjectionSchema).max(8).optional(),
    assetManifest: gameAssetManifestSchema.optional(),
    artBindings: frozenArtBindingsSchema.optional(),
    schemaVersion: z.literal(1),
    rulesetVersion: z.enum(['observatory-v1', 'hybrid-v2', 'hybrid-v3']),
    tick: z.number().int().nonnegative().safe(),
    revision: z.number().int().nonnegative().safe(),
    actorId: gameIdSchema,
    map: gameMapSchema,
    locations: z
      .array(
        z
          .object({
            id: gameIdSchema,
            label: z.string().max(120),
            labelTranslations: gameLabelTranslationsSchema.optional(),
          })
          .strict(),
      )
      .optional(),
    entities: z.array(gamePublicEntitySchema).min(1),
    inventory: z.array(gamePublicEntitySchema),
    encounter: gamePublicEncounterSchema.optional(),
    npcUtterances: z.array(npcUtteranceSchema).max(32).optional(),
    npcFactTopics: z
      .array(
        z
          .object({ npcId: gameIdSchema, id: z.string().max(100), title: z.string().max(120) })
          .strict(),
      )
      .optional(),
    npcNotices: z.array(npcNoticeSchema).max(32).optional(),
    npcObligations: z
      .array(
        z
          .object({
            id: z.string().max(100),
            npcId: gameIdSchema,
            itemId: gameIdSchema.optional(),
            promisedAction: npcPromisedActionSchema.optional(),
            status: z.enum(['proposed', 'accepted', 'fulfilled', 'broken', 'cancelled']),
            remainingTicks: z.number().int().nonnegative(),
          })
          .strict(),
      )
      .max(128)
      .optional(),
    nearbyEncounters: z
      .array(
        z
          .object({
            id: gameIdSchema,
            mapId: gameIdSchema,
            area: z
              .object({
                x: z.number().int().min(0).max(63),
                y: z.number().int().min(0).max(63),
                width: z.number().int().min(1).max(64),
                height: z.number().int().min(1).max(64),
              })
              .strict(),
            round: z.number().int().positive(),
            phase: z.literal('planning'),
            participantCount: z.number().int().min(1).max(24),
          })
          .strict(),
      )
      .max(16)
      .optional(),
  })
  .strict()
  .superRefine((p, ctx) => {
    const invalid = (message: string) => ctx.addIssue({ code: 'custom', message });
    const ids = new Set(p.entities.map((e) => e.id));
    if (ids.size !== p.entities.length || !ids.has(p.actorId))
      invalid('Missing actor or duplicate entities');
    for (const e of p.entities) {
      if (
        e.mapId !== p.map.id ||
        (hasPosition(e) &&
          (e.x + footprintCells(e) > p.map.width || e.y + footprintCells(e) > p.map.height)) ||
        (e.spatialMode === 'location_only') !== (p.map.spatialMode === 'location_only') ||
        e.ownerId !== undefined
      )
        invalid('Invalid visible entity');
      if (
        e.id !== p.actorId &&
        (e.movementGeneration !== undefined || e.lastInputSeq !== undefined)
      )
        invalid('Private actor input state');
    }
    const itemIds = new Set<string>();
    for (const e of p.inventory) {
      if (
        e.kind !== 'item' ||
        e.ownerId !== p.actorId ||
        ids.has(e.id) ||
        itemIds.has(e.id) ||
        e.movementGeneration !== undefined ||
        e.lastInputSeq !== undefined
      )
        invalid('Invalid private inventory');
      itemIds.add(e.id);
    }
    if (p.encounter) {
      const e = p.encounter;
      if (
        e.mapId !== p.map.id ||
        !e.participants.includes(p.actorId) ||
        new Set(e.participants).size !== e.participants.length
      )
        invalid('Invalid encounter membership');
      for (const [id, intent] of Object.entries(e.intents)) {
        if (!e.participants.includes(id)) invalid('Intent outside encounter');
        if (id !== p.actorId && intent.action.kind !== 'wait') invalid('Private future intent');
      }
    }
  });
export const gameEnvelopeSchema = z
  .object({
    type: z.enum(['snapshot', 'delta']),
    campaign: z
      .object({
        title: z.string().max(120).nullable(),
        playableVersionId: z.string().uuid().nullable(),
        sourceRevision: z.number().int().nonnegative().nullable(),
      })
      .strict()
      .optional(),
    paused: z.boolean().optional(),
    streamId: z.string().min(1).max(300),
    projectionRevision: z.number().int().nonnegative().safe(),
    baseProjectionRevision: z.number().int().nonnegative().safe().optional(),
    connectionEpoch: z.number().int().nonnegative().safe(),
    serverNowMs: z.number().int().nonnegative().safe().optional(),
    projection: gameProjectionSchema,
  })
  .strict()
  .superRefine((envelope, ctx) => {
    if (envelope.projectionRevision !== envelope.projection.revision)
      ctx.addIssue({ code: 'custom', message: 'Projection revision mismatch' });
    if (envelope.type === 'delta' && envelope.baseProjectionRevision === undefined)
      ctx.addIssue({ code: 'custom', message: 'Delta requires a base revision' });
  });
export type GameEnvelope = z.infer<typeof gameEnvelopeSchema>;
export const gameVisualSchema = z.enum(['key', 'token', 'journal', 'door', 'keeper', 'traveler']);
const authoredLabel = z.string().trim().min(1).max(120);
export const authoredGameDraftSchema = z
  .object({
    worldItemDefinitions: worldItemDefinitionsSchema.optional(),
    worldItemRules: worldItemRulesSchema.optional(),
    turnRules: turnRulesSchema.optional(),
    narrativeConstraints: narrativeConstraintsSchema.optional(),
    supportingNpcPolicy: supportingNpcPolicySchema.optional(),
    objectives: objectiveDefinitionsSchema.optional(),
    schemaVersion: z.literal(1),
    title: authoredLabel,
    npcBehavior: z.literal('reactive-v1').optional(),
    startMapId: gameIdSchema,
    maps: z
      .array(
        z
          .object({
            id: gameIdSchema,
            label: authoredLabel,
            labelTranslations: gameLabelTranslationsSchema.optional(),
            composition: sceneCompositionSchema.optional(),
            spatialGrounding: mapSpatialGroundingSchema.optional(),
            spatialMode: z.literal('location_only').optional(),
            scenePresence: scenePresenceSchema.optional(),
            locationImage: locationImageSchema.optional(),
            backgroundMode: z.literal('schematic').optional(),
            sceneProfile: z.enum(['observatory-interior-v1', 'observatory-roof-v1']).optional(),
            description: z.string().trim().max(6000).optional(),
            sourceLocationId: z.string().min(1).max(80).optional(),
            width: z.number().int().min(5).max(32),
            height: z.number().int().min(5).max(32),
            blocked: z.array(gamePointSchema).max(1024),
            spawns: z.array(gamePointSchema).max(4),
            exits: z
              .array(
                z
                  .object({
                    id: gameIdSchema,
                    label: authoredLabel.optional(),
                    labelTranslations: gameLabelTranslationsSchema.optional(),
                    x: z.number().int().min(0).max(31),
                    y: z.number().int().min(0).max(31),
                    destinationMapId: gameIdSchema,
                    destination: gamePointSchema,
                    doorId: gameIdSchema.optional(),
                  })
                  .strict(),
              )
              .max(16),
          })
          .strict(),
      )
      .min(1)
      .max(4),
    objects: z
      .array(
        z
          .object({
            id: gameIdSchema,
            kind: z.enum(['item', 'door']),
            label: authoredLabel,
            labelTranslations: gameLabelTranslationsSchema.optional(),
            mapId: gameIdSchema,
            spatialMode: z.literal('location_only').optional(),
            sceneId: gameIdSchema.optional(),
            x: z.number().int().min(0).max(31).optional(),
            y: z.number().int().min(0).max(31).optional(),
            visual: z.enum(['key', 'token', 'journal', 'door']),
            publicProfile: z
              .object({
                role: z.string().max(120),
                description: z.string().max(4000),
                appearance: z.string().max(4000),
                personality: z.string().max(4000).optional(),
                greeting: z.string().max(2000).optional(),
              })
              .strict()
              .optional(),
            locked: z.boolean().optional(),
            open: z.boolean().optional(),
            keyId: gameIdSchema.optional(),
            ownerNpcId: gameIdSchema.optional(),
          })
          .strict(),
      )
      .max(32),
    npcs: z
      .array(
        z
          .object({
            id: gameIdSchema,
            npcPlaceholder: npcPlaceholderSchema.optional(),
            sourceNpcId: z.string().uuid().optional(),
            unresolvedScenePresence: unresolvedScenePresenceSchema.optional(),
            plannedPresence: plannedPresenceSchema.optional(),
            itemStock: npcItemStockSchema.optional(),
            label: authoredLabel,
            labelTranslations: gameLabelTranslationsSchema.optional(),
            mapId: gameIdSchema,
            spatialMode: z.literal('location_only').optional(),
            sceneId: gameIdSchema.optional(),
            x: z.number().int().min(0).max(31).optional(),
            y: z.number().int().min(0).max(31).optional(),
            visual: z.enum(['keeper', 'traveler']),
            publicProfile: z
              .object({
                role: z.string().max(120),
                description: z.string().max(4000),
                appearance: z.string().max(4000),
                personality: z.string().max(4000).optional(),
                greeting: z.string().max(2000).optional(),
                portraitFrame: portraitFrameSchema.optional(),
                portraitAssetId: z.uuid().optional(),
              })
              .strict()
              .optional(),
            tokenSize: tokenSizeSchema.optional(),
            characterAnimation: characterAnimationSchema.optional(),
            goal: z.enum(['patrol', 'help']),
            personality: npcPersonalitySchema.optional(),
            /** Author-only provenance permits clearing a source profile without erasing manual setup. */
            characterSource: z
              .object({
                version: z.literal(1),
                npcId: z.uuid(),
                baseline: z
                  .object({
                    goal: z.enum(['patrol', 'help']),
                    personality: npcPersonalitySchema.optional(),
                    initialGoals: z.array(npcGoalDefinitionSchema).max(4).optional(),
                    promiseTemplates: z.array(npcPromiseTemplateSchema).max(4).optional(),
                  })
                  .strict(),
              })
              .strict()
              .optional(),
            initialFacts: z.array(npcAuthoredFactSchema).max(16).optional(),
            initialGoals: z.array(npcGoalDefinitionSchema).max(4).optional(),
            promiseTemplates: z.array(npcPromiseTemplateSchema).max(4).optional(),
            initialKnowledge: z
              .array(
                z
                  .object({
                    entityId: gameIdSchema,
                    revealCondition: z.enum(['never', 'asked', 'trusted']),
                  })
                  .strict(),
              )
              .max(16)
              .optional(),
            patrolTarget: gamePointSchema.optional(),
          })
          .strict(),
      )
      .max(8),
    roundPolicy: z
      .object({
        maxRounds: z.number().int().min(2).max(10),
        planningMs: z.number().int().min(5000).max(120000),
      })
      .strict(),
  })
  .strict()
  .superRefine((d, ctx) => {
    for (const m of d.maps) validateSpatialMap(m, ctx);
    for (const e of [...d.objects, ...d.npcs]) validateSpatialEntity(e, ctx);
    for (const npc of d.npcs)
      if (
        npc.unresolvedScenePresence &&
        (npc.spatialMode !== 'location_only' ||
          npc.mapId !== npc.unresolvedScenePresence.sourceMapId ||
          npc.sceneId !== npc.unresolvedScenePresence.sourceSceneId)
      )
        ctx.addIssue({
          code: 'custom',
          message: 'Unresolved presence must match the original location-only singleton',
        });
  });

export type AuthoredGameDraft = z.infer<typeof authoredGameDraftSchema>;
export interface NpcMemoryFact {
  eventId: string;
  kind: 'item_taken' | 'actor_seen' | 'door_changed' | 'helped';
  targetId?: string;
  tick: number;
}
export interface NpcBrain {
  planSource?: { actorId: string; sourceObservationId: string };
  living?: LivingNpcMemory;
  waitingForPath?: boolean;
  planMapId?: string;
  movementGeneration?: number;
  traits: ('cautious' | 'helpful')[];
  goal: 'patrol' | 'help';
  patrolTarget?: GamePoint;
  facts: NpcMemoryFact[];
  plan: GameAction[];
  cursor: number;
  nextDecisionTick: number;
  generation: number;
}
export interface PlayablePackage {
  worldItemDefinitions?: WorldItemDefinition[];
  worldItemRules?: WorldItemRules;
  turnRules?: TurnRules;
  narrativePremise?: NarrativePremise;
  narrativeConstraints?: NarrativeConstraints;
  supportingNpcPolicy?: SupportingNpcPolicy;
  objectives?: ObjectiveDefinition[];
  artBindings?: FrozenArtBinding[];
  assetManifest: typeof bundledGameAssetManifest;
  schemaVersion: 1;
  rulesetVersion: 'hybrid-v2' | 'hybrid-v3';
  title: string;
  startMapId: string;
  maps: Record<string, GameMap>;
  entities: Record<string, GameEntity>;
  npcBrains: Record<string, NpcBrain>;
  offstage?: Record<string, OffstageNpc>;
  roundPolicy: { maxRounds: number; planningMs: number };
}

export const npcPlanProposalSchema = z
  .object({
    cognition: npcCognitionSchema.optional(),
    turnFence: turnFenceSchema.optional(),
    contextRevision: z.number().int().nonnegative(),
    mapRevision: z.number().int().nonnegative(),
    entityRevision: z.number().int().nonnegative(),
    brainGeneration: z.number().int().nonnegative(),
    deadlineTick: z.number().int().nonnegative(),
    actions: z.array(gameActionSchema).min(1).max(3),
    knowledgeRevision: z.number().int().nonnegative().optional(),
    beliefRevisions: z.array(npcBeliefRevisionSchema).max(4).optional(),
    socialReactions: z.array(npcSocialReactionSchema).max(4).optional(),
    targetRevisions: z
      .record(gameIdSchema, z.number().int().nonnegative())
      .refine((v) => Object.keys(v).length <= 3),
  })
  .strict();
export * from './story-turn';
export * from './lifecycle';

export * from './world-items';
