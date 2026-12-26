import type { Story } from '../scenario-script-types';

// Opening lines that introduce a destination without revealing the outcome.
// Keep only the step and dialogue line IDs here so both languages stay in sync.
export const introductions = new Map([
	[901000002, 901000204],
	[154002007, 154002142],
	[191000007, 191000605],
	[192000011, 192001003],
	[181000006, 181000206],
	[181000009, 181000301],
	[183000007, 183000601],
	[201005103, 201005305],
	[201005105, 201005501],
	[231000007, 231000703],
	[251000006, 251000605],
	[254000011, 255001101]
]);

export function introduction(story: Story, stepId: number, speaker: string) {
	const lineId = introductions.get(stepId);
	const scene = story.steps.find(step => step.id === stepId)?.scenes[0];
	return scene?.lines.find(line => line.id === lineId && line.speaker === speaker)?.text.trim();
}
