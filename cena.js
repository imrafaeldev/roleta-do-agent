// Palco 3D: renderizador, câmera, luzes, cenário e pós-processamento.
// Entrega ao jogo a mesma interface da roleta 2D: montar, girar, mostrar e atualizarArtes.

import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { Reflector } from "three/addons/objects/Reflector.js";
import { corDaClasse, reduzirMovimento, suave } from "./comum.js";
import { criarCartoes } from "./cartoes.js";
import { criarTambor, LARGURA, RAIO } from "./tambor.js";
import { criarRevelacao } from "./revelacao.js";

const PISO = -4.3;
const FOV = 34;
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const Z_REVELACAO = 1.5;

const FRAGMENT_PAREDE = /* glsl */ `
  uniform vec3 uCor;
  uniform float uTempo;
  uniform float uForca;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * vec2(64.0, 36.0);
    vec3 cor = mix(vec3(0.0022, 0.0045, 0.0075), vec3(0.008, 0.017, 0.028), smoothstep(-8.0, 12.0, p.y));

    // clarão da cor da classe atrás do tambor
    float d = length(p * vec2(0.8, 1.0) - vec2(0.0, 0.6));
    cor += uCor * exp(-d * d * 0.018) * (0.035 + uForca * 0.14);

    // cortes diagonais
    float diag = p.x + p.y * 0.42;
    float faixaA = smoothstep(0.02, 0.0, abs(diag + 10.5) - 1.5);
    float faixaB = smoothstep(0.02, 0.0, abs(diag - 11.5) - 2.4);
    float faixaC = smoothstep(0.02, 0.0, abs(diag - 15.6) - 0.5);
    float queda = smoothstep(-11.0, 9.0, p.y);
    cor += uCor * (faixaA * 0.035 + faixaB * 0.025 + faixaC * 0.09) * queda * (0.7 + uForca);
    float fio = smoothstep(0.05, 0.0, abs(diag + 12.6)) + smoothstep(0.05, 0.0, abs(diag - 8.4));
    cor += uCor * fio * queda * 0.5;

    // malha de pontos, como um painel tático
    vec2 g = fract(p * 0.9) - 0.5;
    float ponto = smoothstep(0.06, 0.03, length(g));
    float varre = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(p.y * 0.35 - uTempo * 0.8), 6.0);
    cor += vec3(0.10, 0.14, 0.17) * ponto * varre * 0.5;
    gl_FragColor = vec4(cor, 1.0);
  }
`;

const ESPELHO = {
  name: "PisoReflexivo",
  uniforms: {
    color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
    uCor: { value: new THREE.Color() }, uReflexo: { value: 1 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vProj;
    varying vec3 vMundo;
    void main() {
      vProj = textureMatrix * vec4(position, 1.0);
      vMundo = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec3 color;
    uniform vec3 uCor;
    uniform float uReflexo;
    varying vec4 vProj;
    varying vec3 vMundo;
    void main() {
      vec2 uv = vProj.xy / vProj.w;
      // desfoque leve, maior na vertical, como piso polido
      vec3 r = vec3(0.0);
      for (int i = -3; i <= 3; i++) {
        r += texture2D(tDiffuse, uv + vec2(float(i) * 0.0012, float(i) * 0.0045)).rgb;
      }
      r /= 7.0;
      float dist = length(vMundo.xz * vec2(1.0, 0.9));
      float perto = 1.0 - smoothstep(4.0, 15.0, dist);
      vec3 base = color + uCor * 0.05 * exp(-dist * 0.22);
      // juntas do piso
      vec2 q = abs(fract(vMundo.xz / 2.6) - 0.5);
      float junta = 1.0 - smoothstep(0.0, 0.012, min(0.5 - q.x, 0.5 - q.y));
      vec3 cor = base + r * 0.34 * perto * uReflexo;
      cor = mix(cor, cor * 0.45, junta * perto);
      gl_FragColor = vec4(cor, 1.0);
    }
  `,
};

const FINAL = {
  uniforms: {
    tDiffuse: { value: null }, uTempo: { value: 0 }, uAberracao: { value: 0 }, uClarao: { value: 0 },
    uCor: { value: new THREE.Color() },
  },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTempo;
    uniform float uAberracao;
    uniform float uClarao;
    uniform vec3 uCor;
    varying vec2 vUv;
    float ruido(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTempo) * 43758.5453); }
    void main() {
      vec2 c = vUv - 0.5;
      vec2 desvio = c * dot(c, c) * uAberracao;
      vec3 cor = vec3(
        texture2D(tDiffuse, vUv + desvio).r,
        texture2D(tDiffuse, vUv).g,
        texture2D(tDiffuse, vUv - desvio).b
      );
      cor *= 1.0 - smoothstep(0.35, 0.95, length(c)) * 0.55;
      cor += (ruido(gl_FragCoord.xy) - 0.5) * 0.022;
      cor = mix(cor, mix(uCor, vec3(1.0), 0.65), uClarao);
      gl_FragColor = vec4(cor, 1.0);
    }
  `,
};

// luzes de estúdio desenhadas em volta da cena, só para os reflexos do metal
function ambienteDeEstudio(renderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color("#05090d");
  const painel = (cor, forca, l, a, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(l, a), new THREE.MeshBasicMaterial({
      color: new THREE.Color(cor).multiplyScalar(forca), side: THREE.DoubleSide,
    }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  painel("#dfeaff", 7, 9, 1.4, 0, 7, 5);
  painel("#8fb4ff", 3, 2, 9, -9, 1, 2);
  painel("#ffd9d0", 3, 2, 9, 9, 1, 2);
  painel("#ffffff", 2, 12, 0.7, 0, -2, 9);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const alvo = pmrem.fromScene(s, 0.03);
  pmrem.dispose();
  s.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return alvo.texture;
}

function criarPoeira(cor) {
  const n = 260;
  const pos = new Float32Array(n * 3);
  const semente = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    pos.set([(Math.random() - 0.5) * 24, Math.random() * 11 + PISO, Math.random() * 16 - 7], i * 3);
    semente[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("semente", new THREE.BufferAttribute(semente, 1));
  const pontos = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uFase: { value: 0 }, uCor: { value: cor }, uEscala: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float semente;
      uniform float uFase;
      uniform float uEscala;
      varying float vA;
      void main() {
        vec3 p = position;
        p.y = mod(p.y + uFase * (0.3 + semente) - (${PISO.toFixed(1)}), 11.0) + (${PISO.toFixed(1)});
        p.x += sin(uFase * 0.6 + semente * 40.0) * 0.5;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uEscala * (0.4 + semente) * 38.0 / -mv.z;
        vA = 0.12 + 0.4 * semente;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCor;
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(mix(uCor, vec3(1.0), 0.35), smoothstep(0.5, 0.0, d) * vA);
      }`,
  }));
  pontos.frustumCulled = false;
  return pontos;
}

export async function criarPalco3D({ nomeDaClasse }) {
  const canvas = document.createElement("canvas");
  canvas.className = "palco";
  canvas.setAttribute("aria-hidden", "true");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  // o tone mapping é aplicado pelo OutputPass, no fim da cadeia
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  document.body.prepend(canvas);

  try {
    await Promise.all([
      document.fonts.load('italic 800 100px "Barlow Condensed"'),
      document.fonts.load('700 38px "Barlow Condensed"'),
    ]);
  } catch (e) {
    /* sem a fonte, os cartões usam a reserva do sistema */
  }

  const telaPequena = Math.min(window.innerWidth, window.innerHeight) < 600;
  const cartoes = criarCartoes({
    escala: telaPequena ? 0.7 : 1,
    anisotropia: Math.min(8, renderer.capabilities.getMaxAnisotropy()),
    nomeDaClasse,
  });

  const cena = new THREE.Scene();
  cena.background = new THREE.Color("#04080c");
  cena.fog = new THREE.FogExp2("#060c12", 0.022);
  cena.environment = ambienteDeEstudio(renderer);
  cena.environmentIntensity = 0.75;

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 120);
  const tambor = criarTambor({ cartoes });
  cena.add(tambor.grupo);

  const revelacao = criarRevelacao({ renderer, telaPequena });
  revelacao.grupo.position.z = Z_REVELACAO;
  cena.add(revelacao.grupo, revelacao.faiscas, revelacao.onda);

  // luzes
  const principal = new THREE.SpotLight("#eaf2ff", 420, 40, 0.5, 0.6);
  principal.position.set(3, 9, 11);
  cena.add(principal, principal.target);
  const contornoE = new THREE.PointLight("#ff4655", 60, 22);
  contornoE.position.set(-7, 3, -2.5);
  const contornoD = contornoE.clone();
  contornoD.position.set(7, 3, -2.5);
  const baixo = new THREE.PointLight("#ff4655", 8, 10);
  baixo.position.set(0, PISO + 0.5, 5);
  cena.add(contornoE, contornoD, baixo);

  // cenário
  const parede = new THREE.Mesh(new THREE.PlaneGeometry(64, 36), new THREE.ShaderMaterial({
    uniforms: { uCor: { value: tambor.cor }, uTempo: { value: 0 }, uForca: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: FRAGMENT_PAREDE,
  }));
  parede.position.set(0, 5, -13);
  cena.add(parede);

  const piso = new Reflector(new THREE.PlaneGeometry(70, 44), {
    color: "#05090e", textureWidth: 512, textureHeight: 512, multisample: 0, shader: ESPELHO,
  });
  piso.rotation.x = -Math.PI / 2;
  piso.position.set(0, PISO, 8);
  piso.material.uniforms.uCor.value = tambor.cor;
  // o que é da revelação fica na camada 1, fora do reflexo
  piso.getReflectionCamera(camera).layers.set(0);
  camera.layers.enable(1);
  [revelacao.grupo, revelacao.faiscas, revelacao.onda].forEach((g) => g.traverse((o) => o.layers.set(1)));
  cena.add(piso);

  const poeira = criarPoeira(tambor.cor);
  cena.add(poeira);

  // pós-processamento
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(cena, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.55, 1.0);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const final = new ShaderPass(FINAL);
  composer.addPass(final);

  // ---------- tamanho e qualidade ----------

  // 2 = tudo; 1 = resolução menor; 0 = sem reflexo e sem bloom
  let qualidade = 2;
  let largura = 1;
  let altura = 1;
  let distancia = 14;
  let alvoY = 0;

  function ajustar() {
    largura = window.innerWidth;
    altura = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, qualidade === 2 ? (telaPequena ? 1.75 : 2) : qualidade === 1 ? 1.25 : 1);
    renderer.setPixelRatio(dpr);
    renderer.setSize(largura, altura, false);
    composer.setPixelRatio(dpr);
    composer.setSize(largura, altura);
    const maior = Math.min(1024, Math.round(Math.max(largura, altura) * dpr * 0.5));
    const razao = largura / altura;
    piso.getRenderTarget().setSize(
      Math.max(64, Math.round(razao >= 1 ? maior : maior * razao)),
      Math.max(64, Math.round(razao >= 1 ? maior / razao : maior))
    );
    piso.material.uniforms.uReflexo.value = qualidade ? 1 : 0;
    bloom.enabled = qualidade > 0;
    poeira.material.uniforms.uEscala.value = dpr * (altura / 800);

    camera.aspect = razao;
    camera.updateProjectionMatrix();
    // cabe na altura e na largura; na tela em pé o tambor sobe
    const porAltura = (RAIO * 2) / 0.63 / 2 / TAN;
    const porLargura = (LARGURA + 1.9) / 2 / (TAN * razao) + RAIO;
    distancia = Math.max(porAltura, porLargura);
    alvoY = razao < 0.95 ? -distancia * TAN * 0.1 : -0.1;
  }

  let soma = 0;
  let quadros = 0;
  let lentas = 0;
  function vigiarDesempenho(dt) {
    // ignora a aba voltando e os primeiros segundos, quando os retratos estão chegando
    if (dt > 0.2 || document.hidden || tempo < 5) return;
    soma += dt;
    quadros++;
    if (quadros < 90) return;
    const media = soma / quadros;
    soma = quadros = 0;
    lentas = media > 1 / 42 ? lentas + 1 : 0;
    if (lentas >= 2 && qualidade > 0) {
      lentas = 0;
      qualidade--;
      ajustar();
    }
  }

  // ---------- câmera ----------

  const mouse = { x: 0, y: 0 };
  window.addEventListener("pointermove", (e) => {
    mouse.x = e.clientX / window.innerWidth - 0.5;
    mouse.y = e.clientY / window.innerHeight - 0.5;
  }, { passive: true });

  const cam = { yaw: 0.5, inclina: 0.14, dist: 1.25, y: 0 };
  let tremor = 0;
  let clarao = 0;
  let recuo = 0; // 0 = tambor na frente, 1 = no fundo, durante a revelação

  function moverCamera(dt, tempo, calmo) {
    let alvo;
    if (revelacao.ativo) {
      alvo = { yaw: 0, inclina: 0, dist: 1, y: 0 };
    } else if (tambor.girando) {
      const f = suave(0.45, 0.98, tambor.progresso());
      const arranque = suave(0, 0.12, tambor.progresso());
      alvo = {
        yaw: THREE.MathUtils.lerp(0.42 - 0.16 * arranque, 0, f) * (largura / altura < 0.95 ? 0.4 : 1),
        inclina: THREE.MathUtils.lerp(0.14, 0.015, f),
        dist: THREE.MathUtils.lerp(1 + 0.12 * arranque, largura / altura < 0.95 ? 0.9 : 0.8, f),
        y: THREE.MathUtils.lerp(alvoY, alvoY * 0.6, f),
      };
    } else {
      // na tela em pé o tambor fica quase de frente, para o cartão não sair pela lateral
      const giroLateral = largura / altura < 0.95 ? 0.4 : 1;
      alvo = { yaw: (calmo ? 0.3 : 0.34 + Math.sin(tempo * 0.25) * 0.1) * giroLateral, inclina: 0.1, dist: 1, y: alvoY };
    }
    const k = calmo ? 1 : 1 - Math.exp(-dt * (revelacao.ativo ? 5 : 2.6));
    for (const c in alvo) cam[c] += (alvo[c] - cam[c]) * k;

    const px = calmo ? 0 : mouse.x * (revelacao.ativo ? 0.16 : 0.12);
    const py = calmo ? 0 : mouse.y * 0.07;
    desvio.x += (px - desvio.x) * Math.min(1, dt * 4);
    desvio.y += (py - desvio.y) * Math.min(1, dt * 4);
    const yaw = cam.yaw + desvio.x;
    const inc = Math.max(-0.12, cam.inclina + desvio.y);
    const d = cam.dist * distancia;
    camera.position.set(
      Math.sin(yaw) * Math.cos(inc) * d,
      cam.y + Math.sin(inc) * d,
      Math.cos(yaw) * Math.cos(inc) * d
    );
    camera.lookAt(0, cam.y, 0);
    if (tremor > 0.002 && !calmo) {
      camera.position.x += Math.sin(tempo * 71) * tremor * 0.16;
      camera.position.y += Math.cos(tempo * 83) * tremor * 0.13;
      camera.rotation.z += Math.sin(tempo * 59) * tremor * 0.014;
    }
    tremor *= Math.exp(-dt * 6);
  }
  const desvio = { x: 0, y: 0 };

  // ---------- laço ----------

  let anterior = 0;
  let tempo = 0;
  let espera = null; // pausa entre parar no marcador e revelar

  function quadro(agora) {
    requestAnimationFrame(quadro);
    const real = anterior ? (agora - anterior) / 1000 : 0.016;
    anterior = agora;
    const dt = Math.min(real, 0.1);
    tempo += dt;
    const calmo = reduzirMovimento();
    vigiarDesempenho(real);
    cartoes.atualizar();

    // o giro usa o tempo real, para durar o mesmo em máquinas lentas
    tambor.atualizar(tambor.girando ? real : dt, tempo, { calmo });

    if (espera && (espera.t -= dt) <= 0) {
      const fazer = espera.fazer;
      espera = null;
      fazer();
    }

    // o tambor quase some atrás do retrato; sem retrato, continua aceso
    if (revelacao.ativo) tambor.definirBrilho(revelacao.temRetrato ? 0.02 : 0.6);
    recuo += ((revelacao.ativo ? 1 : 0) - recuo) * (calmo ? 1 : 1 - Math.exp(-dt * 5));
    tambor.grupo.position.z = -recuo * 6.5;
    const forca = Math.min(1, Math.abs(tambor.velocidade) / 13);

    moverCamera(dt, tempo, calmo);
    const vista = { altura: 2 * TAN * (distancia - Z_REVELACAO - 2) };
    vista.largura = vista.altura * camera.aspect;
    vista.compacta = largura <= 1180; // mesmo limite do style.css
    revelacao.atualizar(dt, tempo, { calmo, vista });

    [contornoE, contornoD, baixo].forEach((l) => l.color.copy(tambor.cor));
    parede.material.uniforms.uTempo.value = calmo ? 0 : tempo;
    const uForca = parede.material.uniforms.uForca;
    uForca.value += (Math.max(forca, recuo * 0.9) - uForca.value) * Math.min(1, dt * 4);
    poeira.material.uniforms.uFase.value += calmo ? 0 : dt * (0.25 + forca * 2.2);

    clarao *= Math.exp(-dt * 6.5);
    const f = final.uniforms;
    f.uTempo.value = calmo ? 0 : tempo % 10;
    f.uAberracao.value = calmo ? 0 : 0.004 + forca * 0.05 + tremor * 0.09;
    f.uClarao.value = calmo ? 0 : clarao;
    f.uCor.value.copy(tambor.cor);
    composer.render(dt);
  }

  tambor.aoMudarFrente((agent) => tambor.definirCor(corDaClasse(agent.classe)));

  window.addEventListener("resize", ajustar);
  ajustar();
  let poolAtual = [];
  requestAnimationFrame(quadro);

  function sairDaRevelacao() {
    revelacao.esconder();
    tambor.definirBrilho(1);
  }

  return {
    modo: "3d",

    montar(pool) {
      poolAtual = pool;
      sairDaRevelacao();
      tambor.definirBrilho(pool.length ? 1 : 0.35);
      tambor.montar(pool, reduzirMovimento());
      cartoes.pedirArtes(pool);
    },

    girar({ lista, indiceVencedor, duracao, aoPassar, aoTerminar }) {
      sairDaRevelacao();
      // os cartões da reta final primeiro: são os que o jogador vê com calma
      cartoes.pedirArtes(lista.slice(Math.max(0, indiceVencedor - 6), indiceVencedor + 4).concat(lista));
      const vencedor = lista[indiceVencedor];
      // espera a revelação anterior sumir antes de trocar as texturas
      setTimeout(() => revelacao.preparar(vencedor), 450);
      tambor.girar({ lista, indiceVencedor, duracao, calmo: reduzirMovimento(), aoPassar, aoTerminar });
    },

    mostrar(agent, { aoRevelar }) {
      const calmo = reduzirMovimento();
      const cor = corDaClasse(agent.classe);
      tambor.definirCor(cor);
      if (!calmo) tambor.pulsar();
      // um respiro com o cartão parado no marcador, e então a revelação
      espera = {
        t: calmo ? 0.3 : 0.75,
        fazer() {
          if (!calmo) {
            clarao = 0.85;
            tremor = 1;
            revelacao.explodir(RAIO + 0.4);
          }
          revelacao.mostrar(cor);
          aoRevelar();
        },
      };
    },

    atualizarArtes() {
      cartoes.pedirArtes(tambor.visiveis.concat(poolAtual));
    },

    // usado só para testes no console
    get diagnostico() {
      return {
        qualidade,
        frente: tambor.agentNaFrente && tambor.agentNaFrente.nome,
        deslocamento: tambor.deslocamento,
        girando: tambor.girando,
        revelado: revelacao.ativo,
        temRetrato: revelacao.temRetrato,
        texturas: renderer.info.memory.textures,
        geometrias: renderer.info.memory.geometries,
      };
    },
  };
}
