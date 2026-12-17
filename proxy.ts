import { NextResponse, NextRequest } from 'next/server'
import acceptLanguage from 'accept-language'
import { fallbackLng, languages, cookieName, headerName } from './app/i18n/settings'

acceptLanguage.languages(languages)

export const config = {
	// Avoid matching for static files, API routes, etc.
	matcher: ['/((?!api|_next/|assets|og-image-|favicon-|favicon.ico|apple-touche-icon.png|robots.txt|sitemap.xml|sw.js|site.webmanifest).*)'],
}

export function proxy(req: NextRequest) {
	if (req.nextUrl.pathname === '/feeds/products.xml') return NextResponse.next()

	if (req.nextUrl.pathname === '/') {
		return NextResponse.redirect(new URL(`/${fallbackLng}${req.nextUrl.search}`, req.url), 308)
	}

	let lng
	// Try to get language from cookie
	const cookie = req.cookies.get(cookieName)
	if (cookie && cookie.value) lng = acceptLanguage.get(cookie.value)
	// If no cookie, check the Accept-Language header
	if (!lng) lng = acceptLanguage.get(req.headers.get('Accept-Language'))
	// Default to fallback language if still undefined
	if (!lng) lng = fallbackLng

	// Check if the language is already in the path
	const firstSegment = req.nextUrl.pathname.split('/')[1]
	const lngInPath = languages.find(loc => loc === firstSegment)
	if (!lngInPath && !['', 'produkte', 'faq', 'datenschutz', 'datenschutzerklarung', 'impressum', 'agb', 'widerruf', 'reklamation', 'versand-zahlung', 'meta-checkout'].includes(firstSegment)) {
		return new NextResponse('Not Found', { status: 404, headers: { 'X-Robots-Tag': 'noindex' } })
	}
	if (req.nextUrl.pathname === '/datenschutzerklarung' || req.nextUrl.pathname === `/${lngInPath}/datenschutzerklarung`) {
		return NextResponse.redirect(new URL(`/${lngInPath || lng}/datenschutz${req.nextUrl.search}`, req.url), 308)
	}
	const headers = new Headers(req.headers)
	headers.set(headerName, lngInPath || lng)

	// If the language is not in the path, redirect to include it
	if (!lngInPath && !req.nextUrl.pathname.startsWith('/_next')) {
		return NextResponse.redirect(new URL(`/${lng}${req.nextUrl.pathname}${req.nextUrl.search}`, req.url))
	}

	// If a referer exists, try to detect the language from there and set the cookie accordingly
	if (req.headers.has('referer')) {
		const refererHeader = req.headers.get('referer')
		if (refererHeader) {
			const refererUrl = new URL(refererHeader)
			const lngInReferer = languages.find(l => l === refererUrl.pathname.split('/')[1])
			const response = NextResponse.next({ request: { headers } })
			if (lngInReferer) {
				response.cookies.set(cookieName, lngInReferer, {
					secure: process.env.NODE_ENV === 'production',
					sameSite: 'lax',
					maxAge: 31536000, // 1 year
				})
			}
			return response
		}
	}

	return NextResponse.next({ request: { headers } })
}
