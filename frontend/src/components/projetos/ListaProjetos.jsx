import { useState, useEffect } from 'react'
import { Link } from 'react-router'
import { api } from '../../services/api'
import Alerta from '../ui/Alerta'
import Cartao from '../ui/Cartao'
import BarraProgresso from './BarraProgresso'
import { formatarData } from '../../utils/formatarData'

function ListaProjetos({ caminhoBase, textoVazio, acao }) {
  const [projetos, setProjetos] = useState([])
  const [aCarregar, setACarregar] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    async function carregar() {
      try {
        const dados = await api.get('/projetos')
        setProjetos(dados)
      } catch (e) {
        setErro(e.message || 'Não foi possível carregar os projectos.')
      } finally {
        setACarregar(false)
      }
    }
    carregar()
  }, [])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Os meus projectos</h1>
        {acao}
      </div>

      {aCarregar && <p>A carregar...</p>}
      {erro && <Alerta tipo="erro" mensagem={erro} />}
      {!aCarregar && !erro && projetos.length === 0 && <p>{textoVazio}</p>}

      {projetos.map((p) => (
        <Cartao key={p.id} titulo={p.titulo}>
          {p.descricao && <p>{p.descricao}</p>}
          <p>Professor: {p.professor.nome}</p>
          {p.prazo && <p>Prazo: {formatarData(p.prazo)}</p>}
          <p>Membros: {p.numMembros}</p>
          <BarraProgresso valor={p.progresso} />
          <Link
            to={`${caminhoBase}/${p.id}`}
            className="font-medium text-terracota underline"
          >
            Ver projecto
          </Link>
        </Cartao>
      ))}
    </div>
  )
}

export default ListaProjetos