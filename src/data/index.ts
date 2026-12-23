import controls from './controls.json';
import ambience from './ambience.json';
import animation from './animation.json';
import camera from './camera.json';
import clock from './clock.json';
import level from './level.json';
import moods from './moods.json';
import player from './player.json';
import render from './render.json';
import ausschnittV1 from './world/ausschnitt_v1.json';
import testBlock from './world/test_block.json';
import { controlsSchema, ambienceSchema, animationSchema, cameraSchema, clockSchema, levelSchema, moodsSchema, playerSchema, renderSchema } from './schema';
import { worldSchema } from './worldSchema';

export const animationConfig = animationSchema.parse(animation);
export const playerConfig = playerSchema.parse(player);
export const cameraConfig = cameraSchema.parse(camera);
export const renderConfig = renderSchema.parse(render);
export const moodData = moodsSchema.parse(moods);
export const levelData = levelSchema.parse(level);
export const clockConfig = clockSchema.parse(clock);
export const ambienceConfig = ambienceSchema.parse(ambience);
export const testBlockWorld = worldSchema.parse(testBlock);
export const ausschnittWorld = worldSchema.parse(ausschnittV1);

export type { AmbienceConfig, CameraConfig, ClockConfig, LevelBox, LevelData, Mood, PlayerConfig, RenderConfig } from './schema';
export type { WorldData } from './worldSchema';
export const controlGroups = controlsSchema.parse(controls);
