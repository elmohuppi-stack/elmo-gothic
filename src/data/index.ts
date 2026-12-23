import animation from './animation.json';
import camera from './camera.json';
import level from './level.json';
import moods from './moods.json';
import player from './player.json';
import render from './render.json';
import { animationSchema, cameraSchema, levelSchema, moodsSchema, playerSchema, renderSchema } from './schema';

export const animationConfig = animationSchema.parse(animation);
export const playerConfig = playerSchema.parse(player);
export const cameraConfig = cameraSchema.parse(camera);
export const renderConfig = renderSchema.parse(render);
export const moodData = moodsSchema.parse(moods);
export const levelData = levelSchema.parse(level);

export type { CameraConfig, LevelBox, LevelData, Mood, PlayerConfig, RenderConfig } from './schema';
