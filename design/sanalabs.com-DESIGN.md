# Sana — cinema at speaking volume

## Overview

A light, film-led identity for ambitious software and the people behind it. Black grotesk type and paper-white space keep the density low, while broad cinematic images bring in warm interiors, blue-green clothing and the occasional pastel glow. The effect is more like an editorial film with a spare title sequence than a dashboard or a luxury editorial.

### Essentials

- The opening is a film title, not a billboard: set a two-line 36px/1.1 statement at weight 450 across the middle of a full-viewport scene, using white in difference blend so letters flip across the silhouette.
- Proof lives in the image, not in its own banner: line the bottom of the opening with a single row of seven evenly spaced monochrome marks at desktop scale. Without customer marks, use a smaller set of truthful affiliations or concise proof labels in the same position and tonal treatment.
- Actions look like ink lozenges: white sentence-case labels at 14px inside compact, roughly 37–38px-high black buttons with 32px corners. The opening keeps its action in the navigation rather than interrupting the film.
- Color lives predominantly in the frame: the default page chrome stays off-white, white and black, with hues coming from the clothing, furniture and soft-focus product stages. An entire acid-lime band is a culture-page exception, not a general-purpose CTA color.
- Capability copy is light enough to let a single scene carry the chapter: pair an unboxed three-up icon-and-copy strip with a broad media stage, about ten grid columns wide. Even without motion media, stage a still or a single working product interaction at this scale.
- Finish the selling with one substantial image, then get out of the way: the landing close hands directly to a same-canvas directory with three link columns on the right and a mostly empty left half, not a second sales pitch.

## Colors

### Neutral

| Name | Value | Token | Roles | Use |
| --- | --- | --- | --- | --- |
| Ink | `#000000` | `--color-ink` | text, action, accent | Primary type, monochrome marks and filled action pills. |
| Intro ink | `#313131` | `--color-support` | text | Black at 80% over off-white for the short chapter introduction, darker than feature explanations. |
| Faded ink | `#626262` | `--color-secondary` | text | Black at 60% over off-white for micro-feature explanations and footer links. Over white this reads #666666. |
| Off-white | `#f5f5f4` | `--color-canvas` | background | Continuous default marketing canvas, including the directory footer. |
| Studio white | `#ffffff` | `--color-white` | background, surface, text | Scrolled navigation, inner-page canvas, inverse label and difference-blended opening type. |

### Page-type variants

| Only for | Name | Value | Token | Roles | Use |
| --- | --- | --- | --- | --- | --- |
| recruiting principles | Electric lime | `#cdfe00` | `--color-culture-lime` | background, accent | One uninterrupted, full-width band against otherwise white chapters. |
| pricing calculators | Select outline | `#b6b6b6` | `--color-select-edge` | border | Thirty percent near-black (10,10,10) over white; the focused border is visibly darker. |
| editorial video grids | Play smoke | `#cccccc` | `--color-play-smoke` | surface | Black at 20% over a blurred thumbnail; this value is its appearance on white, not an opaque fill. |
| editorial and testimonial carousels | Idle track | `#e6e6e6` | `--color-control-track` | surface | Black at 10% over white before layering on a washed control surface. |
| editorial and testimonial carousels | Control wash | `#f2f2f2` | `--color-control-wash` | surface | Black at 5% over white for carousel control clusters; the underlying band can warm it. |
| pricing questions | Faint row edge | `#f3f3f3` | `--color-faint-rule` | border | Five percent near-black (10,10,10) over white, for row separation. |
| pricing proof | Warm sand | `#f6f5f4` | `--color-sand` | background, surface | Full-width quote band and the inset behind quote text. |
| pricing directories | Panel wash | `#f8f8f8` | `--color-wash` | surface | Three percent near-black (10,10,10) over white, for broad integration and assurance panels. |

## Typography

- **Sana Sans** — Marketing headlines, prose, labels and controls. Clean contemporary grotesk with compact spacing, generous lowercase and a subtle rather than bold step between roles. OpenType features: "kern". If unavailable, use **Inter**. Use variable weights 400–500 and retain optical line breaks; tune width only if the film title no longer balances. Font stack: "Sana Sans", "Inter", sans-serif.

| Recipe | Font | Weight | Size | Line height | Tracking | Use |
| --- | --- | --- | --- | --- | --- | --- |
| display | Sana Sans | 450 | 36px | 1.1 | -0.015em | Default film statement and product chapter headings; inverse and blend at the opening only. |
| body | Sana Sans | 400 | 16px | 1.5 | normal | Intro support, feature explanations, prose and editorial caption pairs. |
| label | Sana Sans | 500 | 16px | 1.5 | normal | Sentence-case chapter identifiers, feature headings and question rows. |
| small-action | Sana Sans | 500 | 14px | 1.4 | normal | Small navigation and compact primary action labels. |
| caption | Sana Sans | 450 | 14px | 1.4 | normal | Footer links and testimonial attribution or directory entries. |

### Page-type variants

| Only for | Recipe | Font | Weight | Size | Line height | Tracking | Use |
| --- | --- | --- | --- | --- | --- | --- | --- |
| company and recruiting introductions | editorial-display | Sana Sans | 450 | 66.9px | 0.95 | -0.01em | Black-on-white mission line or two-line invitation. |
| pricing headings and office image selectors | utility-heading | Sana Sans | 450 | 48px | 1 | -0.02em | Product name at a pricing opening, centered reassurance headings, or stacked white place names on photography. |
| recruiting quotes and pricing results | pull-line | Sana Sans | 500 | 22px | 1.2 | -0.01em | Standalone maxim, portrait quote, or two-line pricing prompt and result. |
| recruiting proof close | italic-proof | Sana Sans | 500 italic | 22px | 1.2 | -0.01em | One centered framing sentence preceding an institutional mark grid. |
| company and recruiting actions and pricing directory links | editorial-action | Sana Sans | 400 | 16px | 1.4 | normal | Longer editorial action labels, including the light utility pill. |
| pricing calculators | field-label | Sana Sans | 440 | 14px | 24px | normal | Visible label just above a select. |
| pricing calculators | field-value | Sana Sans | 400 | 14px | 24px | normal | Selected value or neutral prompt inside a select. |

**Notes:**

- The default title wins by placement and contrast, not by size or boldness. In ordinary chapters the same recipe turns black; the eyebrow is a small sentence-case label, never a letterspaced all-caps badge.
- The hierarchy uses small weight changes: 400 for explanation, 450 for headings, 500 for short labels. Headings use negative tracking, utility and body lines stay normal.

## Layout

**Density:** Airy between groups, compact inside them: a title and its own explanation read as a unit, then the next group gets a distinct pause.

### Spacing

| Value | Use |
| --- | --- |
| 2px | Feature title to description. |
| 8px | Icon-to-label gap and vertical gaps in footer links. |
| 16px | Chapter title to support and horizontal padding of black action pills. |
| 20px | Principal column gutter and support-to-action spacing. |
| 24px | Default grid row gap; editorial headline-to-action or carousel card gap. |
| 32px | Desktop side inset; gaps in a centered recruiting intro. |
| 40px | Common section padding on white pages and footer top. |
| 48px | Editorial action-to-image or calculator control-to-result break. |
| 64px | Start of a product chapter or large editorial title-to-media transition. |
| 120px | Deep buffer after the final product media or at the bottom of the lime band. |

### Containers and grids

- **Desktop frame**: max width 1496px · 12 columns · gap 20px · side padding 32px. Centered rail for navigation, content and footer. Full bleed is reserved for opening film and uninterrupted bands.
- **Film title measure**: max width 800px. Center the statement over the subject, not over a peripheral empty half.
- **Chapter demonstration**: 10 columns. Span the middle ten tracks of the twelve-track frame; 1143px wide at desktop reference size.
- **Chapter intro measure**: max width 450px. Compact central column for the chapter label, title, support line and action.
- **Feature strip**: 3 columns · gap 20px. Centered items up to 327px each; narrower than the media stage.
- **Pricing split** (only for pricing openings): 2 columns · gap 20px · side padding 32px. Calculator on the left, with a looser checked benefit list to the right.

## Corner radius

| Only for | Element | Radius |
| --- | --- | --- |
|  | Primary action | 32px |
|  | Chapter media | 16px |
| pricing calculators | Pricing select | 12px |
| pricing proof and directories | Panel and quote card | 24px |
| editorial media grids and office galleries | Video and office thumbnail | 8px |
| editorial video grids | Playback disk | 50% |

## Surfaces and depth

### Shadows

| Only for | Name | Value | Use |
| --- | --- | --- | --- |
| testimonial carousels | Quote-card edge and lift | `0px 0px 0px 1px rgba(10, 10, 10, 0.05), 0px 2px 4px 0px rgba(10, 10, 10, 0.08)` | Gentle outline and just enough depth to separate white from sand. |

### Surfaces

#### Off-white canvas · level 0

**Use:** Default landing chapters and their footer.

**CSS:** `background: #f5f5f4`

**Observed:** Unbroken field without alternating section backgrounds.

**Transfer:** Use spacing, not colored section dividers, to signal a new capability.

#### Atmospheric film field · level 0

**Use:** Backplate for the opening title.

**CSS:** `overflow: hidden; position: relative`

**Observed:** Edge-to-edge, hard-edged moving or still imagery with a pale perimeter and a dark human-scale mass in the middle.

**Transfer:** Make a single photographic or constructed stage, not a split column behind the title.

#### White editorial canvas · level 0

**Only for:** pricing, recruiting and company pages

**Use:** Text-first and utility-heavy compositions.

**CSS:** `background: #ffffff`

#### Sand band · level 0

**Only for:** pricing proof

**Use:** Back the testimonial rail and its control cluster.

**CSS:** `background: #f6f5f4; padding: 40px 0px`

#### Lime manifesto · level 0

**Only for:** recruiting principles

**Use:** Interrupt a white editorial story at chapter scale.

**CSS:** `background: #cdfe00; padding: 80px 0px 120px`

**Observed:** The vivid fill runs edge to edge; inside, two columns of text are separated by 18px, with 1px rgba(17, 17, 17, 0.1) row-top rules, 16px row insets and 8px title-to-explanation.

#### Gallery scrim · level 1

**Only for:** office galleries

**Use:** Keep the bottom thumbnail controls legible over real interiors.

**CSS:** `background-image: linear-gradient(rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.2) 100%); padding: 32px; height: 135px`

**Observed:** Only the lower strip carries this gradient; the image remains the main surface.

## Components

### Fixed navigation

**Use:** Keep group navigation and the single global action available.

**CSS:** `position: fixed; height: 56px; background: #ffffff; z-index: 1000`

**Text style:** `small-action` — Sana Sans 500 · 14px/1.4

**Observed:** White when scrolled; image shows through at the film opening. Small mark left, three centered labels with down chevrons, ink lozenge right. The inner structure uses 120px end rails bracketing a flexible middle. The expanded menu is a white, hairline-edged plane with link groups and rounded editorial feature panels.

**Transfer:** Use a short family/category label rather than a row of equally loud navigation buttons.

### Ink action

**Use:** Default chapter action and global conversion.

**CSS:** `background: #000000; color: #ffffff; border-radius: 32px; padding: 10px 16px 7px; display: inline-flex`

**Text style:** `small-action` — Sana Sans 500 · 14px/1.4

**Observed:** Text only, tight to the label. The fixed-bar version stays around 38px tall. Company and recruiting actions switch to editorial-action; the pricing directory secondary action uses black text on a 5% black wash.

**States:** Declared: hover opacity 0.6.

### Feature micro-column

**Use:** Name a benefit in the chapter strip.

**CSS:** `max-width: 327px; padding: 0px 20px; row-gap: 2px; text-align: center`

**Text style:** `label` — Sana Sans 500 · 16px/1.5

**Observed:** Small black pictogram and label share a centered line with 8px between them; body copy follows in faded ink. No panel behind it.

### Directory footer

**Use:** End with wayfinding rather than a sales block.

**CSS:** `padding: 40px 0px 24px`

**Text style:** `caption` — Sana Sans 450 · 14px/1.4

**Observed:** Inherit the canvas. Two equal main halves: mark and low-set newsletter link on the left, three 20px-gutter columns on the right, with small-action weight for group names and faded links with 8px item gaps. A low metadata row aligns ownership and copyright left, socials beneath the link start.

**States:** Declared: hover footer-link opacity 1.

### Calculator select

**Only for:** pricing calculators

**Use:** Collect one pricing variable per row.

**CSS:** `background: #ffffff; border: 1px solid rgba(10, 10, 10, 0.3); border-radius: 12px; min-height: 44px; padding: 7.5px 7.5px 2px`

**Text style:** `field-value` — Sana Sans 400 · 14px/24px

**Observed:** Separate field-label above each full-width select; small down chevron at the far edge. The result is a text pair below, not a plan card.

**States:** Seen: focused field has a stronger border, approximately rgba(6, 6, 6, 0.407).

### Inset quote card

**Only for:** testimonial carousels

**Use:** Put customer speech in a horizontal proof rail.

**CSS:** `background: #ffffff; border-radius: 24px; box-shadow: 0px 0px 0px 1px rgba(10, 10, 10, 0.05), 0px 2px 4px 0px rgba(10, 10, 10, 0.08); padding: 24px 24px 64px; width: 443px`

**Text style:** `body` — Sana Sans 400 · 16px/1.5

**Observed:** A 16px-radius sand insert holds the quote with a 40px inset. A 48px circular, white-ringed portrait straddles its lower edge; the caption gives a muted name above a darker role. Cards sit 24px apart and the rail bleeds at both edges.

### Carousel control capsule

**Only for:** editorial and testimonial carousels

**Use:** Show position and let readers pause a moving rail.

**CSS:** `background: rgba(0, 0, 0, 0.05); border-radius: 34px; padding: 8px 20px 9px`

**Observed:** 6px idle dots, then one expanded 80px track with a black progress fill. Separate circular pause control beside the capsule, not on top of the pictures.

### Assurance directory panel

**Only for:** pricing reassurance

**Use:** Pair short assurance copy with an inventory of tools or controls.

**CSS:** `background: rgba(10, 10, 10, 0.03); border-radius: 24px; padding: 32px`

**Text style:** `label` — Sana Sans 500 · 16px/1.5

**Observed:** Short descriptor and optional light pill at left; at right, three columns of icon-name rows in caption type. Use 20px marks in 40px white rounded tiles; only recognizable partner emblems bring their own color.

### Question row

**Only for:** pricing FAQs

**Use:** One collapsed objection per line.

**CSS:** `border-top: 1px solid rgba(10, 10, 10, 0.05); padding: 16px 90px 32px 0px; position: relative`

**Text style:** `label` — Sana Sans 500 · 16px/1.5

**Observed:** Full-width unboxed disclosure, with a small down chevron at the right edge. Expanded text belongs under its own question.

### Playback disk

**Only for:** editorial video grids

**Use:** Mark a playable interview still.

**CSS:** `width: 48px; height: 48px; border-radius: 50%; background: rgba(0, 0, 0, 0.2); backdrop-filter: blur(40px)`

**Observed:** Centered over each still, with a white triangle. Keep the name and credential as two plain body lines below the picture, not over it.

## Imagery and graphics

### Backlit human-scale opening

**Use:** Main landing stage behind the film title and proof marks.

**Observed:** One person in side/back view, looking down at a handheld device, dark navy and near black against an almost empty warm gray studio field. The head sits just below the nav, the body fills the center and runs off the bottom. The lighting is diffuse and directional, not a hard spotlight or a gradient wash across copy.

**Transfer:** Use a backlit photograph of a real task or, at minimum, a single cropped dark object with believable volume against a warm gray field. Keep the perimeter open and compose a large dark-to-light boundary through the title measure.

**Build:** Fill the stage with a cover layer. For a constructed still, back it with a broad warm-gray radial light centered around 60% 22%, using rgba(245, 244, 237, 0.85) near the center fading to clear over a muted stone base. Put a tall original silhouette over it around center, roughly one third of stage width and over 90% of its height, anchored past the bottom. Give the silhouette a midnight-blue shaded side and a narrow, soft reflected edge; keep texture and glow subordinate to the silhouette.

### Human-to-interface demonstration

**Use:** The main object of a product chapter, including the landing close.

**Observed:** Large rounded landscape frames alternate intimate photos of people using a laptop or phone with product UI. Pale space, softly lit skin and a single dense textile accent (teal knit or a blue sofa) carry the color. A lone white input bar or a line of white task text can cross the photograph. Interface moments use a soft blue-lavender-pink surround rather than a hard device bezel.

**Transfer:** Show one action with a close crop of it in use, and one readable interface element. If you cannot film it, pair a still-life work surface with a faithful interaction mockup, or make the interaction the sole focal object in a softly colored frame.

**Build:** Clip the landscape frame at about 16px. For the UI moment, layer three broad radial fields on a pale blue base: soft lavender at left, muted rose near the upper middle, cool sky blue at right. Use translucent stops fading to transparent past roughly two thirds of each ellipse; place the crisp window or single action strip above, without the glow crossing its text.

### People in places

**Only for:** company and recruiting stories or pricing image breaks

**Use:** Bridge between prose, proof and utility sections.

**Observed:** Documentary rather than posed: a reclining phone user among gray upholstery, cobalt art and orange textiles; a wide profile film still against pale light; a warmly toned portrait with the subject to the right and quote space to the left; or an over-the-shoulder laptop at a brown wooden table. Interiors show curtains, timber, books and plants rather than glass-office stock imagery.

**Transfer:** Frame a specific person mid-task in a believable lived-in setting. Keep one dominant subject and allow real materials to supply the accents.

### Unmatched photo prints

**Only for:** recruiting and company culture

**Use:** Give an organization a tactile, human interlude.

**Observed:** Recruiting uses scattered small candid prints, mixed portrait and landscape, monochrome alongside slightly faded color, with slight tilts over white. A company gallery instead runs larger upright images in a horizontal strip with inconsistent print proportions and occasional dark film edges.

**Transfer:** Sequence real moments rather than interchangeable headshots. On a scattered sheet, offset the rows and let the viewport clip peripheral prints; on a gallery strip, keep vertical edges straight but preserve each image’s ratio.

### One-line character interlude

**Only for:** company story editorial rows

**Use:** Counterweight plain prose with a small playful illustration.

**Observed:** Small unfilled black outline characters in motion or using a laptop, isolated on white at opposite edges of split text rows. Dot eyes, rounded irregular contours, no scene backing.

**Transfer:** Invent a simple gesture that relates to the new subject, with no resemblance required to the original character.

**Build:** In an approximately 220px square SVG, draw one loose asymmetric contour and two or three limb or prop paths with a thin black rounded stroke, no fill. Add two tiny facial marks and leave the surrounding half-column empty.

### Icons

**Observed:** Monochrome pictograms often use filled SVG paths that read as thin outlines; 16px for small disclosure/chevron details, 20px for feature symbols, 24px for larger controls. The feature symbol precedes its label, and a video card uses a white filled triangle.

**Transfer:** Choose icons for literal task distinctions, not as ornamental color chips. Use full-color marks only when they identify an actual integration.

## Section recipes

How recurring sections are built.

### First screen: Film title opening

**Observed:** At 1440px wide the first 900px is one edge-to-edge Atmospheric film field. Back to front: cover photography, a foreground silhouette occupying roughly the middle third and nearly the full height, then a centered 800px title measure roughly halfway down, and a single lower row of seven proof marks on the image. White text sits in a difference-blended layer so it appears dark on pale surroundings and light on the body. The Fixed navigation overlays the same image at top, with a right-hand Ink action. There is no distinct hero supporting paragraph or central button; the two-sentence title does both jobs, and the next chapter begins below the fold.

**Transfer:** Compose an original task scene or built still from Backlit human-scale opening before writing the title; balance the lines so they cross the subject. If live blending threatens readability, use two contrast treatments masked to the image boundary. For pricing move the promise into a left-aligned calculator heading; for editorial and hiring use the centered white opening recipe.

**Avoid:** Do not put a large bold sales slogan and two conversion buttons on a darkened photo, or tuck the subject beside a separate text panel.

**Text style:** `display` — Sana Sans 450 · 36px/1.1 · tracking -0.015em

### Capability chapter

**Observed:** Start 64px into the Off-white canvas with a label over a centered display heading, then 16px to a body line in Intro ink and 20px to an Ink action. Roughly 97px after the intro block, place three Feature micro-columns; the chapter lands on the middle-ten-track Human-to-interface demonstration.

**Transfer:** Use the label for the product or capability family, the headline for a result, and the strip for distinct actions. Give the stage more visual weight than all three micro-columns combined.

**Text style:** `display` — Sana Sans 450 · 36px/1.1 · tracking -0.015em

### Image-to-directory close

**Observed:** The final large demonstration gives way to the Directory footer on the same light field, with 120px bottom padding on the chapter. Other page types use the same handoff after questions, a centered proof grid, or a video shelf. No contrasting CTA slab separates content from navigation.

**Transfer:** Let the last substantial block resolve the page’s purpose. Preserve the long release into the sparse directory even if that block is smaller than a film.

### White editorial opening

**Only for:** company and recruiting introductions

**Observed:** Start the centered text group at about 100px from the top. Company variant puts a small label over one broad editorial-display line, then a pill 24px below and a near-full-width landscape image 48px after the pill. Recruiting constrains the title to 650px for two lines, uses two 32px gaps around the support paragraph, then gives the fold to scattered prints rather than one banner.

**Transfer:** Choose the large single image for a story about a mission, the uneven print field for a story about people.

**Text style:** `editorial-display` — Sana Sans 450 · 66.9px/0.95 · tracking -0.01em

### Calculator and reassurance

**Only for:** pricing pages

**Observed:** Left-align the label and utility-heading on white. At desktop the form and checked inclusion list sit side by side; two Calculator selects precede the pull-line result with a 48px break. After proof, a centered label and utility-heading introduce two stacked Assurance directory panels, followed by a broad observational photo. The last content section is a centered FAQ heading with a run of Question rows and a deep white buffer.

**Transfer:** Give the real purchase inputs and result priority; use check rows for included capabilities instead of inventing tier cards. Put objections after reassurance, not in the calculator.

### Recruiting color interruption

**Only for:** recruiting narratives

**Observed:** A full-width environmental portrait sets white pull-line text and a small two-line attribution opposite the subject. Cut directly to Lime manifesto: left-aligned display lead, a long breath, then two columns of short ruled entries. Return to white framing for the office gallery, using overlaid 48px place names and bottom-centered 125×71px photo selectors with 18px gaps. The active thumbnail gets a thin translucent white edge.

**Transfer:** Use one abrupt accent band between image-led scenes. A place gallery can become a team or studio tour, with the photograph changing as the active name and thumbnail change.

### Split editorial and portrait rail

**Only for:** company stories

**Observed:** Use 50/50 rows with an outline drawing opposite short prose; a nearly invisible divider precedes the next pair, where a display statement and Ink action face a directory of plain text. Follow with Unmatched photo prints in rail form, then center the Carousel control capsule beside another small action.

**Transfer:** Alternate the visual weight of successive rows. Useful facts, not fake dashboard data, should balance the statement.

### Editorial video close

**Only for:** company stories with an interview library

**Observed:** Center a display heading, leave 64px, then use four equal columns with 20px gutters. Each landscape still is about 329×206px, has 8px corners and a Playback disk; start left-aligned caption text 12px below it.

**Transfer:** Use interview stills with recognizable faces; caption the person first, the reason to listen second.

**Text style:** `display` — Sana Sans 450 · 36px/1.1 · tracking -0.015em

## Page flow

**Storyline:** Promise → tangible scene or useful interaction → proof and explanatory chapters → final useful block → directory.

### Default product or brand landing: make an ambitious promise feel tangible

1. **Promise and social proof** — Full-viewport contrast-blended statement, with marks across the bottom of the same scene.
2. **Capability and demonstration** — Repeat the central label, compact claim and button, three mini-benefits and broad demonstration for distinct offerings or jobs.
3. **Closing proof and wayfinding** — Finish the last demonstration on the page canvas, allow a generous pause, then go straight to the directory.

**Transfer:** Keep the cinematic framing and compact chapter language; the number and placement of capability chapters follow the product.

### Pricing: help a buyer get oriented and resolve practical objections

1. **Pricing interaction** — White calculator split: small context label, left title and selects, checked inclusions opposite.
2. **Social proof** — Sand rail of inset quote cards, circular attribution portraits and timed controls.
3. **Reassurance** — Centered heading over two soft directory panels; full-width rounded in-use photo below.
4. **Objection handling and wayfinding** — Centered FAQ title, ruled disclosure rows and a white directory, without a final sales banner.

**Transfer:** Name inputs that actually drive the price; use the proof rail and panels to support understanding, not hide the result.

### Recruiting: invite people to imagine the work and the company around it

1. **Invitation** — Centered compact text opening and pill, then scattered candid prints.
2. **Context and testimony** — Isolated maxim, narrow prose, wide film and full-bleed portrait quote.
3. **Operating philosophy and place** — Acid-lime ruled chapter followed by a neutral-framed photographic location gallery.
4. **Closing action and credentials** — Two-column call to apply, then an italic proof line over two rows of six monochrome marks before the directory.

**Transfer:** Use real working moments and distinguish the final action from subsequent credential proof.

### Company story: state the mission, show its human texture and offer deeper editorial material

1. **Mission** — Large centered statement above a small pill and a broad landscape still.
2. **Context** — Split prose and outline illustration; statement and useful directory details across the next row.
3. **Human proof and action** — Oversized documentary image rail, timed controls and a small adjacent invitation.
4. **Further exploration and wayfinding** — Four playable portrait stills with name and credential captions, then the ordinary directory.

**Transfer:** Give the mission visual proof and leave a small collection worth exploring instead of repeating it in a last headline.

## Writing

Plainspoken about the mechanics, ambitious about the outcome. Warmth comes from a human point of view and a telling detail, not from hype or cute interface patter.

**Do not copy:** Use original artwork, photography, marks and product UI. Do not reuse source brand names, mission language, customer or employment claims, affiliations, quotes, or figures as facts about the new product. The examples below show the pattern only; write new copy for the new product.

- **Addressing the reader:** Use ‘we’ for identity and commitments; name the product or use a direct verb for what it does. Use ‘you’ and ‘your’ when describing a practical task or answering a buyer’s question.
- **Rhythm:** Short sentence-case headings followed by one concrete line. A complete sentence can stand alongside a deliberate fragment; reserve longer prose for a story or quotation.

| Role | Pattern | Typical length | Examples of the pattern |
| --- | --- | --- | --- |
| Film statement | Two simple sentences: identify the organization, then name the human outcome and its context. | About 15–22 words | “We’re Workday’s AI lab. We augment human potential, starting with how people work and learn.” |
| Chapter headline | Name the domain directly or state what the product gets done. | 4–7 words | “AI for enterprise learning”<br>“AI that gets work done right” |
| Feature caption | Short verb-led title, then a grounded output or a compact sequence of results. | 3–6 words for title; one or two short sentences below | “Meets every learner”<br>“[Brand] Learn answers, coaches, and personalizes each experience.” |
| Action | Name the next small commitment, not the entire promise. | 1–4 words | “Explore”<br>“See open positions”<br>“Join the mission” |
| Buyer objection | Ask it the way the person buying would ask it. | 4–12 words | “How is pricing calculated?”<br>“Are implementation and onboarding an added cost?” |

**Words and phrasing to use:** work; build; learn; connect; get it done; what’s next

**Avoid:** revolutionary; game-changing; unleash; best-in-class; click here

**Rules:**

- Pair an abstract promise with a concrete task as soon as possible.
- Use everyday verbs for capabilities; let the demonstration supply technical detail.
- Reserve short fragments for proof beats and genuine emphasis, not for every heading.
- Use role and affiliation in captions as context, rather than an added marketing slogan.

## Do's and Don'ts

### Do

- Set standard chapter labels at 16px and action labels at 14px; use weight rather than capitals to distinguish them.
- Use 32px desktop side gutters and 20px track gaps so image widths and text alignments feel related.
- Keep a roughly 450px-wide measure for short centered product introductions.
- Set feature descriptions to 60% black and the centered introduction to 80% black.
- Give images the broad ten-track stage rather than multiplying tiny mockups.
- Keep open link groups compact at 14px/1.4 with 8px row gaps.
- Place the active carousel progress inside the elongated dot and the pause in a separate disk.

### Don't

- Do not push the regular 450-weight titles to heavy bold for emphasis.
- Do not turn the unboxed benefit strip into three edged white tiles.
- Do not apply the recruiting lime to generic buttons or the default canvas.
- Do not give every photo the same crop: the opening bleeds, the demonstration rounds, and candid prints keep mixed proportions.
- Do not replace the soft pricing row rules with heavy enclosing borders.
- Do not turn the quiet directory into an inverse-color banner.
- Do not fill neutral landing chapters with integration-style logo tiles; those belong to the assurance directory.

## Motion and responsive

### Motion

**Observed:**

- Declared: Ink action transitions in 0.2s and fades to 0.6 opacity on hover. Fixed navigation declares 0.4s background and color transitions. Carousel dot width, opacity and fill declare 0.4s with the ease-out variable.

**Transfer:**

- Use motion on the scene and progress indicator, not as a spectacle on the copy. Keep the title, proof row and actions readable as a still; provide a pause for advancing rails.

**Unknown:**

- Exact title reveal cadence, scene edits and carousel timing.

### Responsive

**Observed:**

- Declared width breakpoints include 768px, the cluster around 950px and the 1024px boundary.

**Transfer:**

- Keep the opening as one composition on narrow screens: recrop the central silhouette, rewrap the statement and reflow the proof marks without shrinking them to illegibility. Stack the calculator and feature strip before reducing copy below body size.

**Unknown:**

- Exact narrow-screen menu, proof-row behavior and type interpolation.

## How to use this guide

1. Start from the Essentials and the first-screen recipe; where the guide offers variants, use the default named for a new marketing page.
2. Plan the page before building: map your content onto the section recipes and page flow, then check the plan against the Do's and Don'ts.
3. Build with the tokens and component specs; recreate signature graphics with their build recipes instead of generic decoration, and use the named font substitutes if a font is unavailable.
4. Render the page at desktop and mobile widths, compare it with the Essentials and the Don'ts, and fix the differences before you finish.
