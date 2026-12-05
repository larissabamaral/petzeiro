import {useEffect,useState} from 'react';
import {Ionicons} from '@expo/vector-icons';
import {Pressable,Text,View,Alert,Platform} from 'react-native';
import {Botao,Cabecalho,Campo,cor,DataCampo,Escolha,HoraCampo,Linha,SeletorPet,uistyle} from '../components/PetUI';
import {brParaISO,dataLocalISO,isoParaBR,horaValida} from '../utils/datas';
import {requisicao,type Pet,type PropsBase} from '../utils/requisicoes';
type Evento={id_agenda:number;id_pet:number;nome_pet:string;titulo:string;tipo_evento:string;data:string;hora:string;observacoes:string|null};
type Props=PropsBase&{pets:Pet[];petInicial?:number|null;abrirNovo?:number};
const meses=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const dias=['D','S','T','Q','Q','S','S'];
export default function AgendaScreen({token,apiUrl,onVoltar,pets,petInicial,abrirNovo}:Props){
 const [pagina,setPagina]=useState<'calendario'|'novo'>('calendario'),[base,setBase]=useState(new Date()),[selecionado,setSelecionado]=useState(dataLocalISO(new Date()));
 const [eventos,setEventos]=useState<Evento[]>([]),[erro,setErro]=useState(''),[carregando,setCarregando]=useState(true),[salvando,setSalvando]=useState(false);
 const [idPet,setIdPet]=useState<number|null>(petInicial||pets[0]?.id_pet||null),[titulo,setTitulo]=useState(''),[tipo,setTipo]=useState('Consulta veterinária'),[data,setData]=useState(isoParaBR(dataLocalISO(new Date()))),[hora,setHora]=useState('10:00'),[obs,setObs]=useState('');
 const [aviso,setAviso]=useState('');
 const carregar=async()=>{setCarregando(true);setErro('');try{const d=await requisicao<{eventos:Evento[]}>(apiUrl,token,'/recursos/agenda');setEventos(d.eventos);}catch(e){setErro(e instanceof Error?e.message:'Erro ao carregar agenda.');}finally{setCarregando(false);}};
 useEffect(()=>{void carregar();},[apiUrl,token]);
 useEffect(()=>{if(abrirNovo&&abrirNovo>0){setPagina('novo');setErro('');}},[abrirNovo]);
 const ano=base.getFullYear(),mes=base.getMonth(),offset=new Date(ano,mes,1).getDay(),ultimo=new Date(ano,mes+1,0).getDate();
 const quadrados=[...Array(offset).fill(null),...Array.from({length:ultimo},(_,i)=>i+1)];
 const eventosDia=eventos.filter(e=>e.data===selecionado);
 function novo(){setIdPet(petInicial||pets[0]?.id_pet||null);setTitulo('');setTipo('Consulta veterinária');setData(isoParaBR(selecionado));setHora('10:00');setObs('');setErro('');setPagina('novo');}
 async function salvar(){const iso=brParaISO(data);if(!idPet||!titulo.trim()||!iso||!horaValida(hora)){setErro('Escolha pet, título, data e horário válidos.');return;}
  setSalvando(true);setErro('');try{await requisicao(apiUrl,token,'/recursos/agenda',{method:'POST',body:{id_pet:idPet,titulo:titulo.trim(),tipo_evento:tipo,data:iso,hora,observacoes:obs}});
   setPagina('calendario');setSelecionado(iso);const [y,m]=iso.split('-').map(Number);setBase(new Date(y,m-1,1));setAviso('Compromisso salvo!');await carregar();
  }catch(e){setErro(e instanceof Error?e.message:'Erro ao salvar evento.');}finally{setSalvando(false);}
 }
 async function apagar(id:number){try{await requisicao(apiUrl,token,`/recursos/agenda/${id}`,{method:'DELETE'});setAviso('Evento excluído.');await carregar();}catch(e){setErro(e instanceof Error?e.message:'Erro ao excluir evento.');}}
 const confirmar=(e:Evento)=>{if(Platform.OS==='web'){setErro('Para excluir este evento, utilize a versão Android/iOS.');return;}
  Alert.alert('Excluir compromisso?',e.titulo,[{text:'Cancelar',style:'cancel'},{text:'Excluir',style:'destructive',onPress:()=>void apagar(e.id_agenda)}]);};
 return <View><Cabecalho titulo={pagina==='novo'?'Novo compromisso':'Agenda'} onVoltar={pagina==='novo'?()=>{setPagina('calendario');setErro('');}:onVoltar} onAdd={pagina==='calendario'?novo:undefined}/>
  {pagina==='calendario'?<>
   <View style={[uistyle.card,{padding:10}]}><View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:14}}>
    <Pressable onPress={()=>setBase(new Date(ano,mes-1,1))}><Ionicons name="chevron-back" size={20} color={cor.muted}/></Pressable>
    <Text style={{color:cor.texto,fontWeight:'700'}}>{meses[mes]} de {ano}</Text>
    <Pressable onPress={()=>setBase(new Date(ano,mes+1,1))}><Ionicons name="chevron-forward" size={20} color={cor.muted}/></Pressable>
   </View><View style={{flexDirection:'row',flexWrap:'wrap'}}>{dias.map((d,i)=><View key={i} style={{width:'14.285%',alignItems:'center',paddingVertical:5}}><Text style={{fontSize:11,color:cor.muted}}>{d}</Text></View>)}
   {quadrados.map((d,i)=>{const iso=d?`${ano}-${String(mes+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`:'';const ativo=iso===selecionado;
    return <Pressable key={i} disabled={!d} onPress={()=>setSelecionado(iso)} style={{width:'14.285%',height:38,alignItems:'center',justifyContent:'center'}}><View style={{backgroundColor:ativo?cor.roxo:'transparent',width:32,height:32,borderRadius:17,alignItems:'center',justifyContent:'center'}}><Text style={{fontSize:12,color:ativo?'#FFF':cor.texto,fontWeight:ativo?'700':'400'}}>{d||''}</Text>{!!d&&eventos.some(e=>e.data===iso)&&<View style={{height:3,width:3,borderRadius:2,backgroundColor:ativo?'#fff':cor.roxo}}/>}</View></Pressable>;})}</View></View>
   <Text style={[uistyle.titulo,{fontSize:14,marginTop:13,marginBottom:11}]}>{isoParaBR(selecionado)}</Text>
   {!!aviso&&<Text style={{color:cor.roxo,marginBottom:8}}>{aviso}</Text>}{!!erro&&<Text style={uistyle.erro}>{erro}</Text>}
   {carregando?<Text style={uistyle.info}>Carregando compromissos...</Text>:eventosDia.length?eventosDia.map(e=><Pressable key={e.id_agenda} onLongPress={()=>confirmar(e)}><Linha icone={e.tipo_evento.toLowerCase().includes('vacina')?'medical-outline':'calendar-outline'} titulo={e.titulo} subtitulo={`${e.hora} • ${e.nome_pet} • ${e.tipo_evento}`} extra="Segure para excluir"/></Pressable>):<Text style={uistyle.info}>Nenhum compromisso nesta data. Use + para adicionar.</Text>}
   <Botao titulo="Novo compromisso" onPress={novo}/>
  </>:<>
   <SeletorPet pets={pets} idPet={idPet} onChange={setIdPet}/>
   <Campo rotulo="Título" valor={titulo} onChange={setTitulo} placeholder="Ex.: Consulta veterinária"/>
   <Escolha rotulo="Tipo de evento" opcoes={[{valor:'Consulta veterinária',texto:'Consulta'},{valor:'Vacina',texto:'Vacina'},{valor:'Medicamento',texto:'Medicamento'},{valor:'Outros',texto:'Outros'}]} valor={tipo} onChange={setTipo}/>
   <DataCampo rotulo="Data" valor={data} onChange={setData}/><HoraCampo valor={hora} onChange={setHora}/>
   <Campo rotulo="Observações" valor={obs} onChange={setObs} multiline placeholder="Detalhes do compromisso (opcional)"/>
   {!!erro&&<Text style={uistyle.erro}>{erro}</Text>}<Botao titulo={salvando?'Salvando...':'Salvar compromisso'} desabilitado={salvando} onPress={()=>void salvar()}/>
  </>}
 </View>;
}
