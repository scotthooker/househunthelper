import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

// ---------------------------------------------------------------------------
// Allowed listing domains
// ---------------------------------------------------------------------------

const ALLOWED_DOMAINS = [
  'zillow.com',
  'redfin.com',
  'realtor.com',
  'trulia.com',
  'homes.com',
  'movoto.com',
  'compass.com',
  'coldwellbanker.com',
  'century21.com',
  'realtyaustin.com',
  'har.com',
  'apartments.com',
  'hotpads.com',
  'rent.com',
];

function isAllowedDomain(rawUrl: string): boolean {
  try {
    const hostname = new URL(rawUrl).hostname.toLowerCase();
    return ALLOWED_DOMAINS.some(
      (d) => hostname === d || hostname.endsWith(`.${d}`),
    );
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// JSON response helpers
// ---------------------------------------------------------------------------

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// ---------------------------------------------------------------------------
// Extraction helpers
// ---------------------------------------------------------------------------

interface ExtractedData {
  readonly title: string | null;
  readonly description: string | null;
  readonly price: number | null;
  readonly address: string | null;
  readonly bedrooms: number | null;
  readonly bathrooms: number | null;
  readonly squareFeet: number | null;
  readonly images: readonly string[];
  readonly source: string;
}

/**
 * Pull the content attribute from the *first* meta tag matching the given
 * attribute selector. Case-insensitive matching on attribute values.
 */
function extractMetaContent(
  html: string,
  attr: string,
  value: string,
): string | null {
  // Match both single and double quotes, and attribute ordering
  const pattern = new RegExp(
    `<meta[^>]+${attr}=["']${value}["'][^>]+content=["']([^"']+)["']` +
      `|<meta[^>]+content=["']([^"']+)["'][^>]+${attr}=["']${value}["']`,
    'i',
  );
  const match = html.match(pattern);
  if (!match) return null;
  return (match[1] ?? match[2] ?? '').trim() || null;
}

/**
 * Extract the page <title>.
 */
function extractTitle(html: string): string | null {
  const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  return match?.[1]?.trim() ?? null;
}

/**
 * Parse all JSON-LD blocks and return a merged flat view of interesting
 * fields (price, address, bed/bath/sqft, name, description, images).
 */
interface JsonLdData {
  readonly name: string | null;
  readonly description: string | null;
  readonly price: number | null;
  readonly address: string | null;
  readonly bedrooms: number | null;
  readonly bathrooms: number | null;
  readonly squareFeet: number | null;
  readonly images: readonly string[];
}

function parseJsonLdBlocks(html: string): JsonLdData {
  const blockPattern =
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;

  let name: string | null = null;
  let description: string | null = null;
  let price: number | null = null;
  let address: string | null = null;
  let bedrooms: number | null = null;
  let bathrooms: number | null = null;
  let squareFeet: number | null = null;
  const images: string[] = [];

  let blockMatch: RegExpExecArray | null;
  while ((blockMatch = blockPattern.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(blockMatch[1]);
      const items = Array.isArray(parsed) ? parsed : [parsed];

      for (const item of items) {
        name = name ?? asString(item.name);
        description = description ?? asString(item.description);

        // Price -- could be nested under offers
        if (price === null) {
          price = extractNumericPrice(item.price) ??
            extractNumericPrice(item.offers?.price) ??
            extractNumericPrice(item.offers?.lowPrice) ?? null;
        }

        // Address -- could be a string or structured
        if (address === null) {
          if (typeof item.address === 'string') {
            address = item.address;
          } else if (item.address && typeof item.address === 'object') {
            const a = item.address;
            const parts = [
              a.streetAddress,
              a.addressLocality,
              a.addressRegion,
              a.postalCode,
            ].filter(Boolean);
            if (parts.length > 0) {
              address = parts.join(', ');
            }
          }
        }

        // Bed / Bath / Sqft
        bedrooms = bedrooms ?? toNumber(item.numberOfBedrooms) ??
          toNumber(item.numberOfRooms) ?? null;
        bathrooms = bathrooms ?? toNumber(item.numberOfBathroomsTotal) ??
          toNumber(item.numberOfFullBathrooms) ?? null;
        squareFeet = squareFeet ?? toNumber(item.floorSize?.value) ?? null;

        // Images
        if (typeof item.image === 'string' && !images.includes(item.image)) {
          images.push(item.image);
        } else if (Array.isArray(item.image)) {
          for (const img of item.image) {
            const src = typeof img === 'string' ? img : img?.url;
            if (src && !images.includes(src)) images.push(src);
          }
        }
      }
    } catch {
      // Skip malformed JSON-LD blocks
    }
  }

  return { name, description, price, address, bedrooms, bathrooms, squareFeet, images };
}

/**
 * Scan HTML body text for common inline price patterns like $450,000.
 */
function extractInlinePrice(html: string): number | null {
  const match = html.match(/\$\s?([\d,]+(?:\.\d{1,2})?)/);
  if (!match) return null;
  return extractNumericPrice(match[1]);
}

/**
 * Extract bedroom count from text patterns like "3 bed", "3 br", "3 Bedroom".
 */
function extractInlineBedrooms(html: string): number | null {
  const match = html.match(/(\d+)\s*(?:bed(?:room)?s?|br)\b/i);
  return match ? toNumber(match[1]) : null;
}

/**
 * Extract bathroom count from text patterns like "2 bath", "2 ba".
 */
function extractInlineBathrooms(html: string): number | null {
  const match = html.match(/([\d.]+)\s*(?:bath(?:room)?s?|ba)\b/i);
  return match ? toNumber(match[1]) : null;
}

/**
 * Extract square footage from text patterns like "1,500 sqft", "1500 sq ft".
 */
function extractInlineSqft(html: string): number | null {
  const match = html.match(/([\d,]+)\s*(?:sq\.?\s*ft|sqft|square\s*feet)/i);
  return match ? toNumber(match[1].replace(/,/g, '')) : null;
}

// ---------------------------------------------------------------------------
// Tiny conversion utilities
// ---------------------------------------------------------------------------

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : null;
}

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const n = typeof value === 'string'
    ? parseFloat(value.replace(/[^0-9.]/g, ''))
    : Number(value);
  return Number.isFinite(n) ? n : null;
}

function extractNumericPrice(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const raw = String(value).replace(/[^0-9.]/g, '');
  const n = parseFloat(raw);
  return Number.isFinite(n) ? n : null;
}

// ---------------------------------------------------------------------------
// Main extraction orchestrator
// ---------------------------------------------------------------------------

function extractListingData(html: string, url: string): ExtractedData {
  // 1. Open Graph meta tags
  const ogTitle = extractMetaContent(html, 'property', 'og:title');
  const ogDescription = extractMetaContent(html, 'property', 'og:description');
  const ogImage = extractMetaContent(html, 'property', 'og:image');
  const metaDescription = extractMetaContent(html, 'name', 'description');

  // 2. JSON-LD structured data
  const ld = parseJsonLdBlocks(html);

  // 3. Fallback inline patterns
  const inlinePrice = extractInlinePrice(html);
  const inlineBedrooms = extractInlineBedrooms(html);
  const inlineBathrooms = extractInlineBathrooms(html);
  const inlineSqft = extractInlineSqft(html);

  // Collect images: JSON-LD first, then OG
  const images: string[] = [...ld.images];
  if (ogImage && !images.includes(ogImage)) {
    images.push(ogImage);
  }

  // Merge with priority: JSON-LD > OG > inline > <title>
  return {
    title: ld.name ?? ogTitle ?? extractTitle(html),
    description: ld.description ?? ogDescription ?? metaDescription,
    price: ld.price ?? inlinePrice,
    address: ld.address ?? null,
    bedrooms: ld.bedrooms ?? inlineBedrooms,
    bathrooms: ld.bathrooms ?? inlineBathrooms,
    squareFeet: ld.squareFeet ?? inlineSqft,
    images,
    source: new URL(url).hostname,
  };
}

// ---------------------------------------------------------------------------
// Edge Function entry point
// ---------------------------------------------------------------------------

Deno.serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // --- Auth check --------------------------------------------------------
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return jsonResponse({ error: 'Missing authorization' }, 401);
    }

    // --- Parse & validate body ---------------------------------------------
    const body = await req.json();
    const url: unknown = body.url;
    const propertyId: unknown = body.propertyId;

    if (!url || typeof url !== 'string') {
      return jsonResponse({ error: 'url is required and must be a string' }, 400);
    }

    if (!isAllowedDomain(url)) {
      return jsonResponse(
        {
          error:
            'URL domain is not supported. Supported sites include Zillow, Redfin, Realtor.com, Trulia and others.',
        },
        400,
      );
    }

    // --- Fetch listing HTML ------------------------------------------------
    const pageResponse = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; NestMate/1.0)',
        Accept: 'text/html',
      },
      redirect: 'follow',
    });

    if (!pageResponse.ok) {
      return jsonResponse(
        { error: `Failed to fetch listing page (HTTP ${pageResponse.status})` },
        422,
      );
    }

    const html = await pageResponse.text();
    const extracted = extractListingData(html, url);

    // --- Optionally persist to property row --------------------------------
    if (propertyId && typeof propertyId === 'string') {
      const supabase = createClient(
        Deno.env.get('SUPABASE_URL')!,
        Deno.env.get('SUPABASE_ANON_KEY')!,
        { global: { headers: { Authorization: authHeader } } },
      );

      const { error: updateError } = await supabase
        .from('properties')
        .update({ scraped_data: extracted })
        .eq('id', propertyId);

      if (updateError) {
        return jsonResponse(
          { error: `Data extracted but failed to save: ${updateError.message}` },
          500,
        );
      }
    }

    return jsonResponse({ data: extracted });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return jsonResponse({ error: message }, 500);
  }
});
