import { useState } from 'react'
import { useNavigate } from 'react-router'
import { api } from '../../services/api'
import Alerta from '../../components/ui/Alerta'
import Botao from '../../components/ui/Botao'
import CampoTexto from '../../components/ui/CampoTexto'

function ProjetoNovo() {
  const navigate = useNavigate()

  const [titulo, setTitulo] = useState('')
  const [descricao, setDescricao] = useState('')
  const [prazo, setPrazo] = useState('')
  const [erro, setErro] = useState('')
  const [aSubmeter, setASubmeter] = useState(false)

  async function lidarComSubmissao(evento) {
    evento.preventDefault()
    setErro('')

    if (!titulo.trim()) {
      setErro('Escreva o título do projecto.')
      return
    }

    setASubmeter(true)

    try {
      const projeto = await api.post('/projetos', { titulo, descricao, prazo })
      navigate(`/professor/projetos/${projeto.id}`, { replace: true })
    } catch (err) {
      setErro(err.message || 'Não foi possível criar o projecto.')
    } finally {
      setASubmeter(false)
    }
  }

  return (
    <form onSubmit={lidarComSubmissao} className="flex max-w-lg flex-col gap-4">
      <h1 className="text-2xl font-bold">Novo projecto</h1>

      {erro && <Alerta tipo="erro" mensagem={erro} />}

      <CampoTexto rotulo="Título" nome="titulo" valor={titulo} aoMudar={setTitulo} />
      <CampoTexto rotulo="Descrição" nome="descricao" valor={descricao} aoMudar={setDescricao} />
      <CampoTexto rotulo="Prazo" nome="prazo" tipo="date" valor={prazo} aoMudar={setPrazo} />

      <Botao
        texto={aSubmeter ? 'A criar projecto...' : 'Criar projecto'}
        tipo="submit"
        desativado={aSubmeter}
      />
    </form>
  )
}

export default ProjetoNovo