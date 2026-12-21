# Roleta do Agent

Não sabe com quem jogar a próxima partida de VALORANT? Gire a roleta e deixe a sorte escolher o seu agent.

Depois de ativar o GitHub Pages (veja abaixo), o jogo fica em https://imrafaeldev.github.io/roleta-do-agent/

## O que dá para fazer

- Girar a roleta e receber um agent aleatório, com nome, retrato e classe.
- Ver os retratos de todos os agents nos cartões da roleta, no resultado e no histórico.
- Escolher quais classes entram no sorteio: Duelistas, Iniciadores, Controladores e Sentinelas (uma, várias ou todas).
- Evitar que o mesmo agent saia duas vezes seguidas (opção ligada por padrão).
- Ver os últimos 10 sorteios. Os filtros e o histórico ficam salvos no navegador.
- Girar com a tecla **Espaço**.
- Efeitos: giro com freada dramática, brilho na cor da classe, faíscas e confetes na revelação, tremida e clarão.
- Fundo animado e interativo: rede de pontos que foge do mouse (ou do dedo no celular), grade em perspectiva, paralaxe e onda de choque na revelação, mudando para a cor da classe durante o giro.
- Sons gerados no próprio navegador, com botão para desligar. Quem usa "reduzir movimento" no sistema recebe uma versão sem animações fortes.

## Como rodar no seu computador

É um site estático, sem build e sem dependências locais. Como os retratos são carregados da Valorant-API, rode a pasta por um servidor local:

\`\`\`bash
python3 -m http.server 8000
# depois abra http://localhost:8000
\`\`\`

## Como publicar no GitHub Pages

1. No GitHub gratuito, o Pages só funciona em repositório público: em **Settings > General > Danger Zone**, use **Change visibility** e escolha **Public**.
2. Em **Settings > Pages**, em **Build and deployment**, escolha **Deploy from a branch**, a branch \`main\` e a pasta \`/ (root)\`, e salve.
3. Em um ou dois minutos o jogo aparece em https://imrafaeldev.github.io/roleta-do-agent/

## Retratos

Os retratos são associados automaticamente pelo nome do agent usando a API pública da [Valorant-API](https://valorant-api.com/), que disponibiliza imagens dos personagens. Assim, agentes adicionados ao catálogo da API podem receber seus retratos sem precisar cadastrar URLs manualmente no projeto.

## Como incluir um agent novo

A lista fica em [\`agents.js\`](agents.js). Adicione uma linha com o nome e a classe:

\`\`\`js
{ nome: "NovoAgent", classe: "duelista" },
\`\`\`

Classes válidas: \`duelista\`, \`iniciador\`, \`controlador\`, \`sentinela\`.

## Estrutura

| Arquivo | Para que serve |
| --- | --- |
| \`index.html\` | Página do jogo |
| \`style.css\` | Visual (cores por classe, retratos, roleta, resultado, histórico e animações) |
| \`app.js\` | Lógica do sorteio, filtros, animação, retratos e histórico |
| \`agents.js\` | Lista de agents |
| \`fundo.js\` | Fundo animado e interativo (canvas) |
| \`efeitos.js\` | Sons (Web Audio) e partículas (canvas), sem bibliotecas |

## Aviso

Projeto de fã, sem fins lucrativos e sem nenhuma ligação com a Riot Games. VALORANT e os nomes dos agents são marcas da Riot Games, Inc. As artes são disponibilizadas pela Valorant-API e pertencem aos respectivos titulares.
