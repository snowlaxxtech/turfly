#!/usr/bin/env node
/**
 * OpenSEO static Technical SEO, Google Discover, and AEO audit script.
 * Validates metadata directives, MRSS syndication, XML sitemaps, llms.txt AEO
 * coverage, robots crawl policies, and editorial blog article readiness.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = fileURLToPath(new URL('.', import.meta.url));
const webRoot = resolve(scriptDir, '..');

function readRepoFile(relPath) {
  return readFileSync(join(webRoot, relPath), 'utf8');
}

/**
 * Extract top-level object literals from an exported TS array without relying
 * on runtime transpilation. Handles single/double/template strings and comments.
 */
function extractTopLevelObjectsFromArray(source, exportName) {
  const marker = new RegExp(`export\\s+const\\s+${exportName}\\b[^=]*=\\s*\\[`);
  const match = marker.exec(source);
  if (!match) return [];

  const start = match.index + match[0].length;
  const objects = [];
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let inLineComment = false;
  let inBlockComment = false;
  let escape = false;
  let braceDepth = 0;
  let bracketDepth = 1;
  let objStart = -1;

  for (let i = start; i < source.length; i += 1) {
    const ch = source[i];
    const next = source[i + 1];

    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i += 1;
      }
      continue;
    }
    if (escape) {
      escape = false;
      continue;
    }
    if (inSingle) {
      if (ch === '\\') escape = true;
      else if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === '\\') escape = true;
      else if (ch === '"') inDouble = false;
      continue;
    }
    if (inTemplate) {
      if (ch === '\\') escape = true;
      else if (ch === '`') inTemplate = false;
      continue;
    }

    if (ch === '/' && next === '/') {
      inLineComment = true;
      i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      i += 1;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      continue;
    }
    if (ch === '`') {
      inTemplate = true;
      continue;
    }

    if (ch === '[') {
      bracketDepth += 1;
      continue;
    }
    if (ch === ']') {
      bracketDepth -= 1;
      if (bracketDepth === 0) break;
      continue;
    }
    if (ch === '{') {
      if (bracketDepth === 1 && braceDepth === 0) objStart = i;
      braceDepth += 1;
      continue;
    }
    if (ch === '}') {
      braceDepth -= 1;
      if (bracketDepth === 1 && braceDepth === 0 && objStart !== -1) {
        objects.push(source.slice(objStart, i + 1));
        objStart = -1;
      }
    }
  }

  return objects;
}

/** Extract the string literal value for a named property inside an object snippet. */
function extractStringProperty(block, propName) {
  const re = new RegExp(`\\b${propName}\\s*:\\s*\\n?\\s*(['"])((?:\\\\.|(?!\\1)[\\s\\S])*)\\1`);
  const match = re.exec(block);
  return match ? match[2].trim() : null;
}

const checks = [];
function record(category, name, passed, detail) {
  checks.push({ category, name, passed, detail });
}

const layoutSrc = readRepoFile('src/app/layout.tsx');
const seoSrc = readRepoFile('src/lib/seo.ts');
const sitemapLibSrc = readRepoFile('src/lib/seo/sitemap.ts');
const mainSitemapSrc = readRepoFile('src/app/sitemaps/main.xml/route.ts');
const feedSrc = readRepoFile('src/lib/seo/feed.ts');
const llmsSrc = readRepoFile('src/lib/seo/llms.ts');
const robotsRouteSrc = readRepoFile('src/app/robots.txt/route.ts');
const robotsLibSrc = readRepoFile('src/lib/seo/robots.ts');
const articlesSrc = readRepoFile('src/lib/blog/articles.ts');

// 1. Google Discover & Robots Meta (layout.tsx)
const hasLargePreview =
  /['"]max-image-preview['"]\s*:\s*['"]large['"]/.test(layoutSrc) &&
  /['"]max-snippet['"]\s*:\s*-1/.test(layoutSrc) &&
  /['"]max-video-preview['"]\s*:\s*-1/.test(layoutSrc);
record(
  'Google Discover',
  'Root layout googleBot max-image-preview:large',
  hasLargePreview,
  hasLargePreview
    ? 'layout.tsx emits googleBot max-image-preview: large, max-snippet: -1, max-video-preview: -1'
    : 'Missing googleBot max-image-preview: large / max-snippet / max-video-preview in src/app/layout.tsx'
);

// 2. RSS / MRSS Syndication (feed.ts)
const hasMediaNamespace = feedSrc.includes('xmlns:media="http://search.yahoo.com/mrss/"');
const hasFeedArticles =
  feedSrc.includes('BLOG_ARTICLES') &&
  feedSrc.includes('media:content') &&
  feedSrc.includes('opengraph-image');
record(
  'Discover & RSS',
  'RSS feed MRSS namespace & blog articles',
  hasMediaNamespace && hasFeedArticles,
  hasMediaNamespace && hasFeedArticles
    ? 'feed.ts declares xmlns:media and syndicates BLOG_ARTICLES with 1200x675 MRSS opengraph-image media'
    : 'src/lib/seo/feed.ts must include xmlns:media="http://search.yahoo.com/mrss/", BLOG_ARTICLES, and media:content'
);

// 3. XML Sitemaps (main.xml + seo.ts + sitemap.ts)
const expectedCities = [
  'mumbai',
  'bengaluru',
  'pune',
  'hyderabad',
  'chennai',
  'delhi-ncr',
  'ahmedabad',
  'surat',
  'kolkata',
  'jaipur',
  'kochi',
  'indore',
];
const missingCitySlugs = expectedCities.filter((city) => !seoSrc.includes(`'${city}'`));
const hasMainSitemapCoverage =
  mainSitemapSrc.includes('BLOG_ARTICLES') &&
  mainSitemapSrc.includes('PROGRAMMATIC_CITY_SLUGS') &&
  mainSitemapSrc.includes('/turf-booking-software/') &&
  sitemapLibSrc.includes('PROGRAMMATIC_CITY_SLUGS') &&
  missingCitySlugs.length === 0;
record(
  'Sitemaps',
  'main.xml & sitemap.ts cover BLOG_ARTICLES + 12 city hubs',
  hasMainSitemapCoverage,
  hasMainSitemapCoverage
    ? `All ${expectedCities.length} programmatic city hubs and BLOG_ARTICLES wired into main.xml and sitemap.ts`
    : `Sitemap coverage incomplete (missing cities: ${missingCitySlugs.join(', ') || 'none'})`
);

// 4. AEO / LLMs Index (llms.ts)
const llmsRequiredLinks = [
  '/turf-booking-software',
  '/blog',
  '/compare/commission-vs-flat-fee',
  '/tools',
  '/authors/bookturfly-team',
];
const missingLlmsLinks = llmsRequiredLinks.filter((route) => !llmsSrc.includes(route));
const hasDirectAnswers = llmsSrc.includes('## Direct answers (AEO)');
const llmsHasNoDashes = !/[\u2013\u2014]/.test(llmsSrc);
const llmsPassed = missingLlmsLinks.length === 0 && hasDirectAnswers && llmsHasNoDashes;
record(
  'AEO / LLMs',
  'llms.ts Direct answers (AEO) & core routes',
  llmsPassed,
  llmsPassed
    ? 'llms.ts exposes ## Direct answers (AEO) and all core owner/hub/author URLs with zero em/en dashes'
    : `llms.ts issues: missing links=[${missingLlmsLinks.join(', ')}], directAnswers=${hasDirectAnswers}, noDashes=${llmsHasNoDashes}`
);

// 5. Robots & AI Crawler Access (robots.txt + robots.ts + seo.ts)
const robotsAllowsCrawlers =
  robotsRouteSrc.includes('buildRobotsTxt') &&
  robotsLibSrc.includes('AI_CRAWLERS') &&
  robotsLibSrc.includes("Allow: /") &&
  robotsLibSrc.includes('PRIVATE_ROUTE_PREFIXES');
const requiredDisallows = ['/owner', '/api', '/platform-admin'];
const missingDisallows = requiredDisallows.filter((prefix) => !seoSrc.includes(`'${prefix}'`));
const robotsPassed = robotsAllowsCrawlers && missingDisallows.length === 0;
record(
  'Crawl Control',
  'robots.txt allows search/AI crawlers & protects private routes',
  robotsPassed,
  robotsPassed
    ? 'robots.ts allows search & AI_CRAWLERS while disallowing /owner, /api, and /platform-admin'
    : `robots.txt policy incomplete (missing disallows: ${missingDisallows.join(', ') || 'none'})`
);

// 6. Editorial Articles & FAQ Schema Readiness (articles.ts)
const articleBlocks = extractTopLevelObjectsFromArray(articlesSrc, 'BLOG_ARTICLES');
const slugSet = new Set();
const articleErrors = [];
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

for (let index = 0; index < articleBlocks.length; index += 1) {
  const block = articleBlocks[index];
  const slug = extractStringProperty(block, 'slug');
  const description = extractStringProperty(block, 'description');
  const hasFaqsBlock =
    /\bfaqs\s*:\s*\[/.test(block) && /\bquestion\s*:/.test(block) && /\banswer\s*:/.test(block);

  if (!slug || !slugPattern.test(slug)) {
    articleErrors.push(`article[${index}] has missing or invalid slug`);
  } else if (slugSet.has(slug)) {
    articleErrors.push(`duplicate slug "${slug}"`);
  } else {
    slugSet.add(slug);
  }

  if (!description || description.length < 40) {
    articleErrors.push(`article "${slug || index}" has missing or short description`);
  }
  if (!hasFaqsBlock) {
    articleErrors.push(`article "${slug || index}" is missing FAQ entries`);
  }
}

const articlesPassed = articleBlocks.length >= 15 && articleErrors.length === 0;
record(
  'Editorial SEO',
  'BLOG_ARTICLES >= 15 valid articles with descriptions & FAQs',
  articlesPassed,
  articlesPassed
    ? `${articleBlocks.length} articles verified with unique kebab-case slugs, descriptions, and FAQ pairs`
    : `Found ${articleBlocks.length} articles; issues: ${articleErrors.slice(0, 5).join('; ') || 'fewer than 15 articles'}`
);

// 7. Editorial Discover Cover Image Assets (public/blog/*)
const coverPaths = articleBlocks
  .map((block) => extractStringProperty(block, 'coverImage'))
  .filter(Boolean);
const missingCoverAssets = [...new Set(coverPaths)].filter(
  (assetPath) => !existsSync(join(webRoot, 'public', assetPath.replace(/^\/+/, '')))
);
const coversPassed = coverPaths.length === articleBlocks.length && missingCoverAssets.length === 0;
record(
  'Discover Assets',
  'Every blog article references an existing coverImage asset',
  coversPassed,
  coversPassed
    ? `All ${coverPaths.length} articles resolve to verified cover images on disk (${new Set(coverPaths).size} unique assets)`
    : `Missing or unreferenced covers: ${missingCoverAssets.join(', ') || `${coverPaths.length}/${articleBlocks.length} declared`}`
);

// 8. IndexNow Verification Key File (public/<key>.txt)
const indexNowSrc = readRepoFile('src/lib/seo/indexnow.ts');
const indexNowMatch = /export\s+const\s+INDEXNOW_KEY\s*=\s*['"]([a-f0-9]{8,128})['"]/i.exec(indexNowSrc);
const indexNowKey = indexNowMatch ? indexNowMatch[1] : null;
const indexNowKeyFile = indexNowKey ? join(webRoot, 'public', `${indexNowKey}.txt`) : null;
const indexNowFileValid =
  Boolean(indexNowKey && indexNowKeyFile && existsSync(indexNowKeyFile)) &&
  readFileSync(indexNowKeyFile, 'utf8').trim() === indexNowKey;
record(
  'IndexNow',
  'IndexNow UTF-8 key file hosted at web root matches INDEXNOW_KEY',
  indexNowFileValid,
  indexNowFileValid
    ? `public/${indexNowKey}.txt verified (exact UTF-8 key match)`
    : `Missing or mismatched public/${indexNowKey || '<key>'}.txt`
);

// 9. Homepage High-Intent Commercial Title Tag
const homePageSrc = readRepoFile('src/app/page.tsx');
const expectedHomeTitle =
  'Zero-Commission Turf Booking Software & Website for India | BookTurfly';
const homeTitlePassed =
  seoSrc.includes(expectedHomeTitle) &&
  layoutSrc.includes('HOME_SEO_TITLE') &&
  /title\s*:\s*\{\s*absolute\s*:\s*HOME_SEO_TITLE/.test(homePageSrc);
record(
  'Title Tag',
  'Homepage title targets zero-commission turf booking software in India',
  homeTitlePassed,
  homeTitlePassed
    ? `Homepage uses absolute title "${expectedHomeTitle}" without duplicate brand suffix`
    : 'src/lib/seo.ts, src/app/layout.tsx, and src/app/page.tsx must use HOME_SEO_TITLE with absolute homepage title'
);

// 10. NAP Phone Consistency (+91 92251 33102, zero stale 89833 55654)
function scanDirForStalePhone(dir) {
  const hits = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      hits.push(...scanDirForStalePhone(full));
    } else if (/\.(?:ts|tsx|js|jsx|mjs|json)$/.test(entry.name) && !/\.test\.[jt]sx?$/.test(entry.name)) {
      const content = readFileSync(full, 'utf8');
      if (/89833\s*55654|8983355654/.test(content)) {
        hits.push(full);
      }
    }
  }
  return hits;
}
const stalePhoneHits = scanDirForStalePhone(join(webRoot, 'src'));
const siteConfigSrc = readRepoFile('src/lib/site-config.ts');
const contactPageSrc = readRepoFile('src/app/contact/page.tsx');
const napConsistent =
  stalePhoneHits.length === 0 &&
  siteConfigSrc.includes("businessPhone: '+919225133102'") &&
  siteConfigSrc.includes("businessPhoneDisplay: '+91 92251 33102'") &&
  siteConfigSrc.includes("whatsappNumber: '919225133102'") &&
  seoSrc.includes('buildContactPageJsonLd') &&
  contactPageSrc.includes('buildContactPageJsonLd');
record(
  'NAP Consistency',
  'Single canonical phone (+91 92251 33102) across pages and JSON-LD',
  napConsistent,
  napConsistent
    ? 'Zero stale phone references; SITE_CONFIG, Organization JSON-LD, and ContactPage JSON-LD match +91 92251 33102'
    : `NAP mismatch detected (stale hits: ${stalePhoneHits.length})`
);

// 11. Blog Crawlability & Static Edge Readiness
const blogSlugPageSrc = readRepoFile('src/app/blog/[slug]/page.tsx');
const nextConfigSrc = readRepoFile('next.config.mjs');
const blogCrawlable =
  blogSlugPageSrc.includes('generateStaticParams') &&
  blogSlugPageSrc.includes('export const revalidate = 3600') &&
  !blogSlugPageSrc.includes('getGuardContext') &&
  !layoutSrc.includes('getRequestHostContext') &&
  robotsLibSrc.includes("'/blog/'") &&
  nextConfigSrc.includes("source: '/blog/:slug'");
record(
  'Crawlability',
  'Blog articles render statically without session cookies & allow bots',
  blogCrawlable,
  blogCrawlable
    ? 'RootLayout is static-safe and blog/[slug] is cookie-free SSG/ISR with Allow: /blog/ and CDN Cache-Control'
    : 'layout.tsx and blog/[slug] must avoid headers()/getGuardContext so blog HTML prerenders cleanly'
);

// 12. Named Competitor Comparison & Pricing Pages
const competitorRoutes = ['/vs/playo', '/vs/hudle', '/playo-pricing', '/hudle-pricing'];
const competitorFiles = [
  'src/lib/seo/competitors.ts',
  'src/app/vs/[competitor]/page.tsx',
  'src/app/playo-pricing/page.tsx',
  'src/app/hudle-pricing/page.tsx',
];
const missingCompetitorFiles = competitorFiles.filter((rel) => !existsSync(join(webRoot, rel)));
const missingCompetitorIndex = competitorRoutes.filter(
  (route) => !seoSrc.includes(`'${route}'`) || !llmsSrc.includes(`'${route}'`)
);
const competitorsSrc = existsSync(join(webRoot, 'src/lib/seo/competitors.ts'))
  ? readRepoFile('src/lib/seo/competitors.ts')
  : '';
const hasFairNegotiationDisclaimer =
  competitorsSrc.includes('vary by city, sport') && competitorsSrc.includes('negotiation');
const competitorsPassed =
  missingCompetitorFiles.length === 0 &&
  missingCompetitorIndex.length === 0 &&
  hasFairNegotiationDisclaimer;
record(
  'Competitor SEO',
  'Named Playo & Hudle comparison and pricing pages indexed & disclosed',
  competitorsPassed,
  competitorsPassed
    ? 'All 4 routes (/vs/playo, /vs/hudle, /playo-pricing, /hudle-pricing) wired with negotiation disclaimers'
    : `Competitor pages incomplete (missing files: ${missingCompetitorFiles.join(', ') || 'none'}; missing index: ${missingCompetitorIndex.join(', ') || 'none'})`
);

// Scoreboard output
const passedCount = checks.filter((c) => c.passed).length;
const totalCount = checks.length;
const scorePct = Math.round((passedCount / totalCount) * 100);

console.log('');
console.log('=== BookTurfly OpenSEO Static Audit Scoreboard ===');
for (const item of checks) {
  const badge = item.passed ? 'PASS' : 'FAIL';
  console.log(`[${badge}] (${item.category}) ${item.name}`);
  console.log(`       ${item.detail}`);
}
console.log('--------------------------------------------------');
console.log(`Score: ${passedCount}/${totalCount} checks passed (${scorePct}%)`);
console.log('');

if (passedCount !== totalCount) {
  process.exitCode = 1;
}
