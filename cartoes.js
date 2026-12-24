// Desenha os cartões do tambor em canvas e entrega cada um como textura.
// O cartão nasce só com nome e classe; o retrato entra quando termina de baixar.

import * as THREE from "three";
import { CAMINHOS, corDaClasse } from "./comum.js";

const L = 1024;
const A = 400;
const FONTE = '"Barlow Condensed", "Arial Narrow", sans-serif';
const DOWNLOADS_AO_MESMO_TEMPO = 4;

export async function baixarImagem(url, larguraMaxima) {
  // endereço próprio no cache: a versão antiga do site guardava estas imagens sem a
  // permissão de CORS, e o navegador recusaria essa cópia aqui
  const resposta = await fetch(url + "?uso=3d");
  if (!resposta.ok) throw new Error("status " + resposta.status);
  const blob = await resposta.blob();
  // decodifica fora da thread principal, para não travar o giro
  const inteira = await createImageBitmap(blob);
  if (!larguraMaxima || inteira.width <= larguraMaxima) return inteira;
  const altura = Math.round((inteira.height * larguraMaxima) / inteira.width);
  const menor = await createImageBitmap(inteira, {
    resizeWidth: larguraMaxima, resizeHeight: altura, resizeQuality: "high",
  });
  inteira.close();
  return menor;
}

// Acha o topo da cabeça na faixa central, em fração da altura da imagem.
export function topoDaFigura(bitmap) {
  const w = 100;
  const h = Math.round((w * bitmap.height) / bitmap.width);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;
  for (let y = 0; y < h; y++) {
    let cheios = 0;
    for (let x = 43; x < 60; x++) if (px[(y * w + x) * 4 + 3] > 128) cheios++;
    if (cheios >= 4) return y / h;
  }
  return 0.1;
}

export function criarCartoes({ escala = 1, anisotropia = 1, nomeDaClasse }) {
  const cache = new Map();
  const paraDesenhar = [];
  const paraBaixar = [];
  let baixando = 0;

  function contorno(ctx, folga) {
    const corte = 38;
    const x0 = folga, y0 = folga, x1 = L - folga, y1 = A - folga;
    ctx.beginPath();
    ctx.moveTo(x0 + corte, y0);
    ctx.lineTo(x1, y0);
    ctx.lineTo(x1, y1 - corte);
    ctx.lineTo(x1 - corte, y1);
    ctx.lineTo(x0, y1);
    ctx.lineTo(x0, y0 + corte);
    ctx.closePath();
  }

  function desenhar(item) {
    const { agent, ctx, retrato, letreiro } = item;
    const cor = corDaClasse(agent.classe);
    const paleta = agent.cores || [];
    const corAgent = paleta[0] ? "#" + paleta[0].slice(0, 6) : "#22303d";

    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    ctx.fillStyle = "#070c12";
    ctx.fillRect(0, 0, L, A);

    ctx.save();
    contorno(ctx, 7);
    ctx.clip();

    const base = ctx.createLinearGradient(0, 0, L, A);
    base.addColorStop(0, "#111c27");
    base.addColorStop(1, corAgent);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, L, A);

    // faixa diagonal na cor da classe, atrás do retrato
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(590, 0);
    ctx.lineTo(L, 0);
    ctx.lineTo(L, A);
    ctx.lineTo(450, A);
    ctx.closePath();
    ctx.clip();
    const faixa = ctx.createLinearGradient(480, 0, L, A);
    faixa.addColorStop(0, cor);
    faixa.addColorStop(1, corAgent);
    ctx.fillStyle = faixa;
    ctx.fillRect(0, 0, L, A);
    if (letreiro) {
      ctx.globalAlpha = 0.2;
      const larg = 620;
      const alt = (larg * letreiro.height) / letreiro.width;
      ctx.drawImage(letreiro, 450, A / 2 - alt / 2, larg, alt);
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // risco claro na borda da faixa
    ctx.strokeStyle = "rgba(236,232,225,0.85)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(576, 0);
    ctx.lineTo(436, A);
    ctx.stroke();

    if (retrato) {
      // da cabeça até a cintura, ocupando o lado direito
      const alturaFonte = retrato.height * 0.44;
      const larguraFonte = alturaFonte * 1.55;
      const y = Math.max(0, item.topo - 0.035) * retrato.height;
      const larg = A * 1.55;
      ctx.shadowColor = "rgba(0,0,0,0.5)";
      ctx.shadowBlur = 26;
      ctx.shadowOffsetX = -10;
      ctx.drawImage(
        retrato, retrato.width * 0.515 - larguraFonte / 2, y, larguraFonte, alturaFonte,
        L - larg + 55, 0, larg, A
      );
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
    } else {
      ctx.save();
      ctx.translate(650, 70);
      ctx.scale(11, 11);
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      const c = CAMINHOS[agent.classe];
      if (c) ctx.fill(new Path2D(c.d), c.vazado ? "evenodd" : "nonzero");
      ctx.restore();
    }

    // sombra para o nome continuar legível sobre braços e armas
    const sombra = ctx.createLinearGradient(0, 0, 640, 0);
    sombra.addColorStop(0, "rgba(9,15,22,0.92)");
    sombra.addColorStop(0.62, "rgba(9,15,22,0.6)");
    sombra.addColorStop(1, "rgba(9,15,22,0)");
    ctx.fillStyle = sombra;
    ctx.fillRect(0, 0, 640, A);

    // classe
    ctx.save();
    ctx.translate(54, 88);
    ctx.scale(1.75, 1.75);
    ctx.fillStyle = cor;
    const icone = CAMINHOS[agent.classe];
    if (icone) ctx.fill(new Path2D(icone.d), icone.vazado ? "evenodd" : "nonzero");
    ctx.restore();
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = cor;
    ctx.font = "700 38px " + FONTE;
    if ("letterSpacing" in ctx) ctx.letterSpacing = "5px";
    ctx.fillText(nomeDaClasse(agent.classe).toUpperCase(), 108, 122);
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";

    // nome, no maior tamanho que couber
    const nome = agent.nome.toUpperCase();
    let corpo = 178;
    do {
      ctx.font = "italic 800 " + corpo + "px " + FONTE;
      corpo -= 4;
    } while (ctx.measureText(nome).width > 500 && corpo > 60);
    ctx.fillStyle = "#f4f1ea";
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 18;
    ctx.fillText(nome, 48, 278);
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;

    ctx.fillStyle = cor;
    ctx.fillRect(54, 312, 92, 7);
    ctx.fillStyle = "rgba(236,232,225,0.3)";
    ctx.fillRect(156, 315, 220, 2);
    ctx.restore();

    contorno(ctx, 7);
    ctx.strokeStyle = cor;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.globalAlpha = 1;

    item.textura.needsUpdate = true;
  }

  function obter(agent) {
    let item = cache.get(agent.nome);
    if (item) return item;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(L * escala);
    canvas.height = Math.round(A * escala);
    const textura = new THREE.CanvasTexture(canvas);
    textura.colorSpace = THREE.SRGBColorSpace;
    textura.anisotropy = anisotropia;
    item = { agent, canvas, ctx: canvas.getContext("2d"), textura, retrato: null, letreiro: null, topo: 0.1, pedido: false };
    cache.set(agent.nome, item);
    desenhar(item);
    return item;
  }

  async function baixar(item) {
    const { agent } = item;
    const larguraRetrato = escala < 1 ? 900 : 1400;
    try {
      const [retrato, letreiro] = await Promise.all([
        baixarImagem(agent.imagem, larguraRetrato),
        agent.fundo ? baixarImagem(agent.fundo, 512).catch(() => null) : null,
      ]);
      item.retrato = retrato;
      item.letreiro = letreiro;
      item.topo = topoDaFigura(retrato);
      paraDesenhar.push(item);
    } catch (erro) {
      item.pedido = false; // tenta de novo no próximo pedido
      console.warn("Retrato indisponível para o cartão de " + agent.nome + ":", erro);
    }
  }

  function andarFila() {
    while (baixando < DOWNLOADS_AO_MESMO_TEMPO && paraBaixar.length) {
      baixando++;
      baixar(paraBaixar.shift()).finally(() => {
        baixando--;
        andarFila();
      });
    }
  }

  return {
    obter,
    // baixa os retratos que faltam; o pedido mais recente passa na frente da fila
    pedirArtes(agents) {
      const primeiros = new Set();
      agents.forEach((agent) => {
        const item = obter(agent);
        if (!agent.imagem || (item.pedido && !paraBaixar.includes(item))) return;
        item.pedido = true;
        primeiros.add(item);
      });
      const resto = paraBaixar.filter((item) => !primeiros.has(item));
      paraBaixar.splice(0, paraBaixar.length, ...primeiros, ...resto);
      andarFila();
    },
    // chamada a cada quadro: desenha no máximo um cartão, para não engasgar
    atualizar() {
      const item = paraDesenhar.shift();
      if (!item) return;
      desenhar(item);
      // já estão no canvas: libera a memória das imagens
      item.retrato.close();
      if (item.letreiro) item.letreiro.close();
      item.retrato = null;
      item.letreiro = null;
    },
  };
}
