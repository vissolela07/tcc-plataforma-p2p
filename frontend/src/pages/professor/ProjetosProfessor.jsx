import { Link } from 'react-router'
import ListaProjetos from '../../components/projetos/ListaProjetos'

function ProjetosProfessor() {
  return (
    <ListaProjetos
      caminhoBase="/professor/projetos"
      textoVazio="Ainda não criou nenhum projecto."
      acao={
        <Link
          to="/professor/projetos/novo"
          className="rounded-lg bg-terracota px-4 py-2 font-medium text-white"
        >
          Novo projecto
        </Link>
      }
    />
  )
}

export default ProjetosProfessor