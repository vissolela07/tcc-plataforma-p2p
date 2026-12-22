import { useState, useEffect } from 'react'
import { useParams } from 'react-router'
import { api } from '../../services/api'
import Alerta from '../../components/ui/Alerta'

function DetalheProjetoAluno() {
  const { id } = useParams()
  const [projeto, setProjeto] = useState(null)
  const [aCarregar, setACarregar] = useState(true)
  const [erro, setErro] = useState('')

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
    <div>
      <h1 className="text-2xl font-bold">{projeto.titulo}</h1>
    </div>
  )
}

export default DetalheProjetoAluno