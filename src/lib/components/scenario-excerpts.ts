import type { Story } from '../scenario-script-types';

// Opening lines that introduce a destination without revealing the outcome.
// Keep only the step and dialogue line IDs here so both translations stay in sync.
export const introductions = new Map([
	[901000002, 901000204], // Ancient Forest
	[154002007, 154002142], // Hidden Cave
	[191000007, 191000605], // Ra's Fortress
	[192000011, 192001003], // Abyss Chamber
	[181000006, 181000206], // Ice Cream Garden
	[181000009, 181000301], // Book of Shadows
	[183000007, 183000601], // Song of the Coral
	[201005103, 201005305], // Hall of Rest
	[201005105, 201005501], // Construction Site
	[231000007, 231000703], // Trial of the Black Moon
	[251000006, 251000605], // Helepol Fortress
	[254000011, 255001101]  // Blind Bird's Nest
]);

export function introduction(story: Story, stepId: number, speaker: string) {
	const lineId = introductions.get(stepId);
	const scene = story.steps.find(step => step.id === stepId)?.scenes[0];
	return scene?.lines.find(line => line.id === lineId && line.speaker === speaker)?.text.trim();
}
