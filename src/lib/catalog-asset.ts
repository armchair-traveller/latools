import { assets } from '$app/manifest';
import { asset } from '$app/paths';
import type { AssetPath } from '$app/types';

const paths = new Map<string, AssetPath>(assets.map(({ path }) => [path, path]));

// Catalogs and snapshot indexes store root-relative paths. Kit resolves them against the deployment base.
export function catalogAsset(path: string) {
	const file = paths.get(path.replace(/^\//, ''));
	if (!file) throw new Error(`Unknown catalog asset: ${path}`);
	return asset(file);
}
