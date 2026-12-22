import { useState, useEffect } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useParams } from 'react-router'
import { api } from '../../services/api'
import Alerta from '../../components/ui/Alerta'
import BarraProgresso from '../../components/projetos/BarraProgresso'
import { formatarData } from '../../utils/formatarData'
import QuadroTarefas from '../../components/projetos/QuadroTarefas'

function DetalheProjetoAluno() {
  const { id } = useParams()
  const [projeto, setProjeto] = useState(null)
  const [aCarregar, setACarregar] = useState(true)
  const [erro, setErro] = useState('')
  const { utilizador } = useAuth()
  const [erroAcao, setErroAcao] = useState('')

  async function mudarEstado(tarefaId, estado) {
    setErroAcao('')
    try {
      await api.patch(`/tarefas/${tarefaId}`, { estado })
      const dados = await api.get(`/projetos/${id}`)
      setProjeto(dados)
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

      <section>
        <h2 className="text-xl font-bold">Membros</h2>
        <ul>
          {projeto.membros.map((m) => (
            <li key={m.id}>{m.nome}</li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-bold">Tarefas</h2>
        {erroAcao && <Alerta tipo="erro" mensagem={erroAcao} />}
        <QuadroTarefas
          tarefas={projeto.tarefas}
          utilizadorId={utilizador.id}
          aMudarEstado={mudarEstado}
        />
      </section>
    </div>
  )
}

export default DetalheProjetoAluno