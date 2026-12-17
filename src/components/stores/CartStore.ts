import { products, type Product } from '@/src/data/products'
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

export interface CartItem {
	id: number
	name: string
	slug: string
	price: number
	image: string
	quantity: number
	variantId?: string
}

interface CartStore {
	items: CartItem[]
	addItem: (product: Product, quantity?: number, variantId?: string) => boolean
	increase: (id: number, variantId?: string) => void
	decrease: (id: number, variantId?: string) => void
	remove: (id: number, variantId?: string) => void
	setVariant: (id: number, previousVariantId: string | undefined, variantId: string) => boolean
	clearCart: () => void
	replaceItems: (items: CartItem[]) => void
}

export const useCartStore = create<CartStore>()(
	persist(
		(set, get) => ({
			items: [],

			addItem: (product, quantity = 1, variantId) => {
				const existing = get().items.find(item => item.id === product.id && item.variantId === variantId)
				if (!product.inStock || !Number.isInteger(quantity) || quantity <= 0 || quantity + (existing?.quantity || 0) > 10000) return false
				if (product.variants ? !product.variants.some(variant => variant.id === variantId && variant.inStock) : variantId !== undefined) return false
				set(state => {
					const exists = state.items.find(i => i.id === product.id && i.variantId === variantId)
					if (exists) {
						return {
							items: state.items.map(i =>
								i.id === product.id && i.variantId === variantId ? { ...i, quantity: i.quantity + quantity } : i,
							),
						}
					}
					return {
						items: [
							...state.items,
							{
								id: product.id,
								name: product.name,
								slug: product.slug,
								price: product.price,
								image: product.images[0],
								quantity,
								...(variantId ? { variantId } : {}),
							},
						],
					}
				})
				return true
			},

			setVariant: (id, previousVariantId, variantId) => {
				const product = products.find(product => product.id === id)
				const nextVariantId = variantId || undefined
				if (!product?.inStock || !product.variants || (nextVariantId && !product.variants.some(variant => variant.id === nextVariantId && variant.inStock))) return false
				const source = get().items.find(item => item.id === id && item.variantId === previousVariantId)
				if (!source) return false
				if (previousVariantId === nextVariantId) return true
				const target = get().items.find(item => item.id === id && item.variantId === nextVariantId)
				if (source.quantity + (target?.quantity || 0) > 10000) return false
				set(state => ({
					items: target
						? state.items.filter(item => item !== source).map(item => item === target ? { ...item, quantity: item.quantity + source.quantity } : item)
						: state.items.map(item => item === source ? { ...item, variantId: nextVariantId } : item),
				}))
				return true
			},

			increase: (id, variantId) =>
				set(state => ({
					items: state.items.map(i => (i.id === id && i.variantId === variantId ? { ...i, quantity: Math.min(10000, i.quantity + 1) } : i)),
				})),

			decrease: (id, variantId) =>
				set(state => ({
					items: state.items.map(i => (i.id === id && i.variantId === variantId ? { ...i, quantity: Math.max(1, i.quantity - 1) } : i)),
				})),

			remove: (id, variantId) =>
				set(state => ({
					items: state.items.filter(i => i.id !== id || i.variantId !== variantId),
				})),

			clearCart: () => set({ items: [] }),
			replaceItems: items => set({ items }),
		}),
		{
			name: 'cart',
			storage: createJSONStorage(() => sessionStorage),
			partialize: state => ({ items: state.items }),
		},
	),
)
