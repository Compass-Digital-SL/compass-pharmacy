# FOLDLINE design notes

Concept landing page by Compass Digital for a fictional Colombo pharmacy. The pharmacy is told as its own patient information leaflet: the kind folded inside a medicine box, read panel 01 to 06.

## Direction
- Swiss grid, mono-led. Hairline rules, crop marks, numbered sections (§01 to §06), flush-left type.
- One accent only, used for action and state: signal green.
- The 3D is a paper leaflet (six panels on a zigzag hinge chain) that unfolds as you scroll, with a blister pack beside it that pops one capsule per panel.

## Tokens
| Token | Value | Use |
|---|---|---|
| `--paper` | `#FFFFFF` | ground |
| `--ink` | `#0A0A0A` | text, rules |
| `--muted` | `#646464` | secondary text |
| `--hair` | `#E3E3E0` | grid hairlines |
| `--go` | `#00A86B` | accent, ticks, cross |
| `--go-ink` | `#007A4E` | accent text on white (AA) |

Type: Familjen Grotesk 500/600/700 for display, JetBrains Mono 400/500 for body, labels and the receipt slip. Both self-hosted woff2 (OFL).

## Signature parts
- **Story:** pinned stage; each panel unfolds, the camera frames it, then pushes into its photo, then pulls out to the next panel.
- **Nav:** command palette. Press `/` or the Find button, type to filter sections, Enter to jump. The header shows the current § number.
- **Form:** refill/request checklist A to D. Each tick prints a new line on a till-receipt slip with a code and barcode. Send opens WhatsApp or email with the slip; nothing is paid on the page.
- **Gallery:** contact sheet with a loupe; click a frame to view it large.

## Do
- Keep the green for action and state only.
- Keep every claim sample-labelled until the client supplies real details.
- Test the 3D on a real phone and laptop.

## Don't
- No prices, dosing, medicine advice or health claims.
- No second accent colour, no gradients, no rounded "app" cards.
- Don't reuse this font pair or palette on another Compass page.
