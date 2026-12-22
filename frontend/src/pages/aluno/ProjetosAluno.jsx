import {useState, useEffect} from 'react'
import {api} from '../../services/api'
import Alerta from '../../components/ui/Alerta'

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
        <div>
          <h1>Os meus projectos</h1>
          <p>Encontrados: {projetos.length}</p>
        </div>
    )
}

export default ProjetosAluno