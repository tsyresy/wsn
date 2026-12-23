import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig, loadEnv, type HtmlTagDescriptor, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

import {email,telephone,networks,city} from './src/contact';
import {pages} from './src/seo/pages';
import {guides} from './src/seo/guides';
import {buildSync} from 'esbuild';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {unlinkSync} from 'node:fs';

const primaryUrl='https://www.woosensi.com/';
const portraitVersion=createHash('sha256').update(readFileSync('public/Assets/Mahay Tsy Resy.jpg')).digest('hex').slice(0,12);

function loadRenderer(){
  const outfile=resolve('.cache/public-'+process.pid+'.cjs');
  buildSync({entryPoints:['src/seo/render.tsx'],platform:'node',format:'cjs',bundle:true,packages:'external',
    outfile,loader:{'.css':'empty'},jsx:'automatic',define:{
      'import.meta.env.VITE_PORTRAIT_VERSION':JSON.stringify(portraitVersion),
    }});
  try{return createRequire(import.meta.url)(outfile).render as (route:string)=>string}
  finally{unlinkSync(outfile)}
}

function seoMetadata(env: Record<string, string>): Plugin {
  const url = new URL(env.VITE_SITE_URL?.trim() || primaryUrl);
  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new Error('VITE_SITE_URL doit être une URL HTTPS publique.');
  }
  const siteUrl=url.hostname==='woosensi.com'?primaryUrl:url.origin+'/';
  const preview=process.env.VERCEL_ENV==='preview';
  const files={
    '/robots.txt':preview?'User-agent: *\nDisallow: /\n':readFileSync('src/seo/robots.txt','utf8').replace(primaryUrl,siteUrl),
    '/sitemap.xml':`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.keys(pages).map(route=>'  <url><loc>'+new URL(route,siteUrl).href+'</loc></url>').join('\n')}
</urlset>\n`,
  };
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
      const local = loadEnv(server.config.mode, process.cwd(), ['DEEPSEEK_API_KEY','OM_', 'SUPABASE_SERVICE_ROLE_KEY','SUPABASE_SECRET_KEY','VITE_SUPABASE_','VITE_SITE_URL']);

      server.middlewares.use(async (req,res,next)=>{
        const route=req.url?.split('?')[0];
        if(route==='/api/signup'){
          const {handleSignup}=await server.ssrLoadModule('/api/signup.js');
          return handleSignup(req,res,{...local,...loadEnv(server.config.mode,process.cwd(),'GOOGLE_')});
        }
        if (route !== '/api/orange' && route !== '/api/demo' && route !== '/api/chatbot') return next();
        try {
          if(route==='/api/chatbot'){
            const {handleChatbot}=await server.ssrLoadModule('/api/chatbot.js');
            return await handleChatbot(req,res,local);
          }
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
      const base=String(index.source);
      const render=loadRenderer();
      const privateShell=base.replace(/<meta name="robots" content="[^"]*">/,'<meta name="robots" content="noindex, nofollow">')
        .replace(/<link rel="canonical"[^>]*>|<meta property="og:url"[^>]*>|<script type="application\/ld\+json">[\s\S]*?<\/script>/g,'');
      this.emitFile({type:'asset',fileName:'espace.html',source:privateShell});
      for(const [route,[title,description]] of Object.entries(pages)){
        const canonical=new URL(route,siteUrl).href;
        const guide=guides[route];
        const lang=guide?.lang==='mg'?'mg':'fr-MG';
        const data={
          '@context':'https://schema.org','@type':guide?'Article':'WebPage',
          url:canonical,inLanguage:lang,name:title,description,
          ...(route==='/'?{about:{'@id':'#woosensi-contact'}}:route==='/contact'?{about:{
            '@id':siteUrl+'#woosensi-contact',
            '@type':'Organization',name:'Woosensi',url:siteUrl,email,telephone,
            address:{'@type':'PostalAddress',addressLocality:city,addressCountry:'MG'},
            sameAs:networks.map(([,url])=>url),
          }}:{}),
          ...(guide?{headline:guide.title,author:{'@type':'Organization',name:'Waviloid Studio'}}:{}),
        };
        const schema='<script type="application/ld+json">'+JSON.stringify(data).replaceAll('<','\\u003c')+'</script>';
        const html=route==='/'?base:base.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g,'');
        const source=html.replace('<html lang="fr-MG">',`<html lang="${lang}">`)
          .replace('content="fr_MG"',lang==='mg'?'content="mg_MG"':'content="fr_MG"')
          .replace('property="og:type" content="website"',guide?'property="og:type" content="article"':'property="og:type" content="website"')
          .replace('</head>',()=>schema+(route==='/'?'<link rel="preload" as="image" href="/trajet.webp">':'')+'</head>')
          .replace(/<title>.*?<\/title>/,`<title>${title}</title>`)
          .replace(/(<meta (?:property|name)="(?:twitter|og):title" content=")[^"]+/g,`$1${title}`)
          .replace(/(<meta (?:property|name)="(?:(?:og|twitter):)?description" content=")[^"]+/g,`$1${description}`)
          .replace(`rel="canonical" href="${siteUrl}"`,`rel="canonical" href="${canonical}"`)
          .replace(`property="og:url" content="${siteUrl}"`,`property="og:url" content="${canonical}"`)
          .replace('<div id="root"></div>',()=>'<div id="root">'+render(route)+'</div>');
        if(route==='/')index.source=source;
        else this.emitFile({type:'asset',fileName:route.slice(1)+'.html',source});
      }
      for (const [path, source] of Object.entries(files)) {
        this.emitFile({type:'asset', fileName:path.slice(1), source});
      }
    },
  };
}

export default defineConfig(({mode}) => ({
  define: {
    'import.meta.env.VITE_PORTRAIT_VERSION': JSON.stringify(portraitVersion),
  },
  build:{cssCodeSplit:false},
  server: {fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/Orange Money/**','**/admin.local.sql']}},
  plugins: [react(), seoMetadata(loadEnv(mode, process.cwd(), 'VITE_'))],
}));
