// Fundo animado e interativo, desenhado num canvas, sem bibliotecas.
// - rede de pontos que se ligam por linhas e fogem do mouse ou do dedo
// - grade em perspectiva no chão, andando e pulsando
// - paralaxe: as camadas se deslocam conforme o mouse
// - durante o giro, tudo acelera e muda para a cor da classe; na revelação, uma onda de choque
// Pausa quando a aba fica oculta e usa menos pontos em telas pequenas.

(function () {
  "use strict";

  const calmo = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const canvas = document.createElement("canvas");
  canvas.className = "fundo";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    window.FUNDO = { cor() {}, velocidade() {}, explodir() {}, girando() {} };
    return;
  }

  let largura = 0;
  let altura = 0;
  let pontos = [];
  const ondas = [];

  // cor atual e cor alvo (em RGB), para trocar de cor suavemente
  const cor = { r: 33, g: 212, b: 168 };
  const alvo = { r: 33, g: 212, b: 168 };

  const mouse = { x: -9999, y: -9999, ativo: false, px: 0, py: 0 };
  const paralaxe = { x: 0, y: 0 };

  let velocidadeGiro = 0; // 0 a 1
  let girando = false;
  let tempo = 0;
  let pulso = 0; // brilho extra que decai após a revelação

  function hexParaRgb(hex) {
    const h = String(hex).trim().replace("#", "");
    if (!/^[0-9a-f]{6}$/i.test(h)) return null;
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
  }

  function rgba(a) {
    return "rgba(" + (cor.r | 0) + "," + (cor.g | 0) + "," + (cor.b | 0) + "," + a.toFixed(3) + ")";
  }

  function ajustar() {
    const r = Math.min(window.devicePixelRatio || 1, 2);
    largura = window.innerWidth;
    altura = window.innerHeight;
    canvas.width = largura * r;
    canvas.height = altura * r;
    ctx.setTransform(r, 0, 0, r, 0, 0);

    // quantidade de pontos conforme a área da tela
    const quantidade = Math.max(28, Math.min(110, Math.round((largura * altura) / 14000)));
    pontos = [];
    for (let i = 0; i < quantidade; i++) {
      const prof = 0.35 + Math.random() * 0.65; // profundidade: perto = 1
      pontos.push({
        x: Math.random() * largura,
        y: Math.random() * altura,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        prof,
      });
    }
    if (calmo) desenhar();
  }

  // ---------- desenho ----------

  function desenharGrade() {
    const horizonte = altura * 0.62 + paralaxe.y * 12;
    const centroX = largura / 2 + paralaxe.x * 30;
    const alfaBase = 0.10 + velocidadeGiro * 0.18 + pulso * 0.3;

    // brilho no horizonte
    const g = ctx.createLinearGradient(0, horizonte - 120, 0, horizonte + 40);
    g.addColorStop(0, rgba(0));
    g.addColorStop(0.75, rgba(0.08 + pulso * 0.25 + velocidadeGiro * 0.08));
    g.addColorStop(1, rgba(0));
    ctx.fillStyle = g;
    ctx.fillRect(0, horizonte - 120, largura, 160);

    ctx.lineWidth = 1;
    // linhas que vão do horizonte para baixo, abrindo em leque
    const colunas = 22;
    for (let i = -colunas; i <= colunas; i++) {
      const xBase = centroX + i * (largura / colunas) * 1.6;
      ctx.strokeStyle = rgba(alfaBase * (1 - Math.abs(i) / (colunas + 4)));
      ctx.beginPath();
      ctx.moveTo(centroX + i * 6, horizonte);
      ctx.lineTo(xBase, altura + 40);
      ctx.stroke();
    }
    // linhas horizontais que andam em direção à tela
    const deslocamento = (tempo * (0.25 + velocidadeGiro * 2.5)) % 1;
    for (let j = 0; j < 14; j++) {
      const k = (j + deslocamento) / 14;
      const y = horizonte + Math.pow(k, 2.2) * (altura - horizonte + 40);
      const onda = Math.sin(tempo * 2 + j * 0.7) * 0.03;
      ctx.strokeStyle = rgba(Math.min(0.5, alfaBase * (0.3 + k * 1.4) + onda));
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(largura, y);
      ctx.stroke();
    }
  }

  function desenharPontos() {
    const raioMouse = 160;
    const distLigacao = 130 + velocidadeGiro * 40;

    for (const p of pontos) {
      // durante o giro, os pontos correm para a esquerda, como a roleta
      const arrasto = velocidadeGiro * 6 * p.prof;
      p.x += p.vx - arrasto;
      p.y += p.vy;

      // fogem do mouse/dedo
      if (mouse.ativo) {
        const dx = p.x - mouse.x;
        const dy = p.y - mouse.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < raioMouse * raioMouse && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const forca = (1 - d / raioMouse) * 2.2;
          p.x += (dx / d) * forca;
          p.y += (dy / d) * forca;
        }
      }

      // ondas de choque empurram os pontos para fora
      for (const o of ondas) {
        const dx = p.x - o.x;
        const dy = p.y - o.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        if (Math.abs(d - o.r) < 40) {
          p.x += (dx / d) * 5 * o.forca;
          p.y += (dy / d) * 5 * o.forca;
        }
      }

      // volta pelo outro lado quando sai da tela
      if (p.x < -20) p.x = largura + 20;
      if (p.x > largura + 20) p.x = -20;
      if (p.y < -20) p.y = altura + 20;
      if (p.y > altura + 20) p.y = -20;
    }

    const ox = paralaxe.x;
    const oy = paralaxe.y;
    const pos = (p) => ({ x: p.x + ox * 40 * p.prof, y: p.y + oy * 40 * p.prof });

    // linhas entre pontos próximos
    ctx.lineWidth = 1;
    for (let i = 0; i < pontos.length; i++) {
      const a = pos(pontos[i]);
      for (let j = i + 1; j < pontos.length; j++) {
        const b = pos(pontos[j]);
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < distLigacao * distLigacao) {
          const alfa = (1 - Math.sqrt(d2) / distLigacao) * (0.22 + pulso * 0.4 + velocidadeGiro * 0.15);
          ctx.strokeStyle = rgba(alfa);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
      // linhas até o cursor
      if (mouse.ativo) {
        const dx = a.x - mouse.x;
        const dy = a.y - mouse.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < 220) {
          ctx.strokeStyle = rgba((1 - d / 220) * 0.55);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.stroke();
        }
      }
    }

    // os pontos, com rastro quando a roleta gira
    for (const p of pontos) {
      const a = pos(p);
      const raio = 1 + p.prof * 1.8 + pulso * 2;
      ctx.fillStyle = rgba(0.35 + p.prof * 0.5);
      if (velocidadeGiro > 0.15) {
        ctx.strokeStyle = rgba(0.25 * p.prof);
        ctx.lineWidth = raio;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(a.x + velocidadeGiro * 40 * p.prof, a.y);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(a.x, a.y, raio, 0, Math.PI * 2);
      ctx.fill();
    }

    // brilho em volta do cursor
    if (mouse.ativo) {
      const g = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 140);
      g.addColorStop(0, rgba(0.14));
      g.addColorStop(1, rgba(0));
      ctx.fillStyle = g;
      ctx.fillRect(mouse.x - 140, mouse.y - 140, 280, 280);
    }
  }

  function desenharOndas() {
    for (let i = ondas.length - 1; i >= 0; i--) {
      const o = ondas[i];
      o.r += o.vel;
      o.vel *= 0.985;
      o.forca *= 0.96;
      const alfa = Math.max(0, o.forca * 0.7);
      ctx.strokeStyle = rgba(alfa);
      ctx.lineWidth = 2 + o.forca * 6;
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
      ctx.stroke();
      if (o.forca < 0.02) ondas.splice(i, 1);
    }
  }

  function desenhar() {
    ctx.clearRect(0, 0, largura, altura);
    desenharGrade();
    desenharPontos();
    desenharOndas();
  }

  // ---------- laço ----------

  let ultimo = 0;
  let rodando = false;

  function quadro(agora) {
    if (!rodando) return;
    const dt = Math.min(0.05, (agora - (ultimo || agora)) / 1000);
    ultimo = agora;
    tempo += dt;

    // aproxima cor, paralaxe e velocidade dos valores alvo
    cor.r += (alvo.r - cor.r) * 0.08;
    cor.g += (alvo.g - cor.g) * 0.08;
    cor.b += (alvo.b - cor.b) * 0.08;
    paralaxe.x += (mouse.px - paralaxe.x) * 0.05;
    paralaxe.y += (mouse.py - paralaxe.y) * 0.05;
    if (!girando) velocidadeGiro *= 0.94;
    pulso *= 0.97;

    desenhar();
    requestAnimationFrame(quadro);
  }

  function iniciar() {
    if (calmo || rodando) return;
    rodando = true;
    ultimo = 0;
    requestAnimationFrame(quadro);
  }

  function parar() {
    rodando = false;
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) parar();
    else iniciar();
  });

  // ---------- mouse e toque ----------

  function mover(x, y) {
    mouse.x = x;
    mouse.y = y;
    mouse.ativo = true;
    mouse.px = x / largura - 0.5;
    mouse.py = y / altura - 0.5;
  }

  window.addEventListener("pointermove", (e) => mover(e.clientX, e.clientY), { passive: true });
  window.addEventListener("pointerdown", (e) => {
    mover(e.clientX, e.clientY);
    // um toque ou clique no fundo solta uma onda pequena
    if (e.target === document.body || e.target === document.documentElement || e.target.classList.contains("app")) {
      ondas.push({ x: e.clientX, y: e.clientY, r: 0, vel: 7, forca: 0.5 });
    }
  }, { passive: true });
  window.addEventListener("pointerup", (e) => {
    if (e.pointerType !== "mouse") mouse.ativo = false;
  }, { passive: true });
  document.addEventListener("pointerleave", () => (mouse.ativo = false));
  window.addEventListener("blur", () => (mouse.ativo = false));

  window.addEventListener("resize", ajustar);

  // ---------- API usada pelo jogo ----------

  window.FUNDO = {
    cor(hex) {
      const c = hexParaRgb(hex);
      if (!c) return;
      alvo.r = c.r;
      alvo.g = c.g;
      alvo.b = c.b;
      if (calmo) {
        cor.r = c.r;
        cor.g = c.g;
        cor.b = c.b;
        desenhar();
      }
    },
    girando(sim) {
      girando = !!sim;
    },
    // v de 0 a 1
    velocidade(v) {
      velocidadeGiro = Math.max(0, Math.min(1, v));
    },
    explodir(x, y) {
      if (calmo) return;
      pulso = 1;
      ondas.push({ x, y, r: 10, vel: 16, forca: 1 });
      setTimeout(() => ondas.push({ x, y, r: 10, vel: 11, forca: 0.7 }), 160);
    },
  };

  ajustar();
  iniciar();
})();
