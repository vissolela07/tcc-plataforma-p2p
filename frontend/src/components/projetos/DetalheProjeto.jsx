import { useState, useEffect } from 'react'
import { useParams } from 'react-router'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../services/api'
import Alerta from '../ui/Alerta'
import BarraProgresso from './BarraProgresso'
import { formatarData } from '../../utils/formatarData'
import QuadroTarefas from './QuadroTarefas'
import NovaTarefa from './NovaTarefa'
import AdicionarAluno from './AdicionarAluno'

function DetalheProjeto({ eProfessor = false }) {
  const { id } = useParams()
  const [projeto, setProjeto] = useState(null)
  const [aCarregar, setACarregar] = useState(true)
  const [erro, setErro] = useState('')
  const { utilizador } = useAuth()
  const [erroAcao, setErroAcao] = useState('')

async function recarregar() {
  try {
    const dados = await api.get(`/projetos/${id}`)
    setProjeto(dados)
  } catch (e) {
    setErroAcao(e.message || 'Não foi possível actualizar o projecto.')
  }
}

  async function mudarEstado(tarefaId, estado) {
    setErroAcao('')
    try {
      await api.patch(`/tarefas/${tarefaId}`, { estado })
      await recarregar()
    } catch (e) {
      setErroAcao(e.message || 'Não foi possível mudar a tarefa.')
    }
  }

  useEffect(() => {
    async function carregar() {
      try {
        const dados = await api.get(`/projetos/${id}`)
        setProjeto(dados)
      } catch (e) {
        setErro(e.message || 'Não foi possível carregar o projecto.')
      } finally {
        setACarregar(false)
      }
    }
    carregar()
  }, [id])

  if (aCarregar) {
    return <p>A carregar...</p>
  }

  if (erro) {
    return <Alerta tipo="erro" mensagem={erro} />
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">{projeto.titulo}</h1>
        {projeto.descricao && <p>{projeto.descricao}</p>}
        <p>Professor: {projeto.professor.nome}</p>
        {projeto.prazo && <p>Prazo: {formatarData(projeto.prazo)}</p>}
        <BarraProgresso valor={projeto.progresso} />
      </div>

      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-bold">Membros</h2>
        <ul>
          {projeto.membros.map((m) => (
            <li key={m.id}>{m.nome}</li>
          ))}
        </ul>
        {eProfessor && (
          <AdicionarAluno
            projetoId={projeto.id}
            membros={projeto.membros}
            aoAdicionar={recarregar}
          />
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-bold">Tarefas</h2>
        {erroAcao && <Alerta tipo="erro" mensagem={erroAcao} />}
        <QuadroTarefas
          tarefas={projeto.tarefas}
          utilizadorId={utilizador.id}
          todasEditaveis={eProfessor}
          aMudarEstado={mudarEstado}
        />
        {eProfessor && (
          <NovaTarefa projetoId={projeto.id} membros={projeto.membros} aoCriar={recarregar} />
        )}
      </section>
    </div>
  )
}

export default DetalheProjeto