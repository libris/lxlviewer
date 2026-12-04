/** Prefixed filter keys (compact IRIs, e.g. swepub:contentType) must be quoted in queries */
export function toQueryKey(key: string): string {
	return key.includes(':') ? `"${key}"` : key;
}
