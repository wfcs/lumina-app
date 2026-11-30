// Mostrado pelo Next enquanto a próxima página busca os dados no servidor.
// O menu e o cabeçalho continuam na tela; só a área de conteúdo troca pelo spinner.
export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="loading-wait grid place-items-center min-h-[55vh]">
      <div className="flex flex-col items-center gap-4">
        <span aria-hidden className="spinner" />
        <span className="eyebrow">Carregando</span>
      </div>
    </div>
  );
}
