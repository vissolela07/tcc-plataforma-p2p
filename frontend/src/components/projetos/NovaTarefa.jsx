import { useState } from 'react'
import { api } from '../../services/api'
import Alerta from '../ui/Alerta'
import Botao from '../ui/Botao'
import CampoTexto from '../ui/CampoTexto'

function NovaTarefa({ projetoId, membros, aoCriar }) {
  const [titulo, setTitulo] = useState('')
  const [prazo, setPrazo] = useState('')
  const [responsavelId, setResponsavelId] = useState('')
  const [erro, setErro] = useState('')
  const [aSubmeter, setASubmeter] = useState(false)

  async function lidarComSubmissao(evento) {
    evento.preventDefault()
    setErro('')

    if (!titulo.trim()) {
      setErro('Escreva o título da tarefa.')
      return
    }

    setASubmeter(true)

    try {
      await api.post(`/projetos/${projetoId}/tarefas`, {
        titulo,
        prazo,
        responsavelId: responsavelId ? Number(responsavelId) : null,
      })
      setTitulo('')
      setPrazo('')
      setResponsavelId('')
      await aoCriar()
    } catch (e) {
      setErro(e.message || 'Não foi possível criar a tarefa.')
    } finally {
      setASubmeter(false)
    }
  }

  return (
    <form onSubmit={lidarComSubmissao} className="flex max-w-lg flex-col gap-3">
      <h3 className="font-bold">Nova tarefa</h3>

      {erro && <Alerta tipo="erro" mensagem={erro} />}

      <CampoTexto rotulo="Título" nome="titulo" valor={titulo} aoMudar={setTitulo} />
      <CampoTexto rotulo="Prazo" nome="prazo" tipo="date" valor={prazo} aoMudar={setPrazo} />

      <label className="flex flex-col gap-1 text-sm font-medium">
        Responsável
        <select
          value={responsavelId}
          onChange={(e) => setResponsavelId(e.target.value)}
          className="rounded-lg border border-nogueira/20 bg-white p-2 font-normal"
        >
          <option value="">Sem responsável</option>
          {membros.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nome}
            </option>
          ))}
        </select>
      </label>

      <Botao
        texto={aSubmeter ? 'A criar tarefa...' : 'Criar tarefa'}
        tipo="submit"
        desativado={aSubmeter}
      />
    </form>
  )
}

export default NovaTarefa