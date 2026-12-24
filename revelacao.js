// Entrada do agent sorteado: letreiro gigante ao fundo, silhueta colorida e retrato,
// em profundidades diferentes para dar paralaxe. Inclui as faíscas e a onda de choque.

import * as THREE from "three";
import { baixarImagem, topoDaFigura } from "./cartoes.js";
import { suave } from "./comum.js";

const PROPORCAO_RETRATO = 2048 / 1860;
const FAISCAS = 320;

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec4 vTela;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    vTela = gl_Position;
  }
`;

// uTipo: 0 = letreiro, 1 = silhueta, 2 = retrato
const FRAGMENT = /* glsl */ `
  uniform sampler2D map;
  uniform vec3 uCor;
  uniform float uEntrada;
  uniform float uAlfa;
  uniform float uTipo;
  uniform float uTempo;
  uniform vec2 uRodape;
  varying vec2 vUv;
  varying vec4 vTela;
  void main() {
    vec4 t = texture2D(map, vUv);
    float alfa = t.a;
    vec3 cor = t.rgb;

    // revelação em corte diagonal, com a borda acesa
    float corte = vUv.x * 0.35 + vUv.y * 0.65;
    float limite = uEntrada * 1.25 - 0.1;
    float visivel = 1.0 - smoothstep(limite - 0.015, limite + 0.015, corte);
    float borda = (1.0 - smoothstep(0.0, 0.03, abs(corte - limite))) * step(uEntrada, 0.995);

    if (uTipo < 0.5) {
      float linhas = 0.86 + 0.14 * step(0.5, fract(vUv.y * 90.0 - uTempo * 0.6));
      cor = uCor * linhas * mix(0.35, 1.0, vUv.y);
    } else if (uTipo < 1.5) {
      cor = uCor * 1.05;
    }
    cor += uCor * borda * 2.6;

    // some no rodapé da tela, atrás dos botões
    float y = vTela.y / vTela.w;
    alfa *= smoothstep(uRodape.x, uRodape.y, y);
    alfa *= visivel * uAlfa;
    if (alfa < 0.003) discard;
    gl_FragColor = vec4(cor, alfa);
    #include <colorspace_fragment>
  }
`;

function camada(tipo, uCor, uTempo, uRodape, ordem) {
  const malha = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      uniforms: {
        map: { value: null }, uCor, uTempo, uRodape, uTipo: { value: tipo }, uEntrada: { value: 0 }, uAlfa: { value: 1 },
      },
    })
  );
  malha.renderOrder = ordem;
  malha.visible = false;
  return malha;
}

export function criarRevelacao({ renderer, telaPequena }) {
  const grupo = new THREE.Group();
  const cor = { value: new THREE.Color("#ff4655") };
  const relogio = { value: 0 };
  const rodape = { value: new THREE.Vector2(-0.98, -0.45) }; // altura da tela em que o retrato some
  const letreiro = camada(0, cor, relogio, rodape, 10);
  const silhueta = camada(1, cor, relogio, rodape, 11);
  const retrato = camada(2, cor, relogio, rodape, 12);
  letreiro.position.z = 0;
  silhueta.position.z = 1.3;
  retrato.position.z = 2;
  grupo.add(letreiro, silhueta, retrato);

  let preparado = null; // { nome, promessa, dados }
  let ativo = false;
  let saindo = false;
  let t = 0;

  function textura(bitmap) {
    // passa por canvas: orientação e transparência iguais em todos os navegadores
    const c = document.createElement("canvas");
    c.width = bitmap.width;
    c.height = bitmap.height;
    c.getContext("2d").drawImage(bitmap, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    renderer.initTexture(tex);
    return tex;
  }

  function descartar(dados) {
    if (!dados) return;
    dados.retrato.dispose();
    if (dados.letreiro) dados.letreiro.dispose();
  }

  // baixa e envia para a placa de vídeo com antecedência, durante o giro
  function preparar(agent) {
    if (preparado && preparado.nome === agent.nome && (preparado.dados || preparado.carregando)) return;
    if (preparado) {
      preparado.cancelado = true;
      descartar(preparado.dados);
    }
    const pedido = { nome: agent.nome, dados: null, carregando: true, cancelado: false };
    preparado = pedido;
    if (!agent.imagem) {
      pedido.carregando = false;
      return;
    }
    Promise.all([
      baixarImagem(agent.imagem, telaPequena ? 1200 : 2048),
      agent.fundo ? baixarImagem(agent.fundo).catch(() => null) : null,
    ]).then(([imgRetrato, imgLetreiro]) => {
      if (!pedido.cancelado) {
        pedido.dados = {
          topo: topoDaFigura(imgRetrato),
          retrato: textura(imgRetrato),
          letreiro: imgLetreiro ? textura(imgLetreiro) : null,
          proporcaoLetreiro: imgLetreiro ? imgLetreiro.width / imgLetreiro.height : 1,
        };
      }
      imgRetrato.close();
      if (imgLetreiro) imgLetreiro.close();
    }).catch((erro) => console.warn("Retrato indisponível para a revelação:", erro))
      .finally(() => (pedido.carregando = false));
  }

  function mostrar(corClasse) {
    cor.value.set(corClasse);
    ativo = true;
    saindo = false;
    t = 0;
  }

  function esconder() {
    if (!ativo) return;
    saindo = true;
    t = 0;
  }

  // ---------- faíscas ----------

  const pos = new Float32Array(FAISCAS * 6);
  const cores = new Float32Array(FAISCAS * 6);
  const vel = new Float32Array(FAISCAS * 3);
  const ponto = new Float32Array(FAISCAS * 3);
  const vida = new Float32Array(FAISCAS);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute("color", new THREE.BufferAttribute(cores, 3).setUsage(THREE.DynamicDrawUsage));
  const faiscas = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  faiscas.frustumCulled = false;
  faiscas.visible = false;
  let vivas = false;

  const onda = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    uniforms: { uCor: cor, uT: { value: 1 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: /* glsl */ `
      uniform vec3 uCor; uniform float uT; varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float anel = 1.0 - smoothstep(0.0, 0.008 + uT * 0.03, abs(d - uT * 0.9));
        gl_FragColor = vec4(uCor * anel * pow(1.0 - uT, 1.6) * 2.4, 1.0);
      }`,
  }));
  onda.scale.setScalar(22);
  onda.renderOrder = 9;
  onda.visible = false;

  function explodir(z) {
    onda.position.set(0, 0, z);
    onda.material.uniforms.uT.value = 0;
    onda.visible = true;
    faiscas.visible = vivas = true;
    for (let i = 0; i < FAISCAS; i++) {
      const lado = i % 2 ? 1 : -1;
      const ang = Math.random() * Math.PI * 2;
      const forca = 3 + Math.random() * 11;
      ponto[i * 3] = lado * (1.6 + Math.random() * 0.8);
      ponto[i * 3 + 1] = (Math.random() - 0.5) * 1.6;
      ponto[i * 3 + 2] = z;
      vel[i * 3] = Math.cos(ang) * forca * 0.8 + lado * 3;
      vel[i * 3 + 1] = Math.sin(ang) * forca * 0.8 + 2.5;
      vel[i * 3 + 2] = Math.random() * 5;
      vida[i] = 0.7 + Math.random() * 1.3;
    }
  }

  function atualizarFaiscas(dt) {
    if (onda.visible) {
      const u = onda.material.uniforms.uT;
      u.value += dt * 1.1;
      if (u.value >= 1) onda.visible = false;
    }
    if (!vivas) return;
    vivas = false;
    const c = cor.value;
    const atrito = Math.exp(-dt * 1.5);
    for (let i = 0; i < FAISCAS; i++) {
      const a = i * 3;
      const b = i * 6;
      vida[i] -= dt;
      const forte = Math.max(0, Math.min(1, vida[i]));
      if (forte > 0) vivas = true;
      vel[a] *= atrito;
      vel[a + 1] = vel[a + 1] * atrito - 9 * dt;
      vel[a + 2] *= atrito;
      for (let k = 0; k < 3; k++) {
        ponto[a + k] += vel[a + k] * dt;
        pos[b + k] = ponto[a + k];
        pos[b + 3 + k] = ponto[a + k] - vel[a + k] * 0.045;
      }
      const branco = i % 3 === 0 ? 0.7 : 0.1;
      cores[b] = (c.r + branco) * forte * 3;
      cores[b + 1] = (c.g + branco) * forte * 3;
      cores[b + 2] = (c.b + branco) * forte * 3;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    faiscas.visible = vivas;
  }

  // ---------- quadro a quadro ----------

  // vista: { altura, largura } da área visível na profundidade do grupo; compacta quando
  // os filtros descem para a segunda linha e o retrato precisa começar mais baixo
  function atualizar(dt, tempo, { calmo, vista }) {
    relogio.value = calmo ? 0 : tempo;
    atualizarFaiscas(dt);
    const dados = preparado && preparado.dados;

    // espera o download terminar para começar a entrada
    if (ativo && (dados || saindo)) t += dt;
    const camadas = [letreiro, silhueta, retrato];
    if (!ativo || !dados) {
      camadas.forEach((c) => (c.visible = false));
      if (saindo) ativo = saindo = false;
      return;
    }

    const alta = vista.largura / vista.altura < 0.95;
    const altura = alta ? Math.min(vista.altura * 1.05, vista.largura * 1.75) : vista.altura * 1.3;
    const x0 = alta ? 0 : Math.min(vista.largura * (vista.compacta ? 0.19 : 0.13), 3.2);
    const topoTela = vista.altura * (alta ? 0.27 : vista.compacta ? 0.28 : 0.42);
    rodape.value.set(alta ? -0.42 : -0.98, alta ? 0.02 : -0.45);
    const y0 = topoTela - altura * (0.5 - dados.topo);

    letreiro.material.uniforms.map.value = dados.letreiro;
    silhueta.material.uniforms.map.value = dados.retrato;
    retrato.material.uniforms.map.value = dados.retrato;
    letreiro.visible = !!dados.letreiro;
    silhueta.visible = retrato.visible = true;

    const altLetreiro = alta
      ? Math.min(vista.altura * 0.95, (vista.largura * 1.25) / dados.proporcaoLetreiro)
      : vista.altura * 1.28;
    letreiro.scale.set(altLetreiro * dados.proporcaoLetreiro, altLetreiro, 1);
    silhueta.scale.set(altura * PROPORCAO_RETRATO, altura, 1);
    retrato.scale.set(altura * PROPORCAO_RETRATO, altura, 1);

    const entra = (a, b) => (calmo ? 1 : 1 - Math.pow(1 - Math.max(0, Math.min(1, (t - a) / (b - a))), 4));
    const eL = entra(0, 0.8);
    const eS = entra(0.12, 1.0);
    const eR = entra(0.22, 1.15);
    const alfa = saindo ? 1 - suave(0, 0.35, t) : calmo ? suave(0, 0.4, t) : 1;
    const sobe = saindo ? suave(0, 0.35, t) * 1.2 : 0;
    const respira = calmo ? 0 : Math.sin(tempo * 1.1) * 0.05;

    letreiro.position.x = x0;
    letreiro.position.y = (alta ? vista.altura * 0.12 : 0) + sobe * 0.5;
    silhueta.position.x = x0 + altura * 0.045 + (1 - eS) * 5;
    silhueta.position.y = y0 + respira * 0.5 + sobe;
    retrato.position.x = x0 - (1 - eR) * 4;
    retrato.position.y = y0 + respira + sobe;

    [[letreiro, eL], [silhueta, eS], [retrato, eR]].forEach(([c, e]) => {
      c.material.uniforms.uEntrada.value = e;
      c.material.uniforms.uAlfa.value = alfa * (c === letreiro ? 0.6 : c === silhueta ? 0.85 : 1);
    });

    if (saindo && t > 0.36) {
      ativo = saindo = false;
      camadas.forEach((c) => (c.visible = false));
    }
  }

  return {
    grupo, faiscas, onda, preparar, mostrar, esconder, explodir, atualizar,
    get ativo() { return ativo && !saindo; },
    get temRetrato() { return !!(preparado && preparado.dados); },
  };
}
