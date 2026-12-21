(function () {
  "use strict";

  const AGENTS = window.AGENTS || [];
  const CLASSES = window.CLASSES || {};
  const CHAVE_STORAGE = "roleta-do-agent:v1";
  const TAMANHO_HISTORICO = 10;
  const CARTOES_NA_GIRADA = 64;
  const POSICAO_VENCEDOR = 56;
  const URL_API_AGENTS = "https://valorant-api.com/v1/agents?isPlayableCharacter=true";

  const ICONES = {
    duelista: '<path d="M13.5 2 4 13.5h6.5L9 22l11-12.5h-6.5z"/>',
    iniciador: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm0 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6z"/>',
    controlador: '<path d="M12 2 20.7 7v10L12 22l-8.7-5V7z"/>',
    sentinela: '<path d="M12 2 4 5.2V11c0 5.1 3.4 9.6 8 11 4.6-1.4 8-5.9 8-11V5.2z"/>',
  };

  const el = {
    filtros: document.getElementById("filtros"),
    todas: document.getElementById("btn-todas"),
    evitar: document.getElementById("evitar-repeticao"),
    contagem: document.getElementById("contagem"),
    janela: document.getElementById("janela"),
    faixa: document.getElementById("faixa"),
    girar: document.getElementById("btn-girar"),
    resultado: document.getElementById("resultado"),
    resultadoCartao: document.getElementById("resultado-cartao"),
    historico: document.getElementById("historico"),
    historicoVazio: document.getElementById("historico-vazio"),
    limpar: document.getElementById("btn-limpar"),
  };

  const estado = carregar();
  let girando = false;
  let ultimoResultado = null;

  // ---------- utilidades ----------

  function aleatorio(max) {
    if (window.crypto && window.crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      window.crypto.getRandomValues(buf);
      return Math.floor((buf[0] / 4294967296) * max);
    }
    return Math.floor(Math.random() * max);
  }

  function sortear(lista) {
    return lista[aleatorio(lista.length)];
  }

  function embaralhar(lista) {
    const copia = lista.slice();
    for (let i = copia.length - 1; i > 0; i--) {
      const j = aleatorio(i + 1);
      [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia;
  }

  function sigla(nome) {
    return nome.replace(/[^A-Za-zÀ-ÿ]/g, "").slice(0, 2).toUpperCase();
  }

  function normalizarNome(nome) {
    return String(nome || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  }

  function icone(classe) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONES[classe] || "") + "</svg>";
  }

  function escapar(texto) {
    const div = document.createElement("div");
    div.textContent = texto;
    return div.innerHTML;
  }

  function reduzirMovimento() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function adicionarRetrato(container, agent, classeImagem, fallback) {
    if (!agent || !agent.imagem) return;

    const img = document.createElement("img");
    img.className = classeImagem;
    img.src = agent.imagem;
    img.alt = "";
    img.setAttribute("aria-hidden", "true");
    img.decoding = "async";
    img.addEventListener("load", () => {
      if (fallback) fallback.hidden = true;
    }, { once: true });
    img.addEventListener("error", () => {
      img.remove();
      if (fallback) fallback.hidden = false;
    }, { once: true });

    container.prepend(img);
  }

  // ---------- retratos oficiais ----------

  async function carregarRetratos() {
    try {
      const resposta = await fetch(URL_API_AGENTS, { cache: "force-cache" });
      if (!resposta.ok) throw new Error("A API respondeu com status " + resposta.status);

      const payload = await resposta.json();
      if (!payload || !Array.isArray(payload.data)) {
        throw new Error("A resposta da API não contém a lista de agents.");
      }

      const porNome = new Map(
        payload.data
          .filter((item) => item && item.isPlayableCharacter)
          .map((item) => [
            normalizarNome(item.displayName),
            item.fullPortraitV2 || item.fullPortrait || item.displayIcon || null,
          ])
      );

      let carregados = 0;
      AGENTS.forEach((agent) => {
        const imagem = porNome.get(normalizarNome(agent.nome));
        if (imagem) {
          agent.imagem = imagem;
          carregados++;
        }
      });

      console.info("Retratos carregados:", carregados + "/" + AGENTS.length);

      if (carregados < AGENTS.length) {
        console.warn("Alguns agents não possuem retrato disponível na API.");
      }
    } catch (erro) {
      console.warn("Não foi possível carregar os retratos dos agents:", erro);
    }

    if (!girando) montarFaixaParada(agentsNaRoleta());
    if (ultimoResultado) renderizarResultado(ultimoResultado);
    mostrarHistorico();
  }

  // ---------- estado salvo ----------

  function carregar() {
    const padrao = {
      classes: Object.keys(CLASSES),
      evitarRepeticao: true,
      historico: [],
    };
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE_STORAGE));
      if (!salvo) return padrao;
      return {
        classes: Array.isArray(salvo.classes)
          ? salvo.classes.filter((c) => CLASSES[c])
          : padrao.classes,
        evitarRepeticao: salvo.evitarRepeticao !== false,
        historico: Array.isArray(salvo.historico)
          ? salvo.historico.filter((n) => AGENTS.some((a) => a.nome === n)).slice(0, TAMANHO_HISTORICO)
          : [],
      };
    } catch (e) {
      return padrao;
    }
  }

  function salvar() {
    try {
      localStorage.setItem(CHAVE_STORAGE, JSON.stringify(estado));
    } catch (e) {
      /* sem localStorage: segue sem salvar */
    }
  }

  // ---------- regras do sorteio ----------

  function agentsNaRoleta() {
    return AGENTS.filter((a) => estado.classes.includes(a.classe));
  }

  function escolherVencedor(pool) {
    const ultimo = estado.historico[0];
    let opcoes = pool;
    if (estado.evitarRepeticao && pool.length > 1) {
      opcoes = pool.filter((a) => a.nome !== ultimo);
    }
    return sortear(opcoes);
  }

  // ---------- interface ----------

  function montarFiltros() {
    Object.keys(CLASSES).forEach((chave) => {
      const total = AGENTS.filter((a) => a.classe === chave).length;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip " + chave;
      btn.dataset.classe = chave;
      btn.innerHTML = icone(chave) + "<span>" + CLASSES[chave].plural + " (" + total + ")</span>";
      btn.addEventListener("click", () => alternarClasse(chave));
      el.filtros.appendChild(btn);
    });

    el.todas.addEventListener("click", () => {
      if (girando) return;
      const todasMarcadas = estado.classes.length === Object.keys(CLASSES).length;
      estado.classes = todasMarcadas ? [] : Object.keys(CLASSES);
      atualizarFiltros();
    });
  }

  function alternarClasse(chave) {
    if (girando) return;
    if (estado.classes.includes(chave)) {
      estado.classes = estado.classes.filter((c) => c !== chave);
    } else {
      estado.classes = estado.classes.concat(chave);
    }
    atualizarFiltros();
  }

  function atualizarFiltros(reconstruir = true) {
    el.filtros.querySelectorAll("[data-classe]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(estado.classes.includes(btn.dataset.classe)));
    });
    el.todas.setAttribute(
      "aria-pressed",
      String(estado.classes.length === Object.keys(CLASSES).length)
    );

    const pool = agentsNaRoleta();
    if (pool.length === 0) {
      el.contagem.textContent = "Escolha ao menos uma classe para girar.";
    } else {
      el.contagem.textContent = pool.length + (pool.length === 1 ? " agent na roleta" : " agents na roleta");
    }
    el.girar.disabled = pool.length === 0 || girando;

    salvar();
    if (!girando && reconstruir) montarFaixaParada(pool);
  }

  function criarCartao(agent) {
    const div = document.createElement("div");
    div.className = "cartao " + agent.classe;
    div.innerHTML =
      icone(agent.classe) +
      '<span class="sigla">' + escapar(sigla(agent.nome)) + "</span>" +
      '<span class="nome">' + escapar(agent.nome) + "</span>";

    adicionarRetrato(div, agent, "retrato", div.querySelector(".sigla"));
    return div;
  }

  function medidas() {
    const estilo = getComputedStyle(document.documentElement);
    const largura = parseFloat(estilo.getPropertyValue("--cartao")) || 132;
    const vao = parseFloat(estilo.getPropertyValue("--vao")) || 12;
    return { largura, vao, passo: largura + vao };
  }

  function posicionar(indice, deslocamento, animar, duracao) {
    const { largura, passo } = medidas();
    const centro = el.janela.clientWidth / 2;
    const x = centro - (indice * passo + largura / 2) - deslocamento;
    el.faixa.style.transition = animar
      ? "transform " + duracao + "ms cubic-bezier(0.08, 0.6, 0.12, 1)"
      : "none";
    el.faixa.style.transform = "translateX(" + x + "px)";
  }

  // Faixa parada (antes de girar ou depois de mudar o filtro)
  function montarFaixaParada(pool) {
    el.faixa.innerHTML = "";
    if (pool.length === 0) return;
    const quantidade = Math.max(15, pool.length);
    const lista = [];
    while (lista.length < quantidade) lista.push(...embaralhar(pool));
    lista.slice(0, quantidade).forEach((a) => el.faixa.appendChild(criarCartao(a)));
    posicionar(Math.floor(quantidade / 2), 0, false);
  }

  function girar() {
    if (girando) return;
    const pool = agentsNaRoleta();
    if (pool.length === 0) return;

    girando = true;
    el.girar.disabled = true;
    el.girar.textContent = "Girando...";
    el.resultado.hidden = true;

    const vencedor = escolherVencedor(pool);

    // monta a faixa com cartões aleatórios e o vencedor numa posição fixa
    const lista = [];
    for (let i = 0; i < CARTOES_NA_GIRADA; i++) lista.push(sortear(pool));
    lista[POSICAO_VENCEDOR] = vencedor;

    el.faixa.innerHTML = "";
    const cartoes = lista.map((a) => {
      const c = criarCartao(a);
      el.faixa.appendChild(c);
      return c;
    });

    // começa mostrando o início da faixa
    posicionar(3, 0, false);
    void el.faixa.offsetWidth; // força o navegador a aplicar a posição inicial

    // para em um ponto aleatório dentro do cartão vencedor, para dar suspense
    const { largura } = medidas();
    const folga = largura / 2 - 10;
    const deslocamento = (aleatorio(1000) / 1000) * 2 * folga - folga;
    const duracao = reduzirMovimento() ? 600 : 5200 + aleatorio(800);

    posicionar(POSICAO_VENCEDOR, deslocamento, true, duracao);

    let terminou = false;
    const finalizar = () => {
      if (terminou) return;
      terminou = true;
      el.faixa.removeEventListener("transitionend", finalizar);
      cartoes[POSICAO_VENCEDOR].classList.add("vencedor");
      mostrarResultado(vencedor);
      girando = false;
      el.girar.textContent = "Girar de novo";
      atualizarFiltros(false);
    };
    el.faixa.addEventListener("transitionend", finalizar);
    setTimeout(finalizar, duracao + 300); // garantia caso o evento não dispare
  }

  function renderizarResultado(agent) {
    const classe = CLASSES[agent.classe];
    el.resultadoCartao.className = "resultado-cartao " + agent.classe;
    el.resultadoCartao.innerHTML =
      icone(agent.classe) +
      "<div>" +
      '<div class="nome">' + escapar(agent.nome) + "</div>" +
      '<div class="classe">' + escapar(classe ? classe.nome : agent.classe) + "</div>" +
      "</div>";

    adicionarRetrato(el.resultadoCartao, agent, "retrato-resultado");
    el.resultado.hidden = false;
  }

  function mostrarResultado(agent) {
    ultimoResultado = agent;
    renderizarResultado(agent);

    estado.historico = [agent.nome].concat(estado.historico).slice(0, TAMANHO_HISTORICO);
    salvar();
    mostrarHistorico();
  }

  function mostrarHistorico() {
    el.historico.innerHTML = "";
    estado.historico.forEach((nome) => {
      const agent = AGENTS.find((a) => a.nome === nome);
      const li = document.createElement("li");
      li.className = agent ? agent.classe : "";

      if (agent) adicionarRetrato(li, agent, "retrato-historico");

      const texto = document.createElement("span");
      texto.textContent = nome;
      li.appendChild(texto);
      el.historico.appendChild(li);
    });
    el.historicoVazio.hidden = estado.historico.length > 0;
  }

  // ---------- eventos ----------

  el.girar.addEventListener("click", girar);

  el.evitar.addEventListener("change", () => {
    estado.evitarRepeticao = el.evitar.checked;
    salvar();
  });

  el.limpar.addEventListener("click", () => {
    estado.historico = [];
    salvar();
    mostrarHistorico();
  });

  document.addEventListener("keydown", (e) => {
    if (e.code !== "Space" || e.repeat) return;
    const alvo = e.target;
    if (alvo && (alvo.tagName === "BUTTON" || alvo.tagName === "INPUT")) return;
    e.preventDefault();
    girar();
  });

  let redimensionar;
  window.addEventListener("resize", () => {
    clearTimeout(redimensionar);
    redimensionar = setTimeout(() => {
      if (!girando) montarFaixaParada(agentsNaRoleta());
    }, 150);
  });

  // ---------- início ----------

  el.evitar.checked = estado.evitarRepeticao;
  montarFiltros();
  atualizarFiltros();
  mostrarHistorico();
  carregarRetratos();
})();