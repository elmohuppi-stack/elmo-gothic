import foreman from './dialogues/foreman.json';
import items from './items.json';
import places from './places.json';
import missingBurner from './quests/missing_burner.json';
import { dialogueSchema, itemsSchema, placesSchema, questSchema } from './storySchema';

export const itemData = itemsSchema.parse(items);
export const questData = [questSchema.parse(missingBurner)];
export const dialogueData = [dialogueSchema.parse(foreman)];
export const placeData = placesSchema.parse(places);
