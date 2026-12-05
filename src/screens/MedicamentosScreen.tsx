import {useEffect,useState} from 'react';
import {Ionicons} from '@expo/vector-icons';
import {Alert,Platform,Pressable,Text,View} from 'react-native';
import {Botao,Cabecalho,Campo,cor,DataCampo,Linha,SeletorPet,uistyle} from '../components/PetUI';
import {brParaISO,isoParaBR,isoParaBRInput} from '../utils/datas';
import {requisicao,type Pet,type PropsBase} from '../utils/requisicoes';
export type Medicamento={id_medicamento:number;id_pet:number;nome_pet:string;nome_medicamento:string;dosagem:string;frequencia:string;data_inicio:string;data_final:string|null;observacoes:string|null};
type Props=PropsBase&{pets:Pet[];petInicial?:number|null;abrirNovo?:number};
export default function MedicamentosScreen({token,apiUrl,onVoltar,pets,petInicial,abrirNovo}:Props){
 const [pagina,setPagina]=useState<'lista'|'detalhes'|'form'>('lista'),[medicamentos,setMedicamentos]=useState<Medicamento[]>([]),[atual,setAtual]=useState<Medicamento|null>(null);
 const [idPet,setIdPet]=useState<number|null>(petInicial||pets[0]?.id_pet||null),[nome,setNome]=useState(''),[dosagem,setDosagem]=useState(''),[frequencia,setFrequencia]=useState(''),[inicio,setInicio]=useState(''),[final,setFinal]=useState(''),[obs,setObs]=useState('');
 const [erro,setErro]=useState(''),[aviso,setAviso]=useState(''),[carregando,setCarregando]=useState(true),[salvando,setSalvando]=useState(false);
 const carregar=async()=>{setCarregando(true);setErro('');try{const d=await requisicao<{medicamentos:Medicamento[]}>(apiUrl,token,'/recursos/medicamentos');setMedicamentos(d.medicamentos);}catch(e){setErro(e instanceof Error?e.message:'Erro ao buscar medicamentos.');}finally{setCarregando(false);}};
 useEffect(()=>{void carregar();},[apiUrl,token]);
 useEffect(()=>{if(abrirNovo&&abrirNovo>0)abrirNovoRegistro();},[abrirNovo]);
 function abrirNovoRegistro(){setAtual(null);setIdPet(petInicial||pets[0]?.id_pet||null);setNome('');setDosagem('');setFrequencia('');setInicio('');setFinal('');setObs('');setErro('');setPagina('form');}
 function editar(m:Medicamento){setAtual(m);setIdPet(m.id_pet);setNome(m.nome_medicamento);setDosagem(m.dosagem);setFrequencia(m.frequencia);setInicio(isoParaBRInput(m.data_inicio));setFinal(isoParaBRInput(m.data_final));setObs(m.observacoes||'');setErro('');setPagina('form');}
 async function salvar(){const d=brParaISO(inicio),f=brParaISO(final);if(!idPet||!nome.trim()||!dosagem.trim()||!frequencia.trim()||!d||f===false||(f&&f<d)){
  setErro('Preencha pet, nome, dosagem, frequência e datas válidas.');return;}
  setSalvando(true);setErro('');try{await requisicao(apiUrl,token,atual?`/recursos/medicamentos/${atual.id_medicamento}`:'/recursos/medicamentos',{
   method:atual?'PUT':'POST',body:{id_pet:idPet,nome_medicamento:nome,dosagem,frequencia,data_inicio:d,data_final:f,observacoes:obs}});
   setPagina('lista');setAtual(null);setAviso('Medicamento salvo!');await carregar();
  }catch(e){setErro(e instanceof Error?e.message:'Erro ao salvar medicamento.');}finally{setSalvando(false);}
 }
 async function excluir(m:Medicamento){setErro('');try{await requisicao(apiUrl,token,`/recursos/medicamentos/${m.id_medicamento}`,{method:'DELETE'});setPagina('lista');setAtual(null);setAviso('Medicamento excluído.');await carregar();}catch(e){setErro(e instanceof Error?e.message:'Erro ao excluir medicamento.');}}
 function confirmar(){if(!atual)return;if(Platform.OS==='web'){setErro('Exclua pelo aplicativo móvel.');return;}
  const m=atual;Alert.alert('Excluir medicamento?',m.nome_medicamento,[{text:'Cancelar',style:'cancel'},{text:'Excluir',style:'destructive',onPress:()=>void excluir(m)}]);}
 const lista=petInicial?medicamentos.filter(x=>x.id_pet===petInicial):medicamentos;
 return <View><Cabecalho titulo={pagina==='lista'?'Medicamentos':pagina==='detalhes'?'Detalhes do medicamento':atual?'Editar medicamento':'Novo medicamento'} onVoltar={pagina==='lista'?onVoltar:()=>{setPagina(pagina==='form'&&atual?'detalhes':'lista');setErro('');}} onAdd={pagina==='lista'?abrirNovoRegistro:undefined}/>
  {pagina==='lista'?<>
   {!!aviso&&<Text style={{color:cor.roxo,marginBottom:12}}>{aviso}</Text>}{!!erro&&<Text style={uistyle.erro}>{erro}</Text>}
   {carregando?<Text style={uistyle.info}>Carregando medicamentos...</Text>:lista.length?lista.map(m=><Linha key={m.id_medicamento} icone="medkit-outline" titulo={m.nome_medicamento} subtitulo={`${m.dosagem} • ${m.frequencia}\n${m.nome_pet} • Início: ${isoParaBR(m.data_inicio)}${m.data_final?` • Término: ${isoParaBR(m.data_final)}`:''}`} onPress={()=>{setAtual(m);setPagina('detalhes');}}/>):<Text style={uistyle.info}>Nenhum medicamento cadastrado.</Text>}
   <Botao titulo="Adicionar medicamento" onPress={abrirNovoRegistro}/>
  </>:pagina==='detalhes'&&atual?<>
   <View style={uistyle.card}><View style={{flexDirection:'row',alignItems:'center',gap:11,marginBottom:14}}><Ionicons name="medkit-outline" color={cor.roxo} size={30}/><Text style={[uistyle.titulo,{flex:1}]}>{atual.nome_medicamento}</Text></View>
    {([['Pet',atual.nome_pet],['Dosagem',atual.dosagem],['Frequência',atual.frequencia],['Início',isoParaBR(atual.data_inicio)],['Término',isoParaBR(atual.data_final)],['Observações',atual.observacoes||'Sem observações']] as const).map(([a,b])=><View key={a} style={{marginTop:12}}><Text style={{color:cor.muted,fontSize:12}}>{a}</Text><Text style={{color:cor.texto,marginTop:3}}>{b}</Text></View>)}
   </View><Botao titulo="Editar" onPress={()=>editar(atual)}/><Botao titulo="Excluir" secundario perigo onPress={confirmar}/>{!!erro&&<Text style={uistyle.erro}>{erro}</Text>}
  </>:<>
   <SeletorPet pets={pets} idPet={idPet} onChange={setIdPet}/><Campo rotulo="Nome do medicamento" valor={nome} onChange={setNome} placeholder="Ex.: Simparic"/>
   <Campo rotulo="Dosagem" valor={dosagem} onChange={setDosagem} placeholder="Ex.: 1 comprimido"/>
   <Campo rotulo="Frequência" valor={frequencia} onChange={setFrequencia} placeholder="Ex.: 1 vez ao mês"/>
   <DataCampo rotulo="Data de início" valor={inicio} onChange={setInicio}/><DataCampo rotulo="Data de término (opcional)" valor={final} onChange={setFinal}/>
   <Campo rotulo="Observações" valor={obs} onChange={setObs} multiline placeholder="Informações adicionais"/>
   {!!erro&&<Text style={uistyle.erro}>{erro}</Text>}<Botao titulo={salvando?'Salvando...':'Salvar medicamento'} desabilitado={salvando} onPress={()=>void salvar()}/>
  </>}
 </View>;
}
