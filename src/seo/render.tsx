import {renderToString} from 'react-dom/server';
import PublicSite from '../PublicSite';
export function render(route:string){
  return renderToString(<PublicSite route={route} signedIn={false}/>);
}
