import {useEffect,useRef,useState} from 'react';
import {Ionicons} from '@expo/vector-icons';
import {Pressable,Text,View} from 'react-native';
import {Botao,Cabecalho,cor,uistyle} from '../components/PetUI';
import FormularioCompromisso from '../components/FormularioCompromisso';
import {dataLocalISO,isoParaBR} from '../utils/datas';
import {requisicao,type Pet,type PropsBase} from '../utils/requisicoes';
import {camposExistentes,camposNovos,corpoValidado,type CamposCompromisso,type Compromisso} from '../utils/compromissos';

type Props=PropsBase&{pets:Pet[];petInicial?:number|null;abrirNovo?:number};
const meses=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const dias=['D','S','T','Q','Q','S','S'];

export default function AgendaScreen({token,apiUrl,onVoltar,pets,petInicial,abrirNovo}:Props){
  const [pagina,setPagina]=useState<'calendario'|'formulario'>('calendario');
  const [base,setBase]=useState(new Date());
  const [selecionado,setSelecionado]=useState(dataLocalISO(new Date()));
  const [eventos,setEventos]=useState<Compromisso[]>([]);
  const [editando,setEditando]=useState<number|null>(null);
  const [confirmando,setConfirmando]=useState<number|null>(null);
  const [campos,setCampos]=useState<CamposCompromisso>(()=>camposNovos(petInicial||pets[0]?.id_pet||null));
  const [erro,setErro]=useState(''),[aviso,setAviso]=useState('');
  const [carregando,setCarregando]=useState(true),[salvando,setSalvando]=useState(false);
  const ultimaAbertura=useRef(abrirNovo);

  async function carregar(){
    setCarregando(true);setErro('');
    try{
      const dados=await requisicao<{compromissos:Compromisso[]}>(apiUrl,token,'/recursos/compromissos');
      setEventos(dados.compromissos);
    }catch(e){setErro(e instanceof Error?e.message:'Erro ao carregar agenda.');}
    finally{setCarregando(false);}
  }
  useEffect(()=>{void carregar();},[apiUrl,token]);
  useEffect(()=>{
    // Evita abrir o formulário automaticamente ao mudar entre abas.
    if(abrirNovo&&abrirNovo!==ultimaAbertura.current)novo();
    ultimaAbertura.current=abrirNovo;
  },[abrirNovo]);

  const ano=base.getFullYear(),mes=base.getMonth();
  const deslocamento=new Date(ano,mes,1).getDay();
  const totalDias=new Date(ano,mes+1,0).getDate();
  const quadrados=[...Array(deslocamento).fill(null),...Array.from({length:totalDias},(_,i)=>i+1)];
  const doDia=eventos.filter(e=>e.data===selecionado);

  function novo(){
    setEditando(null);setConfirmando(null);
    setCampos(camposNovos(petInicial||pets[0]?.id_pet||null,selecionado));
    setErro('');setAviso('');setPagina('formulario');
  }
  function editar(e:Compromisso){
    setEditando(e.id_compromisso);setConfirmando(null);
    setCampos(camposExistentes(e));setErro('');setAviso('');setPagina('formulario');
  }
  async function salvar(){
    const corpo=corpoValidado(campos);
    if(typeof corpo==='string'){setErro(corpo);return;}
    setSalvando(true);setErro('');
    try{
      await requisicao(apiUrl,token,editando?`/recursos/compromissos/${editando}`:'/recursos/compromissos',
        {method:editando?'PUT':'POST',body:corpo});
      setPagina('calendario');setEditando(null);setSelecionado(corpo.data);
      const [y,m]=corpo.data.split('-').map(Number);setBase(new Date(y,m-1,1));
      await carregar();setAviso('Compromisso salvo! Também aparece em Lembretes.');
    }catch(e){setErro(e instanceof Error?e.message:'Erro ao salvar compromisso.');}
    finally{setSalvando(false);}
  }
  async function alternar(e:Compromisso){
    setErro('');
    try{
      await requisicao(apiUrl,token,`/recursos/compromissos/${e.id_compromisso}`,
        {method:'PATCH',body:{status:e.status==='concluido'?'pendente':'concluido'}});
      await carregar();setAviso('Status atualizado nas duas telas.');
    }catch(falha){setErro(falha instanceof Error?falha.message:'Erro ao mudar status.');}
  }
  async function excluir(id:number){
    setErro('');
    try{
      await requisicao(apiUrl,token,`/recursos/compromissos/${id}`,{method:'DELETE'});
      setConfirmando(null);await carregar();setAviso('Compromisso excluído da Agenda e dos Lembretes.');
    }catch(e){setErro(e instanceof Error?e.message:'Erro ao excluir compromisso.');}
  }
  return <View>
    <Cabecalho titulo={pagina==='formulario'?(editando?'Editar compromisso':'Novo compromisso'):'Agenda'}
      onVoltar={pagina==='formulario'?()=>{setPagina('calendario');setErro('');}:onVoltar}
      onAdd={pagina==='calendario'?novo:undefined}/>
    {pagina==='calendario'?<>
      <View style={[uistyle.card,{padding:10}]}>
        <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:14}}>
          <Pressable accessibilityLabel="Mês anterior" onPress={()=>setBase(new Date(ano,mes-1,1))}><Ionicons name="chevron-back" size={20} color={cor.muted}/></Pressable>
          <Text style={{color:cor.texto,fontWeight:'700'}}>{meses[mes]} de {ano}</Text>
          <Pressable accessibilityLabel="Próximo mês" onPress={()=>setBase(new Date(ano,mes+1,1))}><Ionicons name="chevron-forward" size={20} color={cor.muted}/></Pressable>
        </View>
        <View style={{flexDirection:'row',flexWrap:'wrap'}}>
          {dias.map((d,i)=><View key={i} style={{width:'14.285%',alignItems:'center',paddingVertical:5}}><Text style={{fontSize:11,color:cor.muted}}>{d}</Text></View>)}
          {quadrados.map((d,i)=>{
            const iso=d?`${ano}-${String(mes+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`:'';
            const ativo=iso===selecionado;
            return <Pressable key={i} disabled={!d} onPress={()=>{setSelecionado(iso);setAviso('');setConfirmando(null);}}
              style={{width:'14.285%',height:39,alignItems:'center',justifyContent:'center'}}>
              <View style={{backgroundColor:ativo?cor.roxo:'transparent',width:33,height:33,borderRadius:17,alignItems:'center',justifyContent:'center'}}>
                <Text style={{fontSize:12,color:ativo?'#FFF':cor.texto,fontWeight:ativo?'700':'400'}}>{d||''}</Text>
                {!!d&&eventos.some(e=>e.data===iso)&&<View style={{height:3,width:3,borderRadius:2,backgroundColor:ativo?'#FFF':cor.roxo}}/>}
              </View>
            </Pressable>;
          })}
        </View>
      </View>
      <Text style={[uistyle.titulo,{fontSize:14,marginTop:13,marginBottom:11}]}>{isoParaBR(selecionado)}</Text>
      {!!aviso&&<Text style={{color:cor.roxo,marginBottom:8}}>{aviso}</Text>}
      {!!erro&&<Text style={uistyle.erro}>{erro}</Text>}
      {carregando?<Text style={uistyle.info}>Carregando compromissos...</Text>:
        doDia.length===0?<Text style={uistyle.info}>Nenhum compromisso nesta data. Use + para adicionar.</Text>:
        doDia.map(e=><View key={e.id_compromisso} style={uistyle.card}>
          <View style={{flexDirection:'row',alignItems:'center',gap:9}}>
            <Ionicons name={e.tipo_lembrete.toLowerCase().includes('vacin')?'medical-outline':'calendar-outline'} size={23} color={cor.roxo}/>
            <View style={{flex:1}}>
              <Text style={{color:cor.texto,fontWeight:'700',fontSize:13}}>{e.titulo}</Text>
              <Text style={{color:cor.muted,fontSize:11,marginTop:4}}>{e.hora} • {e.nome_pet} • {e.tipo_lembrete}</Text>
              <Text style={{fontSize:10,color:e.status==='concluido'?cor.verde:cor.muted,marginTop:4}}>{e.status==='concluido'?'Concluído':'Pendente'}</Text>
            </View>
          </View>
          <View style={{flexDirection:'row',justifyContent:'flex-end',gap:14,marginTop:12,flexWrap:'wrap'}}>
            <Pressable onPress={()=>editar(e)}><Text style={{color:cor.roxo,fontSize:12}}>Editar</Text></Pressable>
            <Pressable onPress={()=>void alternar(e)}><Text style={{color:cor.roxo,fontSize:12}}>{e.status==='concluido'?'Reabrir':'Concluir'}</Text></Pressable>
            <Pressable onPress={()=>setConfirmando(e.id_compromisso)}><Text style={{color:cor.erro,fontSize:12}}>Excluir</Text></Pressable>
          </View>
          {confirmando===e.id_compromisso&&<View style={{backgroundColor:cor.suave,borderRadius:9,padding:10,marginTop:10}}>
            <Text style={{fontSize:12,color:cor.texto}}>Excluir este compromisso das duas telas?</Text>
            <View style={{flexDirection:'row',gap:22,marginTop:9}}>
              <Pressable onPress={()=>setConfirmando(null)}><Text style={{color:cor.roxo}}>Cancelar</Text></Pressable>
              <Pressable onPress={()=>void excluir(e.id_compromisso)}><Text style={{color:cor.erro,fontWeight:'700'}}>Excluir</Text></Pressable>
            </View>
          </View>}
        </View>)}
      <Botao titulo="Novo compromisso" onPress={novo}/>
    </>:<>
      <FormularioCompromisso pets={pets} campos={campos} onChange={setCampos} onSalvar={()=>void salvar()} salvando={salvando} editando={editando!==null}/>
      {!!erro&&<Text style={uistyle.erro}>{erro}</Text>}
    </>}
  </View>;
}
