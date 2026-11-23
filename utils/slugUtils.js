import { STATIC_ROUTE_SEO_CANDIDATES } from "@/utils/seoStaticRoutes";

// "Krishna Janmashtami" -> "krishna-janmashtami" — used to key the
// /theme-preview/[slug] route to a saved festival-theme-library entry's name.
export const slugifyName = (s) =>
    String(s || "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

export const getSlugFromPath = (pathname) => {
    if (!pathname || pathname === "/") return "home";

    const routeToPageMap = {
        home: "home",
        "contact-us": "contact-us",
    };

    // Remove query strings if present
    const cleanPath = pathname.split('?')[0].split('#')[0];
    const parts = cleanPath.split("/").filter(Boolean);

    if (!parts.length) return "home";

    const blocked = new Set([
        "u",
    ]);

    if (blocked.has(parts[0])) {
        return null;
    }

    if (parts[0] === "product" && parts[1]) {
        return parts[1];
    }

    if (routeSlugAliases[parts[0]]) {
        return routeSlugAliases[parts[0]][0];
    }

    if (routeToPageMap[parts[0]]) {
        return routeToPageMap[parts[0]];
    }

    // Determine slug based on the last part of the path
    return parts[parts.length - 1];
};

export const getSeoSlugCandidatesFromPath = (pathname) => {
    if (!pathname || pathname === "/") return ["home"];

    const cleanPath = pathname.split('?')[0].split('#')[0];
    const parts = cleanPath.split("/").filter(Boolean);
    if (!parts.length) return ["home"];

    const blocked = new Set([
        "u",
    ]);

    if (blocked.has(parts[0])) return [];

    if (parts[0] === "product" && parts[1]) {
        return [parts[1]];
    }

    const fullRoute = `/${parts.join("/")}`;
    const endpointSlug = parts[parts.length - 1];
    const aliasCandidates = STATIC_ROUTE_SEO_CANDIDATES[fullRoute] || [];
    // A page built into the site at a nested address (e.g. /branch/sodepur) can
    // get its SEO from a CRM page whose address is that full path
    // ("branch/sodepur"). That is checked first; the older short slug after it.
    const fullPathCandidate =
        parts.length > 1 && STATIC_ROUTE_SEO_CANDIDATES[fullRoute] ? parts.join("/") : "";
    const candidates = [fullPathCandidate, endpointSlug, ...aliasCandidates];

    return [...new Set(candidates.filter(Boolean))];
};
