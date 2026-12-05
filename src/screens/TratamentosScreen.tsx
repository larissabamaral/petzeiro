import {useEffect,useState} from 'react';
import {Alert,Platform,Text,View} from 'react-native';
import {Botao,Cabecalho,Campo,DataCampo,Linha,SeletorPet,cor,uistyle} from '../components/PetUI';
import {brParaISO,isoParaBR} from '../utils/datas';
import {requisicao,type Pet,type PropsBase} from '../utils/requisicoes';
type Tratamento={id_tratamento:number;id_pet:number;nome_pet:string;descricao:string;data_inicio:string;data_final:string|null;observacoes:string|null};
type Props=PropsBase&{pets:Pet[];petInicial?:number|null};
export default function TratamentosScreen({token,apiUrl,onVoltar,pets,petInicial}:Props){
 const [pagina,setPagina]=useState<'lista'|'novo'>('lista'),[lista,setLista]=useState<Tratamento[]>([]),[idPet,setIdPet]=useState<number|null>(petInicial||pets[0]?.id_pet||null),[descricao,setDescricao]=useState(''),[inicio,setInicio]=useState(''),[fim,setFim]=useState(''),[obs,setObs]=useState('');
 const [erro,setErro]=useState(''),[carregando,setCarregando]=useState(true),[salvando,setSalvando]=useState(false);
 const carregar=async()=>{setCarregando(true);setErro('');try{const d=await requisicao<{tratamentos:Tratamento[]}>(apiUrl,token,'/recursos/tratamentos');setLista(d.tratamentos);}catch(e){setErro(e instanceof Error?e.message:'Falha ao buscar tratamentos.');}finally{setCarregando(false);}};
 useEffect(()=>{void carregar();},[apiUrl,token]);
 function novo(){setDescricao('');setInicio('');setFim('');setObs('');setErro('');setPagina('novo');}
 async function salvar(){const ini=brParaISO(inicio),fin=brParaISO(fim);if(!idPet||!descricao.trim()||!ini||fin===false||(fin&&fin<ini)){setErro('Preencha pet, descrição e datas válidas.');return;}
  setSalvando(true);try{await requisicao(apiUrl,token,'/recursos/tratamentos',{method:'POST',body:{id_pet:idPet,descricao,data_inicio:ini,data_final:fin,observacoes:obs}});setPagina('lista');await carregar();}catch(e){setErro(e instanceof Error?e.message:'Erro ao salvar tratamento.');}finally{setSalvando(false);}
 }
 async function excluir(t:Tratamento){try{await requisicao(apiUrl,token,`/recursos/tratamentos/${t.id_tratamento}`,{method:'DELETE'});await carregar();}catch(e){setErro(e instanceof Error?e.message:'Erro ao excluir tratamento.');}}
 function confirmar(t:Tratamento){if(Platform.OS==='web'){setErro('Use o aplicativo móvel para excluir.');return;}
  Alert.alert('Excluir tratamento?',t.descricao,[{text:'Cancelar',style:'cancel'},{text:'Excluir',style:'destructive',onPress:()=>void excluir(t)}]);}
 return <View><Cabecalho titulo={pagina==='lista'?'Tratamentos':'Novo tratamento'} onVoltar={pagina==='lista'?onVoltar:()=>setPagina('lista')} onAdd={pagina==='lista'?novo:undefined}/>
  {pagina==='lista'?<>
   {!!erro&&<Text style={uistyle.erro}>{erro}</Text>}{carregando?<Text style={uistyle.info}>Carregando tratamentos...</Text>:!lista.filter(x=>!petInicial||x.id_pet===petInicial).length?<Text style={uistyle.info}>Nenhum tratamento cadastrado.</Text>:
    lista.filter(x=>!petInicial||x.id_pet===petInicial).map(t=><View key={t.id_tratamento}><Linha icone="document-text-outline" titulo={t.descricao} subtitulo={`${t.nome_pet} • ${isoParaBR(t.data_inicio)}${t.data_final?` a ${isoParaBR(t.data_final)}`:''}`}/><Botao titulo="Excluir registro" secundario perigo onPress={()=>confirmar(t)}/></View>)}
   <Botao titulo="Adicionar tratamento" onPress={novo}/>
  </>:<><SeletorPet pets={pets} idPet={idPet} onChange={setIdPet}/><Campo rotulo="Descrição do tratamento" valor={descricao} onChange={setDescricao} multiline placeholder="Ex.: Fisioterapia"/>
    <DataCampo rotulo="Data de início" valor={inicio} onChange={setInicio}/><DataCampo rotulo="Data final (opcional)" valor={fim} onChange={setFim}/>
    <Campo rotulo="Observações" valor={obs} onChange={setObs} multiline placeholder="Informações adicionais"/>
    {!!erro&&<Text style={uistyle.erro}>{erro}</Text>}<Botao titulo={salvando?'Salvando...':'Salvar tratamento'} desabilitado={salvando} onPress={()=>void salvar()}/></>}
 </View>;
}
