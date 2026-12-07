# songs — inglês cantando

Página de estudo para os filhos do Danilo (10 a 13 anos): toca uma música do
YouTube, mostra a letra em inglês com lacunas, e revela a tradução de cada
linha conforme a criança completa. **Não é produto**: não tem banco, login,
cobrança nem servidor. Criada em 07/12/2026.

## O que não se quebra

- **Letra e tradução nunca entram no repositório.** Letra de música tem dono. O
  repositório guarda só o catálogo (`songs.json`: artista, título, id do vídeo,
  id da letra no LRCLIB). A letra e a tradução chegam ao navegador na hora e
  ficam só no `localStorage` do aparelho. Nem em teste, nem em exemplo, nem em
  print commitado.
- **Sem build.** `index.html`, `estilo.css` e `app.js` escritos à mão, sem
  `npm`, sem `dist/`. Se aparecer vontade de pôr um bundler, o motivo tem que
  ser maior que "ficaria mais organizado".
- **Sem dado de criança.** Não há conta. O progresso (estrelas, ajuste de
  tempo) é do aparelho.
- **Se a letra ou a tradução não vier, a tela diz.** Nunca inventa linha nem
  tradução.

## Onde mexer

| arquivo | o que tem |
|---|---|
| `songs.json` | o catálogo. Não edite à mão para acrescentar: use o script |
| `scripts/adicionar.mjs` | confere vídeo e letra e acrescenta ao catálogo |
| `app.js` | lista, jogo, lacunas, dicas, tradução, teclado |
| `estilo.css` | tudo de visual; claro e escuro pelas variáveis do topo |
| `LICOES-HERDADAS.md` | o que foi medido antes da primeira linha, e o que ficou suposto |

## De onde vem cada coisa

| peça | fonte | observação |
|---|---|---|
| vídeo | YouTube IFrame API, em `youtube.com` | o id do vídeo é o id da música. **Não** use `youtube-nocookie.com`: ele ignora o login, e o Premium da família deixa de tirar os anúncios |
| letra com tempo | `lrclib.net/api` | casada com o vídeo pela **duração** |
| tradução | `translate.googleapis.com` (cliente `gtx`), reserva MyMemory | não é API oficial; fica em cache no aparelho |

## Acrescentar música

```powershell
node scripts/adicionar.mjs "https://www.youtube.com/watch?v=..."
```

O script recusa vídeo que não pode ser embutido e música sem letra com tempo, e
avisa quando a duração do vídeo e a da letra diferem em mais de 3 s (clipe com
introdução, apresentação ao vivo): nesses casos a letra sai do tempo, e o
melhor é procurar outro vídeo da mesma música. Prefira clipe ou áudio oficial;
vídeo "com letra" entrega a resposta.

Pela página também dá ("+ Adicionar música"), mas aí a música fica só naquele
aparelho.

## Testar

Servidor local pelo `launch.json` da raiz (`songs`, porta 8780), ou:

```powershell
python -m http.server 8780 --directory C:\Claude\songs
```

Não há teste automatizado. O que foi conferido à mão em 07/12/2026 está no
`README.md`.

## Publicação

GitHub Pages, do ramo `main`, raiz do repositório. A página leva `noindex`.
