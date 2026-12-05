export function mascaraData(v:string):string {
  const n=v.replace(/\D/g,'').slice(0,8);
  return n.length<=2?n:n.length<=4?`${n.slice(0,2)}/${n.slice(2)}`:`${n.slice(0,2)}/${n.slice(2,4)}/${n.slice(4)}`;
}
export function mascaraHora(v:string):string {
  const n=v.replace(/\D/g,'').slice(0,4);
  return n.length<=2?n:`${n.slice(0,2)}:${n.slice(2)}`;
}
export function brParaISO(v:string): string|null|false {
  if(!v.trim()) return null;
  const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v.trim());if(!m)return false;
  const d=Number(m[1]),mo=Number(m[2]),y=Number(m[3]),date=new Date(Date.UTC(y,mo-1,d));
  if(y<1900||date.getUTCFullYear()!==y||date.getUTCMonth()+1!==mo||date.getUTCDate()!==d)return false;
  return `${y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
}
export function isoParaBR(v:string|null|undefined):string {
  return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v.slice(8,10)}/${v.slice(5,7)}/${v.slice(0,4)}`:'Não informada';
}
export function isoParaBRInput(v:string|null|undefined):string { return v?isoParaBR(v):''; }
export function horaValida(v:string):boolean {return /^([01]\d|2[0-3]):[0-5]\d$/.test(v);}
export function dataLocalISO(date:Date):string {return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;}
export function dataLocalBR(date:Date):string{return isoParaBR(dataLocalISO(date));}
export function dataDoCampo(br:string):Date {const iso=brParaISO(br);if(!iso) return new Date();const [y,m,d]=iso.split('-').map(Number);return new Date(y,m-1,d,12);}
