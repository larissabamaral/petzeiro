import {useEffect,useState} from 'react';
import {Pressable,ScrollView,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {Botao,Cabecalho,Campo,cor,Selo,uistyle} from '../components/PetUI';
import {requisicao,type PropsBase} from '../utils/requisicoes';
type Veterinario={id_usuario:number;crmv:string;uf_crmv:string;status_verificacao:string;data_verificacao:string|null};
const UF=['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];
export default function VeterinariosScreen({token,apiUrl,onVoltar,onAbrirSolicitacoes}:{token:string;apiUrl:string;onVoltar:()=>void;onAbrirSolicitacoes:()=>void}){
 const [mostrarUF,setMostrarUF]=useState(false);
 const [vet,setVet]=useState<Veterinario|null>(null),[crmv,setCrmv]=useState(''),[uf,setUf]=useState('RS'),[erro,setErro]=useState(''),[aviso,setAviso]=useState(''),[carregando,setCarregando]=useState(true),[salvando,setSalvando]=useState(false);
 const carregar=async()=>{setCarregando(true);setErro('');try{const d=await requisicao<{veterinario:Veterinario|null}>(apiUrl,token,'/veterinarios/me');setVet(d.veterinario);}catch(e){setErro(e instanceof Error?e.message:'Erro ao consultar cadastro profissional.');}finally{setCarregando(false);}};
 useEffect(()=>{void carregar();},[apiUrl,token]);
 async function cadastrar(){if(!/^[A-Za-z0-9.\-/]{3,30}$/.test(crmv.trim())){setErro('Informe seu número de CRMV.');return;}setSalvando(true);setErro('');try{const d=await requisicao<{mensagem:string}>(apiUrl,token,'/veterinarios/me',{method:'POST',body:{crmv,uf_crmv:uf}});setAviso(d.mensagem);await carregar();}catch(e){setErro(e instanceof Error?e.message:'Erro ao solicitar verificação.');}finally{setSalvando(false);}}
 const verificado=vet&&['aprovado','aprovada','verificado','verificada'].includes(vet.status_verificacao.toLowerCase());
 return <View><Cabecalho titulo="Veterinários" onVoltar={onVoltar}/>
  <Text style={uistyle.info}>Uma única conta permite cuidar dos seus pets e, se você for veterinário, solicitar o reconhecimento profissional sem criar outra conta.</Text>
  {carregando?<Text style={uistyle.info}>Consultando perfil profissional...</Text>:vet?<>
   <View style={uistyle.card}><Text style={{fontWeight:'700',color:cor.texto,fontSize:17,marginBottom:10}}>Cadastro de veterinário</Text>
    <Text style={{color:cor.muted,marginBottom:9}}>CRMV: {vet.crmv} / {vet.uf_crmv}</Text><Selo texto={verificado?'Verificado':vet.status_verificacao} ativo={verificado?'positivo':'alerta'}/>
   </View>{verificado?<Botao titulo="Solicitações recebidas" onPress={onAbrirSolicitacoes}/>:<Text style={uistyle.info}>A verificação depende de análise administrativa. Não é automática.</Text>}
  </>:<>
   <Text style={[uistyle.titulo,{fontSize:17,marginTop:12}]}>Solicitar verificação profissional</Text>
   <Campo rotulo="Número do CRMV" valor={crmv} onChange={setCrmv} placeholder="Ex.: 12345"/>
   <Text style={uistyle.label}>UF do CRMV</Text>
   <Pressable onPress={()=>setMostrarUF(!mostrarUF)} style={[uistyle.input,{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}]}><Text style={{color:cor.texto}}>{uf}</Text><Ionicons name="chevron-down" size={20} color={cor.roxo}/></Pressable>
   {mostrarUF&&<ScrollView nestedScrollEnabled style={{maxHeight:150,borderWidth:1,borderColor:cor.borda,borderRadius:12,marginTop:5}}>{UF.map(x=><Pressable key={x} onPress={()=>{setUf(x);setMostrarUF(false);}} style={{padding:12,borderBottomColor:cor.borda,borderBottomWidth:1}}><Text style={{color:cor.texto}}>{x}</Text></Pressable>)}</ScrollView>}
   <View style={{marginTop:18,marginBottom:9,borderWidth:1,borderStyle:'dashed',borderColor:cor.roxo,borderRadius:12,alignItems:'center',padding:22}}>
    <Ionicons name="cloud-upload-outline" size={30} color={cor.roxo}/>
    <Text style={{color:cor.texto,textAlign:'center',fontSize:13,marginTop:9}}>Enviar foto do documento do CRMV</Text>
    <Text style={{color:cor.muted,fontSize:11,marginTop:4}}>JPG ou PDF • Ainda indisponível</Text>
   </View>
   <Text style={uistyle.info}>O envio do documento depende de armazenamento de arquivos, ainda não implementado. O pedido ficará pendente de análise manual, não verificado automaticamente.</Text>
   <Botao titulo={salvando?'Enviando...':'Solicitar verificação'} desabilitado={salvando} onPress={()=>void cadastrar()}/>
  </>}
  {!!aviso&&<Text style={{color:cor.roxo,marginTop:10}}>{aviso}</Text>}{!!erro&&<Text style={uistyle.erro}>{erro}</Text>}
 </View>;
}
