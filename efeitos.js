// Efeitos de som e partículas, sem bibliotecas.
// Os sons são gerados no navegador com a Web Audio API; nenhum arquivo de áudio é usado.

(function () {
  "use strict";

  // ---------- som ----------

  let ctx = null;
  let mestre = null;
  let ligado = true;

  function audio() {
    if (!ligado) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) {
      ctx = new AC();
      mestre = ctx.createGain();
      mestre.gain.value = 0.5;
      mestre.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function nota(freq, inicio, dur, tipo, volume) {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + inicio;
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = tipo || "sine";
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume || 0.2, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(mestre);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  function ruido(inicio, dur, de, ate, volume) {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + inicio;
    const tamanho = Math.floor(a.sampleRate * dur);
    const buffer = a.createBuffer(1, tamanho, a.sampleRate);
    const dados = buffer.getChannelData(0);
    for (let i = 0; i < tamanho; i++) dados[i] = Math.random() * 2 - 1;
    const fonte = a.createBufferSource();
    fonte.buffer = buffer;
    const filtro = a.createBiquadFilter();
    filtro.type = "bandpass";
    filtro.Q.value = 1.2;
    filtro.frequency.setValueAtTime(de, t);
    filtro.frequency.exponentialRampToValueAtTime(ate, t + dur);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume || 0.25, t + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    fonte.connect(filtro).connect(g).connect(mestre);
    fonte.start(t);
    fonte.stop(t + dur + 0.05);
  }

  const som = {
    get ligado() {
      return ligado;
    },
    set ligado(v) {
      ligado = !!v;
    },
    // destrava o áudio num clique do usuário
    preparar() {
      audio();
    },
    inicio() {
      ruido(0, 0.6, 300, 2400, 0.18);
      nota(110, 0, 0.35, "sawtooth", 0.05);
    },
    // velocidade de 0 a 1: quanto mais devagar, mais grave e mais alto o clique
    tique(velocidade) {
      const v = Math.max(0, Math.min(1, velocidade));
      nota(900 + v * 900, 0, 0.04, "square", 0.04 + (1 - v) * 0.05);
    },
    revelar() {
      ruido(0, 0.35, 4000, 200, 0.3);
      nota(65, 0, 0.5, "sine", 0.35);
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => nota(f, 0.06 + i * 0.07, 0.6, "triangle", 0.12));
    },
    clique() {
      nota(1400, 0, 0.03, "sine", 0.05);
    },
  };

  // ---------- partículas ----------

  let canvas = null;
  let c2d = null;
  let particulas = [];
  let rodando = false;

  function prepararCanvas() {
    if (canvas) return;
    canvas = document.createElement("canvas");
    canvas.className = "particulas";
    canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvas);
    c2d = canvas.getContext("2d");
    const ajustar = () => {
      const r = window.devicePixelRatio || 1;
      canvas.width = window.innerWidth * r;
      canvas.height = window.innerHeight * r;
      c2d.setTransform(r, 0, 0, r, 0, 0);
    };
    ajustar();
    window.addEventListener("resize", ajustar);
  }

  function quadro() {
    c2d.clearRect(0, 0, window.innerWidth, window.innerHeight);
    particulas = particulas.filter((p) => p.vida > 0);
    for (const p of particulas) {
      p.vx *= p.atrito;
      p.vy = p.vy * p.atrito + p.gravidade;
      p.x += p.vx;
      p.y += p.vy;
      p.vida -= 1;
      const alfa = Math.max(0, p.vida / p.vidaTotal);
      c2d.globalAlpha = alfa;
      c2d.fillStyle = p.cor;
      if (p.faisca) {
        c2d.strokeStyle = p.cor;
        c2d.lineWidth = p.tamanho * 0.6;
        c2d.beginPath();
        c2d.moveTo(p.x, p.y);
        c2d.lineTo(p.x - p.vx * 3, p.y - p.vy * 3);
        c2d.stroke();
      } else {
        c2d.save();
        c2d.translate(p.x, p.y);
        c2d.rotate((p.giro += p.velGiro));
        c2d.fillRect(-p.tamanho / 2, -p.tamanho / 4, p.tamanho, p.tamanho / 2);
        c2d.restore();
      }
    }
    c2d.globalAlpha = 1;
    if (particulas.length) {
      requestAnimationFrame(quadro);
    } else {
      rodando = false;
    }
  }

  // explosão de faíscas e confetes a partir de um ponto da tela
  function explodir(x, y, cores, quantidade) {
    prepararCanvas();
    if (!c2d) return;
    const total = quantidade || 90;
    for (let i = 0; i < total; i++) {
      const angulo = Math.random() * Math.PI * 2;
      const faisca = i % 3 !== 0;
      const vel = faisca ? 4 + Math.random() * 9 : 2 + Math.random() * 6;
      const vida = 40 + Math.random() * 50;
      particulas.push({
        x,
        y,
        vx: Math.cos(angulo) * vel,
        vy: Math.sin(angulo) * vel - (faisca ? 0 : 3),
        atrito: faisca ? 0.93 : 0.97,
        gravidade: faisca ? 0.08 : 0.18,
        tamanho: faisca ? 2 + Math.random() * 2 : 6 + Math.random() * 6,
        cor: cores[i % cores.length],
        vida,
        vidaTotal: vida,
        faisca,
        giro: Math.random() * Math.PI,
        velGiro: (Math.random() - 0.5) * 0.3,
      });
    }
    if (!rodando) {
      rodando = true;
      requestAnimationFrame(quadro);
    }
  }

  window.EFEITOS = { som, explodir };
})();
