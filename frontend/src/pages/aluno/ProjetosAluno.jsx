import {useState, useEffect} from 'react'
import {api} from '../../services/api'
import Alerta from '../../components/ui/Alerta'
import Cartao from '../../components/ui/Cartao'
import BarraProgresso from '../../components/projetos/BarraProgresso'
import { Link } from 'react-router'
import { formatarData } from '../../utils/formatarData'

function ProjetosAluno() {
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
    if (aCarregar) {
        return <p>A carregar...</p>
    }

    if (erro) {
      return <Alerta tipo="erro" mensagem={erro} />
    }

    if (projetos.length === 0) {
      return <p>Ainda não tem projectos.</p>
    }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Os meus projectos</h1>

      {projetos.map((p) => (
        <Cartao key={p.id} titulo={p.titulo}>
          {p.descricao && <p>{p.descricao}</p>}
          <p>Professor: {p.professor.nome}</p>
          {p.prazo && <p>Prazo: {formatarData(p.prazo)}</p>}
          <p>Membros: {p.numMembros}</p>
          <BarraProgresso valor={p.progresso} />
          <Link
            to={`/aluno/projetos/${p.id}`}
            className="font-medium text-terracota underline"
          >
            Ver projecto
          </Link>
        </Cartao>
      ))}
    </div>
  )
}

export default ProjetosAluno