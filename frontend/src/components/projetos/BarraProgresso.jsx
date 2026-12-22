function BarraProgresso({ valor }) {
  return (
    <div>
      <div className="h-2 w-full rounded bg-nogueira/20">
        <div className="h-2 rounded bg-oliva" style={{ width: `${valor}%` }} />
      </div>
      <p className="text-sm">{valor}% concluído</p>
    </div>
  )
}

export default BarraProgresso