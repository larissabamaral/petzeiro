import {useEffect,useState} from 'react';
import {Text,View} from 'react-native';
import {Botao,Cabecalho,Campo,cor,Escolha,Linha,Selo,uistyle} from '../components/PetUI';
import {isoParaBR} from '../utils/datas';
import {requisicao,type PropsBase} from '../utils/requisicoes';
export type VacinaValidar={id_vacina:number;nome_vacina:string;data_aplicacao:string};
type Solicitacao={id_solicitacao:number;id_vacina:number;id_pet:number;id_veterinario:number;nome_veterinario?:string;nome_pet?:string;nome_vacina?:string;data_aplicacao?:string;status:string;data_solicitacao:string;data_resposta:string|null;observacoes:string|null};
type Vet={id_usuario:number;nome:string;crmv:string;uf_crmv:string};
export default function ValidacaoScreen({token,apiUrl,onVoltar,pet,vacina,recebidas=false}:{token:string;apiUrl:string;onVoltar:()=>void;pet?:{id_pet:number;nome:string};vacina?:VacinaValidar;recebidas?:boolean}){
 const [solicitacoes,setSolicitacoes]=useState<Solicitacao[]>([]),[vets,setVets]=useState<Vet[]>([]),[selecionado,setSelecionado]=useState(''),[obs,setObs]=useState(''),[erro,setErro]=useState(''),[aviso,setAviso]=useState(''),[carregando,setCarregando]=useState(true),[salvando,setSalvando]=useState(false);
 const carregar=async()=>{setCarregando(true);setErro('');try{
  if(recebidas){const r=await requisicao<{solicitacoes:Solicitacao[]}>(apiUrl,token,'/validacoes/recebidas');setSolicitacoes(r.solicitacoes);}
  else if(pet&&vacina){const [r,v]=await Promise.all([
   requisicao<{solicitacoes:Solicitacao[]}>(apiUrl,token,`/validacoes/pet/${pet.id_pet}/vacina/${vacina.id_vacina}`),
   requisicao<{veterinarios:Vet[]}>(apiUrl,token,'/veterinarios')]);setSolicitacoes(r.solicitacoes);setVets(v.veterinarios);}
 }catch(e){setErro(e instanceof Error?e.message:'Erro ao consultar solicitações.');}finally{setCarregando(false);}};
 useEffect(()=>{void carregar();},[apiUrl,token,recebidas,pet?.id_pet,vacina?.id_vacina]);
 async function solicitar(){if(!selecionado||!pet||!vacina){setErro('Selecione um veterinário verificado.');return;}
  setSalvando(true);setErro('');try{const d=await requisicao<{mensagem:string}>(apiUrl,token,'/validacoes',{method:'POST',body:{id_pet:pet.id_pet,id_vacina:vacina.id_vacina,id_veterinario:Number(selecionado)}});setAviso(d.mensagem);await carregar();}catch(e){setErro(e instanceof Error?e.message:'Erro ao enviar solicitação.');}finally{setSalvando(false);}}
 async function responder(id:number,status:'aprovada'|'rejeitada'){
  setSalvando(true);setErro('');try{const d=await requisicao<{mensagem:string}>(apiUrl,token,`/validacoes/${id}`,{method:'PATCH',body:{status,observacoes:obs}});setAviso(d.mensagem);setObs('');await carregar();}catch(e){setErro(e instanceof Error?e.message:'Erro ao responder solicitação.');}finally{setSalvando(false);}
 }
 return <View><Cabecalho titulo={recebidas?'Solicitações recebidas':'Solicitação de validação'} onVoltar={onVoltar}/>
  {!recebidas&&vacina&&<Linha icone="medical-outline" titulo={vacina.nome_vacina} subtitulo={`${pet?.nome||'Pet'} • ${isoParaBR(vacina.data_aplicacao)}`}/>}
  {!!aviso&&<Text style={{color:cor.roxo,marginBottom:9}}>{aviso}</Text>}{!!erro&&<Text style={uistyle.erro}>{erro}</Text>}
  {carregando?<Text style={uistyle.info}>Carregando solicitações...</Text>:solicitacoes.length===0?<Text style={uistyle.info}>{recebidas?'Nenhuma solicitação recebida.':'Ainda não há solicitação para esta vacina.'}</Text>:solicitacoes.map(s=><View key={s.id_solicitacao} style={uistyle.card}>
   <View style={{flexDirection:'row',justifyContent:'space-between',gap:10,alignItems:'center'}}><Text style={{color:cor.texto,fontWeight:'700',flex:1}}>{recebidas?`${s.nome_vacina} • ${s.nome_pet}`:s.nome_veterinario||'Veterinário'}</Text><Selo texto={s.status} ativo={s.status==='aprovada'?'positivo':s.status==='pendente'?'alerta':'neutro'}/></View>
   <Text style={{color:cor.muted,fontSize:12,marginTop:8}}>Data da solicitação: {isoParaBR(s.data_solicitacao)}</Text>
   {recebidas&&<Text style={{color:cor.muted,fontSize:12,marginTop:4}}>Data da aplicação: {isoParaBR(s.data_aplicacao)}</Text>}
   {!!s.data_resposta&&<Text style={{color:cor.muted,fontSize:12,marginTop:4}}>Resposta: {isoParaBR(s.data_resposta)}</Text>}
   {!!s.observacoes&&<Text style={{color:cor.muted,fontSize:12,marginTop:8}}>{s.observacoes}</Text>}
   {recebidas&&s.status==='pendente'&&<><Campo rotulo="Observação da análise" valor={obs} onChange={setObs} multiline placeholder="Informações da resposta (opcional)"/>
    <Botao titulo="Aprovar" desabilitado={salvando} onPress={()=>void responder(s.id_solicitacao,'aprovada')}/><Botao titulo="Rejeitar" secundario perigo desabilitado={salvando} onPress={()=>void responder(s.id_solicitacao,'rejeitada')}/></>}
  </View>)}
  {!recebidas&&<>
   <Text style={[uistyle.titulo,{fontSize:16,marginTop:14}]}>Enviar para validação</Text>
   {vets.length?<Escolha rotulo="Veterinário verificado" valor={selecionado} onChange={setSelecionado} opcoes={vets.map(v=>({valor:String(v.id_usuario),texto:`${v.nome} • CRMV ${v.crmv}/${v.uf_crmv}`}))}/>:<Text style={uistyle.info}>Nenhum veterinário verificado está disponível para receber a solicitação.</Text>}
   <Botao titulo={salvando?'Enviando...':'Enviar solicitação'} onPress={()=>void solicitar()} desabilitado={!vets.length||salvando}/>
   <Text style={uistyle.info}>Uma vacina só ficará aprovada se um profissional verificado responder à solicitação.</Text>
  </>}
 </View>;
}
