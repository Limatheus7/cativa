"use client";

import Link from "next/link";
import { useTime } from "@/components/app/TimeProvider";
import Monograma from "@/components/Monograma";
import { SeloPresenca, TituloSecao, paraIdentidade } from "@/components/cativa/Basicos";
import ComDados from "@/components/cativa/ComDados";
import { IconeCadeira, IconeEngrenagem, IconeLapis } from "@/components/cativa/Icones";
import { AdesivoEstadio, Ingresso } from "@/components/cativa/Registros";
import { ESTADIOS, chaveDoEstadio } from "@/lib/dados/estadios";
import { NIVEIS } from "@/lib/dados/estatisticas";
import { resumoDoTorcedor } from "@/lib/dados/loja";
import s from "@/components/cativa/ui.module.css";
import FotoDoCabecalho from "../inicio/FotoDoCabecalho";
import v from "../inicio/inicio.module.css";
import p from "./perfil.module.css";

export default function Perfil() {
  const time = useTime();
  const meuTime = paraIdentidade(time);

  return (
    <ComDados>
      {(dados) => {
        const { est, conquistas, recentes, visitas: registrosVisita } = resumoDoTorcedor(dados);
        const { perfil } = dados;

        // Estádios: os visitados primeiro, depois o resto do álbum.
        const todos = [...dados.presencas, ...registrosVisita];
        const contagem = new Map<string, number>();
        todos.forEach((r) => contagem.set(chaveDoEstadio(r.estadio), (contagem.get(chaveDoEstadio(r.estadio)) ?? 0) + 1));
        const estadios = [...ESTADIOS].sort((a, b) => Number(contagem.has(b.id)) - Number(contagem.has(a.id)));
        const visitados = ESTADIOS.filter((e) => contagem.has(e.id)).length;

        // Conquistas: favoritas e desbloqueadas primeiro; depois as mais perto de sair.
        const ordem = (c: (typeof conquistas)[number]) => (dados.favoritas.includes(c.conquista.id) && c.desbloqueada ? 2 : c.desbloqueada ? 1 : 0);
        const medalhas = [...conquistas].sort((a, b) => ordem(b) - ordem(a) || b.progresso - a.progresso).slice(0, 3);
        const desbloqueadas = conquistas.filter((c) => c.desbloqueada).length;

        const datas = todos.map((r) => ("partida" in r ? r.partida.data : r.data)).sort();
        const desde = datas.length ? datas[0].slice(0, 4) : String(new Date().getFullYear());

        const campos = [perfil.nome, perfil.usuario, perfil.cidade];
        const preenchidos = campos.filter(Boolean).length;
        const faltam = [!perfil.nome && "nome", !perfil.usuario && "@usuário", !perfil.cidade && "cidade"].filter(Boolean) as string[];

        return (
          <>
            <header className={`${v.topo} ${p.topo}`}>
              <div className={v.topoLinha}>
                <span role="img" aria-label="Cativa" className={v.logo} />
                <Link href="/perfil/configuracoes" className={v.sino} aria-label="Configurações">
                  <IconeEngrenagem tamanho={20} />
                </Link>
              </div>
              <div className={p.identidade}>
                <div className={p.foto}>
                  <FotoDoCabecalho nome={perfil.nome} foto={perfil.foto} fotoOriginal={perfil.fotoOriginal} />
                </div>
                <p className={p.desde}>Na arquibancada desde {desde}</p>
                <h1 className={p.nome}>{perfil.nome || "Seu nome aqui"}</h1>
                <p className={p.usuario}>
                  {perfil.usuario ? `@${perfil.usuario}` : "@sem.usuario"}
                  {perfil.cidade ? ` · ${perfil.cidade}${perfil.uf ? `, ${perfil.uf}` : ""}` : ""}
                </p>
                <div className={p.timeLinha}>
                  <Monograma time={time} tamanho={22} contorno="color-mix(in srgb, var(--time-sobre-principal) 55%, transparent)" />
                  <span>{time.nome}</span>
                  <span className={p.nivel}>{est.nivel?.nome ?? "Estreante"}</span>
                </div>
                {perfil.bio && <p className={p.bio}>{perfil.bio}</p>}
                <Link href="/perfil/editar" className={p.editar}>
                  <IconeLapis tamanho={16} /> Editar perfil
                </Link>
              </div>
            </header>

            <main className={`${s.pagina} ${v.pagina}`}>
              <section className={`${v.temporada} ${p.carteira}`} aria-label="Sua história na arquibancada">
                <div className={v.temporadaTopo}>
                  <span className={v.rotulo}>Sua história na arquibancada</span>
                  <Link href="/colecao">Ver coleção</Link>
                </div>

                <div className={p.numeros}>
                  <div>
                    <strong>{est.total}</strong>
                    <span>{est.total === 1 ? "Jogo" : "Jogos"}</span>
                  </div>
                  <div>
                    <strong>{est.estadios}</strong>
                    <span>{est.estadios === 1 ? "Estádio" : "Estádios"}</span>
                  </div>
                  <div>
                    <strong>{desbloqueadas}</strong>
                    <span>{desbloqueadas === 1 ? "Conquista" : "Conquistas"}</span>
                  </div>
                </div>

                <div className={p.ved}>
                  {(["V", "E", "D"] as const).map((r) => (
                    <span key={r} className={p.vedItem}>
                      <SeloPresenca resultado={r} tamanho={24} />
                      <strong>{est[r]}</strong>
                    </span>
                  ))}
                  <span>com você no estádio</span>
                </div>

                <div className={v.regua}>
                  <div className={v.reguaTexto}>
                    <span>
                      Nível <strong>{est.nivel?.nome ?? "Estreante"}</strong>
                    </span>
                    <span>
                      {est.proximo ? (
                        <>
                          {est.total === 0 ? "1º jogo te faz " : `faltam ${est.proximo.jogos - est.total} para `}
                          <strong>{est.proximo.nome}</strong>
                        </>
                      ) : (
                        <strong>Nível máximo</strong>
                      )}
                    </span>
                  </div>
                  <ol className={v.cadeiras} aria-label="Níveis de torcedor">
                    {NIVEIS.map((n) => {
                      const atual = est.nivel?.nome === n.nome;
                      const alcancado = est.total >= n.jogos;
                      return (
                        <li key={n.nome} className={atual ? v.cadeiraAtual : alcancado ? v.cadeiraPassada : undefined} aria-current={atual ? "step" : undefined}>
                          <IconeCadeira tamanho={atual ? 28 : 22} />
                          <span>{n.nome.replace("Cadeira ", "")}</span>
                          <em>{n.jogos === 1 ? "1 jogo" : `${n.jogos} jogos`}</em>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </section>

              {preenchidos < 3 && (
                <Link href="/perfil/editar" className={p.completar}>
                  <span className={p.completarIcone} aria-hidden="true">
                    <IconeLapis tamanho={18} />
                  </span>
                  <div>
                    <strong>Complete sua identidade de torcedor</strong>
                    <small>Falta {faltam.join(" e ")}. Assim sua torcida te encontra.</small>
                  </div>
                  <em aria-label={`${preenchidos} de 3 preenchidos`}>{preenchidos}/3</em>
                </Link>
              )}

              <section>
                <TituloSecao titulo="Conquistas" acao={{ rotulo: "Todas", href: "/colecao?aba=conquistas" }} />
                <ul className={p.medalhas}>
                  {medalhas.map((c) => (
                    <li key={c.conquista.id} className={`${p.medalha} ${c.desbloqueada ? p.medalhaOk : ""}`}>
                      <span className={p.medalhaIcone} aria-hidden="true">
                        <IconeCadeira tamanho={24} />
                      </span>
                      <strong>{c.conquista.nome}</strong>
                      <span>{c.desbloqueada ? (dados.favoritas.includes(c.conquista.id) ? "Favorita" : "Conquistada") : `${c.valor}/${c.conquista.meta}`}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section>
                <TituloSecao titulo="Seus estádios" acao={{ rotulo: `${visitados} de ${ESTADIOS.length}`, href: "/colecao?aba=estadios" }} />
                <div className={p.tira}>
                  {estadios.map((e, i) => (
                    <AdesivoEstadio key={e.id} estadio={e} desbloqueado={contagem.has(e.id)} visitas={contagem.get(e.id)} indice={i} href={`/colecao/estadio/${e.id}`} />
                  ))}
                </div>
              </section>

              <section>
                <TituloSecao titulo="Últimos jogos" acao={est.total > 0 ? { rotulo: "Ver todos", href: "/colecao" } : undefined} />
                {recentes.length > 0 ? (
                  <div className={p.jogos}>
                    {recentes.slice(0, 3).map((j) => (
                      <Ingresso key={j.id} presenca={j} href={`/colecao/partida/${j.id}`} />
                    ))}
                  </div>
                ) : (
                  <p className={p.vazio}>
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
