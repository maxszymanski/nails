export function cartItemKey(item: { id: number; variantId?: string }) {
	return `${item.id}:${item.variantId || ''}`
}
