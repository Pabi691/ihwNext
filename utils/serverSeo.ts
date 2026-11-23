import { normalizeSeoFromApi, toAbsoluteUrlIfPresent } from "./seo";
import { ENV } from "@/config/env";

type CachedSeo = {
    expiresAt: number;
    value: ReturnType<typeof normalizeSeoFromApi> & { productData?: any; slugLookupAnswered?: boolean };
};

const seoCache = new Map<string, CachedSeo>();
const SEO_CACHE_TTL_MS = 5 * 60 * 1000;
const SEO_RETRY_TTL_MS = 30 * 1000;

const toRecord = (value: unknown): Record<string, unknown> =>
    value && typeof value === "object" ? (value as Record<string, unknown>) : {};

type JsonResult = { ok: boolean; status: number; data: any };

// GET a backend API path (e.g. "/api/v1/get_slug_data/about").
//
// On the server this goes through utils/backendFetch, the same route as the
// sitemap and blog list: it honours API_BACKEND_RESOLVE and connects to the
// backend on the same machine. A plain fetch() from the production server to
// server.indianhairworld.com is refused by the CDN edge, which left every
// server-rendered page without its title, description and head code.
// In the browser it goes through the site's own /api proxy (ENV.API_URL).
async function requestBackendJson(pathAndQuery: string, headers: Record<string, string>): Promise<JsonResult> {
    if (typeof window === "undefined") {
        const { backendRequestJson } = await import("./backendFetch");
        const r = await backendRequestJson(pathAndQuery, headers);
        return { ok: r.status >= 200 && r.status < 300, status: r.status, data: r.data };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
        const res = await fetch(`${ENV.API_URL}${pathAndQuery}`, { headers, signal: controller.signal });
        let data: any = null;
        try {
            data = await res.json();
        } catch {
            data = null;
        }
        return { ok: res.ok, status: res.status, data };
    } finally {
        clearTimeout(timer);
    }
}

export async function fetchPageSeo(
    path: string,
    slug: string | string[] = "home",
    userToken?: string
) {
    const apiUrl = ENV.API_URL;
    const token = userToken || ENV.WEB_TOKEN;
    const activeSlugs = Array.isArray(slug)
        ? slug.filter(Boolean)
        : [slug || "home"];
    const primarySlug = activeSlugs[0] || "home";
    const cacheKey = `${activeSlugs.join("|")}::${path}`;
    const isContactSeoDebug =
        path.includes("contact-us") ||
        activeSlugs.includes("contact") ||
        activeSlugs.includes("contact-us");

    const cached = seoCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
        const seo = cached.value;
        if (isContactSeoDebug) {
            console.log(`[SEO-DEBUG][contact-us] cache hit | path=${path} | slug=${primarySlug}`);
        }
        return {
            ...seo,
            canonicalUrl: toAbsoluteUrlIfPresent(seo.canonicalUrl),
            ogUrl: toAbsoluteUrlIfPresent(seo.ogUrl),
            ogImage: toAbsoluteUrlIfPresent(seo.ogImage),
            productData: seo.productData || null,
            slugLookupAnswered: !!seo.slugLookupAnswered,
        };
    }

    // console.log(`[SEO-Fetch] Path: ${path}, Slug: ${slug}, Token provided: ${!!userToken}`);

    let apiData = null;
    // True once the backend has actually answered a slug lookup. With no data
    // found, that means the slug does not exist — as opposed to the backend
    // being unreachable, where callers must not turn a real page into a 404.
    let slugLookupAnswered = false;

    const baseHeaders: Record<string, string> = {
        "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "application/json",
    };
    const authHeaders: Record<string, string> = token
        ? { ...baseHeaders, Authorization: `Bearer ${token}` }
        : baseHeaders;

    // GET an API path; retry without the token only on 401/403 (auth
    // rejection), not on 5xx.
    const getJsonWithAuthFallback = async (pathAndQuery: string) => {
        let r = await requestBackendJson(pathAndQuery, authHeaders);
        if (!r.ok && token && (r.status === 401 || r.status === 403)) {
            r = await requestBackendJson(pathAndQuery, baseHeaders);
        }
        return r;
    };

    if (apiUrl) {
        try {
            for (const candidateSlug of activeSlugs) {
                const r = await getJsonWithAuthFallback(`/api/v1/get_slug_data/${candidateSlug}`);
                if (!r.ok) continue;

                const typedData = (r.data && typeof r.data === "object" ? r.data : null) as
                    | { pageData?: unknown; product_details?: unknown; category_data?: unknown }
                    | null;
                if (typedData) slugLookupAnswered = true;
                if (typedData?.pageData || typedData?.product_details || typedData?.category_data) {
                    apiData = typedData;
                    break;
                }
            }

            // Fallback: resolve from category/product listing APIs when get_slug_data is unavailable.
            if (!apiData) {
                const [categoryRes, productRes] = await Promise.all([
                    getJsonWithAuthFallback(`/api/v1/categories`),
                    getJsonWithAuthFallback(`/api/v1/get_active_products`),
                ]);
                const categoryJson = categoryRes.ok ? categoryRes.data : null;
                const productJson = productRes.ok ? productRes.data : null;

                const categorySource =
                    categoryJson?.category_list ??
                    categoryJson?.categories ??
                    categoryJson?.data?.category_list ??
                    categoryJson?.data?.categories ??
                    [];
                const categoryList = Array.isArray(categorySource)
                    ? categorySource
                    : Object.values(categorySource || {});
                const matchedCategory = categoryList.find((item) => {
                    const rec = toRecord(item);
                    return activeSlugs.includes(String(rec.slug || ""));
                });
                if (matchedCategory) {
                    apiData = { category_data: matchedCategory };
                }

                if (!apiData) {
                    const productSource =
                        productJson?.products ??
                        productJson?.product_list ??
                        productJson?.data?.products ??
                        productJson?.data?.product_list ??
                        [];
                    const productList = Array.isArray(productSource)
                        ? productSource
                        : Object.values(productSource || {});
                    const matchedProduct = productList.find((item) => {
                        const rec = toRecord(item);
                        return activeSlugs.includes(String(rec.slug || ""));
                    });
                    if (matchedProduct) {
                        apiData = { product_details: matchedProduct };
                    }
                }
            }
        } catch (e: unknown) {
            if (isContactSeoDebug) {
                const message = e instanceof Error ? e.message : "unknown";
                console.log(`[SEO-DEBUG][contact-us] fetch error=${message}`);
            }
            apiData = null;
        }
    }

    const seo = normalizeSeoFromApi(apiData, path, primarySlug);
    const productData = (apiData as any)?.product_details || null;

    if (isContactSeoDebug) {
        console.log(
            `[SEO-DEBUG][contact-us] normalized seo | title=${Boolean(seo.title)} desc=${Boolean(seo.description)} canonical=${Boolean(seo.canonicalUrl)} ogImage=${Boolean(seo.ogImage)}`
        );
    }
    // Cache even when apiData is null so repeated SSR renders of utility pages
    // (login, register, etc.) don't hit the backend on every request. When the
    // backend could not be reached at all, keep that only briefly so a short
    // outage doesn't leave pages without their SEO for five minutes.
    seoCache.set(cacheKey, {
        value: { ...seo, productData, slugLookupAnswered },
        expiresAt: Date.now() + (apiData || slugLookupAnswered ? SEO_CACHE_TTL_MS : SEO_RETRY_TTL_MS),
    });

    return {
        ...seo,
        canonicalUrl: toAbsoluteUrlIfPresent(seo.canonicalUrl),
        ogUrl: toAbsoluteUrlIfPresent(seo.ogUrl),
        ogImage: toAbsoluteUrlIfPresent(seo.ogImage),
        productData,
        slugLookupAnswered,
    };
}
