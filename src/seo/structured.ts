import {faq} from './faq';
import {plans} from '../plans';
import {email,telephone,networks,city,whatsapp} from '../contact';

export function pageDetails(route:string,siteUrl:string){
  const application={'@id':siteUrl+'#woosensi'};
  const provider={
    '@type':'Organization','@id':siteUrl+'#woosensi-contact',name:'Woosensi',url:siteUrl,
    email,telephone,address:{'@type':'PostalAddress',addressLocality:city,addressCountry:'MG'},
    contactPoint:{'@type':'ContactPoint',contactType:'Support WhatsApp',url:whatsapp},
    sameAs:networks.map(([,url])=>url),
  };
  const common={
    isPartOf:{'@id':siteUrl+'#website'},
    publisher:{'@type':'Organization','@id':siteUrl+'#studio',name:'Waviloid Studio'},
  };
  if(route==='/faq')return {...common,'@type':'FAQPage',about:application,
    mainEntity:faq.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))};
  if(route==='/tarifs')return {...common,mainEntity:{
    ...application,'@type':'WebApplication',name:'Woosensi',url:siteUrl,
    offers:plans.map(plan=>({
      '@type':'Offer',name:'Woosensi '+plan.name,price:plan.price,priceCurrency:'MGA',
      url:siteUrl+'tarifs',description:`${plan.limit} colis et ${plan.simulations} simulations par cycle de 30 jours.`,
    })),
  }};
  if(route==='/contact')return {...common,'@type':'ContactPage',about:provider};
  if(route==='/a-propos')return {...common,'@type':'AboutPage',about:application};
  if(route==='/')return {...common,mainEntity:application,about:{'@id':provider['@id']}};
  return common;
}
