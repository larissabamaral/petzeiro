import {useEffect,useState} from 'react';
import {Share,Platform,Text,View} from 'react-native';
import {Botao,Cabecalho,cor,Linha,uistyle} from '../components/PetUI';
import {requisicao,type PropsBase} from '../utils/requisicoes';
import type {ItemAgenda} from '../utils/agenda';
type Props=PropsBase&{usuarioNome:string;onSair:()=>void|Promise<void>;onMeusPets:()=>void;onVeterinarios:()=>void;onTratamentos:()=>void;onMedicamentos:()=>void};
export default function MaisScreen({token,apiUrl,onVoltar,usuarioNome,onSair,onMeusPets,onVeterinarios,onTratamentos,onMedicamentos}:Props){
 const [pagina,setPagina]=useState<'menu'|'perfil'|'backup'|'notificacoes'|'configuracoes'|'ajuda'>('menu');
 const [usuario,setUsuario]=useState<{nome:string;email:string}|null>(null),[erro,setErro]=useState(''),[exportando,setExportando]=useState(false);
 useEffect(()=>{if(pagina==='perfil'){void requisicao<{usuario:{nome:string;email:string}}>(apiUrl,token,'/usuarios/me').then(x=>setUsuario(x.usuario)).catch(e=>setErro(e instanceof Error?e.message:'Não foi possível carregar perfil.'));}},[pagina,apiUrl,token]);
 async function backup(){setExportando(true);setErro('');try{
  const [pets,medicamentos,tratamentos,agenda,lembretes]=await Promise.all([
   requisicao(apiUrl,token,'/pets'),requisicao(apiUrl,token,'/recursos/medicamentos'),
   requisicao(apiUrl,token,'/recursos/tratamentos'),requisicao<{eventos:ItemAgenda[]}>(apiUrl,token,'/recursos/agenda'),
   requisicao(apiUrl,token,'/recursos/lembretes'),
  ]);
  if(Platform.OS==='web'){setErro('O compartilhamento do backup está disponível pelo aplicativo Android/iOS.');return;}
  await Share.share({title:'Backup de dados do Petzeiro',message:JSON.stringify({exportado_em:new Date().toISOString(),pets,medicamentos,tratamentos,agenda:{eventos:agenda.eventos.filter(item=>item.origem==='agenda')},lembretes},null,2)});
 }catch(e){setErro(e instanceof Error?e.message:'Erro ao preparar backup.');}finally{setExportando(false);}}
 return <View><Cabecalho titulo={pagina==='menu'?'Mais opções':pagina==='perfil'?'Meu perfil':pagina==='backup'?'Backup de dados':pagina==='notificacoes'?'Notificações':pagina==='configuracoes'?'Configurações':'Ajuda'} onVoltar={pagina==='menu'?onVoltar:()=>{setPagina('menu');setErro('');}}/>
  {pagina==='menu'?<>
   <Linha icone="person-outline" titulo="Meu perfil" onPress={()=>setPagina('perfil')}/>
   <Linha icone="paw-outline" titulo="Meus pets" onPress={onMeusPets}/>
   <Linha icone="document-text-outline" titulo="Veterinários" onPress={onVeterinarios}/>
   <Linha icone="medkit-outline" titulo="Medicamentos" onPress={onMedicamentos}/>
   <Linha icone="bandage-outline" titulo="Tratamentos" onPress={onTratamentos}/>
   <Linha icone="save-outline" titulo="Backup de dados" onPress={()=>setPagina('backup')}/>
   <Linha icone="notifications-outline" titulo="Notificações" onPress={()=>setPagina('notificacoes')}/>
   <Linha icone="settings-outline" titulo="Configurações" onPress={()=>setPagina('configuracoes')}/>
   <Linha icone="help-circle-outline" titulo="Ajuda" onPress={()=>setPagina('ajuda')}/>
   <Linha icone="log-out-outline" titulo="Sair" onPress={()=>void onSair()}/>
  </>:pagina==='perfil'?<View style={uistyle.card}><Text style={[uistyle.titulo,{marginBottom:10}]}>{usuario?.nome||usuarioNome}</Text><Text style={{color:cor.muted}}>{usuario?.email||'Carregando e-mail...'}</Text><Text style={uistyle.info}>Uma única conta reúne os dados de tutor e pode solicitar reconhecimento profissional veterinário pelo menu Veterinários.</Text><Botao titulo="Solicitar verificação veterinária" onPress={onVeterinarios}/></View>
  :pagina==='backup'?<><Text style={uistyle.info}>Você pode compartilhar uma cópia dos dados cadastrados de pets, agenda, medicamentos, tratamentos e lembretes. Confira o destino antes de compartilhar informações pessoais.</Text>
   <Botao titulo={exportando?'Preparando...':'Compartilhar backup (JSON)'} desabilitado={exportando} onPress={()=>void backup()}/><Text style={uistyle.info}>Este backup não restaura automaticamente os dados e não inclui imagens nem vacinas. Não substitui o banco de dados do Neon.</Text></>
  :pagina==='notificacoes'?<Text style={uistyle.info}>O Petzeiro organiza lembretes dentro do aplicativo. Notificações push, alarmes e permissões do sistema serão implementados em uma etapa posterior.</Text>
  :pagina==='configuracoes'?<><Text style={uistyle.info}>Tema: claro e lilás, conforme os protótipos.\n\nSessão: protegida por token JWT.\n\nServidor: API do Petzeiro no Render.</Text><Botao titulo="Voltar" secundario onPress={()=>setPagina('menu')}/></>
  :<Text style={uistyle.info}>Para começar, abra Meus pets, selecione um animal e registre vacinas. Na Agenda você pode cadastrar compromissos e lembretes, consultar as datas e marcar lembretes como concluídos. A validação de vacinas exige um veterinário verificado.</Text>}
  {!!erro&&<Text style={uistyle.erro}>{erro}</Text>}
 </View>;
}
