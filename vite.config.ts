import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig, loadEnv, type HtmlTagDescriptor, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const pages = {
  'tarifs': ['Tarifs et abonnement mensuel | Woosensi', 'Compare les formules Woosensi pour 10, 60 ou 300 colis par mois : Gratuit, Standard et Pro.'],
  'contact': ['Contact | Woosensi', 'Prépare ta demande pour l’équipe Woosensi concernant ton compte, le suivi de colis ou ton abonnement.'],
  'a-propos': ['À propos de Woosensi | Waviloid Studio', 'Découvre Woosensi, créée par Waviloid Studio et développée par Mahay Tsy Resy pour gérer tes achats de Chine à Madagascar.'],
};

const primaryUrl = 'https://woosensi.com/';

function seoMetadata(env: Record<string, string>): Plugin {
  const url = new URL(env.VITE_SITE_URL?.trim() || primaryUrl);
  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new Error('VITE_SITE_URL doit être une URL HTTPS publique.');
  }
  const siteUrl = `${url.origin}/`;
  const preview = process.env.VERCEL_ENV === 'preview';
  const readSeo = (name: string) => readFileSync('src/seo/' + name, 'utf8').replaceAll(primaryUrl, siteUrl);
  const files = {
    '/robots.txt': preview ? 'User-agent: *\nDisallow: /\n' : readSeo('robots.txt'),
    '/sitemap.xml': readSeo('sitemap.xml'),
  };
  const locations = [...files['/sitemap.xml'].matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
  const expected = ['', ...Object.keys(pages)].map(slug => siteUrl + slug);
  if (locations.length !== expected.length || expected.some(page => !locations.includes(page))) {
    throw new Error('Le sitemap doit contenir exactement les pages publiques de Woosensi.');
  }

  const verificationTags = [
    ['google-site-verification', env.VITE_GOOGLE_SITE_VERIFICATION],
    ['facebook-domain-verification', env.VITE_META_DOMAIN_VERIFICATION],
    ['msvalidate.01', env.VITE_BING_SITE_VERIFICATION],
  ].filter(([, value]) => value?.trim());

  return {
    name: 'woosensi-seo',
    enforce: 'post',
    configureServer(server) {
      // Middleware de développement uniquement, aucun secret intégré au client.
      const local = loadEnv(server.config.mode, process.cwd(), ['OM_', 'SUPABASE_SERVICE_ROLE_KEY','SUPABASE_SECRET_KEY','VITE_SUPABASE_','VITE_SITE_URL']);

      server.middlewares.use(async (req,res,next)=>{
        const route=req.url?.split('?')[0];
        if (route !== '/api/orange' && route !== '/api/demo') return next();
        try {
          if(route==='/api/demo'){
            const {handleDemo}=await server.ssrLoadModule('/api/demo.js');
            return await handleDemo(req,res,local);
          }
          const {handlePayment} = await server.ssrLoadModule('/api/orange.js');
          await handlePayment(req,res,{...local,VERCEL_ENV:'development'});
        } catch (error) { next(error); }
      });
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0];
        if (path !== '/robots.txt' && path !== '/sitemap.xml') return next();
        res.setHeader('Content-Type', (path === '/robots.txt' ? 'text/plain' : 'application/xml') + '; charset=utf-8');
        res.end(files[path]);
      });
    },
    transformIndexHtml(html) {
      const tags: HtmlTagDescriptor[] = [];
      const imageUrl = siteUrl ? new URL('woosensi-social.jpg', siteUrl).href : '/woosensi-social.jpg';
      html = html
        .replace('<meta property="og:image" content="/woosensi-social.jpg">', `<meta property="og:image" content="${imageUrl}">`)
        .replace('<meta name="twitter:image" content="/woosensi-social.jpg">', `<meta name="twitter:image" content="${imageUrl}">`);

      for (const [name, value] of verificationTags) {
        const token = value.trim();
        if (!/^[A-Za-z0-9_+=/-]+$/.test(token)) {
          throw new Error(`Jeton de vérification SEO invalide : ${name}`);
        }
        tags.push({tag:'meta', attrs:{name, content:token},injectTo:'head'});
      }

      if (siteUrl) {
        tags.push(
          {tag:'link', attrs:{rel:'canonical', href:siteUrl},injectTo:'head'},
          {tag:'meta', attrs:{property:'og:url', content:siteUrl},injectTo:'head'},
          {
            tag: 'script',
            attrs: {type:'application/ld+json'},
            injectTo:'head',
            children: JSON.stringify({
              '@context':'https://schema.org',
              '@type':'WebSite',
              name:'Woosensi',
              url:siteUrl,
              inLanguage:'fr-MG',
              publisher:{'@type':'Organization',name:'Waviloid Studio'},
            }),
          },
        );
      }
      if (preview) {
        html = html.replace(
          /<meta name="robots" content="[^"]*">/,
          '<meta name="robots" content="noindex, nofollow">',
        );
      }
      return {html,tags};
    },
    generateBundle(_, bundle) {
      const index = bundle['index.html'];
      if (!index || index.type !== 'asset') throw new Error('Index HTML manquant');
      for (const [slug, [title, description]] of Object.entries(pages)) {
        let source = String(index.source)
          .replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
          .replace(/(<meta (?:property|name)="(?:twitter|og):title" content=")[^"]+/g, `$1${title}`)
          .replace(/(<meta (?:property|name)="(?:(?:og|twitter):)?description" content=")[^"]+/g, `$1${description}`)
          .replace(/<main class="seo-intro">[\s\S]*?<\/main>/, `<main class="seo-intro"><h1>${title}</h1><p>${description}</p><a href="/">Accueil</a></main>`);
        if (siteUrl) source = source
          .replace(`rel="canonical" href="${siteUrl}"`, `rel="canonical" href="${siteUrl}${slug}"`)
          .replace(`property="og:url" content="${siteUrl}"`, `property="og:url" content="${siteUrl}${slug}"`);
        this.emitFile({type:'asset', fileName:slug+'.html', source});
      }
      for (const [path, source] of Object.entries(files)) {
        this.emitFile({type:'asset', fileName:path.slice(1), source});
      }
    },
  };
}

export default defineConfig(({mode}) => ({
  define: {
    'import.meta.env.VITE_PORTRAIT_VERSION': JSON.stringify(
      createHash('sha256').update(readFileSync('public/Assets/Mahay Tsy Resy.jpg')).digest('hex').slice(0, 12)
    ),
  },
  server: {fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/Orange Money/**','**/admin.local.sql']}},
  plugins: [react(), seoMetadata(loadEnv(mode, process.cwd(), 'VITE_'))],
}));
