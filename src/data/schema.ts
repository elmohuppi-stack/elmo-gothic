import { z } from 'zod';

const vec3 = z.tuple([z.number(), z.number(), z.number()]);
const positive = z.number().positive();

export const playerSchema = z.strictObject({
  height: positive,
  radius: positive,
  walkSpeed: positive,
  runSpeed: positive,
  sprintSpeed: positive,
  stanceSpeed: positive,
  acceleration: positive,
  airAcceleration: positive,
  turnSpeed: positive,
  jumpHeight: positive,
  coyoteTime: z.number().min(0),
  jumpBufferTime: z.number().min(0),
  gravity: positive,
  maxFallSpeed: positive,
  maxSlopeDegrees: z.number().min(0).max(89),
  maxStepHeight: z.number().min(0),
  stepClimbSpeed: positive,
});

export const cameraSchema = z.strictObject({
  fieldOfView: positive,
  distance: positive,
  targetHeight: positive,
  startPitch: z.number(),
  minPitch: z.number(),
  maxPitch: z.number(),
  sensitivity: positive,
  gamepadSpeed: positive,
  keyTurnSpeed: positive,
  collisionRadius: positive,
  /** seitlicher Versatz im Kampf in m, damit die Figur den Gegner nicht verdeckt */
  combatShoulder: z.number().min(0),
  returnSpeed: positive,
  heightFollowSpeed: positive,
  hidePlayerBelow: z.number().min(0),
});

/** Stellen im Schlagclip in s: Beginn und Ende des Trefferfensters, Ende der Bewegung */
const swingSchema = z.strictObject({ hit: positive, follow: positive, end: positive });

export const animationSchema = z.strictObject({
  walkClipStride: positive,
  runClipStride: positive,
  sprintClipStride: positive,
  walkCycle: positive,
  runCycle: positive,
  sprintCycle: positive,
  blendLift: z.number().min(0),
  paceSmoothing: positive,
  fadeTime: positive,
  fallDelay: z.number().min(0),
  minAirTimeForLanding: z.number().min(0),
  landTime: z.number().min(0),
  landClipRatio: positive,
  combat: z.strictObject({
    fadeIn: positive,
    fadeOut: positive,
    light: swingSchema,
    backhand: swingSchema,
    heavy: swingSchema,
    thrust: swingSchema,
    spin: swingSchema,
    counter: swingSchema,
    readyClip: positive,
    dodgeClip: positive,
    hurtClip: positive,
    brokenClip: positive,
    downClip: positive,
    fallTime: positive,
    dodgeLift: z.number().min(0),
    dodgeLean: z.number().min(0),
  }),
});

const hexColor = z.string().regex(/^#[0-9a-f]{6}$/i);

/** Feste Lichtstimmungen; später steuert sie die Spieluhr. */
export const moodsSchema = z
  .array(
    z
      .strictObject({
        id: z.string(),
        sunDirection: vec3,
        sunColor: hexColor,
        sunIntensity: positive,
        ambientIntensity: positive,
        groundColor: hexColor,
        fogColor: hexColor,
        skyColor: hexColor,
        fogStart: z.number().min(0),
        fogEnd: positive,
      })
      .refine((mood) => mood.fogEnd > mood.fogStart && mood.sunDirection[1] < 0),
  )
  .min(1);

export const renderSchema = z.strictObject({
  stepSmoothing: positive,
  maxPixelRatio: positive,
  shadowMapSize: z.int().positive(),
  shadowExtent: positive,
});

const boxSchema = z.union([
  z.strictObject({ id: z.string(), position: vec3, size: vec3, color: z.string() }),
  z.strictObject({
    id: z.string(),
    ramp: z.strictObject({ start: vec3, angle: z.number().min(1).max(89), length: positive, width: positive }),
    color: z.string(),
  }),
]);

export const levelSchema = z.strictObject({
  spawn: z.strictObject({ position: vec3, yaw: z.number() }),
  killHeight: z.number(),
  boxes: z.array(boxSchema),
  dummies: z.array(
    z.strictObject({ id: z.string(), position: vec3, radius: positive, height: positive, color: z.string() }),
  ),
});

/** Spieluhr: Startzeit, Tempo und welche Stimmung ab wann gilt (Minuten seit Mitternacht). */
export const clockSchema = z
  .strictObject({
    startMinutes: z.number().min(0).lt(1440),
    minutesPerSecond: positive,
    schedule: z
      .array(z.strictObject({ from: z.int().min(0).lt(1440), mood: z.string() }))
      .min(1)
      .refine((entries) => entries.every((entry, i) => i === 0 || entry.from > (entries[i - 1]?.from ?? -1)), {
        message: 'Zeiten müssen aufsteigend und ohne Doppelung sein',
      }),
  });

/** Umgebungsgeräusche ohne Audiodateien: Windstärke je Stimmung, Böen und Klangfarbe. */
export const ambienceSchema = z.strictObject({
  filterHz: positive,
  gustRateHz: positive,
  gustDepth: z.number().min(0).max(1),
  windLevel: z.record(z.string(), z.number().min(0).max(1)),
  /** Vogelrufe: Lautstärke je Stimmung, Pause zwischen den Rufen in s, Tonhöhe von bis */
  birds: z.strictObject({
    level: z.record(z.string(), z.number().min(0).max(1)),
    gap: z.tuple([positive, positive]),
    hz: z.tuple([positive, positive]),
  }),
});

const attackTiming = z.strictObject({
  windup: positive,
  active: positive,
  recover: positive,
  damage: positive,
  reach: positive,
  halfAngle: z.number().min(1).max(180),
  advance: z.number().min(0),
  stuns: z.boolean(),
});

/** Kampfwerte: Zeiten in Sekunden. */
export const combatSchema = z.strictObject({
  bufferTime: z.number().min(0),
  /** ab dieser Haltedauer ist es ein schwerer Angriff */
  holdTime: positive,
  /** weiches Zielen: so weit neben der Kamerarichtung wird der Gegner noch angenommen, in Grad (0 = aus) */
  aimCone: z.number().min(0).max(180),
  /** so nah dreht sich der Block von selbst zum Gegner, in m */
  blockAimRange: positive,
  dummyHp: positive,
  dummyDownTime: positive,
  playerHp: positive,
  heal: z.strictObject({ regen: z.number().min(0), delay: z.number().min(0) }),
  retryDelay: positive,
  stamina: z.strictObject({
    max: positive,
    light: positive,
    heavy: positive,
    thrust: positive,
    spin: positive,
    counter: positive,
    dodge: positive,
    blockPerDamage: positive,
    regen: positive,
    blockRegen: z.number().min(0).max(1),
    delay: z.number().min(0),
  }),
  blockJolt: positive,
  parryTime: z.number().min(0),
  parryRest: z.number().min(0),
  counterTime: z.number().min(0),
  blockHalfAngle: z.number().min(1).max(180),
  dodge: z
    .strictObject({ time: positive, safe: z.number().min(0), recover: z.number().min(0), speed: positive })
    .refine((dodge) => dodge.safe <= dodge.time + dodge.recover, { message: 'Schutz darf nicht länger dauern als das Ausweichen' }),
  stagger: z.strictObject({ time: positive, guardBroken: positive, push: z.number().min(0) }),
  light: attackTiming,
  heavy: attackTiming,
  thrust: attackTiming,
  spin: attackTiming,
  counter: attackTiming,
});

/** Das Tier: Werte für Sicht, Tempo und Angriff; Zeiten in Sekunden, Winkel in Grad. */
export const beastSchema = z.strictObject({
  hp: positive,
  radius: positive,
  /** Trefferfläche für Schläge, dem langen Körper entsprechend, in m */
  hurtRadius: positive,
  height: positive,
  spawn: z.strictObject({ position: vec3, yaw: z.number() }),
  walkSpeed: positive,
  chaseSpeed: positive,
  turnSpeed: positive,
  sight: positive,
  movingSight: z.number().min(0),
  sightCone: z.number().min(1).max(180),
  senseRange: z.number().min(0),
  loseTime: positive,
  warnTime: z.number().min(0),
  returnRange: positive,
  attackRange: positive,
  attackHalfAngle: z.number().min(1).max(180),
  damage: positive,
  windup: positive,
  strike: positive,
  recover: positive,
  downTime: positive,
  stunTime: positive,
  stunGuard: z.number().min(0),
  /** so nah kommen sich Tier und Figur höchstens, Mitte zu Mitte, in m */
  bodyGap: positive,
});

const impact = z.strictObject({
  /** so lange steht das Spiel beim Treffer still, in s */
  stop: z.number().min(0).max(0.2),
  /** Kamera-Ruck in m */
  shake: z.number().min(0),
});

/** Rückmeldung bei Treffern: nur Darstellung, ohne Einfluss auf Schaden und Reichweite. */
export const feedbackSchema = z.strictObject({
  light: impact,
  heavy: impact,
  thrust: impact,
  spin: impact,
  counter: impact,
  parried: impact,
  blocked: impact,
  hurt: impact,
  shakeTime: positive,
  flashTime: positive,
  sparkCount: z.int().positive(),
  sparkTime: positive,
  ringTime: positive,
  trailTime: positive,
  /** Rückfedern des Tiers: Neigung in Grad, Versatz in m, Abklingen je s, Schwingungen je s */
  recoil: z.strictObject({ tilt: z.number().min(0), offset: z.number().min(0), decay: positive, frequency: positive }),
  /** Bewegung des Tiers: Sprungweite und -höhe in m, Beginn des Sprungs als Anteil des Ausholens */
  beast: z.strictObject({
    leap: positive,
    leapHeight: z.number().min(0),
    leapStart: z.number().min(0.1).max(0.95),
    pullBack: z.number().min(0),
    snout: positive,
    walkStride: positive,
    runStride: positive,
  }),
});

export type CombatConfig = z.infer<typeof combatSchema>;
const soundLayer = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('noise'), seconds: positive, filterHz: positive, q: positive, attack: positive, gain: positive }),
  z.strictObject({ kind: z.literal('tone'), seconds: positive, fromHz: positive, toHz: positive, attack: positive, gain: positive, wave: z.enum(['sine', 'triangle', 'square', 'sawtooth']) }),
]);
const cue = z.strictObject({ gain: positive, layers: z.array(soundLayer).min(1) });

/** Kampfgeräusche als Beschreibung, ohne Audiodateien. */
export const soundsSchema = z.strictObject({
  masterGain: positive,
  cues: z.strictObject({ swing: cue, dodge: cue, hit: cue, blocked: cue, parried: cue, special: cue, hurt: cue, fall: cue, growl: cue, snarl: cue, snap: cue, yelp: cue }),
});

export type SoundsConfig = z.infer<typeof soundsSchema>;
export type SoundCue = keyof SoundsConfig['cues'];
export type FeedbackConfig = z.infer<typeof feedbackSchema>;
export type BeastData = z.infer<typeof beastSchema>;
export type PlayerConfig = z.infer<typeof playerSchema>;
export type CameraConfig = z.infer<typeof cameraSchema>;
export type RenderConfig = z.infer<typeof renderSchema>;
export type Mood = z.infer<typeof moodsSchema>[number];
export type AmbienceConfig = z.infer<typeof ambienceSchema>;
export type ClockConfig = z.infer<typeof clockSchema>;
export type LevelData = z.infer<typeof levelSchema>;
export type LevelBox = LevelData['boxes'][number];

/** Tastenübersicht für Menü und Tastenhilfe. */
export const controlsSchema = z.array(
  z.strictObject({
    title: z.string().min(1),
    entries: z.array(z.strictObject({ keys: z.string().min(1), action: z.string().min(1) })).min(1),
  }),
);

export type ControlGroups = z.infer<typeof controlsSchema>;
