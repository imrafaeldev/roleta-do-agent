// Fotos de cosplay com licença livre, todas do Wikimedia Commons.
// Só entram aqui arquivos cuja página no Commons mostra a licença e cujo título
// diz qual agent aparece na foto. Agents sem foto livre usam o visual padrão.
//
// foco: onde enquadrar a foto no cartão.
//   x, y: posição em % (como background-position)
//   zoom: 1 mostra a largura toda; 2 amplia para mostrar só metade da foto
//
// Para incluir uma foto nova, confira a licença na página do arquivo no Commons
// e preencha todos os campos de crédito. Veja também CREDITOS.md.

window.IMAGENS = {
  Brimstone: {
    url: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/42/Cosplay_of_Brimstone_at_Cosplay_Verse_2022.jpg/500px-Cosplay_of_Brimstone_at_Cosplay_Verse_2022.jpg",
    titulo: "Cosplay of Brimstone at Cosplay Verse 2022",
    autor: "Chongkian",
    licenca: "CC BY-SA 4.0",
    licencaUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    pagina: "https://commons.wikimedia.org/wiki/File:Cosplay_of_Brimstone_at_Cosplay_Verse_2022.jpg",
    foco: { x: 50, y: 18, zoom: 1 },
  },
  Jett: {
    url: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/25/Jett_from_Valorant_Cosplay_at_Brussels_Comic_Con_2023.jpg/500px-Jett_from_Valorant_Cosplay_at_Brussels_Comic_Con_2023.jpg",
    titulo: "Jett from Valorant Cosplay at Brussels Comic Con 2023",
    autor: "Miguel Discart",
    licenca: "CC BY-SA 2.0",
    licencaUrl: "https://creativecommons.org/licenses/by-sa/2.0/",
    pagina: "https://commons.wikimedia.org/wiki/File:Jett_from_Valorant_Cosplay_at_Brussels_Comic_Con_2023.jpg",
    foco: { x: 55, y: 14, zoom: 1 },
  },
  Killjoy: {
    url: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/1e/Made_In_Asia_2022_-_Killjoy_from_Valorant_Cosplayer.jpg/500px-Made_In_Asia_2022_-_Killjoy_from_Valorant_Cosplayer.jpg",
    titulo: "Made In Asia 2022 - Killjoy from Valorant Cosplayer",
    autor: "Miguel Discart & Kiri Karma",
    licenca: "CC BY-SA 2.0",
    licencaUrl: "https://creativecommons.org/licenses/by-sa/2.0/",
    pagina: "https://commons.wikimedia.org/wiki/File:Made_In_Asia_2022_-_Killjoy_from_Valorant_Cosplayer.jpg",
    foco: { x: 45, y: 16, zoom: 1 },
  },
  Chamber: {
    url: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/00/N%C3%A4rCon_2026_-_Chamber_%26_Raze.jpg/500px-N%C3%A4rCon_2026_-_Chamber_%26_Raze.jpg",
    titulo: "NärCon 2026 - Chamber & Raze",
    autor: "Rose Abrams",
    licenca: "CC BY 4.0",
    licencaUrl: "https://creativecommons.org/licenses/by/4.0/",
    pagina: "https://commons.wikimedia.org/wiki/File:N%C3%A4rCon_2026_-_Chamber_%26_Raze.jpg",
    foco: { x: 0, y: 20, zoom: 2 },
  },
  Raze: {
    url: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/00/N%C3%A4rCon_2026_-_Chamber_%26_Raze.jpg/500px-N%C3%A4rCon_2026_-_Chamber_%26_Raze.jpg",
    titulo: "NärCon 2026 - Chamber & Raze",
    autor: "Rose Abrams",
    licenca: "CC BY 4.0",
    licencaUrl: "https://creativecommons.org/licenses/by/4.0/",
    pagina: "https://commons.wikimedia.org/wiki/File:N%C3%A4rCon_2026_-_Chamber_%26_Raze.jpg",
    foco: { x: 100, y: 20, zoom: 2 },
  },
};
