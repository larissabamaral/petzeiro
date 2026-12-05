import {useEffect,useState} from 'react';
import {Ionicons} from '@expo/vector-icons';
import {Pressable,Text,View} from 'react-native';
import {Botao,Cabecalho,Campo,cor,DataCampo,Escolha,Linha,Selo,uistyle} from '../components/PetUI';
import {brParaISO,isoParaBR,isoParaBRInput} from '../utils/datas';
import {requisicao,type Pet, type PropsBase} from '../utils/requisicoes';

type Props=PropsBase&{pet:Pet;onAtualizado:(p:Pet)=>void;onAbrirVacinas:()=>void;onAbrirTratamentos:()=>void;onAbrirMedicamentos:()=>void};
type Historico={titulo:string;subtitulo:string;icone:'medical-outline'|'medkit-outline'|'calendar-outline'};
export default function PetDetalhesScreen({pet,token,apiUrl,onVoltar,onAtualizado,onAbrirVacinas,onAbrirMedicamentos,onAbrirTratamentos}:Props){
 const [aba,setAba]=useState<'informacoes'|'historico'|'mais'>('informacoes');
 const [editando,setEditando]=useState(false);
 const [nome,setNome]=useState(pet.nome),[especie,setEspecie]=useState(pet.especie),[raca,setRaca]=useState(pet.raca||''),[sexo,setSexo]=useState<Pet['sexo']>(pet.sexo),[nascimento,setNascimento]=useState(isoParaBRInput(pet.data_nascimento));
 const [historico,setHistorico]=useState<Historico[]>([]);
 const [erro,setErro]=useState(''),[salvando,setSalvando]=useState(false),[carregando,setCarregando]=useState(false);
 useEffect(()=>{if(aba!=='historico')return;let ativo=true;setCarregando(true);
  void Promise.allSettled([
   requisicao<{vacinas:{nome_vacina:string;data_aplicacao:string}[]}>(apiUrl,token,`/pets/${pet.id_pet}/vacinas`),
   requisicao<{medicamentos:{id_pet:number;nome_medicamento:string;data_inicio:string}[]}>(apiUrl,token,'/recursos/medicamentos'),
   requisicao<{tratamentos:{id_pet:number;descricao:string;data_inicio:string}[]}>(apiUrl,token,'/recursos/tratamentos'),
  ]).then(rs=>{if(!ativo)return;const lista:Historico[]=[];
    if(rs[0].status==='fulfilled')rs[0].value.vacinas.forEach(x=>lista.push({titulo:x.nome_vacina,subtitulo:`Vacina • ${isoParaBR(x.data_aplicacao)}`,icone:'medical-outline'}));
    if(rs[1].status==='fulfilled')rs[1].value.medicamentos.filter(x=>x.id_pet===pet.id_pet).forEach(x=>lista.push({titulo:x.nome_medicamento,subtitulo:`Medicamento • ${isoParaBR(x.data_inicio)}`,icone:'medkit-outline'}));
    if(rs[2].status==='fulfilled')rs[2].value.tratamentos.filter(x=>x.id_pet===pet.id_pet).forEach(x=>lista.push({titulo:x.descricao,subtitulo:`Tratamento • ${isoParaBR(x.data_inicio)}`,icone:'calendar-outline'}));
    setHistorico(lista);setCarregando(false);
  });return ()=>{ativo=false;};
 },[aba,apiUrl,token,pet.id_pet]);
 async function salvar(){const data=brParaISO(nascimento);if(!nome.trim()||!especie.trim()||data===false){setErro('Informe nome, espécie e data de nascimento válida.');return;}
  setSalvando(true);setErro('');try{const resposta=await requisicao<{pet:Pet}>(apiUrl,token,`/recursos/pets/${pet.id_pet}`,{method:'PUT',body:{nome,especie,raca,sexo,data_nascimento:data}});
   onAtualizado(resposta.pet);setEditando(false);
  }catch(e){setErro(e instanceof Error?e.message:'Não foi possível atualizar o pet.');}finally{setSalvando(false);}
 }
 return <View>
  <Cabecalho titulo={editando?'Editar informações':'Detalhes do pet'} onVoltar={editando?()=>setEditando(false):onVoltar}/>
  {!editando&&<><View style={{alignItems:'center',marginBottom:17}}><View style={{width:116,height:112,borderRadius:60,backgroundColor:cor.lilas,alignItems:'center',justifyContent:'center'}}><Ionicons name="paw" color={cor.roxo} size={60}/></View><Text style={[uistyle.titulo,{marginTop:9}]}>{pet.nome}</Text><Text style={uistyle.subtitulo}>{pet.raca||pet.especie} • {pet.sexo==='macho'?'Macho':pet.sexo==='femea'?'Fêmea':'Sexo desconhecido'}</Text></View>
  <View style={{flexDirection:'row',justifyContent:'space-around',borderBottomColor:cor.borda,borderBottomWidth:1,marginBottom:18}}>
   {([['informacoes','Informações'],['historico','Histórico'],['mais','Mais']] as const).map(([val,txt])=><Pressable key={val} onPress={()=>setAba(val)} style={{borderBottomWidth:aba===val?2:0,borderBottomColor:cor.roxo,paddingVertical:12,paddingHorizontal:6}}><Text style={{color:aba===val?cor.roxo:cor.muted,fontSize:12,fontWeight:aba===val?'700':'400'}}>{txt}</Text></Pressable>)}
  </View></>}
  {editando?<>
   <Campo rotulo="Nome" valor={nome} onChange={setNome}/><Campo rotulo="Espécie" valor={especie} onChange={setEspecie}/><Campo rotulo="Raça" valor={raca} onChange={setRaca}/>
   <Escolha rotulo="Sexo" valor={sexo} onChange={v=>setSexo(v as Pet['sexo'])} opcoes={[{valor:'macho',texto:'Macho'},{valor:'femea',texto:'Fêmea'},{valor:'desconhecido',texto:'Não sei'}]}/>
   <DataCampo rotulo="Data de nascimento" valor={nascimento} onChange={setNascimento} maxima={new Date()}/>
   {!!erro&&<Text style={uistyle.erro}>{erro}</Text>}<Botao titulo={salvando?'Salvando...':'Salvar alterações'} desabilitado={salvando} onPress={()=>void salvar()}/>
  </>:aba==='informacoes'?<>
   <Linha icone="paw-outline" titulo="Espécie" subtitulo={pet.especie}/><Linha icone="heart-outline" titulo="Raça" subtitulo={pet.raca||'Não informada'}/>
   <Linha icone="calendar-outline" titulo="Data de nascimento" subtitulo={isoParaBR(pet.data_nascimento)}/><Linha icone="person-outline" titulo="Sexo" subtitulo={pet.sexo==='femea'?'Fêmea':pet.sexo==='macho'?'Macho':'Não informado'}/>
   <Botao titulo="Editar informações" secundario onPress={()=>{setNome(pet.nome);setEspecie(pet.especie);setRaca(pet.raca||'');setSexo(pet.sexo);setNascimento(isoParaBRInput(pet.data_nascimento));setEditando(true);}}/>
  </>:aba==='historico'?<>
   {carregando?<Text style={uistyle.info}>Carregando histórico de saúde...</Text>:historico.length===0?<Text style={uistyle.info}>Ainda não há registros de saúde para este pet.</Text>:
    historico.map((item,i)=><Linha key={i} icone={item.icone} titulo={item.titulo} subtitulo={item.subtitulo}/>)}
   <Botao titulo="Ver carteira de vacinação" onPress={onAbrirVacinas}/>
  </>:<>
   <Linha icone="medical-outline" titulo="Vacinas" subtitulo="Histórico e registro de doses" onPress={onAbrirVacinas}/>
   <Linha icone="medkit-outline" titulo="Medicamentos" subtitulo="Tratamentos com medicamentos" onPress={onAbrirMedicamentos}/>
   <Linha icone="document-text-outline" titulo="Tratamentos" subtitulo="Histórico de tratamentos" onPress={onAbrirTratamentos}/>
  </>}
 </View>;
}
