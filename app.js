import {
  adicionarImagem, aleatorio, corDaClasse, definirAnimacoes, escapar, icone, normalizarNome, reduzirMovimento,
  sortear,
} from "./comum.js";
import { criarRoleta2D } from "./roleta2d.js";

const AGENTS = window.AGENTS || [];
const CLASSES = window.CLASSES || {};
const EF = window.EFEITOS;
const CHAVE_STORAGE = "roleta-do-agent:v1";
const TAMANHO_HISTORICO = 10;
const CARTOES_NA_GIRADA = 52;
const POSICAO_VENCEDOR = 44;
const DURACAO_MINIMA = 10400; // ms; o giro todo leva de 11 a 12 segundos
const DURACAO_CALMA = 700;
const URL_API_AGENTS = "https://valorant-api.com/v1/agents?isPlayableCharacter=true";

const el = {
  filtros: document.getElementById("filtros"),
  todas: document.getElementById("btn-todas"),
  evitar: document.getElementById("evitar-repeticao"),
  animacoes: document.getElementById("animacoes"),
  contagem: document.getElementById("contagem"),
  janela: document.getElementById("janela"),
  faixa: document.getElementById("faixa"),
  girar: document.getElementById("btn-girar"),
  girarTexto: document.getElementById("btn-girar-texto"),
  resultado: document.getElementById("resultado"),
  resultadoCartao: document.getElementById("resultado-cartao"),
  anuncio: document.getElementById("anuncio"),
  historico: document.getElementById("historico"),
  historicoVazio: document.getElementById("historico-vazio"),
  limpar: document.getElementById("btn-limpar"),
  som: document.getElementById("btn-som"),
};

const estado = carregar();
let roleta = null; // roleta 3D ou 2D, com a mesma interface
let girando = false;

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
        .map((item) => [normalizarNome(item.displayName), item])
    );

    let carregados = 0;
    AGENTS.forEach((agent) => {
      const item = porNome.get(normalizarNome(agent.nome));
      if (!item) return;
      agent.imagem = item.fullPortraitV2 || item.fullPortrait || null;
      agent.miniatura = item.displayIcon || agent.imagem;
      agent.fundo = item.background || null;
      agent.cores = item.backgroundGradientColors || null;
      if (agent.imagem) carregados++;
    });
    if (carregados < AGENTS.length) {
      console.warn("Alguns agents não possuem retrato disponível na API.");
    }
  } catch (erro) {
    console.warn("Não foi possível carregar os retratos dos agents:", erro);
  }
}

// ---------- estado salvo ----------

function carregar() {
  const padrao = {
    classes: Object.keys(CLASSES),
    evitarRepeticao: true,
    som: true,
    animacoes: null, // null segue a preferência do sistema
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
      som: salvo.som !== false,
      animacoes: typeof salvo.animacoes === "boolean" ? salvo.animacoes : null,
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

// Cartões que passam durante o giro. O vencedor já foi sorteado antes; os outros
// são só enfeite, sem dois iguais seguidos quando dá para evitar.
function montarFita(pool, vencedor) {
  const lista = [];
  for (let i = 0; i < CARTOES_NA_GIRADA; i++) {
    if (i === POSICAO_VENCEDOR) {
      lista.push(vencedor);
      continue;
    }
    const vizinhos = [lista[i - 1], i === POSICAO_VENCEDOR - 1 ? vencedor : null];
    const opcoes = pool.filter((a) => !vizinhos.includes(a));
    lista.push(sortear(opcoes.length ? opcoes : pool));
  }
  return lista;
}

// ---------- interface ----------

function nomeDaClasse(classe) {
  return CLASSES[classe] ? CLASSES[classe].nome : classe;
}

function montarFiltros() {
  Object.keys(CLASSES).forEach((chave) => {
    const total = AGENTS.filter((a) => a.classe === chave).length;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip " + chave;
    btn.dataset.classe = chave;
    btn.innerHTML = icone(chave) + "<span>" + CLASSES[chave].plural + '</span><span class="total">' + total + "</span>";
    btn.addEventListener("click", () => alternarClasse(chave));
    el.filtros.appendChild(btn);
  });

  el.todas.addEventListener("click", () => {
    if (girando) return;
    EF.som.clique();
    const todasMarcadas = estado.classes.length === Object.keys(CLASSES).length;
    estado.classes = todasMarcadas ? [] : Object.keys(CLASSES);
    atualizarFiltros();
  });
}

function alternarClasse(chave) {
  if (girando) return;
  EF.som.clique();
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
  el.girar.disabled = !roleta || pool.length === 0 || girando;

  salvar();
  if (roleta && !girando && reconstruir) {
    esconderResultado();
    roleta.montar(pool);
  }
}

function esconderResultado() {
  el.resultado.hidden = true;
  document.body.classList.remove("revelado");
  if (!girando) el.girarTexto.textContent = "Girar a roleta";
}

function girar() {
  if (girando || !roleta) return;
  const pool = agentsNaRoleta();
  if (pool.length === 0) return;

  girando = true;
  esconderResultado();
  el.girar.disabled = true;
  el.girarTexto.textContent = "Girando...";
  document.body.classList.add("girando");
  el.anuncio.textContent = "";

  const vencedor = escolherVencedor(pool);
  const calmo = reduzirMovimento();
  let ultimoTique = 0;

  EF.som.preparar();
  if (!calmo) EF.som.inicio();

  roleta.girar({
    lista: montarFita(pool, vencedor),
    indiceVencedor: POSICAO_VENCEDOR,
    duracao: calmo ? DURACAO_CALMA : DURACAO_MINIMA + aleatorio(900),
    aoPassar(agent, velocidade) {
      document.documentElement.style.setProperty("--cor-atual", corDaClasse(agent.classe));
      // limita os cliques para não virar um zumbido quando está rápido
      const agora = performance.now();
      if (calmo || agora - ultimoTique < 45) return;
      EF.som.tique(velocidade);
      ultimoTique = agora;
    },
    aoTerminar() {
      roleta.mostrar(vencedor, { aoRevelar: () => finalizar(vencedor) });
    },
  });
}

function finalizar(vencedor) {
  estado.historico = [vencedor.nome].concat(estado.historico).slice(0, TAMANHO_HISTORICO);
  salvar();
  mostrarHistorico(true);
  renderizarResultado(vencedor);
  EF.som.revelar();

  girando = false;
  document.body.classList.remove("girando");
  document.body.classList.add("revelado");
  el.girarTexto.textContent = "Girar de novo";
  atualizarFiltros(false);
}

function renderizarResultado(agent) {
  document.documentElement.style.setProperty("--cor-atual", corDaClasse(agent.classe));
  const letras = Array.from(agent.nome)
    .map((l, i) => '<span class="letra" style="--i:' + i + '">' + escapar(l) + "</span>")
    .join("");
  el.resultadoCartao.className = "resultado-cartao " + agent.classe;
  el.resultadoCartao.innerHTML =
    '<div class="nome">' + letras + "</div>" +
    '<div class="classe">' + icone(agent.classe) + "<span>" + escapar(nomeDaClasse(agent.classe)) + "</span></div>";
  if (roleta.modo === "2d") adicionarImagem(el.resultadoCartao, agent.imagem, "retrato-resultado");
  el.resultado.hidden = false;
  el.anuncio.textContent = "Seu agent é " + agent.nome + ", " + nomeDaClasse(agent.classe) + ".";
}

function mostrarHistorico(novo) {
  el.historico.innerHTML = "";
  estado.historico.forEach((nome, i) => {
    const agent = AGENTS.find((a) => a.nome === nome);
    const li = document.createElement("li");
    li.className = agent ? agent.classe : "";
    li.title = nome;

    const texto = document.createElement("span");
    texto.className = "nome";
    texto.textContent = nome;
    li.appendChild(texto);
    if (agent) adicionarImagem(li, agent.miniatura, "retrato-historico");
    if (novo && i === 0) li.classList.add("novo");
    el.historico.appendChild(li);
  });
  el.historicoVazio.hidden = estado.historico.length > 0;
  el.limpar.hidden = estado.historico.length === 0;
}

// ---------- eventos ----------

el.girar.addEventListener("click", girar);

function atualizarSom() {
  EF.som.ligado = estado.som;
  el.som.setAttribute("aria-pressed", String(estado.som));
  el.som.setAttribute("aria-label", estado.som ? "Desligar o som" : "Ligar o som");
}

el.som.addEventListener("click", () => {
  estado.som = !estado.som;
  salvar();
  atualizarSom();
  if (estado.som) EF.som.clique();
});

el.evitar.addEventListener("change", () => {
  estado.evitarRepeticao = el.evitar.checked;
  salvar();
});

el.animacoes.addEventListener("change", () => {
  estado.animacoes = el.animacoes.checked;
  definirAnimacoes(estado.animacoes);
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

// ---------- início ----------

// Tenta o palco 3D; sem WebGL (ou com ?modo=2d no endereço), usa a faixa 2D.
async function escolherRoleta() {
  if (new URLSearchParams(location.search).get("modo") !== "2d") {
    try {
      const { criarPalco3D } = await import("./cena.js");
      return await criarPalco3D({ nomeDaClasse });
    } catch (erro) {
      console.warn("Versão 3D indisponível, usando a roleta 2D:", erro);
      document.querySelectorAll(".palco").forEach((c) => c.remove());
    }
  }
  return criarRoleta2D({ janela: el.janela, faixa: el.faixa, efeitos: EF });
}

definirAnimacoes(estado.animacoes);
el.animacoes.checked = !reduzirMovimento();
el.evitar.checked = estado.evitarRepeticao;
atualizarSom();
montarFiltros();
atualizarFiltros();
mostrarHistorico();

const retratos = carregarRetratos();
roleta = await escolherRoleta();
document.body.classList.add("modo-" + roleta.modo);
atualizarFiltros();
window.ROLETA = roleta;

await retratos;
if (!girando) mostrarHistorico();
roleta.atualizarArtes();
