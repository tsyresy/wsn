// Contrôle du HTML de production, sans serveur, navigateur ou accès réseau.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const file=path=>readFileSync('dist/'+path,'utf8');
const urls=[...file('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]));
const origin=urls[0].origin;
const routes=new Set(urls.map(url=>url.pathname));
const privateRoutes=new Set(['/admin','/demo','/dashboard','/inscription','/connexion','/espace']);
assert.notEqual(origin,'https://woosensi.com');
assert.equal(urls.length,routes.size);
assert.ok(file('robots.txt').includes('Sitemap: '+origin+'/sitemap.xml'));
const htmlFor=path=>file((path==='/'?'index':path.slice(1))+'.html');
const structuredData=route=>[...htmlFor(route).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
const titles=new Set(),descriptions=new Set(),links=new Map();
for(const url of urls){
 const route=url.pathname;
 assert.equal(url.origin,origin);
 assert.ok(!privateRoutes.has(route));
 const html=htmlFor(route);
 assert.equal(html.match(/<h1[ >]/g)?.length,1,route);
 assert.ok(html.includes('<main>')&&html.includes('name="robots" content="index,'),route);
 assert.equal(html.match(/rel="canonical"/g)?.length,1,route);
 assert.ok(html.includes('rel="canonical" href="'+url.href+'"'),route);
 assert.ok(html.includes('property="og:url" content="'+url.href+'"'),route);
 const title=html.match(/<title>([^<]+)<\/title>/)?.[1];
 const description=html.match(/name="description" content="([^"]+)"/)?.[1];
 assert.ok(title&&description&&!titles.has(title)&&!descriptions.has(description),route);
 titles.add(title);descriptions.add(description);
 const schemas=structuredData(route);
 assert.ok(schemas.some(s=>s.url===url.href&&s.inLanguage===(route.startsWith('/mg/')?'mg':'fr-MG')),route);
 for(const [tag,src] of html.matchAll(/<img [^>]*?src="([^"?]+)[^>]*>/g)){
  assert.ok(tag.includes('alt=')&&existsSync('dist'+decodeURIComponent(src)),tag);
 }
 for(const href of ['mailto:services@woosensi.com','tel:+261328967008','https://wa.me/261328967008','https://www.facebook.com/woosensi','https://www.instagram.com/woosensi.app/']){
   assert.ok(html.includes('href="'+href+'"'),route+' → '+href);
 }
 assert.ok(html.replaceAll('<!-- -->','').includes('Antananarivo, Madagascar')&&!html.includes('Facebook · en validation'),route);
 if(route==='/'){
   assert.ok(html.indexOf('id="avis"')>html.indexOf('id="outils"')&&html.indexOf('id="avis"')<html.indexOf('id="revente"'));
   const list=html.split('class="review-list"')[1].split('</dialog>')[0];
   const authors=[...list.matchAll(/<strong>([^<]+)<\/strong>/g)].map(m=>m[1]);
   assert.equal(authors.length,20);
   assert.equal(new Set(authors).size,20);
   assert.ok(!list.includes('<img'));
 }
 const outgoing=[];
 for(const [,href] of html.matchAll(/<a [^>]*?href="([^"]+)"/g)){
  const target=new URL(href,url);
  if(target.origin!==origin||privateRoutes.has(target.pathname))continue;
  assert.ok(routes.has(target.pathname),route+' → '+href);
  if(target.hash)assert.ok(htmlFor(target.pathname).includes('id="'+target.hash.slice(1)+'"'),href);
  outgoing.push(target.pathname);
 }
 links.set(route,outgoing);
}
const provider=structuredData('/').find(s=>s['@type']==='WebApplication').provider;
const contact=structuredData('/contact').find(s=>s['@type']==='ContactPage').about;
assert.equal(new URL(provider['@id'],origin).href,contact['@id']);
for(const key of ['email','telephone','address','sameAs','contactPoint'])assert.deepEqual(provider[key],contact[key]);
assert.equal(provider.contactPoint.url,'https://wa.me/'+contact.telephone.slice(1));
const app=structuredData('/').find(s=>s['@type']==='WebApplication');
const faq=structuredData('/faq').find(s=>s['@type']==='FAQPage');
const pricing=structuredData('/tarifs').find(s=>s['@type']==='WebPage').mainEntity;
assert.equal(pricing['@id'],app['@id']);
assert.equal(faq.about['@id'],app['@id']);
assert.equal(faq.mainEntity.length,htmlFor('/faq').match(/<summary>/g)?.length);
for(const question of faq.mainEntity){
 const visible=htmlFor('/faq').split('<main>')[1].split('</main>')[0].replaceAll('&#x27;',"'");
 assert.ok(visible.includes('<summary>'+question.name+'</summary>'));
 assert.ok(visible.includes('<p>'+question.acceptedAnswer.text+'</p>'));
}
for(const offer of pricing.offers){
 assert.equal(offer.priceCurrency,'MGA');
 assert.ok(htmlFor('/tarifs').split('<main>')[1].replaceAll('<!-- -->','').includes(new Intl.NumberFormat('fr-FR').format(offer.price)+' MGA'));
}
assert.ok(!htmlFor('/').includes('aggregateRating'));
const seen=new Set(['/']);
for(const route of seen)for(const next of links.get(route))seen.add(next);
assert.deepEqual(seen,routes);
const shell=file('espace.html');
assert.ok(shell.includes('content="noindex, nofollow"')&&!shell.includes('rel="canonical"'));
const config=JSON.parse(readFileSync('vercel.json','utf8'));
assert.equal(config.cleanUrls,true);
for(const route of privateRoutes){
 assert.ok(config.headers.some(h=>h.source===route&&h.headers.some(x=>x.key==='X-Robots-Tag'&&x.value.includes('noindex'))));
 if(route!=='/espace')assert.ok(config.rewrites.some(r=>r.source===route&&r.destination==='/espace'));
}
console.log(routes.size+' pages vérifiées, toutes accessibles depuis l’accueil. Espace privé exclu.');
