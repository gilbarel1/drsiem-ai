import { tool } from "ai";
import { z } from "zod/v4";

const MAX_BYTES = 500_000;
const MAX_TEXT_CHARS = 60_000;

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

    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15_000);
        const res = await fetch(parsed.toString(), {
            redirect: "follow",
            signal: controller.signal,
            headers: {
                "User-Agent":
                    "Mozilla/5.0 (compatible; DrSIEMBot/1.0; +https://drsiem.ai/bot)",
                Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
            },
        });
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

        console.log(`[CTI/FETCH] Fetched ${res.url} (${text.length} chars${truncated ? ', truncated' : ''})`);
        return {
            url: res.url,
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
