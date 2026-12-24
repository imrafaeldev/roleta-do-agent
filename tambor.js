// O tambor de cassino: um cilindro deitado com 12 posições.
// As posições que passam por trás recebem o próximo cartão da fita, então
// qualquer quantidade de agents cabe no mesmo tambor.

import * as THREE from "three";
import { aleatorio, embaralhar, freio, suave } from "./comum.js";

export const POSICOES = 12;
export const RAIO = 3.4;
export const LARGURA = 4.3;
const PASSO = (Math.PI * 2) / POSICOES;
const MEIA_VOLTA = POSICOES / 2;
const LAMPADAS = 44;
const VOLTA_MS = 700; // tempo para voltar do "quase" até o centro

const VERTEX_CARTAO = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalMundo;
  void main() {
    vUv = uv;
    vNormalMundo = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT_CARTAO = /* glsl */ `
  uniform sampler2D map;
  uniform vec3 uCor;
  uniform float uBlur;
  uniform float uBrilho;
  uniform float uDestaque;
  varying vec2 vUv;
  varying vec3 vNormalMundo;
  void main() {
    // desfoque de movimento na vertical
    vec3 cor = vec3(0.0);
    for (int i = -4; i <= 4; i++) {
      float y = clamp(vUv.y + float(i) * 0.25 * uBlur, 0.004, 0.996);
      cor += texture2D(map, vec2(vUv.x, y)).rgb;
    }
    cor /= 9.0;

    vec3 n = normalize(vNormalMundo);
    float frente = clamp(n.z, 0.0, 1.0);
    float luz = mix(0.05, 1.0, pow(frente, 2.6));
    cor *= luz * (0.82 + uDestaque * 0.2);

    // reflexo de uma barra de luz de estúdio e contorno na cor da classe
    float barra = pow(max(0.0, 1.0 - abs(n.y - 0.36) * 9.0), 2.0);
    cor += vec3(0.75, 0.85, 1.0) * barra * 0.07;
    cor += uCor * pow(1.0 - frente, 2.0) * 0.16;

    gl_FragColor = vec4(cor * uBrilho, 1.0);
    #include <colorspace_fragment>
  }
`;

// pedaço curvo da superfície do cilindro, com a face virada para +z
function geometriaCurva(largura, angulo, raio) {
  const colunas = 1;
  const linhas = 14;
  const pos = [];
  const nor = [];
  const uv = [];
  const idx = [];
  for (let j = 0; j <= linhas; j++) {
    const v = j / linhas;
    const a = (v - 0.5) * angulo;
    for (let i = 0; i <= colunas; i++) {
      const u = i / colunas;
      pos.push((u - 0.5) * largura, Math.sin(a) * raio, Math.cos(a) * raio);
      nor.push(0, Math.sin(a), Math.cos(a));
      uv.push(u, v);
    }
  }
  for (let j = 0; j < linhas; j++) {
    const a = j * 2;
    idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export function criarTambor({ cartoes }) {
  const grupo = new THREE.Group(); // parte fixa
  const giro = new THREE.Group(); // parte que gira
  grupo.add(giro);

  const cor = new THREE.Color("#ff4655"); // cor atual, suavizada
  const corAlvo = new THREE.Color("#ff4655");
  const metal = new THREE.MeshStandardMaterial({ color: "#2a3642", metalness: 0.95, roughness: 0.3 });
  const metalEscuro = new THREE.MeshStandardMaterial({ color: "#0d141c", metalness: 0.8, roughness: 0.5 });
  const metalClaro = new THREE.MeshStandardMaterial({ color: "#9aa6b0", metalness: 1, roughness: 0.42 });
  const aceso = new THREE.MeshBasicMaterial({ color: "#ff4655" });

  // ---------- corpo que gira ----------

  const corpo = new THREE.Mesh(
    new THREE.CylinderGeometry(RAIO - 0.07, RAIO - 0.07, LARGURA + 0.3, 72, 1, true).rotateZ(Math.PI / 2),
    metalEscuro
  );
  giro.add(corpo);

  const m4 = new THREE.Matrix4();
  const barras = new THREE.InstancedMesh(new THREE.BoxGeometry(LARGURA + 0.3, 0.035, 0.09), metalClaro, POSICOES);
  for (let k = 0; k < POSICOES; k++) {
    const a = (k + 0.5) * PASSO;
    m4.makeRotationX(-a).setPosition(0, Math.sin(a) * RAIO, Math.cos(a) * RAIO);
    barras.setMatrixAt(k, m4);
  }
  giro.add(barras);

  // laterais: disco, aros e raios
  const disco = new THREE.CircleGeometry(RAIO - 0.06, 72).rotateY(Math.PI / 2);
  const raios = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, RAIO - 1.05, 0.16), metal, POSICOES * 2);
  [-1, 1].forEach((lado, s) => {
    const d = new THREE.Mesh(disco, metalEscuro);
    d.position.x = lado * (LARGURA / 2 + 0.15);
    if (lado < 0) d.rotation.y = Math.PI;
    giro.add(d);
    for (let k = 0; k < POSICOES; k++) {
      const a = k * PASSO;
      const r = 0.8 + (RAIO - 1.05) / 2;
      m4.makeRotationX(-a + Math.PI / 2).setPosition(lado * (LARGURA / 2 + 0.17), Math.sin(a) * r, Math.cos(a) * r);
      raios.setMatrixAt(s * POSICOES + k, m4);
    }
    [0.55, 2.1].forEach((r) => {
      const aro = new THREE.Mesh(new THREE.TorusGeometry(r, 0.06, 10, 60).rotateY(Math.PI / 2), r < 1 ? aceso : metalClaro);
      aro.position.x = lado * (LARGURA / 2 + 0.2);
      giro.add(aro);
    });
  });
  giro.add(raios);

  // ---------- estrutura fixa: aros com lâmpadas, pernas e marcador ----------

  const lampadas = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.062, 10, 8), new THREE.MeshBasicMaterial(), LAMPADAS * 2
  );
  const xAro = LARGURA / 2 + 0.38;
  [-1, 1].forEach((lado, s) => {
    const aro = new THREE.Mesh(new THREE.TorusGeometry(RAIO + 0.06, 0.15, 16, 120).rotateY(Math.PI / 2), metal);
    aro.position.x = lado * xAro;
    grupo.add(aro);
    const filete = new THREE.Mesh(new THREE.TorusGeometry(RAIO + 0.02, 0.022, 8, 120).rotateY(Math.PI / 2), aceso);
    filete.position.x = lado * (xAro + 0.17);
    grupo.add(filete);
    for (let k = 0; k < LAMPADAS; k++) {
      const a = (k / LAMPADAS) * Math.PI * 2;
      m4.makeTranslation(lado * xAro, Math.sin(a) * (RAIO + 0.21), Math.cos(a) * (RAIO + 0.21));
      lampadas.setMatrixAt(s * LAMPADAS + k, m4);
      lampadas.setColorAt(s * LAMPADAS + k, cor);
    }

    // perna em trapézio, até o piso
    const forma = new THREE.Shape();
    forma.moveTo(-0.5, 0.45);
    forma.lineTo(0.5, 0.45);
    forma.lineTo(1.9, -4.3);
    forma.lineTo(1.35, -4.3);
    forma.lineTo(0, -0.75);
    forma.lineTo(-1.35, -4.3);
    forma.lineTo(-1.9, -4.3);
    forma.closePath();
    const perna = new THREE.Mesh(
      new THREE.ExtrudeGeometry(forma, { depth: 0.16, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }).rotateY(Math.PI / 2),
      metal
    );
    perna.position.x = lado * (xAro + 0.35) - 0.08;
    grupo.add(perna);
    const eixo = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.5, 6).rotateZ(Math.PI / 2), metalClaro);
    eixo.position.x = lado * (xAro + 0.4);
    grupo.add(eixo);
  });
  lampadas.frustumCulled = false;
  grupo.add(lampadas);

  // setas laterais, que levam um tranco a cada cartão
  const setaForma = new THREE.Shape();
  setaForma.moveTo(0, 0);
  setaForma.lineTo(0.62, 0.36);
  setaForma.lineTo(0.48, 0);
  setaForma.lineTo(0.62, -0.36);
  setaForma.closePath();
  const setaGeo = new THREE.ExtrudeGeometry(setaForma, { depth: 0.1, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 });
  const setas = [-1, 1].map((lado) => {
    const seta = new THREE.Mesh(setaGeo, aceso);
    seta.position.set(lado * (LARGURA / 2 - 0.12), 0, RAIO + 0.34);
    if (lado < 0) seta.rotation.y = Math.PI;
    grupo.add(seta);
    return seta;
  });

  // cantoneiras em volta do cartão central
  const cantos = new THREE.Group();
  const meiaAltura = Math.sin(PASSO / 2) * RAIO + 0.03;
  [-1, 1].forEach((x) => [-1, 1].forEach((y) => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.035, 0.035), aceso);
    h.position.set(x * (LARGURA / 2 - 0.35), y * meiaAltura, 0);
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.34, 0.035), aceso);
    v.position.set(x * (LARGURA / 2), y * (meiaAltura - 0.17), 0);
    cantos.add(h, v);
  }));
  cantos.position.z = RAIO + 0.12;
  grupo.add(cantos);

  // ---------- cartões ----------

  const vazio = new THREE.DataTexture(new Uint8Array([14, 21, 29, 255]), 1, 1);
  vazio.colorSpace = THREE.SRGBColorSpace;
  vazio.needsUpdate = true;

  const geoCartao = geometriaCurva(LARGURA, PASSO * 0.955, RAIO);
  const corUniforme = { value: cor };
  const blur = { value: 0 };
  const brilho = { value: 1 };
  const vagas = [];
  for (let k = 0; k < POSICOES; k++) {
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_CARTAO,
      fragmentShader: FRAGMENT_CARTAO,
      uniforms: { map: { value: vazio }, uCor: corUniforme, uBlur: blur, uBrilho: brilho, uDestaque: { value: 0 } },
    });
    const malha = new THREE.Mesh(geoCartao, material);
    malha.rotation.x = -k * PASSO;
    giro.add(malha);
    vagas.push({ material, indice: null });
  }

  // ---------- a fita de cartões ----------

  let pool = [];
  let sacola = [];
  let ultimoDaSacola = null;
  const fita = new Map(); // índice inteiro -> agent (ou null)
  let p = 0; // posição atual, em cartões
  let velocidade = 0; // cartões por segundo
  let indiceNoMarcador = 0;
  let ajuste = null; // giro curto ao trocar os filtros
  let rodada = null; // giro do sorteio
  let tranco = 0;
  let pulso = 0;
  let parado = false; // true depois do sorteio: não anda sozinho

  function proximoDaSacola() {
    if (pool.length === 0) return null;
    if (sacola.length === 0) {
      sacola = embaralhar(pool);
      // evita dois iguais lado a lado na emenda
      if (sacola.length > 1 && sacola[sacola.length - 1] === ultimoDaSacola) sacola.reverse();
    }
    ultimoDaSacola = sacola.pop();
    return ultimoDaSacola;
  }

  function naFita(i) {
    if (!fita.has(i)) fita.set(i, proximoDaSacola());
    return fita.get(i);
  }

  function esquecerDepoisDe(limite) {
    for (const i of fita.keys()) if (i > limite) fita.delete(i);
  }

  function atualizarVagas() {
    const frente = Math.round(p);
    for (let i = frente - MEIA_VOLTA + 1; i <= frente + MEIA_VOLTA; i++) {
      const vaga = vagas[((i % POSICOES) + POSICOES) % POSICOES];
      vaga.material.uniforms.uDestaque.value = Math.max(0, 1 - Math.abs(i - p) * 2) * (1 + pulso);
      if (vaga.indice === i) continue;
      const agent = naFita(i);
      vaga.material.uniforms.map.value = agent ? cartoes.obter(agent).textura : vazio;
      vaga.indice = i;
    }
    for (const i of fita.keys()) if (i < frente - POSICOES) fita.delete(i);
  }

  function redesenharTudo() {
    vagas.forEach((v) => (v.indice = null));
    atualizarVagas();
  }

  // ---------- comandos ----------

  function montar(novoPool, calmo) {
    pool = novoPool;
    sacola = [];
    parado = false;
    if (calmo || fita.size === 0) {
      fita.clear();
      p = Math.round(p);
      redesenharTudo();
      return;
    }
    // os cartões novos entram por trás e um giro curto traz eles para a frente
    esquecerDepoisDe(Math.round(p) + MEIA_VOLTA);
    ajuste = { de: p, ate: Math.round(p) + POSICOES, t: 0, dur: 1.1 };
  }

  function girar({ lista, indiceVencedor, duracao, calmo, aoPassar, aoTerminar }) {
    ajuste = null;
    parado = true;
    const base = Math.round(p);
    if (calmo) {
      // sem rotação: o cartão sorteado já aparece no marcador
      fita.clear();
      for (let i = -POSICOES; i <= POSICOES; i++) {
        const a = lista[indiceVencedor + i];
        if (a) fita.set(base + i, a);
      }
      rodada = { calmo: true, t: 0, dur: duracao, base, aoPassar, aoTerminar, trocou: false };
      return;
    }
    esquecerDepoisDe(base + MEIA_VOLTA);
    for (let i = MEIA_VOLTA + 1; i < lista.length; i++) fita.set(base + i, lista[i]);
    rodada = {
      de: p,
      ate: base + indiceVencedor,
      passou: 0.16 + aleatorio(1000) / 1000 * 0.24, // passa um pouco do ponto e volta
      t: 0, dur: duracao, aoPassar, aoTerminar,
    };
  }

  function progresso() {
    return rodada && !rodada.calmo ? Math.min(1, rodada.t / rodada.dur) : 0;
  }

  function atualizar(dt, tempo, { calmo }) {
    const antes = p;

    if (rodada && rodada.calmo) {
      rodada.t += dt * 1000;
      const k = Math.min(1, rodada.t / rodada.dur);
      brilho.value = Math.abs(k * 2 - 1) * brilhoAlvo;
      if (k >= 0.5 && !rodada.trocou) {
        rodada.trocou = true;
        p = rodada.base;
        redesenharTudo();
        rodada.aoPassar(naFita(p), 0);
      }
      if (k >= 1) {
        const fim = rodada.aoTerminar;
        rodada = null;
        fim();
      }
    } else if (rodada) {
      rodada.t += dt * 1000;
      const { de, ate, passou, dur, t } = rodada;
      if (t < dur) p = de + (ate + passou - de) * freio(t / dur);
      else if (t < dur + VOLTA_MS) p = ate + passou * (1 - suave(0, 1, (t - dur) / VOLTA_MS));
      else p = ate;
    } else if (ajuste) {
      ajuste.t += dt;
      const k = Math.min(1, ajuste.t / ajuste.dur);
      p = ajuste.de + (ajuste.ate - ajuste.de) * (1 - Math.pow(1 - k, 3));
      if (k >= 1) ajuste = null;
    } else if (!parado && !calmo) {
      p += dt * 0.22; // gira devagar enquanto espera
    }

    velocidade = dt > 0 ? (p - antes) / dt : 0;
    blur.value = calmo ? 0 : Math.min(0.3, Math.abs(velocidade) * 0.016);
    if (!(rodada && rodada.calmo)) brilho.value += (brilhoAlvo - brilho.value) * Math.min(1, dt * 5);

    const i = Math.round(p);
    if (i !== indiceNoMarcador) {
      indiceNoMarcador = i;
      if (!calmo) tranco = Math.min(1, 0.45 + Math.abs(velocidade) * 0.04);
      const agent = naFita(i);
      if (agent && rodada && !rodada.calmo) rodada.aoPassar(agent, Math.min(1, Math.abs(velocidade) / 13));
      if (agent && aoMudarFrente) aoMudarFrente(agent);
    }

    atualizarVagas();
    giro.rotation.x = p * PASSO;

    cor.lerp(corAlvo, Math.min(1, dt * 9));
    aceso.color.copy(cor).multiplyScalar((1.35 + pulso * 2) * Math.max(0.05, brilho.value));

    tranco *= Math.exp(-dt * 13);
    pulso *= Math.exp(-dt * 2.4);
    setas.forEach((s, k) => (s.rotation.z = (k ? -1 : 1) * -tranco * 0.42));

    // luzes correndo pelos aros: calmas na espera, rápidas no giro
    faseLuz += calmo ? 0 : dt * (3 + Math.abs(velocidade) * 1.6);
    for (let k = 0; k < LAMPADAS; k++) {
      const onda = Math.pow(0.5 + 0.5 * Math.sin(k * ((Math.PI * 2 * 4) / LAMPADAS) * 1 + faseLuz), 3);
      corLampada.copy(cor).lerp(branco, 0.25).multiplyScalar((0.18 + onda * 2.6 + pulso * 3) * Math.max(0.05, brilho.value));
      lampadas.setColorAt(k, corLampada);
      lampadas.setColorAt(LAMPADAS + k, corLampada);
    }
    lampadas.instanceColor.needsUpdate = true;

    if (rodada && !rodada.calmo && rodada.t >= rodada.dur + VOLTA_MS) {
      const fim = rodada.aoTerminar;
      rodada = null;
      fim();
    }
  }

  const corLampada = new THREE.Color();
  const branco = new THREE.Color("#ffffff");
  let faseLuz = 0;
  let brilhoAlvo = 1;
  let aoMudarFrente = null;

  return {
    grupo,
    montar,
    girar,
    atualizar,
    progresso,
    cor,
    definirCor: (hex) => corAlvo.set(hex),
    definirBrilho: (v) => (brilhoAlvo = v),
    pulsar: () => (pulso = 1),
    soltar: () => (parado = false),
    aoMudarFrente: (fn) => (aoMudarFrente = fn),
    // agents que estão na frente do tambor agora, do centro para as pontas
    get visiveis() {
      const c = Math.round(p);
      return [c, c + 1, c - 1, c + 2, c - 2, c + 3].map((i) => fita.get(i)).filter(Boolean);
    },
    get velocidade() { return velocidade; },
    get girando() { return !!rodada; },
    get agentNaFrente() { return naFita(Math.round(p)); },
    get deslocamento() { return p - Math.round(p); },
  };
}
