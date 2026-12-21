import {googleTransport,compose} from '../server/mailer.mjs';

try{
 const transport=googleTransport(process.env);
 if(process.argv.includes('--send-self')){
   const msg=compose(process.env.GOOGLE_USERNAME.trim(),[{
     title:'Test de messagerie',
     body:'La messagerie Woosensi est en cours de configuration. Vérifie le nom et l’adresse de l’expéditeur dans les détails de ce message de test.',
   }],true);
   const result=await transport.sendMail(msg);
   console.log('Destinataires acceptés par Google :',result.accepted.length);
 }else{
   await transport.verify();
   console.log('Connexion SMTP et authentification validées. Aucun envoi.');
 }
}catch(error){
 console.error('Échec SMTP',error.code||'configuration',error.command||'',error.responseCode||'');
 process.exitCode=1;
}
