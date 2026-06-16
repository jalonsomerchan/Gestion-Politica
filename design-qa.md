# Design QA

Reference: Product Design option 3, mobile card-game direction.
Prototype: http://127.0.0.1:8123/?v=card-redesign-2
Viewport: 390 x 844

## Checks

- In-game surface uses a dark parliamentary tabletop image asset.
- Top HUD keeps Popularidad and Turnos visible.
- Central event reads as a premium dossier/card with rarity, suit badge, impact values, art area, and only active rule chips when needed.
- Deck count moved into the hand header to reduce side-panel noise.
- Action hand renders as larger readable physical cards with category, cost, popularity/turn impacts, and tags.
- Cards are tappable, launch slowly toward the event card, show floating impact values, then the new event and drawn card animate in separate steps.
- No horizontal overflow at 390 px.

## Remaining Notes

- The goal is now clear in-game: finish the last turn with positive popularity.

final result: passed
