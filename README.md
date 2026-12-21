# Roleta do Agent

Não sabe com quem jogar a próxima partida de VALORANT? Gire a roleta e deixe a sorte escolher o seu agent.

Depois de ativar o GitHub Pages (veja abaixo), o jogo fica em https://imrafaeldev.github.io/roleta-do-agent/

## O que dá para fazer

- Girar a roleta e receber um agent aleatório, com nome e classe.
- Escolher quais classes entram no sorteio: Duelistas, Iniciadores, Controladores e Sentinelas (uma, várias ou todas).
- Evitar que o mesmo agent saia duas vezes seguidas (opção ligada por padrão).
- Ver os últimos 10 sorteios. Os filtros e o histórico ficam salvos no navegador.
- Girar com a tecla **Espaço**.
- Fotos de cosplay com licença Creative Commons para alguns agents (veja [CREDITOS.md](CREDITOS.md)).

## Como rodar no seu computador

É um site estático, sem build e sem dependências. Basta abrir o `index.html` no navegador, ou servir a pasta:

```bash
python3 -m http.server 8000
# depois abra http://localhost:8000
```

## Como publicar no GitHub Pages

1. No GitHub gratuito, o Pages só funciona em repositório público: em **Settings > General > Danger Zone**, use **Change visibility** e escolha **Public**.
2. Em **Settings > Pages**, em **Build and deployment**, escolha **Deploy from a branch**, a branch `main` e a pasta `/ (root)`, e salve.
3. Em um ou dois minutos o jogo aparece em https://imrafaeldev.github.io/roleta-do-agent/

## Como incluir um agent novo

A lista fica em [`agents.js`](agents.js). Adicione uma linha com o nome e a classe:

```js
{ nome: "NovoAgent", classe: "duelista" },
```

Classes válidas: `duelista`, `iniciador`, `controlador`, `sentinela`.

A lista atual tem 30 agents (conferida em 21/12/2026; o mais recente é Hush).

## Estrutura

| Arquivo | Para que serve |
| --- | --- |
| `index.html` | Página do jogo |
| `style.css` | Visual (cores por classe, roleta, resultado) |
| `app.js` | Lógica do sorteio, filtros, animação e histórico |
| `agents.js` | Lista de agents e classes |
| `imagens.js` | Fotos com licença livre e seus créditos |
| `CREDITOS.md` | Autor e licença de cada foto |

## Aviso

Projeto de fã, sem fins lucrativos e sem nenhuma ligação com a Riot Games. VALORANT e os nomes dos agents são marcas da Riot Games, Inc. Este projeto não usa artes, ícones, logos nem fontes oficiais do jogo: o visual é original e usa apenas os nomes dos agents, além de fotos de cosplay com licença Creative Commons listadas em [CREDITOS.md](CREDITOS.md).
