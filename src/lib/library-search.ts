import { tools, toolByKey, type ToolKey } from './tool-navigation.ts';
export type DocumentRow = {
	key: ToolKey;
	title: string;
	detail: string;
	href: string;
	image?: string;
	keywords?: string;
};
export type ScriptRow = { story: number; step: number; title: string; text: string };
export const scopes = ['All results', 'Tools', 'Quests', 'Dialogue'] as const;
export type Scope = (typeof scopes)[number];
export function matchLibrary(
	text: string,
	catalog: DocumentRow[],
	scripts: ScriptRow[],
	saves: DocumentRow[],
	korean: boolean,
	language: string | null = null
) {
	const q = text.trim().toLowerCase();
	const terms = q.split(/\s+/).filter(Boolean);
	const matches = (s: string) => {
		const key = s.toLowerCase();
		return terms.every((word) => key.includes(word));
	};
	const difficulty = terms.find((t) => /^d[45]$/.test(t))?.toUpperCase();
	const guideLanguage =
		language === 'ko' || language === 'both' ? language : korean ? 'both' : null;
	const direct: DocumentRow[] = tools
		.filter((t) => matches([t.label, t.description, t.keywords].join(' ')))
		.map((t) => ({ key: t.key, title: t.label, detail: t.description, href: t.href }));
	const more: DocumentRow[] = [];
	const quests: DocumentRow[] = [];
	const dialogue: DocumentRow[] = [];
	if (q) {
		for (const doc of [...saves, ...catalog]) {
			if (!matches(doc.title + ' ' + doc.detail + ' ' + (doc.keywords ?? ''))) continue;
			if (doc.key === 'scenario')
				quests.push(
					guideLanguage
						? { ...doc, href: doc.href.replace('#', '?lang=' + guideLanguage + '#') }
						: doc
				);
			else if (doc.key === 'dungeon' && difficulty)
				more.push({
					...doc,
					title: doc.title + ' · ' + difficulty,
					href: doc.href + '&difficulty=' + difficulty
				});
			else more.push(doc);
		}
		quests.sort((a, b) => Number(matches(b.title)) - Number(matches(a.title)));
		for (const row of scripts) {
			const at = row.text.toLowerCase().indexOf(q);
			if (at < 0) continue;
			const pos = row.text.lastIndexOf('\n', at) + 1;
			const title = row.text.slice(pos).split('\n', 1)[0];
			const start = Math.max(0, at - pos - 35);
			dialogue.push({
				key: 'scenario-script',
				title:
					'“' +
					(start ? '…' : '') +
					title.slice(start, start + 92) +
					(title.length > start + 92 ? '…' : '') +
					'”',
				detail: row.title,
				href:
					'/scenario-script?story=' + row.story + '&step=' + row.step + (korean ? '&lang=ko' : '')
			});
		}
	}
	return { Tools: [...direct, ...more], Quests: quests, Dialogue: dialogue };
}
export function resolveTool(key: ToolKey) {
	return toolByKey(key)!;
}
