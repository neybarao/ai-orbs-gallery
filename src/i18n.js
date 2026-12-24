// UI strings. Add a language by adding a key with the same fields.
export const STRINGS = {
  en: {
    audioSource: 'Audio source', srcSim: 'Simulated', srcMic: 'Mic', srcSystem: 'System', srcFile: 'File',
    inputLevel: 'Input level',
    lede: '{n} audio-reactive orbs for voice and AI interfaces. Each one has its own look for light and dark pages, a state for every moment of the conversation, and exports as one small file.',
    heroTitle: 'Orbs that listen, think and answer.', heroCta: 'Open the gallery', heroMic: 'Try it with your voice', another: 'show another',
    navGallery: 'Gallery', navUse: 'How to use', toggleTheme: 'Switch light and dark', prev: 'Previous orb', next: 'Next orb',
    galleryNote: 'Hover to hear one speak. Click to adjust and export.', filter: 'Filter', showState: 'State',
    cats: { all: 'All', glass: 'Glass', particles: 'Particles', lines: 'Lines', solid: 'Solid' },
    useTitle: 'One file, one tag', useBody: 'Every orb downloads as a single file with no dependencies. It follows the light or dark theme of your page, pauses when off screen and lowers its resolution if the device struggles.',
    stateInfo: { idle: 'Calm and breathing, waiting.', listening: 'The user is talking. Rings gather towards the orb with their voice.', thinking: 'Waiting for the model. Faster, with a light circling.', speaking: 'The AI is answering. The orb moves with its voice.', error: 'Something failed. A shake, then the colour drains.', intro: 'The entrance, once.', transition: 'A pulse between two moments.', auto: 'Listens or speaks by itself, following the audio.' },
    footer: 'Made by Ney Barão. WebGL2, no dependencies.',
    theme: 'Theme', themeAuto: 'Auto', themeLight: 'Light', themeDark: 'Dark',
    themeNotes: { auto: 'Code follows the page theme. Video follows the background colour.', light: 'Always drawn for a light page.', dark: 'Always drawn for a dark page.' },
    eco: 'Low power', ecoNote: '(30 fps, 1x resolution)',
    close: 'Close', bgDark: 'Dark background', bgLight: 'Light background', bgChecker: 'Transparency checker',
    look: 'Look', reset: 'Reset', export: 'Export', code: 'Code', video: 'Video',
    copySnippet: 'Copy snippet', downloadJs: 'Download .js', copyConfig: 'Copy config JSON',
    state: 'State', duration: 'Duration', size: 'Size', format: 'Format', background: 'Background',
    transparent: 'Transparent background', experimental: '(WebM, experimental)', driveLive: 'Drive with the live audio source',
    record: 'Record video', recording: 'Recording…',
    recordNote: 'Recorded in real time in your browser. Keep this tab visible while recording.',
    states: { intro: 'Intro', idle: 'Idle', listening: 'Listening', thinking: 'Thinking', speaking: 'Speaking', transition: 'Transition', error: 'Error', auto: 'Auto' },
    sliders: { speed: 'Speed', react: 'Reactivity', glow: 'Glow', detail: 'Detail', scale: 'Size' },
    colors: { colorA: 'Main', colorB: 'Depth', colorC: 'Light' },
    open: 'Open', original: 'Original', palette: 'Palette', unsupported: 'Unsupported',
    noWebgl: 'WebGL2 is not available in this browser.',
    permissionDenied: 'Permission denied.', micDenied: 'Microphone permission denied. Allow it in the browser settings.', micOn: 'Listening. Talk and the orbs react.', micEnded: 'Microphone disconnected.', noMic: 'No microphone found.', micBusy: 'The microphone is in use by another app.', audioFailed: 'Could not start audio.', playing: 'Playing',
    snippetCopied: 'Snippet copied', configCopied: 'Config copied', clipboardBlocked: 'Clipboard blocked — select the text manually.',
    videoReady: 'Video ready', recordFailed: 'Recording failed',
    orbs: {},
  },
  pt: {
    audioSource: 'Fonte de áudio', srcSim: 'Simulado', srcMic: 'Mic', srcSystem: 'Sistema', srcFile: 'Arquivo',
    inputLevel: 'Nível de entrada',
    lede: '{n} orbs reativos a áudio para interfaces de voz e IA. Cada um tem visual próprio para fundo claro e escuro, um estado para cada momento da conversa e sai em um único arquivo leve.',
    heroTitle: 'Orbs que ouvem, pensam e respondem.', heroCta: 'Abrir a galeria', heroMic: 'Testar com a sua voz', another: 'mostrar outro',
    navGallery: 'Galeria', navUse: 'Como usar', toggleTheme: 'Alternar claro e escuro', prev: 'Orb anterior', next: 'Próximo orb',
    galleryNote: 'Passe o mouse para ver o orb falar. Clique para ajustar e exportar.', filter: 'Filtro', showState: 'Estado',
    cats: { all: 'Todos', glass: 'Vidro', particles: 'Partículas', lines: 'Linhas', solid: 'Sólidos' },
    useTitle: 'Um arquivo, uma tag', useBody: 'Cada orb é baixado em um único arquivo, sem dependências. Ele segue o tema claro ou escuro da sua página, pausa quando sai da tela e reduz a resolução se o aparelho não acompanhar.',
    stateInfo: { idle: 'Calmo, respirando, à espera.', listening: 'O usuário está falando. Anéis se juntam ao orb com a voz.', thinking: 'Esperando o modelo. Mais rápido, com uma luz em órbita.', speaking: 'A IA está respondendo. O orb se move com a voz dela.', error: 'Algo falhou. Um tremor e a cor vai embora.', intro: 'A entrada, uma vez.', transition: 'Um pulso entre dois momentos.', auto: 'Ouve ou fala sozinho, seguindo o áudio.' },
    footer: 'Feito por Ney Barão. WebGL2, sem dependências.',
    theme: 'Tema', themeAuto: 'Auto', themeLight: 'Claro', themeDark: 'Escuro',
    themeNotes: { auto: 'O código segue o tema da página. O vídeo segue a cor de fundo.', light: 'Sempre desenhado para fundo claro.', dark: 'Sempre desenhado para fundo escuro.' },
    eco: 'Baixo consumo', ecoNote: '(30 fps, resolução 1x)',
    close: 'Fechar', bgDark: 'Fundo escuro', bgLight: 'Fundo claro', bgChecker: 'Ver transparência',
    look: 'Aparência', reset: 'Restaurar', export: 'Exportar', code: 'Código', video: 'Vídeo',
    copySnippet: 'Copiar snippet', downloadJs: 'Baixar .js', copyConfig: 'Copiar config JSON',
    state: 'Estado', duration: 'Duração', size: 'Tamanho', format: 'Formato', background: 'Fundo',
    transparent: 'Fundo transparente', experimental: '(WebM, experimental)', driveLive: 'Usar a fonte de áudio ao vivo',
    record: 'Gravar vídeo', recording: 'Gravando…',
    recordNote: 'Gravado em tempo real no navegador. Mantenha esta aba visível durante a gravação.',
    states: { intro: 'Intro', idle: 'Repouso', listening: 'Ouvindo', thinking: 'Pensando', speaking: 'Falando', transition: 'Transição', error: 'Erro', auto: 'Auto' },
    sliders: { speed: 'Velocidade', react: 'Reatividade', glow: 'Brilho', detail: 'Detalhe', scale: 'Tamanho' },
    colors: { colorA: 'Principal', colorB: 'Profundidade', colorC: 'Luz' },
    open: 'Abrir', original: 'Original', palette: 'Paleta', unsupported: 'Sem suporte',
    noWebgl: 'WebGL2 não está disponível neste navegador.',
    permissionDenied: 'Permissão negada.', micDenied: 'Permissão do microfone negada. Libere nas configurações do navegador.', micOn: 'Ouvindo. Fale e os orbs reagem.', micEnded: 'Microfone desconectado.', noMic: 'Nenhum microfone encontrado.', micBusy: 'O microfone está em uso por outro app.', audioFailed: 'Não foi possível iniciar o áudio.', playing: 'Tocando',
    snippetCopied: 'Snippet copiado', configCopied: 'Config copiada', clipboardBlocked: 'Área de transferência bloqueada. Selecione o texto manualmente.',
    videoReady: 'Vídeo pronto', recordFailed: 'Falha na gravação',
    orbs: {
      abyss: { description: 'Blob líquido que gira no espaço, com bordas elétricas finas e dobras translúcidas.', detail: 'Irregularidade' },
      solar: { description: 'Borda trançada em chamas, dobras que se contorcem e faíscas em estrela.', detail: 'Densidade das dobras' },
      violet: { description: 'Giroscópio de anéis luminosos girando em 3D em volta de um núcleo escuro.', detail: 'Inclinação dos anéis' },
      pastel: { description: 'Esfera desfocada com zonas pastel girando, que fica branca ao falar.', detail: 'Nitidez' },
      particles: { description: 'Esfera 3D de partículas que migram entre polos que mudam de lugar.', detail: 'Densidade de partículas' },
      spike: { description: 'Blob de grafite ondulante com uma grade de pequenos espinhos e luz fria de fundo.', detail: 'Densidade dos espinhos' },
      wire: { description: 'Membrana espelhada com dobras horizontais em movimento.', detail: 'Densidade das dobras' },
      globe: { description: 'Esfera de vidro com luz líquida correndo pela borda sobre meridianos suaves.', detail: 'Meridianos' },
      electric: { description: 'Globo de plasma: raios que serpenteiam do núcleo até o vidro e brilham no contato.', detail: 'Raios' },
      pip: { description: 'Um bichinho numa bolha de vidro: pisca, olha em volta e sorri quando fala.', detail: 'Expressividade' },
      eclipse: { description: 'Crescente de linhas finas dentro de uma esfera de vidro, com o miolo oscilando como um pião.', detail: 'Número de linhas' },
      halo: { description: 'Anel neon com uma maré de poeira violeta balançando pela borda interna.', detail: 'Densidade da poeira' },
      iris: { description: 'Esfera fluida e brilhante envolta em fitas sedosas que escapam do contorno.', detail: 'Fios da fita' },
      voxel: { description: 'Esfera de pinos quadrados que sobem e descem em ondas enquanto gira.', detail: 'Densidade dos pinos' },
      ink: { description: 'Blob preto brilhante de pinceladas em movimento que cresce ao falar.', detail: 'Aspereza das pinceladas' },
      cluster: { description: 'Aglomerado compacto de bolhas brilhantes que deslizam umas sobre as outras, refletindo luzes de estúdio.', detail: 'Número de bolhas' },
      coral: { description: 'Bola de cristais serrilhados que gira e se eriça ao falar.', detail: 'Nitidez das cristas' },
      nova: { description: 'Borda magenta elétrica em volta de uma esfera de poeira ciano à deriva.', detail: 'Densidade da poeira' },
      fiber: { description: 'Fios de cometa correndo em volta de uma esfera e se acumulando nos polos.', detail: 'Número de fios' },
      rose: { description: 'Esfera de vidro rosa com fumaça luminosa em volta de um núcleo quente, sobre pontos ondulantes.', detail: 'Quantidade de fumaça' },
      marble: { description: 'Bola leitosa e fosca com uma fita de cor torcendo por dentro.', detail: 'Nitidez' },
      frost: { description: 'Blob de gelo fosco com marcas que se movem e luz ciano atravessando, dentro de um anel fino.', detail: 'Profundidade das marcas' },
      silk: { description: 'Anel prateado de fios finos com ondas que se levantam e correm em volta.', detail: 'Número de fios' },
      scribble: { description: 'Pilha de traços tremidos feitos à mão em volta de um buraco escuro, sempre se redesenhando.', detail: 'Número de traços' },
      vortex: { description: 'Redemoinho de fios ondulados em espiral até um ponto brilhante.', detail: 'Número de fios' },
      drift: { description: 'Tigela de partículas vista de cima, com a poeira escorregando devagar.', detail: 'Densidade de partículas' },
      dots: { description: 'Esfera oca de pontos de vários tamanhos que gira e dá giros rápidos.', detail: 'Quantidade de pontos' },
      lattice: { description: 'Borda cromática em volta de duas famílias de fios neon que se entrelaçam.', detail: 'Quantidade de linhas' },
      aqua: { description: 'Esfera de vidro azul com véus de fumaça sedosa se dobrando por dentro.', detail: 'Dobras da fumaça' },
      glass: { description: 'Esfera de vidro com faixas de seda que vira um anel de tubos trançados ao pensar. Bloom no escuro, bolha de sabão no claro.', detail: 'Saturação' },
      meridian: { description: 'Esfera de pontinhos em meridianos que voam para formar um anel de corda ao pensar. Brilha no escuro, vira tinta no claro.', detail: 'Tamanho dos pontos' },
    },
  },
};

const KEY = 'ai-orbs:lang';
function initial() {
  try { const s = localStorage.getItem(KEY); if (s && STRINGS[s]) return s; } catch { /* storage unavailable */ }
  return (navigator.language || 'en').toLowerCase().startsWith('pt') ? 'pt' : 'en';
}
export let lang = initial();
export const t = (k) => STRINGS[lang][k] ?? STRINGS.en[k] ?? k;

export function setLang(l) {
  if (!STRINGS[l]) return;
  lang = l;
  try { localStorage.setItem(KEY, l); } catch { /* storage unavailable */ }
  applyStatic();
}

export function applyStatic(root = document) {
  document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  root.querySelectorAll('#langSeg button').forEach((b) => b.classList.toggle('on', b.dataset.lang === lang));
}

/** Orb text in the current language (falls back to the orb definition). */
export function orbText(def) {
  const o = STRINGS[lang].orbs[def.id] || {};
  return {
    description: o.description || def.description,
    detail: o.detail || (def.labels && def.labels.detail) || t('sliders').detail,
  };
}
