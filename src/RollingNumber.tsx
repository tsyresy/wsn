export const fmtX = (n:number|null) => n===null?'À compléter':n.toLocaleString('fr-FR',{maximumSignificantDigits:12});
export const fmtMoney = (n:number|null) => n===null?'À compléter':`${new Intl.NumberFormat('fr-FR',{maximumFractionDigits:0}).format(n)} Ar`;

export function Digits({text}:{text:string}){
 return <span aria-hidden="true" className="total-reels">
   {Array.from(text,(char,index)=>{
     if(!/\d/.test(char))return char;
     // Index depuis la droite pour conserver les unités quand le montant grandit.
     const digit=Number(char);
     return <span className="total-digit" key={text.length-index}>
       <span key={digit} data-roll={[(digit+8)%10,(digit+9)%10].join('\n')}>{char}</span>
     </span>;
   })}
 </span>;
}

export function RollingNumber({value,format=fmtMoney,className='estimate-total'}:{value:number|null;format?:(n:number|null)=>string;className?:string}){
 const text=format(value);
 return <div className={className} role="status" aria-atomic="true">
   {value===null?text:<><span className="total-readable">{text}</span><Digits text={text}/></>}
 </div>;
}
