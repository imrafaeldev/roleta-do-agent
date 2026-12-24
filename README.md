# Roleta do Agent

Não sabe com quem jogar a próxima partida de VALORANT? Gire a roleta e deixe a sorte escolher o seu agent.

Depois de ativar o GitHub Pages (veja abaixo), o jogo fica em https://imrafaeldev.github.io/roleta-do-agent/

## O que dá para fazer

- Girar um tambor de cassino em 3D e receber um agent aleatório, com nome, retrato e classe. O giro leva de 11 a 12 segundos, com freada de suspense.
- Ver a revelação em tela cheia: o agent entra em tamanho grande, com letreiro ao fundo, faíscas e paralaxe que segue o mouse.
- Escolher quais classes entram no sorteio: Duelistas, Iniciadores, Controladores e Sentinelas (uma, várias ou todas).
- Evitar que o mesmo agent saia duas vezes seguidas (opção ligada por padrão).
- Ver os últimos 10 sorteios. Os filtros e o histórico ficam salvos no navegador.
- Girar com a tecla **Espaço**.
- Sons gerados no próprio navegador, com botão para desligar.
- Ligar ou desligar as animações. Sem escolha do jogador, o site segue a opção "reduzir movimento" do sistema e troca o giro por uma transição curta.

## Como rodar no seu computador

É um site estático, sem build e sem instalação: o Three.js e a fonte já vêm na pasta. Os arquivos são módulos, então abra por um servidor local (abrir o `index.html` direto não funciona):

```bash
python3 -m http.server 8000
# depois abra http://localhost:8000
```

## Como publicar no GitHub Pages

1. No GitHub gratuito, o Pages só funciona em repositório público: em **Settings > General > Danger Zone**, use **Change visibility** e escolha **Public**.
2. Em **Settings > Pages**, em **Build and deployment**, escolha **Deploy from a branch**, a branch `main` e a pasta `/ (root)`, e salve.
3. Em um ou dois minutos o jogo aparece em https://imrafaeldev.github.io/roleta-do-agent/

## Retratos

Os retratos são associados automaticamente pelo nome do agent usando a API pública da [Valorant-API](https://valorant-api.com/), que disponibiliza imagens dos personagens. Assim, agentes adicionados ao catálogo da API podem receber seus retratos sem precisar cadastrar URLs manualmente no projeto.

## Como incluir um agent novo

A lista fica em [`agents.js`](agents.js). Adicione uma linha com o nome e a classe:

```js
{ nome: "NovoAgent", classe: "duelista" },
```

Classes válidas: `duelista`, `iniciador`, `controlador`, `sentinela`.

## Estrutura

| Arquivo | Para que serve |
| --- | --- |
| `index.html` | Página do jogo |
| `style.css` | Visual da interface sobre o palco e da roleta 2D |
| `app.js` | Sorteio, filtros, histórico e escolha entre 3D e 2D |
| `agents.js` | Lista de agents |
| `cena.js` | Palco 3D: câmera, luzes, cenário, pós-processamento e qualidade automática |
| `tambor.js` | Tambor, fita de cartões e animação do giro |
| `cartoes.js` | Desenho de cada cartão em textura |
| `revelacao.js` | Entrada do agent sorteado, faíscas e onda de choque |
| `roleta2d.js` | Roleta em faixa, usada quando não há WebGL |
| `comum.js` | Funções usadas pelos outros arquivos |
| `efeitos.js` | Sons (Web Audio) e partículas da roleta 2D |
| `libs/three/` | Three.js 0.188.0 (licença MIT) |
| `fontes/` | Barlow Condensed (licença OFL) |

Para ver a roleta 2D em qualquer navegador, abra com `?modo=2d` no fim do endereço.

## Aviso

Projeto de fã, sem fins lucrativos e sem nenhuma ligação com a Riot Games. VALORANT e os nomes dos agents são marcas da Riot Games, Inc. As artes são disponibilizadas pela Valorant-API e pertencem aos respectivos titulares.
