// Lista de agents e classes.
// Para incluir um agent novo, adicione uma linha em AGENTS com o nome e a classe.
// Classes válidas: "duelista", "iniciador", "controlador", "sentinela".
// Última conferência: 21/12/2026 (30 agents, o mais recente é Hush).

window.CLASSES = {
  duelista: { nome: "Duelista", plural: "Duelistas" },
  iniciador: { nome: "Iniciador", plural: "Iniciadores" },
  controlador: { nome: "Controlador", plural: "Controladores" },
  sentinela: { nome: "Sentinela", plural: "Sentinelas" },
};

window.AGENTS = [
  // Duelistas
  { nome: "Phoenix", classe: "duelista" },
  { nome: "Jett", classe: "duelista" },
  { nome: "Reyna", classe: "duelista" },
  { nome: "Raze", classe: "duelista" },
  { nome: "Yoru", classe: "duelista" },
  { nome: "Neon", classe: "duelista" },
  { nome: "Iso", classe: "duelista" },
  { nome: "Waylay", classe: "duelista" },
  { nome: "Hush", classe: "duelista" },

  // Iniciadores
  { nome: "Sova", classe: "iniciador" },
  { nome: "Breach", classe: "iniciador" },
  { nome: "Skye", classe: "iniciador" },
  { nome: "KAY/O", classe: "iniciador" },
  { nome: "Fade", classe: "iniciador" },
  { nome: "Gekko", classe: "iniciador" },
  { nome: "Tejo", classe: "iniciador" },

  // Controladores
  { nome: "Brimstone", classe: "controlador" },
  { nome: "Viper", classe: "controlador" },
  { nome: "Omen", classe: "controlador" },
  { nome: "Astra", classe: "controlador" },
  { nome: "Harbor", classe: "controlador" },
  { nome: "Clove", classe: "controlador" },
  { nome: "Miks", classe: "controlador" },

  // Sentinelas
  { nome: "Killjoy", classe: "sentinela" },
  { nome: "Cypher", classe: "sentinela" },
  { nome: "Sage", classe: "sentinela" },
  { nome: "Chamber", classe: "sentinela" },
  { nome: "Deadlock", classe: "sentinela" },
  { nome: "Vyse", classe: "sentinela" },
  { nome: "Veto", classe: "sentinela" },
];
