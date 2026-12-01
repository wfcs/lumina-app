// Mostrado pelo Next enquanto a próxima página busca os dados no servidor.
// Inspirado na partida do iPhone: só a marca e uma barra fina embaixo.
// O menu e o cabeçalho continuam na tela; só a área de conteúdo troca.
// A barra é estimada (o servidor não informa progresso): corre rápido no início e
// desacelera perto do fim, sem nunca chegar a 100% antes de a página chegar.
export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="loading-wait grid place-items-center min-h-[60vh]">
      <div className="flex flex-col items-center gap-9">
        <svg aria-hidden viewBox="0 0 64 64" width="64" height="64" className="loading-mark">
          <defs>
            <linearGradient id="lm-g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#F29A38" />
              <stop offset="1" stopColor="#FAF6EF" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="14" fill="#2F5D3A" />
          <circle cx="32" cy="32" r="20" fill="none" stroke="url(#lm-g)" strokeWidth="6" />
          <circle cx="32" cy="32" r="8.5" fill="#FAF6EF" />
          <circle cx="32" cy="32" r="3" fill="#F29A38" />
        </svg>
        <div className="loading-track" aria-hidden><span className="loading-fill" /></div>
        <span className="sr-only">Carregando</span>
      </div>
    </div>
  );
}
