// Roleta em faixa horizontal, usada quando o navegador não consegue rodar a versão 3D.
// Tem a mesma interface de cena.js: montar, girar, mostrar e atualizarArtes.

import {
  adicionarImagem, aleatorio, corDaClasse, embaralhar, escapar, freio, icone, reduzirMovimento,
} from "./comum.js";

export function criarRoleta2D({ janela, faixa, efeitos }) {
  janela.hidden = false;
  let poolAtual = [];
  let girando = false;
  let cartaoVencedor = null;

  function sigla(nome) {
    return nome.replace(/[^A-Za-zÀ-ÿ]/g, "").slice(0, 2).toUpperCase();
  }

  function criarCartao(agent) {
    const div = document.createElement("div");
    div.className = "cartao " + agent.classe;
    div.innerHTML =
      icone(agent.classe) +
      '<span class="sigla">' + escapar(sigla(agent.nome)) + "</span>" +
      '<span class="nome">' + escapar(agent.nome) + "</span>";
    adicionarImagem(div, agent.imagem, "retrato", div.querySelector(".sigla"));
    return div;
  }

  function medidas() {
    const estilo = getComputedStyle(document.documentElement);
    const largura = parseFloat(estilo.getPropertyValue("--cartao")) || 132;
    const vao = parseFloat(estilo.getPropertyValue("--vao")) || 12;
    return { largura, vao, passo: largura + vao };
  }

  // posição (em px) da faixa para que o cartão "indice" fique sob o marcador
  function xPara(indice, deslocamento) {
    const { largura, passo } = medidas();
    return janela.clientWidth / 2 - (indice * passo + largura / 2) - (deslocamento || 0);
  }

  function moverFaixa(x, desfoque) {
    faixa.style.transform = "translate3d(" + x + "px, 0, 0)";
    faixa.style.filter = desfoque > 0.3 ? "blur(" + desfoque.toFixed(1) + "px)" : "";
  }

  function montar(pool) {
    poolAtual = pool;
    if (girando) return;
    faixa.innerHTML = "";
    cartaoVencedor = null;
    if (pool.length === 0) return;
    const quantidade = Math.max(15, pool.length);
    const lista = [];
    while (lista.length < quantidade) lista.push(...embaralhar(pool));
    lista.slice(0, quantidade).forEach((a, i) => {
      const c = criarCartao(a);
      c.classList.add("entrar");
      c.style.setProperty("--i", String(Math.abs(i - Math.floor(quantidade / 2))));
      faixa.appendChild(c);
    });
    moverFaixa(xPara(Math.floor(quantidade / 2), 0), 0);
  }

  function girar({ lista, indiceVencedor, duracao, aoPassar, aoTerminar }) {
    girando = true;
    janela.classList.remove("impacto");
    janela.classList.add("girando");

    faixa.innerHTML = "";
    const cartoes = lista.map((a) => {
      const c = criarCartao(a);
      faixa.appendChild(c);
      return c;
    });

    const calmo = reduzirMovimento();
    const { largura, passo } = medidas();
    const centro = janela.clientWidth / 2;
    const folga = largura / 2 - 12;
    const deslocamento = (aleatorio(1000) / 1000) * 2 * folga - folga;
    const x0 = xPara(3, 0);
    const xFinal = xPara(indiceVencedor, deslocamento);
    // passa um pouco do ponto e volta, para dar aquele "quase"
    const passou = calmo ? 0 : 14 + aleatorio(16);
    const volta = calmo ? 0 : 650;

    let inicio = null;
    let xAnterior = x0;
    let ultimoIndice = -1;

    function quadro(agora) {
      if (inicio === null) inicio = agora;
      const t = agora - inicio;
      let x;
      if (t < duracao) {
        x = x0 + (xFinal - passou - x0) * freio(t / duracao);
      } else if (t < duracao + volta) {
        const k = (t - duracao) / volta;
        x = xFinal - passou + passou * k * k * (3 - 2 * k);
      } else {
        x = xFinal;
      }

      const velocidade = Math.abs(x - xAnterior);
      xAnterior = x;
      moverFaixa(x, calmo ? 0 : Math.min(4, velocidade * 0.12));

      const i = Math.floor((centro - x + 6) / passo);
      if (i !== ultimoIndice && i >= 0 && i < cartoes.length) {
        if (cartoes[ultimoIndice]) cartoes[ultimoIndice].classList.remove("no-marcador");
        cartoes[i].classList.add("no-marcador");
        janela.style.setProperty("--cor-marcador", corDaClasse(lista[i].classe));
        ultimoIndice = i;
        aoPassar(lista[i], Math.min(1, velocidade / 28));
      }

      if (t < duracao + volta) {
        requestAnimationFrame(quadro);
        return;
      }
      girando = false;
      janela.classList.remove("girando");
      cartoes.forEach((c) => c.classList.remove("no-marcador"));
      cartaoVencedor = cartoes[indiceVencedor];
      cartaoVencedor.classList.add("vencedor");
      aoTerminar();
    }

    requestAnimationFrame(quadro);
  }

  function centroDe(elemento) {
    const r = elemento.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  function mostrar(agent, { aoRevelar }) {
    aoRevelar();
    if (reduzirMovimento() || !cartaoVencedor) return;
    void janela.offsetWidth;
    janela.classList.add("impacto");
    const cor = corDaClasse(agent.classe);
    const p = centroDe(cartaoVencedor);
    efeitos.explodir(p.x, p.y, [cor, "#ffffff", cor, "#ff4655"], 90);
  }

  let espera;
  window.addEventListener("resize", () => {
    clearTimeout(espera);
    espera = setTimeout(() => montar(poolAtual), 150);
  });

  return {
    modo: "2d",
    montar,
    girar,
    mostrar,
    atualizarArtes: () => montar(poolAtual),
  };
}
