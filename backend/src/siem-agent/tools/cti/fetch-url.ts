import { tool } from "ai";
import { z } from "zod/v4";
import dns from "node:dns/promises";
import net from "node:net";

const MAX_BYTES = 500_000;
const MAX_TEXT_CHARS = 60_000;

// Blocks private/internal IPv4 and IPv6 ranges to prevent SSRF.
function isBlockedIpv4(ip: string): boolean {
    const parts = ip.split(".").map(Number);
    if (parts.length !== 4 || parts.some((p) => isNaN(p) || p < 0 || p > 255)) return true;
    const [a, b] = parts;
    return (
        a === 127 ||                         // loopback 127.0.0.0/8
        a === 10 ||                          // RFC 1918 10.0.0.0/8
        (a === 172 && b >= 16 && b <= 31) || // RFC 1918 172.16.0.0/12
        (a === 192 && b === 168) ||          // RFC 1918 192.168.0.0/16
        (a === 169 && b === 254) ||          // link-local / cloud metadata 169.254.0.0/16
        a === 0 ||                           // unspecified
        (a >= 224 && a <= 239) ||            // multicast
        a >= 240                             // reserved
    );
}

function isBlockedIp(ip: string): boolean {
    if (net.isIPv6(ip)) {
        const norm = ip.toLowerCase();
        if (norm === "::1") return true;                                     // IPv6 loopback
        if (norm.startsWith("fe80:")) return true;                           // link-local
        if (norm.startsWith("fc") || norm.startsWith("fd")) return true;    // ULA
        const mapped = norm.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
        if (mapped) return isBlockedIpv4(mapped[1]);                         // IPv4-mapped
        return false;
    }
    return isBlockedIpv4(ip);
}

async function isPrivateHost(hostname: string): Promise<boolean> {
    if (net.isIP(hostname)) return isBlockedIp(hostname);
    try {
        const addrs = await dns.lookup(hostname, { all: true });
        return addrs.some((a) => isBlockedIp(a.address));
    } catch {
        return true; // unresolvable hostname → block
    }
}

function htmlToText(html: string): string {
    return html
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, " ")
        .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, " ")
        .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, " ")
        .replace(/<!--[\s\S]*?-->/g, " ")
        .replace(/<(nav|footer|header|aside|form|svg)\b[^<]*(?:(?!<\/\1>)<[^<]*)*<\/\1>/gi, " ")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/(p|div|li|h[1-6]|tr|article|section)>/gi, "\n")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&#x?[0-9a-f]+;/gi, " ")
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .replace(/[ \t]{2,}/g, " ")
        .trim();
}

const MAX_REDIRECTS = 5;
const FETCH_HEADERS = {
    "User-Agent": "Mozilla/5.0 (compatible; DrSIEMBot/1.0; +https://drsiem.ai/bot)",
    Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
};

// Follows redirects manually so every destination is SSRF-checked before connecting.
async function safeFetch(
    url: string,
    signal: AbortSignal,
    hops = MAX_REDIRECTS,
): Promise<{ res: Response; finalUrl: string }> {
    const res = await fetch(url, { redirect: "manual", signal, headers: FETCH_HEADERS });

    if (res.status >= 300 && res.status < 400) {
        if (hops === 0) throw new Error("Too many redirects");
        const location = res.headers.get("location");
        if (!location) throw new Error("Redirect with no Location header");

        let next: URL;
        try {
            next = new URL(location, url);
        } catch {
            throw new Error(`Invalid redirect target: ${location}`);
        }
        if (next.protocol !== "http:" && next.protocol !== "https:") {
            throw new Error(`Redirect to disallowed protocol: ${next.protocol}`);
        }
        if (await isPrivateHost(next.hostname)) {
            throw new Error("Redirect to private/internal address blocked");
        }
        return safeFetch(next.toString(), signal, hops - 1);
    }

    return { res, finalUrl: url };
}

async function fetchAndExtract(url: string) {
    let parsed: URL;
    try {
        parsed = new URL(url);
    } catch {
        console.warn(`[CTI/FETCH] Failed to fetch ${url}: Invalid URL`);
        return { url, ok: false, error: "Invalid URL" };
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        console.warn(`[CTI/FETCH] Failed to fetch ${url}: Only http(s) URLs are supported (got ${parsed.protocol})`);
        return { url, ok: false, error: "Only http(s) URLs are supported" };
    }

    // SSRF guard: block private/internal destinations before making the first request.
    if (await isPrivateHost(parsed.hostname)) {
        console.warn(`[CTI/FETCH] Blocked SSRF attempt to private/internal host: ${parsed.hostname}`);
        return { url, ok: false, error: "Requests to private or internal addresses are not allowed" };
    }

    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15_000);
        const { res, finalUrl } = await safeFetch(parsed.toString(), controller.signal);
        clearTimeout(timeout);

        if (!res.ok) {
            console.warn(`[CTI/FETCH] Failed to fetch ${url}: HTTP ${res.status} ${res.statusText}`);
            return { url, ok: false, error: `HTTP ${res.status} ${res.statusText}` };
        }

        const contentType = res.headers.get("content-type") ?? "";
        const reader = res.body?.getReader();
        if (!reader) {
            console.warn(`[CTI/FETCH] Failed to fetch ${url}: Empty response body`);
            return { url, ok: false, error: "Empty response body" };
        }
        const chunks: Uint8Array[] = [];
        let received = 0;
        while (received < MAX_BYTES) {
            const { value, done } = await reader.read();
            if (done) break;
            chunks.push(value);
            received += value.length;
        }
        try { await reader.cancel(); } catch {}
        const buf = new Uint8Array(received);
        let offset = 0;
        for (const c of chunks) {
            buf.set(c.subarray(0, Math.min(c.length, received - offset)), offset);
            offset += c.length;
            if (offset >= received) break;
        }
        const raw = new TextDecoder("utf-8", { fatal: false }).decode(buf);

        const isHtml =
            contentType.includes("html") ||
            /<html[\s>]/i.test(raw.slice(0, 2000));
        let text = isHtml ? htmlToText(raw) : raw;
        const truncated = text.length > MAX_TEXT_CHARS;
        if (truncated) text = text.slice(0, MAX_TEXT_CHARS);

        const titleMatch = raw.match(/<title[^>]*>([^<]+)<\/title>/i);
        const title = titleMatch?.[1]?.trim();

        console.log(`[CTI/FETCH] Fetched ${finalUrl} (${text.length} chars${truncated ? ', truncated' : ''})`);
        return {
            url: finalUrl,
            ok: true,
            title,
            contentType,
            text,
            truncated,
        };
    } catch (e: any) {
        const reason = e?.message ?? String(e);
        console.warn(`[CTI/FETCH] Failed to fetch ${url}: ${reason}`);
        return { url, ok: false, error: reason };
    }
}

export const fetchCtiUrl = tool({
    description:
        "Fetches one or more http(s) URLs and returns the extracted readable text content (HTML stripped, nav/scripts/styles removed). Use this when the CTI input includes URLs to threat reports, vendor blogs, MITRE technique pages, or DFIR write-ups. Output is truncated to ~60k characters per page.",
    inputSchema: z.object({
        urls: z
            .array(z.string())
            .min(1)
            .max(5)
            .describe("One to five http(s) URLs to fetch and extract text from."),
    }),
    execute: async (input) => {
        console.log(`[CTI/FETCH] Fetching ${input.urls.length} URL(s)`);
        const results = await Promise.all(input.urls.map(fetchAndExtract));
        return results;
    },
});
