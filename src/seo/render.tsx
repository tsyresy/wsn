import {renderToString} from 'react-dom/server';
import PublicSite from '../PublicSite';
export function render(route:string){
  // Le client remplace le HTML initial. Éviter une saisie perdue avant le montage.
  return renderToString(<PublicSite route={route} signedIn={false}/>)
    .replace(/<(input|select|textarea|button)\b/g,'<$1 disabled');
}
