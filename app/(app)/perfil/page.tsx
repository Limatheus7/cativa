"use client";

import Link from "next/link";
import { useTime } from "@/components/app/TimeProvider";
import Monograma from "@/components/Monograma";
import { paraIdentidade } from "@/components/cativa/Basicos";
import ComDados from "@/components/cativa/ComDados";
import { IconeCadeira, IconeEngrenagem, IconeLapis } from "@/components/cativa/Icones";
import { AdesivoEstadio, Ingresso } from "@/components/cativa/Registros";
import { ESTADIOS, chaveDoEstadio } from "@/lib/dados/estadios";
import { NIVEIS } from "@/lib/dados/estatisticas";
import { resumoDoTorcedor } from "@/lib/dados/loja";
import s from "@/components/cativa/ui.module.css";
import FotoDoCabecalho from "../inicio/FotoDoCabecalho";
import v from "./perfil.module.css";

export default function Perfil() {
  const time = useTime();
  const meuTime = paraIdentidade(time);

  return (
    <ComDados>
      {(dados) => {
        const { est, conquistas, recentes, visitas: registrosVisita } = resumoDoTorcedor(dados);
        const { perfil } = dados;

        // O que falta para a identidade ficar completa (nome, @usuário e cidade).
        const faltando = [!perfil.nome && "nome", !perfil.usuario && "@usuário", !perfil.cidade && "cidade"].filter(Boolean) as string[];

        // Conquistas: favoritas primeiro; sem favoritas, as já ganhas; completa com as próximas a destravar.
        const ganhas = conquistas.filter((c) => c.desbloqueada);
        const favoritas = ganhas.filter((c) => dados.favoritas.includes(c.conquista.id));
        const base = favoritas.length > 0 ? favoritas : ganhas;
        const proximas = conquistas.filter((c) => !c.desbloqueada).sort((a, b) => b.progresso - a.progresso);
        const vitrine = [...base, ...proximas].slice(0, 3);

        // Estádios: os visitados (jogos e visitas) e, depois, dois ainda a colar.
        const contagem = new Map<string, number>();
        [...dados.presencas, ...registrosVisita].forEach((p) => contagem.set(chaveDoEstadio(p.estadio), (contagem.get(chaveDoEstadio(p.estadio)) ?? 0) + 1));
        const visitados = ESTADIOS.filter((e) => contagem.has(e.id));
        const aColar = ESTADIOS.filter((e) => !contagem.has(e.id)).slice(0, Math.max(1, 4 - visitados.length));

        const anos = [...dados.presencas.map((p) => p.partida.data), ...registrosVisita.map((r) => r.data)].map((d) => d.slice(0, 4)).sort();
        const desde = anos[0];
        const local = perfil.cidade ? `${perfil.cidade}${perfil.uf ? `, ${perfil.uf}` : ""}` : "";

        return (
          <>
            {/* Cabeçalho na cor do time, como Início e Coleção; a identidade fica centralizada. */}
            <header className={v.topo}>
              <div className={v.topoLinha}>
                <span role="img" aria-label="Cativa" className={v.logo} />
                <Link href="/perfil/configuracoes" className={v.botaoRedondo} aria-label="Configurações">
                  <IconeEngrenagem />
                </Link>
              </div>

              <div className={v.identidade}>
                <div className={v.foto}>
                  <FotoDoCabecalho nome={perfil.nome} foto={perfil.foto} fotoOriginal={perfil.fotoOriginal} />
                </div>
                <p className={v.sobretitulo}>{desde ? `Na arquibancada desde ${desde}` : "Torcedor na Cativa"}</p>
                <h1 className={v.nome}>{perfil.nome || "Seu nome aqui"}</h1>
                <p className={v.usuario}>
                  {perfil.usuario ? `@${perfil.usuario}` : "@sem.usuario"}
                  {local && <span> · {local}</span>}
                </p>
                <div className={v.timeLinha}>
                  <Monograma time={time} tamanho={22} contorno="color-mix(in srgb, var(--time-sobre-principal) 55%, transparent)" />
                  <span>{time.nome}</span>
                  <span className={v.nivel}>{est.nivel?.nome ?? "Estreante"}</span>
                </div>
                {perfil.bio && <p className={v.bio}>{perfil.bio}</p>}
                <Link href="/perfil/editar" className={v.editar}>
                  <IconeLapis tamanho={15} /> Editar perfil
                </Link>
              </div>
            </header>

            <main className={`${s.pagina} ${v.pagina}`}>
              {/* Carteira: a história toda, não só a temporada (essa fica no Início). */}
              <section className={v.carteira} aria-label="Seus números">
                <div className={v.carteiraTopo}>
                  <span className={v.rotulo}>Sua história na arquibancada</span>
                  <Link href="/colecao">Ver coleção</Link>
                </div>

                <div className={v.numeros}>
                  <Link href="/colecao">
                    <strong>{est.total}</strong>
                    <span>{est.total === 1 ? "Jogo" : "Jogos"}</span>
                  </Link>
                  <Link href="/colecao?aba=estadios">
                    <strong>{est.estadios}</strong>
                    <span>{est.estadios === 1 ? "Estádio" : "Estádios"}</span>
                  </Link>
                  <Link href="/colecao?aba=conquistas">
                    <strong>{ganhas.length}</strong>
                    <span>{ganhas.length === 1 ? "Conquista" : "Conquistas"}</span>
                  </Link>
                </div>

                <div className={v.ved}>
                  {(["V", "E", "D"] as const).map((r) => (
                    <span key={r} className={v[`ved${r}`]}>
                      <b>{r}</b>
                      {est[r]}
                    </span>
                  ))}
                  <small>com você no estádio</small>
                </div>
                {est.visitas > 0 && (
                  <p className={v.nota}>
                    + {est.visitas} {est.visitas === 1 ? "visita" : "visitas"}: conta como estádio, mas fica fora de jogos e resultados.
                  </p>
                )}

                <div className={v.regua}>
                  <div className={v.reguaTexto}>
                    <span>
                      Nível <strong>{(est.nivel?.nome ?? "Estreante").replace("Cadeira ", "")}</strong>
                    </span>
                    <span>
                      {est.proximo ? (
                        <>
                          {est.total === 0 ? "1º jogo te faz " : `faltam ${est.proximo.jogos - est.total} para `}
                          <strong>{est.proximo.nome.replace("Cadeira ", "")}</strong>
                        </>
                      ) : (
                        <strong>Nível máximo</strong>
                      )}
                    </span>
                  </div>
                  <div className={v.reguaBarra} aria-hidden="true">
                    <span style={{ width: `${Math.max(est.progresso, est.total ? 0.04 : 0) * 100}%` }} />
                  </div>
                  <div className={v.reguaNiveis}>
                    {NIVEIS.map((n) => (
                      <span key={n.nome} className={est.nivel?.nome === n.nome ? v.nivelAtual : est.total >= n.jogos ? v.nivelPassado : undefined}>
                        {n.nome.replace("Cadeira ", "")}
                      </span>
                    ))}
                  </div>
                </div>
              </section>

              {faltando.length > 0 && (
                <Link href="/perfil/editar" className={v.aviso}>
                  <span className={v.avisoIcone}>
                    <IconeLapis tamanho={18} />
                  </span>
                  <span className={v.avisoTexto}>
                    <strong>Complete sua identidade de torcedor</strong>
                    <span>Falta {juntar(faltando)}. Assim sua torcida te encontra.</span>
                  </span>
                  <span className={v.avisoPasso}>
                    {3 - faltando.length}/3
                  </span>
                </Link>
              )}

              {/* Conquistas em vitrine de medalhas */}
              <section className={v.bloco}>
                <div className={v.secaoTopo}>
                  <h2>Conquistas</h2>
                  <Link href="/colecao?aba=conquistas">Todas</Link>
                </div>
                <div className={v.medalhas}>
                  {vitrine.map((c) => (
                    <Link key={c.conquista.id} href="/colecao?aba=conquistas" className={`${v.medalha} ${c.desbloqueada ? "" : v.medalhaTrancada}`}>
                      <span className={v.medalhaDisco} aria-hidden="true">
                        <IconeCadeira tamanho={24} />
                      </span>
                      <strong>{c.conquista.nome}</strong>
                      <small>{c.desbloqueada ? (favoritas.includes(c) ? "Favorita" : "Conquistada") : `${c.valor}/${c.conquista.meta}`}</small>
                    </Link>
                  ))}
                </div>
              </section>

              {/* Estádios: stickers do álbum */}
              <section className={v.bloco}>
                <div className={v.secaoTopo}>
                  <h2>Seus estádios</h2>
                  <Link href="/colecao?aba=estadios">
                    {visitados.length} de {ESTADIOS.length}
                  </Link>
                </div>
                <div className={v.estadios}>
                  {[...visitados, ...aColar].map((e, i) => (
                    <AdesivoEstadio key={e.id} estadio={e} desbloqueado={contagem.has(e.id)} visitas={contagem.get(e.id)} indice={i} href={`/colecao/estadio/${e.id}`} />
                  ))}
                </div>
              </section>

              {/* Últimos jogos: o mesmo ingresso da Coleção */}
              <section className={v.bloco}>
                <div className={v.secaoTopo}>
                  <h2>Últimos jogos</h2>
                  {est.total > 0 && <Link href="/colecao">Ver todos</Link>}
                </div>
                {recentes.length > 0 ? (
                  <div className={v.ingressos}>
                    {recentes.slice(0, 2).map((p) => (
                      <Ingresso key={p.id} presenca={p} href={`/colecao/partida/${p.id}`} />
                    ))}
                  </div>
                ) : (
                  <p className={s.textoSuave}>
                    Nenhum jogo ainda. <Link href="/presenca">Registre o primeiro</Link>.
                  </p>
                )}
              </section>
            </main>
          </>
        );
      }}
    </ComDados>
  );
}

function juntar(itens: string[]) {
  return itens.length <= 1 ? itens.join("") : `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}
