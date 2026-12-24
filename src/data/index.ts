import controls from './controls.json';
import ambience from './ambience.json';
import animation from './animation.json';
import camera from './camera.json';
import beast from './beast.json';
import combat from './combat.json';
import feedback from './feedback.json';
import clock from './clock.json';
import level from './level.json';
import moods from './moods.json';
import player from './player.json';
import render from './render.json';
import sounds from './sounds.json';
import ausschnittV1 from './world/ausschnitt_v1.json';
import testBlock from './world/test_block.json';
import { beastSchema, controlsSchema, ambienceSchema, animationSchema, cameraSchema, clockSchema, combatSchema, feedbackSchema, levelSchema, moodsSchema, playerSchema, renderSchema, soundsSchema } from './schema';
import { worldSchema } from './worldSchema';

const { combat: combatPose, ...motion } = animationSchema.parse(animation);
export const animationConfig = motion;
/** Zeitpunkte und Überblendung der Kampfclips */
export const combatPoseConfig = combatPose;
export const combatConfig = combatSchema.parse(combat);
export const feedbackConfig = feedbackSchema.parse(feedback);
export const soundsConfig = soundsSchema.parse(sounds);
export const beastData = beastSchema.parse(beast);
export const playerConfig = playerSchema.parse(player);
export const cameraConfig = cameraSchema.parse(camera);
export const renderConfig = renderSchema.parse(render);
export const moodData = moodsSchema.parse(moods);
export const levelData = levelSchema.parse(level);
export const clockConfig = clockSchema.parse(clock);
export const ambienceConfig = ambienceSchema.parse(ambience);
export const testBlockWorld = worldSchema.parse(testBlock);
export const ausschnittWorld = worldSchema.parse(ausschnittV1);

export type { AmbienceConfig, BeastData, CameraConfig, ClockConfig, CombatConfig, FeedbackConfig, LevelBox, LevelData, Mood, PlayerConfig, RenderConfig, SoundCue, SoundsConfig } from './schema';
export type { WorldData } from './worldSchema';
export const controlGroups = controlsSchema.parse(controls);
