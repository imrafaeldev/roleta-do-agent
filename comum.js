// Funções e dados usados pelo jogo e pelas duas roletas (3D e 2D).

export const CAMINHOS = {
  duelista: { d: "M13.5 2 4 13.5h6.5L9 22l11-12.5h-6.5z" },
  iniciador: {
    d: "M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm0 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6z",
    vazado: true,
  },
  controlador: { d: "M12 2 20.7 7v10L12 22l-8.7-5V7z" },
  sentinela: { d: "M12 2 4 5.2V11c0 5.1 3.4 9.6 8 11 4.6-1.4 8-5.9 8-11V5.2z" },
};

export function icone(classe) {
  const c = CAMINHOS[classe];
  const caminho = c ? '<path d="' + c.d + '"' + (c.vazado ? ' fill-rule="evenodd"' : "") + "/>" : "";
  return '<svg viewBox="0 0 24 24" aria-hidden="true">' + caminho + "</svg>";
}

export function aleatorio(max) {
  if (window.crypto && window.crypto.getRandomValues) {
    const buf = new Uint32Array(1);
    window.crypto.getRandomValues(buf);
    return Math.floor((buf[0] / 4294967296) * max);
  }
  return Math.floor(Math.random() * max);
}

export function sortear(lista) {
  return lista[aleatorio(lista.length)];
}

export function embaralhar(lista) {
  const copia = lista.slice();
  for (let i = copia.length - 1; i > 0; i--) {
    const j = aleatorio(i + 1);
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

export function normalizarNome(nome) {
  return String(nome || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function escapar(texto) {
  const div = document.createElement("div");
  div.textContent = texto;
  return div.innerHTML;
}

const preferencia = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
let escolhaDeMovimento = null; // true ou false quando o jogador escolhe; null segue o sistema

export function definirAnimacoes(ligadas) {
  escolhaDeMovimento = ligadas;
  document.documentElement.classList.toggle("calmo", reduzirMovimento());
}

export function reduzirMovimento() {
  if (escolhaDeMovimento !== null) return !escolhaDeMovimento;
  return !!(preferencia && preferencia.matches);
}

export function corDaClasse(classe) {
  return getComputedStyle(document.documentElement).getPropertyValue("--" + classe).trim() || "#ff4655";
}

// curva do giro: ganha velocidade no começo e vai freando bem devagar no fim
export function freio(t) {
  const arranque = Math.min(1, t / 0.12);
  return (1 - Math.pow(1 - t, 3)) * arranque * arranque * (3 - 2 * arranque);
}

export function suave(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function adicionarImagem(container, url, classeImagem, fallback) {
  if (!url) return;
  const img = document.createElement("img");
  img.className = classeImagem;
  img.src = url;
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
