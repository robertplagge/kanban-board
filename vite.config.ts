import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Crawlers that may read the public landing page. The private app stays off-limits to all of them.
// A bot with its own group ignores the `*` group, so the Disallow is repeated for each.
const AI_CRAWLERS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'PerplexityBot', 'Google-Extended', 'CCBot']

const robotsTxt = (url: string) =>
  [
    ['*', ...AI_CRAWLERS]
      .map((agent) => `User-agent: ${agent}\nAllow: /\nDisallow: /app/`)
      .join('\n\n'),
    `Sitemap: ${url}/sitemap.xml`,
  ].join('\n\n') + '\n'

// Only the public landing page: boards are private and the app is noindex.
const sitemapXml = (url: string) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${url}/</loc></url>\n</urlset>\n`

// llms.txt (https://llmstxt.org): a short, plain-text brief for AI assistants. Keep it in step with the landing page.
const llmsTxt = (url: string) => `# FlowBoard

> FlowBoard is a simple web-based kanban board app. Teams track tasks as cards on a four-column board, share boards by email, and see progress at a glance.

## Key facts

- Columns: Backlog, In Progress, In Review, Done.
- Cards have a title, description, assignee, priority (High, Medium, Low) and due date.
- Cards move by drag and drop, or with a "Move to" menu that works from the keyboard.
- Boards are shared by inviting people by email; changes from teammates appear live.
- Progress view: completion ring, cards by status, completed work by priority, overdue count.
- Sign in with email and password, or a magic link sent by email.
- Light and dark mode. Deleted cards can be undone for a few seconds.

## Pages

- [Home](${url}/): what FlowBoard is and what it does.
- [Features](${url}/#features): the full feature list.
- [FAQ](${url}/#faq): common questions and answers.

## Private

- ${url}/app/ is the signed-in app. It requires an account and is not meant for indexing.
`

/** Reads the visible FAQ (<h3> question, <p> answer pairs inside #faq) so FAQPage structured data can never drift from the page. */
function faqEntities(html: string) {
  const section = /<section id="faq"[\s\S]*?<\/section>/.exec(html)?.[0] ?? ''
  const text = (h: string) => h.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
  const items = [...section.matchAll(/<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)]
  return items.map(([, q, a]) => ({
    '@type': 'Question',
    name: text(q),
    acceptedAnswer: { '@type': 'Answer', text: text(a) },
  }))
}

/**
 * Replaces __SITE_URL__ in HTML (canonical, Open Graph, ...) with the public origin, no trailing slash,
 * and emits robots.txt and sitemap.xml for that origin.
 * Order: VITE_SITE_URL, then Vercel's production domain, then the Vercel deployment URL, then localhost.
 */
function siteUrl(env: Record<string, string>): Plugin {
  const fromVercel = (host?: string) => (host ? `https://${host}` : undefined)
  const url = (
    env.VITE_SITE_URL ||
    fromVercel(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
    fromVercel(process.env.VERCEL_URL) ||
    'http://localhost:4173'
  ).replace(/\/+$/, '')
  return {
    name: 'site-url',
    transformIndexHtml: (html) => {
      let out = html
      if (out.includes('"__FAQ_ENTITIES__"')) {
        const json = JSON.stringify(faqEntities(out)).replace(/</g, '\\u003c')
        out = out.replace('"__FAQ_ENTITIES__"', () => json)
      }
      return out.split('__SITE_URL__').join(url)
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robotsTxt(url) })
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml(url) })
      this.emitFile({ type: 'asset', fileName: 'llms.txt', source: llmsTxt(url) })
    },
    // Same files in `vite dev` / `vite preview`.
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === '/robots.txt') return void res.setHeader('Content-Type', 'text/plain').end(robotsTxt(url))
        if (req.url === '/sitemap.xml') return void res.setHeader('Content-Type', 'application/xml').end(sitemapXml(url))
        if (req.url === '/llms.txt') return void res.setHeader('Content-Type', 'text/plain; charset=utf-8').end(llmsTxt(url))
        next()
      })
    },
    buildStart() {
      if (url.startsWith('http://localhost')) {
        this.warn('No VITE_SITE_URL set: canonical and Open Graph URLs point to localhost. Set it before launch.')
      }
    },
  }
}

// Two HTML entries: `/` is the static public landing page (no JS), `/app/` is the private React app.
export default defineConfig(({ mode }) => ({
  plugins: [react(), siteUrl(loadEnv(mode, process.cwd(), 'VITE_'))],
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        app: fileURLToPath(new URL('./app/index.html', import.meta.url)),
      },
    },
  },
}))
