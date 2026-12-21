import {volumeFromCm} from '../domain.ts';

export function decimal(raw:string){
 const text=raw.trim().replace(',','.');
 return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)?Number(text):NaN;
}
export function toolResult(volume:boolean,fields:string[]){
 const values=fields.map(decimal);
 const [a,b,c,n]=values;
 if(values.some(x=>!Number.isFinite(x)||x<=0))return null;
 if(volume&&!Number.isSafeInteger(n))return null;
 const value=volume?volumeFromCm(a,b,c)*n:a*b;
 return value>0&&value<=Number.MAX_SAFE_INTEGER?value:null;
}
