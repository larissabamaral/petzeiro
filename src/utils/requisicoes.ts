export async function requisicao<T>(apiUrl:string,token:string,caminho:string,opcoes?:{method?:'GET'|'POST'|'PUT'|'PATCH'|'DELETE';body?:unknown}):Promise<T>{
  if(!apiUrl)throw new Error('Endereço da API não configurado. Confira o arquivo .env.');
  const r=await fetch(`${apiUrl.replace(/\/$/,'')}${caminho}`,{
    method:opcoes?.method||'GET',
    headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},
    ...(opcoes?.body!==undefined?{body:JSON.stringify(opcoes.body)}:{}),
  });
  const raw=await r.text();let dados:any={};
  try{dados=raw?JSON.parse(raw):{};}catch{throw new Error(`A API respondeu HTTP ${r.status} sem JSON. Confira o deploy no Render.`);}
  if(!r.ok)throw new Error(dados.mensagem||`Falha na API (HTTP ${r.status}).`);
  return dados as T;
}
export type Pet = {id_pet:number;nome:string;especie:string;raca:string|null;sexo:'macho'|'femea'|'desconhecido';data_nascimento:string|null};
export type ItemPet = {id_pet:number;nome_pet:string};
export type PropsBase={apiUrl:string;token:string;onVoltar:()=>void};
