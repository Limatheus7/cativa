"use client";

import { useState } from "react";
import { apagarTudo, baixarCopia, recarregar, useLoja } from "@/lib/dados/loja";
import type { DadosDoTorcedor } from "@/lib/dados/tipos";
import { Carregando, EstadoVazio } from "./Basicos";
import s from "./ui.module.css";

/** Estados de carregando e erro iguais em todas as telas; o conteúdo recebe os dados prontos. */
export default function ComDados({ children }: { children: (dados: DadosDoTorcedor) => React.ReactNode }) {
  const { status, dados, erro } = useLoja();
  const [apagando, setApagando] = useState(false);
  const [semCopia, setSemCopia] = useState(false);

  if (status === "carregando") {
    return (
      <div className={s.pagina}>
        <Carregando linhas={4} />
      </div>
    );
  }

  if (status === "erro") {
    return (
      <div className={s.pagina}>
        <EstadoVazio
          tom="erro"
          titulo="Algo saiu do lugar."
          texto={`${erro ?? "Não conseguimos abrir seus registros."} Tente de novo. Se continuar, dá para recomeçar do zero neste aparelho.`}
          acao={{ rotulo: "Tentar de novo", onClick: recarregar }}
          acaoSecundaria={{ rotulo: "Recomeçar do zero", onClick: () => setApagando(true) }}
        />
        {apagando && (
          <div className={s.confirmar} role="alertdialog" aria-labelledby="apagar-tudo-titulo">
            <p id="apagar-tudo-titulo">
              <strong>Apagar tudo?</strong> Jogos, fotos, selos e perfil saem deste aparelho. Não dá para desfazer.
            </p>
            {semCopia && <p role="status">Não havia nada para copiar.</p>}
            <div>
              <button type="button" className={s.botaoTexto} onClick={() => setSemCopia(!baixarCopia())}>
                Salvar uma cópia antes
              </button>
            </div>
            <div>
              <button type="button" className={s.botaoTexto} onClick={() => setApagando(false)}>
                Cancelar
              </button>
              <button type="button" className={s.botaoPerigo} onClick={apagarTudo}>
                Apagar tudo
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return <>{children(dados)}</>;
}
