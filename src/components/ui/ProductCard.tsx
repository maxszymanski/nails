'use client'
import { useT } from '@/app/i18n/client'
import Image from 'next/image'
import LinkButton from './LinkButton'
import Button from './Button'
import Link from 'next/link'
import { Product } from '@/src/data/products'
import { useCartStore } from '../stores/CartStore'
import { toast } from 'react-toastify'
import ProductPrice from '@/src/components/ui/ProductPrice'
import PriceInfoTooltip from './PriceInfoTooltip'

function ProductCard({ item, lng }: { item: Product; lng: string }) {
	const { t } = useT('translations')

	const addItem = useCartStore(state => state.addItem)
	const addItemToCart = () => {
		addItem(item)
		toast.success(t('cart.addedToCart'))
	}

	return (
		<div
			className="flex flex-col max-w-[364px] w-full mx-auto gap-4"
			data-aos="fade-up"
			data-aos-delay={100 * item.id}>
			<Link
				href={`/${lng}/produkte/${item.slug}`}
				className="w-full max-h-115 aspect-364/460  relative overflow-hidden rounded-2xl lg:rounded-3xl group ">
				<Image
					src={item.images[0]}
					alt={t(`images.products.${item.name}.0`)}
					fill
					className="object-cover object-center group-hover:scale-110 transition-transform duration-300"
					sizes="364px"
					loading="eager"
					fetchPriority="high"
					quality={100}
				/>
			</Link>
			<div className="flex items-center gap-2 justify-between">
				<h2 className={`text-xl leading-8 -tracking-[1%] text-grayscale-500 ${item.variants ? 'min-w-0 break-words' : 'truncate'}`}>
					{t(`products.products.${item.name}`)}{' '}
				</h2>
				<div className="flex shrink-0 items-center gap-1">
					<p className="text-xl leading-8">
						<ProductPrice product={item} regularPriceLabel={t('products.regularPrice')} salePriceLabel={t('products.salePrice')} />
					</p>
					<PriceInfoTooltip lng={lng} />
				</div>
			</div>
			<div className={`grid ${item.variants ? 'grid-cols-1' : 'grid-cols-2'} gap-3`}>
				<LinkButton href={`/${lng}/produkte/${item.slug}`} variant="secondary">
					{t('products.details')}
					<svg
						width="20px"
						height="20px"
						viewBox="0 0 24 24"
						fill="none"
						xmlns="http://www.w3.org/2000/svg"
						className="shrink-0">
						<g id="Arrow / Arrow_Right_SM">
							<path
								id="Vector"
								d="M7 12H17M17 12L13 8M17 12L13 16"
								stroke="currentColor"
								strokeWidth="2"
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
						</g>
					</svg>
				</LinkButton>
				{!item.variants && <Button variant="primary" onClick={addItemToCart}>
					{t('products.add')}
					<svg width="20px" height="20px" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
						<g id="Arrow / Arrow_Right_SM">
							<path
								id="Vector"
								d="M7 12H17M17 12L13 8M17 12L13 16"
								stroke="#FFFFFF"
								strokeWidth="2"
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
						</g>
					</svg>
				</Button>}
			</div>
		</div>
	)
}

export default ProductCard
