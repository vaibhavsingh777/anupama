# Aura Overdose: Bhaago Beta Bhaago 💀

Endless-runner parody game (three.js). You're a Gen Z student caught aura farming;
**Rizzu Ma'am** chases you through an Indian street yelling *"NALLA! NAKAARA!"*.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/ – deploy anywhere (Vercel, Netlify, GitHub Pages)
```

## How it plays

| Input | Desktop | Mobile |
|---|---|---|
| Change lane | ← → / A D | swipe left/right |
| Jump (barricades, thela carts) | ↑ / W / Space | swipe up |
| Slide (saree clotheslines) | ↓ / S | swipe down |
| Pause | P / Esc | ⏸ button |

- **Hit something once** → Ma'am closes in, shouts, red vignette for 7s.
- **Hit again while she's close** → *PAKAD LIYA!* Game over.
- Cows and autos block the lane (change lane); barricades/carts → jump; clotheslines → slide.
- **Aura orbs 💜** fill the Aura meter. Above 70% = **AURA FARMING x2** score.
  At 100% = **AURA OVERDOSED**: screen glitches, left/right controls flip, Ma'am closes in.
- Power-ups: 📜 Report Card shield (absorbs a hit), 🧲 Rizz Magnet, 📱 Ma'am ka phone (she backs off).
- Game over → share card PNG (Web Share on phones, download + copied caption on desktop) + WhatsApp button.

## Files

- `src/main.js` – game loop, spawning, collisions, chase logic, HUD, share card
- `src/models.js` – all low-poly models built in code (no asset files)
- `src/lines.js` – every shout line (edit here to add more)
- `src/audio.js` – synthesized SFX + text-to-speech shouts

## Before launch (recommended)

1. **Record real shouts.** TTS is a placeholder. Get a friend / voice actor to record
   "NALLA!", "NAKAARA!", etc. Do **not** clone or imitate any real actor's voice.
2. Set a real domain so the share card says `yourgame.in` instead of localhost.
3. Add an `og:image` (a share-card screenshot) so links preview nicely on WhatsApp/X.

## Legal guardrails (keep these)

- Original names/characters only – never "Anupama/Anupamaa", the actress's name, face, or voice.
- No show logos, theme music, or clips. Shout lines are original writing.
- Keep the footer disclaimer. Stay free/ad-free at launch; consult an IP lawyer before monetizing.
