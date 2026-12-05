import {useEffect,useState} from 'react';
import {Ionicons} from '@expo/vector-icons';
import {Pressable,Text,View,Alert,Platform} from 'react-native';
import {Botao,Cabecalho,Campo,cor,DataCampo,Escolha,HoraCampo,SeletorPet,uistyle} from '../components/PetUI';
import {brParaISO,dataLocalISO,horaValida,isoParaBR} from '../utils/datas';
import {requisicao,type Pet,type PropsBase} from '../utils/requisicoes';
type Lembrete={id_lembrete:number;id_pet:number;nome_pet:string;titulo:string;tipo_lembrete:string;data:string;hora:string;status:string;observacoes:string|null};
type Props=PropsBase&{pets:Pet[];petInicial?:number|null;abrirNovo?:number};
export default function LembretesScreen({token,apiUrl,onVoltar,pets,petInicial,abrirNovo}:Props){
 const [pagina,setPagina]=useState<'lista'|'novo'>('lista'),[filtro,setFiltro]=useState<'todos'|'pendente'|'concluido'>('pendente');
 const [lembretes,setLembretes]=useState<Lembrete[]>([]),[erro,setErro]=useState(''),[carregando,setCarregando]=useState(true),[salvando,setSalvando]=useState(false);
 const [idPet,setIdPet]=useState<number|null>(petInicial||pets[0]?.id_pet||null),[titulo,setTitulo]=useState(''),[tipo,setTipo]=useState('Medicamento'),[data,setData]=useState(isoParaBR(dataLocalISO(new Date()))),[hora,setHora]=useState('09:00'),[obs,setObs]=useState('');
 const [aviso,setAviso]=useState('');
 const carregar=async()=>{setCarregando(true);setErro('');try{const d=await requisicao<{lembretes:Lembrete[]}>(apiUrl,token,'/recursos/lembretes');setLembretes(d.lembretes);}catch(e){setErro(e instanceof Error?e.message:'Não foi possível carregar lembretes.');}finally{setCarregando(false);}};
 useEffect(()=>{void carregar();},[apiUrl,token]);
 useEffect(()=>{if(abrirNovo&&abrirNovo>0)setPagina('novo');},[abrirNovo]);
 function novo(){setIdPet(petInicial||pets[0]?.id_pet||null);setTitulo('');setTipo('Medicamento');setData(isoParaBR(dataLocalISO(new Date())));setHora('09:00');setObs('');setErro('');setPagina('novo');}
 async function salvar(){const d=brParaISO(data);if(!idPet||!titulo.trim()||!d||!horaValida(hora)){setErro('Preencha pet, título, data e horário válidos.');return;}
  setSalvando(true);try{await requisicao(apiUrl,token,'/recursos/lembretes',{method:'POST',body:{id_pet:idPet,titulo,tipo_lembrete:tipo,data:d,hora,observacoes:obs}});
    setPagina('lista');setAviso('Lembrete criado!');await carregar();
  }catch(e){setErro(e instanceof Error?e.message:'Erro ao criar lembrete.');}finally{setSalvando(false);}
 }
 async function alternar(l:Lembrete){setErro('');try{await requisicao(apiUrl,token,`/recursos/lembretes/${l.id_lembrete}`,{method:'PATCH',body:{status:l.status==='concluido'?'pendente':'concluido'}});await carregar();}catch(e){setErro(e instanceof Error?e.message:'Erro ao atualizar lembrete.');}}
 async function excluir(l:Lembrete){try{await requisicao(apiUrl,token,`/recursos/lembretes/${l.id_lembrete}`,{method:'DELETE'});await carregar();}catch(e){setErro(e instanceof Error?e.message:'Erro ao excluir lembrete.');}}
 const confirmar=(l:Lembrete)=>{if(Platform.OS==='web'){setErro('A exclusão está disponível no aplicativo móvel.');return;}
  Alert.alert('Excluir lembrete?',l.titulo,[{text:'Cancelar',style:'cancel'},{text:'Excluir',style:'destructive',onPress:()=>void excluir(l)}]);};
 const mostrados=lembretes.filter(l=>filtro==='todos'||l.status===filtro);
 return <View>
  <Cabecalho titulo={pagina==='lista'?'Lembretes':'Novo lembrete'} onVoltar={pagina==='lista'?onVoltar:()=>{setPagina('lista');setErro('');}} onAdd={pagina==='lista'?novo:undefined}/>
  {pagina==='lista'?<>
   <View style={{flexDirection:'row',gap:7,marginBottom:15}}>{([['todos','Todos'],['pendente','Pendentes'],['concluido','Concluídos']] as const).map(([v,t])=><Pressable key={v} onPress={()=>setFiltro(v)} style={{borderWidth:1,borderColor:filtro===v?cor.roxo:cor.borda,backgroundColor:filtro===v?cor.roxo:'white',paddingHorizontal:12,paddingVertical:9,borderRadius:20}}><Text style={{fontSize:11,color:filtro===v?'white':cor.muted,fontWeight:filtro===v?'700':'400'}}>{t}</Text></Pressable>)}</View>
   {!!aviso&&<Text style={{color:cor.roxo,marginBottom:10}}>{aviso}</Text>}{!!erro&&<Text style={uistyle.erro}>{erro}</Text>}
   {carregando?<Text style={uistyle.info}>Carregando lembretes...</Text>:mostrados.length===0?<Text style={uistyle.info}>Nenhum lembrete nesta categoria.</Text>:mostrados.map(l=><View key={l.id_lembrete} style={[uistyle.card,{flexDirection:'row',alignItems:'center',gap:9}]}>
    <View style={{width:34,height:36,alignItems:'center',justifyContent:'center'}}><Ionicons name="notifications-outline" color="#EFAB19" size={25}/></View>
    <View style={{flex:1}}><Text style={{color:cor.texto,fontWeight:'700',fontSize:13}}>{l.titulo}</Text><Text style={{color:cor.muted,fontSize:11,marginTop:4}}>{l.nome_pet} • {isoParaBR(l.data)} • {l.hora}</Text><Pressable onPress={()=>confirmar(l)} hitSlop={7} style={{paddingVertical:5}}><Text style={{fontSize:10,color:cor.muted}}>Excluir lembrete</Text></Pressable></View>
    <Pressable accessibilityLabel="Alternar lembrete concluído" onPress={()=>void alternar(l)}><Ionicons name={l.status==='concluido'?'checkbox-outline':'square-outline'} color={l.status==='concluido'?cor.roxo:'#A6A0B4'} size={24}/></Pressable>
   </View>)}
   <Botao titulo="Novo lembrete" onPress={novo}/>
   <Text style={uistyle.info}>Os lembretes ficam registrados e podem ser marcados como concluídos. Notificações automáticas no celular ainda não estão ativadas.</Text>
  </>:<>
   <SeletorPet pets={pets} idPet={idPet} onChange={setIdPet}/><Campo rotulo="Título do lembrete" valor={titulo} onChange={setTitulo} placeholder="Ex.: Dar comprimido"/>
   <Escolha rotulo="Tipo" opcoes={[{valor:'Medicamento',texto:'Medicamento'},{valor:'Vacina',texto:'Vacina'},{valor:'Consulta',texto:'Consulta'},{valor:'Cuidado',texto:'Cuidado'}]} valor={tipo} onChange={setTipo}/>
   <DataCampo rotulo="Data" valor={data} onChange={setData}/><HoraCampo valor={hora} onChange={setHora}/>
   <Campo rotulo="Observações" valor={obs} onChange={setObs} multiline placeholder="Detalhes do lembrete (opcional)"/>
   {!!erro&&<Text style={uistyle.erro}>{erro}</Text>}<Botao titulo={salvando?'Salvando...':'Salvar lembrete'} desabilitado={salvando} onPress={()=>void salvar()}/>
  </>}
 </View>;
}
