"use client";

import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { getFontEmbedCSS, toCanvas } from "html-to-image";
import { TAMANHO, type Formato } from "./tipos";

// Uma captura por vez: cada uma monta o modelo fora da tela, espera fontes e fotos e tira o PNG.
// A fila tem prioridade: a imagem final e a prévia grande passam à frente das miniaturas.
type Pendente = { prioridade: number; ordem: number; rodar: () => void };
const pendentes: Pendente[] = [];
let ocupada = false;
let contador = 0;

function proxima() {
  if (ocupada || !pendentes.length) return;
  pendentes.sort((a, b) => b.prioridade - a.prioridade || a.ordem - b.ordem);
  ocupada = true;
  pendentes.shift()!.rodar();
}

function agendar<T>(prioridade: number, trabalho: () => Promise<T>): Promise<T> {
  return new Promise<T>((ok, falha) => {
    pendentes.push({
      prioridade,
      ordem: contador++,
      rodar: () => {
        trabalho()
          .then(ok, falha)
          .finally(() => {
            ocupada = false;
            proxima();
          });
      },
    });
    proxima();
  });
}

// As fontes incorporadas são calculadas uma vez por modelo (era a cada captura, o que pesava muito).
const fontes = new Map<string, Promise<string>>();
// Foto original de cada <img>. Fica fora do HTML (um atributo data-* seria copiado para dentro da
// imagem capturada e dobraria o peso dela, o que o iPhone não aguenta).
const originais = new WeakMap<HTMLImageElement, string>();
// Fotos já reduzidas: original + tamanho + fator → data URL. Evita decodificar e recodificar a cada captura.
const reduzidas = new Map<string, string>();

const quadro = () => new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok())));

async function prontas(el: HTMLElement) {
  await document.fonts?.ready;
  await Promise.all(
    [...el.querySelectorAll("img")].map((i) => (i.complete && i.naturalWidth ? Promise.resolve() : i.decode().catch(() => undefined))),
  );
  await quadro();
  await new Promise((r) => setTimeout(r, 60));
}

/**
 * iPhone (qualquer navegador) e Safari usam WebKit, que não desenha as imagens incorporadas
 * na primeira captura: o PNG sai sem as fotos. A solução usual é capturar antes, para aquecer.
 */
export function ehWebKit() {
  const ua = navigator.userAgent;
  const ios = /iP(hone|ad|od)/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const safari = /safari/i.test(ua) && !/chrome|chromium|crios|fxios|android/i.test(ua);
  return ios || safari;
}

// ---------------------------------------------------------------- Fotos menores

/**
 * Reduz cada foto (JPEG em base64) ao tamanho com que ela aparece na imagem, vezes `fator`.
 * No iPhone as imagens grandes embutidas na captura simplesmente não são desenhadas: o PNG sai com
 * as molduras vazias. Fotos menores passam. Parte sempre da foto original (guardada em data-orig).
 */
async function reduzirFotos(raiz: HTMLElement, fator: number) {
  const imgs = [...raiz.querySelectorAll<HTMLImageElement>("img")];
  for (const img of imgs) {
    const original = originais.get(img) ?? img.src;
    if (!original.startsWith("data:image/") || original.startsWith("data:image/svg")) continue;
    originais.set(img, original);
    const rw = img.offsetWidth || img.getBoundingClientRect().width;
    const rh = img.offsetHeight || img.getBoundingClientRect().height;
    if (!rw || !rh) continue;
    const chave = `${original.length}:${original.slice(-40)}|${Math.round(rw)}x${Math.round(rh)}|${fator}`;
    const pronta = reduzidas.get(chave);
    if (pronta) {
      if (img.src !== pronta) {
        img.src = pronta;
        await img.decode().catch(() => undefined);
      }
      continue;
    }
    try {
      const base = new Image();
      base.src = original;
      await base.decode();
      // Escala para a foto cobrir a área onde aparece (object-fit: cover), nunca ampliando.
      const s = Math.min(1, Math.max(rw / base.naturalWidth, rh / base.naturalHeight) * fator);
      if (s >= 0.999) {
        reduzidas.set(chave, original);
        if (img.src !== original) img.src = original;
        continue;
      }
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(base.naturalWidth * s));
      c.height = Math.max(1, Math.round(base.naturalHeight * s));
      const ctx = c.getContext("2d");
      if (!ctx) continue;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(base, 0, 0, c.width, c.height);
      const nova = c.toDataURL("image/jpeg", 0.75);
      reduzidas.set(chave, nova);
      img.src = nova;
      await img.decode().catch(() => undefined);
      c.width = 0;
      c.height = 0;
    } catch {
      // mantém a foto como está
    }
  }
  await quadro();
}

// ---------------------------------------------------------------- Verificação do resultado

type Rgba = [number, number, number, number];

function amostrar(canvas: HTMLCanvasElement, x: number, y: number): Rgba | null {
  try {
    const d = canvas.getContext("2d")!.getImageData(Math.max(0, Math.min(canvas.width - 1, Math.round(x))), Math.max(0, Math.min(canvas.height - 1, Math.round(y))), 1, 1).data;
    return [d[0], d[1], d[2], d[3]];
  } catch {
    return null; // canvas protegido: não dá para verificar
  }
}

const perto = (a: Rgba, b: Rgba, tol: number) => Math.abs(a[0] - b[0]) <= tol && Math.abs(a[1] - b[1]) <= tol && Math.abs(a[2] - b[2]) <= tol && Math.abs(a[3] - b[3]) <= tol;

/** A maioria dos pontos tem praticamente a mesma cor (imagem em branco ou moldura sem foto). */
function uniforme(pts: Rgba[], tol: number) {
  if (pts.length < 4) return false;
  const mediana = (i: number) => [...pts].map((p) => p[i]).sort((a, b) => a - b)[Math.floor(pts.length / 2)];
  const ref: Rgba = [mediana(0), mediana(1), mediana(2), mediana(3)];
  return pts.filter((p) => perto(p, ref, tol)).length / pts.length >= 0.8;
}

/**
 * A área é "plana": só 1 ou 2 cores diferentes (fundo liso, ou fundo com listras). Foto de verdade
 * tem muitas cores. Não dá para usar só "uma cor": fundos com listras alternam duas.
 */
function plana(pts: Rgba[]) {
  const baldes = new Set(pts.map((p) => `${p[0] >> 4}.${p[1] >> 4}.${p[2] >> 4}.${p[3] >> 6}`));
  return baldes.size <= 2;
}

/** A imagem inteira saiu vazia? */
function emBranco(canvas: HTMLCanvasElement) {
  const pts: Rgba[] = [];
  for (let i = 1; i <= 12; i++) for (let j = 1; j <= 20; j++) {
    const p = amostrar(canvas, (canvas.width * i) / 13, (canvas.height * j) / 21);
    if (!p) return false;
    pts.push(p);
  }
  return pts.every((p) => p[3] === 0) || uniforme(pts, 3);
}

/** Alguma área de foto saiu lisa, sem a foto? Usa a posição real de cada foto no modelo. */
function fotosAusentes(canvas: HTMLCanvasElement, alvo: HTMLElement) {
  const ar = alvo.getBoundingClientRect();
  const k = canvas.width / ar.width;
  for (const el of alvo.querySelectorAll<HTMLElement>("[data-foto]")) {
    const r = el.getBoundingClientRect();
    if (r.width < 24 || r.height < 24) continue;
    const pts: Rgba[] = [];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
      const x = (r.left - ar.left + r.width * (0.15 + 0.14 * i)) * k;
      const y = (r.top - ar.top + r.height * (0.15 + 0.14 * j)) * k;
      const p = amostrar(canvas, x, y);
      if (!p) return false;
      pts.push(p);
    }
    if (plana(pts)) return true;
  }
  return false;
}

// ---------------------------------------------------------------- Captura

/** Gera o PNG do modelo. `escala` 1 = tamanho cheio (1080 de largura); menor serve para miniaturas. */
export function gerarPng(elemento: React.ReactElement, formato: Formato, escala = 1, modelo = "geral", prioridade = 0): Promise<Blob> {
  return agendar(prioridade, async () => {
    const { w, h } = TAMANHO[formato];
    const palco = document.createElement("div");
    palco.setAttribute("aria-hidden", "true");
    palco.style.cssText = `position:fixed;left:-99999px;top:0;width:${w}px;height:${h}px;pointer-events:none;`;
    document.body.appendChild(palco);
    const raiz = createRoot(palco);
    try {
      flushSync(() => raiz.render(elemento));
      await prontas(palco);
      const alvo = palco.firstElementChild as HTMLElement;
      let css = fontes.get(modelo);
      if (!css) {
        css = getFontEmbedCSS(alvo, { cacheBust: false }).catch(() => "");
        fontes.set(modelo, css);
      }
      const opcoes = { width: w, height: h, cacheBust: false, fontEmbedCSS: await css };

      // Tentativas. As fotos só precisam da resolução com que aparecem no tamanho gerado (miniaturas,
      // bem menos). O WebKit (iPhone) só desenha uma imagem na captura depois de uma captura anterior
      // com ela NO MESMO TAMANHO: enquanto "frio", cada captura sai diferente. Por isso, no WebKit, a
      // captura é repetida (sem trocar as fotos) até duas seguidas saírem iguais. Nos demais, a
      // conferência de "área lisa" basta. Se nada estabiliza, tenta com fotos menores.
      const webkit = ehWebKit();
      const base = Math.min(1.5, Math.max(0.3, escala * 2));
      const fatores = [base, base, base, base * 0.7, base * 0.7, base * 0.7, base * 0.45, base * 0.45, base * 0.45];
      let ultimo: Blob | null = null;
      let anterior = -1; // tamanho da captura anterior, com este mesmo tamanho de fotos
      for (let t = 0; t < fatores.length; t++) {
        if (t === 0 || fatores[t] !== fatores[t - 1]) {
          await reduzirFotos(alvo, fatores[t]);
          anterior = -1;
        }
        const canvas = await toCanvas(alvo, { ...opcoes, pixelRatio: escala });
        const ruim = emBranco(canvas) || fotosAusentes(canvas, alvo);
        const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
        canvas.width = 0; // libera a memória do canvas (o iOS é rígido com isso)
        canvas.height = 0;
        if (blob) ultimo = blob;
        if (blob && !ruim) {
          if (!webkit) return blob;
          const igual = anterior > 0 && Math.abs(blob.size - anterior) / anterior < 0.01;
          if (igual) return blob;
          anterior = blob.size;
        }
        await quadro();
      }
      if (!ultimo) throw new Error("sem imagem");
      return ultimo;
    } finally {
      raiz.unmount();
      palco.remove();
    }
  });
}
