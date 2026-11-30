# AI Orbs Gallery

Galeria de orbs reativos a áudio (microfone, áudio do sistema, arquivo ou voz simulada) para interfaces de voz e IA. Cada orb é um único fragment shader WebGL2 desenhado com um triângulo fullscreen, sem dependências e sem build.

## Recursos

- **Grid** com preview ao vivo (um único contexto WebGL compartilhado para todos os cards). Hover = estado *speaking*.
- **Estados**: `intro`, `idle`, `speaking`, `transition`, `thinking` e `auto` (fala quando detecta voz).
- **Configuração**: 3 cores + paletas, velocidade, reatividade, glow, detalhe e tamanho. Salvo no navegador.
- **Export de código**: um arquivo `.js` autocontido que registra o web component `<ai-orb>`, mais snippets HTML/React e um demo `.html`.
- **Export de vídeo**: grava qualquer estado em MP4 ou WebM (512/720/1080, 30/60 fps), com fundo de cor ou transparente (WebM, experimental).

## Rodar localmente

Precisa de um servidor estático (módulos ES não carregam via `file://`):

```bash
npx serve .
# ou
python3 -m http.server
```

## Publicar no GitHub Pages

O workflow `.github/workflows/pages.yml` publica a cada push na `main`.
Em **Settings → Pages**, selecione **Source: GitHub Actions**.

## Usar um orb exportado

```html
<script src="./ai-orb-abyss.js"></script>
<ai-orb orb="abyss" state="intro" style="width:240px;height:240px"></ai-orb>

<script>
  const orb = document.querySelector('ai-orb');
  orb.state = 'thinking';
  await orb.useMicrophone();          // ou:
  await orb.connectAudioElement(tts); // <audio> do seu TTS
  await orb.connectStream(stream);    // MediaStream (WebRTC etc.)
  orb.setLevel(0.6);                  // controle manual 0..1
</script>
```

## Adicionar um orb novo

1. Crie `src/orbs/<id>.js` exportando `{ id, name, description, defaults, labels, frag }`.
2. `frag` define `vec4 orb(vec2 p)`, que retorna cor **pré-multiplicada** (rgb, alpha). `p` vai de -1 a 1 no menor eixo; o raio base é ~0.6.
3. Adicione o import em `src/orbs/index.js`.

Partículas (opcional): adicione `points: { count, vert }`. O `vert` define
`void particle(int id, out vec3 pos, out float size, out vec4 color)`, calculado na GPU para cada ponto
(`pos` em unidades do orb, +z para o observador; `size` = diâmetro; cor pré-multiplicada).
Os pontos são desenhados com blend aditivo por cima do `frag`. Veja `src/orbs/particles.js`.

Uniforms e helpers disponíveis (veja `FRAG_HEAD` em `src/runtime.js`):

| Uniform | Significado |
|---|---|
| `uTime` | tempo (já acelera em speaking/thinking) |
| `uLevel uBass uMid uHigh` | áudio 0..1, já multiplicado pela reatividade e pelo estado |
| `uIdle uSpeak uThink uTrans` | peso de cada estado 0..1 (interpolado) |
| `uIntro` | progresso da intro 0..1 (escala/fade aplicados automaticamente) |
| `uColorA uColorB uColorC` | principal, profundidade, luz |
| `uGlow uDetail` | sliders 0..1 |
| `PX` | tamanho de um pixel em espaço do orb (antialias) |

Helpers: `noise3`, `fbm3`, `hash11`, `hash31`, `rot`, `glow`, `addLight`, `halo`, `thinkArc`, `transRing`.

### Geometria e tema (Glass, Dots)

Orbs com malha ou nuvem de pontos própria usam `geometry` no lugar de `frag` (veja `src/orbs/glass.js` e `src/orbs/meridian.js`, portados do voice-orb):

```js
geometry: {
  primitive: 'triangles',                 // ou 'points'
  grids: [{ nu: 160, nv: 80, kind: -1 }], // atributo aP = (u, v, kind); signed: v em -1..1; cells: grade de pontos
  passes: [1, 0],                         // valores de uPass desenhados em ordem
  blend: { dark: 'add', light: 'over' },  // quando não há post para o tema
  post:  { dark: 'bloom', light: 'bubble' },
  vert, frag,                             // shaders completos, sem o header (os uniforms já vêm declarados)
}
```

- `bloom` (escuro): cena aditiva em float + bloom em 1/4 da resolução. `uGlow` = força do bloom, `uDetail` = saturação.
- `bubble` (claro): cobertura tipo bolha de sabão + brilho colorido desfocado (`uGlow`), feito para fundo branco.
- `orbFit()` dá a escala de clip para uma forma de raio 1: `gl_Position = vec4(p.xy * orbFit() * d, 0, d - p.z)`.

Uniforms extras (todos os orbs recebem): `uLight` (0 escuro / 1 claro), `uMorph` (esfera → forma de *thinking* em 1.4 s; *transition* segura no meio), `uClock`, `uRot`, `uSpin`, `uFlow`, `uSpeakE` (envelope da voz), `uHue` (−1 IA falando, +1 usuário), `uPass`.

Tema: na galeria, o fundo claro do palco liga o visual claro. No export, `theme: 'auto' | 'dark' | 'light'` (config ou atributo `theme`); `auto` segue `[data-theme]` do `<html>` e depois `prefers-color-scheme`.

## Estrutura

```
index.html, styles.css
src/runtime.js   renderer WebGL2, estados, áudio, <ai-orb> (serializado no export)
src/export.js    geração de código e gravação de vídeo
src/app.js       grid + painel
src/orbs/        um arquivo por orb
```
