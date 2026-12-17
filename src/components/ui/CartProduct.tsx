'use client'
import Image from 'next/image'
import { CartItem, useCartStore } from '../stores/CartStore'
import { useT } from '@/app/i18n/client'
import Button from './Button'
import { products, variantLabel } from '@/src/data/products'
import { getDiscountedPrice, getGermanGrossPrice } from '@/src/lib/pricing'
import StickerVariantSelector from '@/src/components/products/StickerVariantSelector'
import { toast } from 'react-toastify'

function CartProduct({ product }: { product: CartItem }) {
	const { t } = useT('translations')

	const increase = useCartStore(state => state.increase)
	const decrease = useCartStore(state => state.decrease)
	const remove = useCartStore(state => state.remove)
	const setVariant = useCartStore(state => state.setVariant)

	const catalogProduct = products.find(item => item.id === product.id)
	if (!catalogProduct) return null
	const selectedVariant = catalogProduct.variants?.find(variant => variant.id === product.variantId && variant.inStock)
	const needsVariant = Boolean(catalogProduct.variants && !selectedVariant)
	const accessibleName = `${t(`products.products.${product.name}`)}${selectedVariant ? ` ${variantLabel(selectedVariant)}` : ''}`
	const regularCents = Math.round(getGermanGrossPrice(catalogProduct.price) * 100) * product.quantity
	const totalCents = Math.round(getGermanGrossPrice(getDiscountedPrice(catalogProduct.price, catalogProduct.discount)) * 100) * product.quantity
	const savingsCents = regularCents - totalCents
	const money = (cents: number) => `${(cents / 100).toFixed(2).replace('.', ',')}\u20ac`

	return (
		<div className={`w-full flex gap-3 sm:gap-6 items-center ${needsVariant ? 'flex-wrap' : ''}`}>
			<div className=" size-26 shrink-0 aspect-square relative overflow-hidden rounded-2xl  ">
				<Image
					src={product.image}
					alt={t(`images.products.${product.name}.0`)}
					fill
					className="object-cover object-center "
					sizes="104px"
					loading="eager"
				/>
			</div>
			<div className="flex flex-col flex-1 min-w-0">
				<h3 className="leading-6 text-grayscale-500 truncate w-full ">
					{t(`products.products.${product.name}`)}{' '}
				</h3>
				{selectedVariant && <p className="text-sm leading-5 text-grayscale-500">{variantLabel(selectedVariant)}</p>}
				<p className="leading-6 flex flex-wrap items-baseline gap-x-2">
					{savingsCents > 0 && (
						<del className="text-sm text-grayscale-500 whitespace-nowrap">
							<span className="sr-only">{t('products.regularPrice')}: </span>{money(regularCents)}
						</del>
					)}
					<span className={savingsCents > 0 ? 'text-[#b3263e] font-medium whitespace-nowrap' : 'whitespace-nowrap'}>
						{savingsCents > 0 && <span className="sr-only">{t('products.salePrice')}: </span>}{money(totalCents)}
					</span>
					<span className="opacity-50 whitespace-nowrap">{t('products.tax')}</span>
				</p>
				{savingsCents > 0 && (
					<p className="text-xs leading-5 text-[#b3263e]">
						{t('checkout.grossSavings')}: <span className="whitespace-nowrap">{money(savingsCents)}</span>
					</p>
				)}
				<div
					className={`flex items-center rounded-full bg-grayscale-100 overflow-hidden  w-[117px] h-10 gap-2 shrink-0 mt-4`}>
					<Button
						variant="default"
						aria-label={t('a11y.decreaseQuantity', { product: accessibleName })}
						restClass=" text-grayscale-500 h-full w-full  hover:bg-grayscale-200 disabled:cursor-auto disabled:hover:bg-transparent"
						disabled={product.quantity === 1}
						onClick={() => decrease(product.id, product.variantId)}>
						<svg width={16} height={16} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
							<path
								d="M3.33268 8.66781H7.33335H8.66668H12.6673L12.7357 8.66461C13.0717 8.63034 13.334 8.34627 13.334 8.00114C13.334 7.65607 13.0717 7.37201 12.7357 7.33774L12.6673 7.33447H8.66668H7.33335H3.33268C2.9645 7.33447 2.66602 7.63301 2.66602 8.00114C2.66602 8.36934 2.9645 8.66781 3.33268 8.66781Z"
								fill="currentColor"
							/>
						</svg>
					</Button>
					<span className="size-5 shrink-0 inline-flex items-center justify-center text-sm leading-6 select-none">
						{product.quantity}
					</span>
					<Button
						variant="default"
						aria-label={t('a11y.increaseQuantity', { product: accessibleName })}
						restClass=" text-grayscale-500 h-full  w-full hover:bg-grayscale-200 disabled:cursor-auto disabled:pointer-events-none disabled:opacity-50"
						disabled={product.quantity >= 10000}
						onClick={() => increase(product.id, product.variantId)}>
						<svg
							width="16"
							height="16"
							viewBox="0 0 16 16"
							fill="none"
							xmlns="http://www.w3.org/2000/svg"
							className="pointer-events-none">
							<path
								d="M7.33335 12.6683V8.66826H3.33268C2.9645 8.66826 2.66602 8.3698 2.66602 8.0016C2.66602 7.63346 2.9645 7.33493 3.33268 7.33493H7.33335V3.33366C7.33335 2.96547 7.63182 2.66699 8.00002 2.66699C8.36822 2.667 8.66668 2.96547 8.66668 3.33366V7.33493H12.6673L12.7357 7.3382C13.0717 7.37247 13.334 7.65653 13.334 8.0016C13.334 8.34673 13.0717 8.6308 12.7357 8.66507L12.6673 8.66826H8.66668V12.6683C8.66668 13.0365 8.36822 13.3349 8.00002 13.3349C7.63182 13.3349 7.33335 13.0365 7.33335 12.6683Z"
								fill="currentColor"
							/>
						</svg>
					</Button>
				</div>
			</div>
			<Button
				variant="default"
				restClass="text-grayscale-500 transition-colors sm:p-1 rounded-full hover:bg-grayscale-100 ml-auto shrink-0 size-8"
				aria-label={t('cart.remove')}
				title={t('cart.remove')}
				onClick={() => remove(product.id, product.variantId)}>
				<svg
					width="24"
					height="24"
					viewBox="0 0 24 24"
					fill="none"
					xmlns="http://www.w3.org/2000/svg"
					className="pointer-events-none">
					<path
						d="M17.5994 7.2V18.4C17.5994 18.8243 17.4308 19.2313 17.1308 19.5314C16.8307 19.8314 16.4238 20 15.9994 20H7.99941C7.57507 20 7.1681 19.8314 6.86804 19.5314C6.56798 19.2313 6.39941 18.8243 6.39941 18.4V7.2"
						stroke="currentColor"
						strokeWidth="1.25"
						strokeLinecap="round"
						strokeLinejoin="round"
					/>
					<path
						d="M4.7998 7.2H19.1998"
						stroke="currentColor"
						strokeWidth="1.25"
						strokeLinecap="round"
						strokeLinejoin="round"
					/>
					<path
						d="M8.7998 7.2V5.6C8.7998 5.17565 8.96838 4.76869 9.26843 4.46863C9.56849 4.16857 9.97546 4 10.3998 4H13.5998C14.0242 4 14.4311 4.16857 14.7312 4.46863C15.0312 4.76869 15.1998 5.17565 15.1998 5.6V7.2"
						stroke="currentColor"
						strokeWidth="1.25"
						strokeLinecap="round"
						strokeLinejoin="round"
					/>
				</svg>{' '}
			</Button>
			{needsVariant && catalogProduct.variants && (
				<div className="w-full">
					<StickerVariantSelector variants={catalogProduct.variants} value={product.variantId} onChange={variantId => {
						if (!setVariant(product.id, product.variantId, variantId)) toast.error(t('checkout.errors.INVALID_CART'))
					}} />
				</div>
			)}
		</div>
	)
}

export default CartProduct
{
	/* <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M17.5994 7.2V18.4C17.5994 18.8243 17.4308 19.2313 17.1308 19.5314C16.8307 19.8314 16.4238 20 15.9994 20H7.99941C7.57507 20 7.1681 19.8314 6.86804 19.5314C6.56798 19.2313 6.39941 18.8243 6.39941 18.4V7.2" stroke="#565656" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M4.7998 7.2H19.1998" stroke="#565656" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M8.7998 7.2V5.6C8.7998 5.17565 8.96838 4.76869 9.26843 4.46863C9.56849 4.16857 9.97546 4 10.3998 4H13.5998C14.0242 4 14.4311 4.16857 14.7312 4.46863C15.0312 4.76869 15.1998 5.17565 15.1998 5.6V7.2" stroke="#565656" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
</svg> */
}
