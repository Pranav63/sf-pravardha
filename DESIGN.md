# Design direction

## The idea: from paper to passage

Trade finance begins as paper. A letter of credit, a share certificate and a bill of lading are all engraved promises that let real goods cross real water. The site opens as one of those documents and turns into the voyage it makes possible.

One container ship carries the whole story:

| Section | What the visitor sees |
| --- | --- |
| Hero | An engraved certificate: guilloché border, gold rosette around the sun. A loupe follows the pointer and shows the real sea beneath the lines. |
| Introduction | The engraved lines swell until they become the sea at dawn. |
| Corporate structuring | The containers lift apart, then stow into order. |
| Trade finance advisory | Dusk. Gold light moves through the cargo. |
| Cross-border trade | The camera climbs until only the ship and its wake remain. |
| Outlook | The sea becomes a relief chart, and gold routes run from Ras Al Khaimah to India and Singapore. |
| Our people | Back to paper: Parul Gupta's portrait in an engraved frame. |
| Contact | Daybreak, with the ship under way. |

The picture is always an illustration. It does not show a client, a vessel or a completed transaction, and the footer says so.

## Colour

| Name | Value | Use |
| --- | --- | --- |
| Paper | `#dfeae1` | Security-paper green for light sections |
| Ink | `#0c3b2e` | Text and engraving on paper |
| Deep | `#04211a` | Dark sections and footer |
| Brass | `#d9ad52` | Routes, markers and rules |
| Mist | `#e8f1ea` | Text on dark |

## Type

Marcellus for display, drawn from Roman inscriptions, which suits certificates and stone. Manrope for reading text and controls. Both are bundled with the site.

## Rules

- The picture is the one bold element. Type and controls stay quiet.
- No labels above headings, section numbers, glass panels, card grids or arrows on buttons.
- On wide screens the subject sits beside the words. On upright screens it sits above them.
- Copy must stay readable over every frame. Move the subject first; darken behind the text second.
- Key phrases get a brass wash as the reader reaches them, one to three per paragraph. More than that and nothing stands out.
- Ras Al Khaimah, India and Singapore are always named together on the chart; the one being read about turns solid brass.
- The portrait is shown as supplied, without effects.
- Motion follows the visitor: scrolling moves the story, the pointer moves the loupe. The only movement of its own is the sea, the lights and the loupe before anyone touches it.

## Assets

- `public/images/relief.webp`: land height, coastline distance and sea depth, baked from [Mapzen terrain tiles](https://registry.opendata.aws/terrain-tiles/) (SRTM, GMTED2010, ETOPO1). The credit in the footer must stay.
- `public/images/voyage-still.jpg`: a frame of the live hero, used without WebGL and for link previews.
- `public/images/md_parul.webp`: compressed copy of the supplied portrait, `md_parul.png`.
- `src/components/Mark.tsx` and `public/favicon.svg`: the supplied logo, `pravardha-logo.jpeg`, redrawn as vector.
- Ship, sea, sky, border and rosette are drawn in code. No stock or generated images are used.
