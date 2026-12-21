import { getT } from '@/app/i18n'
import AddToCard from '@/src/components/products/AddToCard'
import MobileCarousel from '@/src/components/products/MobileCarousel'
import FaqAccordeon from '@/src/components/ui/FaqAccordeon'
import MoreCard from '@/src/components/ui/MoreCard'
import { products } from '@/src/data/products'
import type { Metadata, ResolvingMetadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { languages } from '@/app/i18n/settings'
import { pageMetadata } from '@/src/lib/seo'
import JsonLd from '@/src/components/ui/JsonLd'
import { productStructuredData } from '@/src/lib/structured-data'
import ProductPrice from '@/src/components/ui/ProductPrice'

type Params = Promise<{ slug: string; lng: string }>

export async function generateMetadata({ params }: { params: Params }, parent: ResolvingMetadata): Promise<Metadata> {
	const { slug, lng } = await params

	const product = products.find(c => c.slug === slug)

	if (!product) {
		return {}
	}

	const metadata = await pageMetadata(lng, product.name, `/produkte/${slug}`, parent)
	const image = {
		nails: '/og-image-nail.png',
		magnetic: '/og-image-nail.png',
		transparent: '/og-image-nail.png',
		display: '/og-image-displaybar.png',
		cabinet: '/og-image-frame.png',
		frame: '/og-image-frame.png',
		stickersDisplay: '/assets/display/display-stickers.png',
		stickersFrame: '/assets/frame/frame-nails-4.png',
	}[product.name]

	return {
		...metadata,
		openGraph: { ...metadata.openGraph, images: [image] },
		twitter: { ...metadata.twitter, images: [image] },
	}
}

export const revalidate = 86400

export async function generateStaticParams() {
	return languages.flatMap(lng =>
		products.map(product => ({
			lng,
			slug: product.slug,
		})),
	)
}

async function page({ params }: { params: Params }) {
	const { slug, lng } = await params
	const { t } = await getT('translations')
	const product = products.find(c => c.slug === slug)

	if (!product) {
		notFound()
	}

	const features = t(`products.features.${product.name}`, { returnObjects: true }) as string[]
	const includes = t(`products.includes.${product.name}`, { returnObjects: true }) as string[]
	const dimensions = product.variants ? [] : t(`products.dimensions.${product.name}`, { returnObjects: true }) as string[]

	const compatibleNames = product.name === 'stickersDisplay' ? ['display', 'nails', 'transparent']
		: product.name === 'stickersFrame' ? ['frame', 'cabinet', 'magnetic'] : []
	const stickerName = ['display', 'nails', 'transparent'].includes(product.name) ? 'stickersDisplay' : 'stickersFrame'
	const restProducts = (compatibleNames.length
		? [...products.filter(p => compatibleNames.includes(p.name)), ...products.filter(p => p.id !== product.id && !compatibleNames.includes(p.name))]
		: [...products.filter(p => p.name === stickerName), ...products.filter(p => p.id !== product.id && p.name !== stickerName)]).slice(0, 4)

	return (
		<main id="main-content" tabIndex={-1} className=" flex-1">
			<JsonLd data={productStructuredData(product, lng, t(`products.products.${product.name}`), t(`products.description.${product.name}`))} />
			<section className="mt-24 lg:mt-36">
				<div className="w-full px-4 wrapper">
					<div className="flex flex-col gap-6 lg:flex-row  pb-25 lg:pb-30">
						<div className="flex flex-col lg:mb-4 w-full lg:max-w-[542px]">
							<div className="flex " data-aos="fade-in">
								<Link
									href={`/${lng}/produkte`}
									className="block text-sm text-grayscale-500 leading-5 hover:text-black-primary/80 duration-300 transition-colors px-2 py-2.5 font-medium">
									{t('nav.products')}
								</Link>
								<Link
									href={`/${lng}/produkte`}
									className="block text-sm text-black-primary leading-5 hover:text-black-primary/80 duration-300 transition-colors px-2 py-2.5 font-medium">
									{t(`products.products.${product.name}`)}
								</Link>
							</div>

							<MobileCarousel images={product.images} alts={product.images.map((_, index) => t(`images.products.${product.name}.${index}`))} />
						</div>
						<div className="max-w-[542px] lg:mt-10 w-full mx-auto lg:mx-0" data-aos="fade-up">
							<h1 className="text-[32px] leading-10 lg:text-5xl lg:leading-14">
								{t(`products.products.${product.name}`)}
							</h1>
							{product.patent && (
								<p className="text-sm leading-5 text-grayscale-500 opacity-50 mb-4 text-balance">
									{t(`products.patent`)}{' '}
									<span className="inline-block">
										{product.patent} {lng === 'de' ? 'geschützt.' : '.'}
									</span>
								</p>
							)}

							<p className="text-sm leading-5 text-grayscale-500 mb-6  lg:text-base lg:leading-6">
								{t(`products.description.${product.name}`)}
							</p>
							<p className=" mb-4 flex flex-wrap items-end gap-4">
								<span className="text-[32px] leading-10 lg:text-5xl lg:leading-14">
									<ProductPrice product={product} regularPriceLabel={t('products.regularPrice')} salePriceLabel={t('products.salePrice')} />
								</span>
								<span className="text-sm text-grayscale-500 leading-5 mb-2">{t('products.tax')}</span>
							</p>
							<p className="text-sm leading-5 text-grayscale-500 mb-4">
								{t('products.priceNotice')}{' '}
								<Link href={`/${lng}/versand-zahlung`} className="underline hover:text-black-primary/80 duration-300">
									{t('products.shippingCosts')}
								</Link>
							</p>
							<AddToCard key={product.id} product={product} />
							<div className="flex flex-col">
								<FaqAccordeon title={t('products.features.title')} list={features} />
								<FaqAccordeon idx={1} title={t('products.includes.title')} list={includes} />
								{dimensions.length > 0 && <FaqAccordeon idx={2} title={t('products.dimensions.title')} list={dimensions} />}
							</div>
						</div>
					</div>
				</div>
			</section>
			<section className="w-full px-4 wrapper pb-25 lg:pb-30">
				<h2
					className="text-[32px] leading-10 lg:text-5xl lg:leading-14 text-center mb-12 lg:mb-14"
					data-aos="fade-in">
					{t('products.mayLike')}
				</h2>
				<div className="grid grid-cols-2 gap-2 xs:gap-4 md:grid-cols-4">
					{restProducts.map((product, index) => (
						<MoreCard key={product.id} product={product} lng={lng} index={index} />
					))}
				</div>
			</section>
		</main>
	)
}

export default page
