import {createTransport} from 'nodemailer';

export const sender={name:'Woosensi Officiel',address:'services@woosensi.com'};
export function googleTransport(env){
  const user=env.GOOGLE_USERNAME?.trim(), pass=env.GOOGLE_APP_PASSWORD?.replace(/\s/g,'');
  if(!user||!pass)throw Error('SMTP_NOT_CONFIGURED');
  return createTransport({
    host:'smtp.gmail.com',port:465,secure:true,auth:{user,pass},
    connectionTimeout:8000,greetingTimeout:8000,socketTimeout:15000,
    disableFileAccess:true,disableUrlAccess:true,
  });
}
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function compose(to,items,test=false){
  if(!items.length||!/^[^\s<>,;@]+@[^\s<>,;@]+$/.test(to))throw Error('MAIL_INVALID');
  const title=test?'Test de messagerie':items.length===1?items[0].title:items.length+' nouvelles notifications';
  const url='https://www.woosensi.com/dashboard';
  const note=test?'Aucune action n’est nécessaire.':'Tu peux désactiver les e-mails dans les paramètres de ton espace. Les dates prévues sont indicatives.';
  const text=['Woosensi Officiel',...items.map(i=>i.title+'\n'+i.body),'Mon espace : '+url,note].join('\n\n');
  const html=`<!doctype html><html lang="fr"><body style="margin:0;background:#eef5f6;font:16px/1.55 Arial,sans-serif;color:#081f2c">
  <div style="max-width:560px;margin:auto;padding:26px">
    <div style="background:#081f2c;color:white;padding:18px 24px;border-radius:14px 14px 0 0;font-size:23px"><b>woosensi<span style="color:#ff802f">.</span></b></div>
    <div style="background:white;padding:24px;border-radius:0 0 14px 14px">
    ${items.map(i=>`<h2 style="font-size:19px;color:#115269;margin:0 0 6px">${escape(i.title)}</h2><p style="margin:0 0 22px">${escape(i.body)}</p>`).join('')}
    <a style="display:inline-block;padding:12px 20px;border-radius:25px;background:#ff802f;color:#081f2c;text-decoration:none" href="${url}"><b>Ouvrir mon espace</b></a>
    <p style="font-size:13px;color:#46636e;margin-bottom:0">${note}</p></div></div></body></html>`;
  return {from:sender,to:{address:to,name:''},replyTo:sender.address,subject:'Woosensi · '+title,text,html};
}
