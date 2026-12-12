---
name: PetWay
description: Clear, spacious journeys for people arranging pet transport in Uruguay.
colors:
  mint: "#9ce6bd"
  ink: "#173b2a"
  action: "#27664b"
  paper: "#f8faf6"
  mist: "#e6f6ec"
  line: "#c8dfd0"
typography:
  display:
    fontFamily: "Fredoka, Arial Rounded MT Bold, sans-serif"
    fontWeight: 700
    lineHeight: 1.06
  body:
    fontFamily: "Nunito Sans, Avenir Next, sans-serif"
    fontWeight: 400
    lineHeight: 1.55
rounded:
  action: "20px"
  panel: "25px"
spacing:
  page-gutter: "5vw"
  section-desktop: "130px"
  section-mobile: "90px"
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "#ffffff"
    rounded: "{rounded.action}"
    padding: "16px 27px"
  button-light:
    backgroundColor: "{colors.mint}"
    textColor: "{colors.ink}"
    rounded: "{rounded.action}"
    padding: "14px 27px"
---

## Overview

**Ruta en claro.** PetWay uses its existing illustrated logo, a real vehicle photograph, mint green, and a single route motif to make the journey tangible. The opening composition is image led; short copy and generous open space let the action stand out. Subsequent sections explain the process, care, and common questions with much quieter surfaces.

**The One Journey Rule.** Route decoration belongs to the hero. Information sections stay plain and readable.

## Colors

Mint (`#9ce6bd`) gives the hero and headers their recognizable color. Deep green ink (`#173b2a`) carries most text, while action green (`#27664b`) marks links, buttons, and the final call to action. Paper (`#f8faf6`) and mist (`#e6f6ec`) alternate for large sections; thin sage lines (`#c8dfd0`) divide repeated items.

## Typography

Fredoka gives major headings and prominent actions their rounded character. Nunito Sans is the reading face for paragraphs, labels, forms, and navigation. The landing headline is large and compact, while explanatory copy remains short and set with generous line height.

## Layout

The content shell is capped at 1320px and leaves approximately 5vw at each side on desktop. The hero uses an asymmetric text and photo composition. Following sections use a two column heading and content arrangement or three open process columns. At 620px and below, these become a single column with a 22px gutter. Desktop sections typically have 130px of vertical padding; mobile sections use around 90px.

**The Breathing Room Rule.** Each section carries one idea and ample space around it. Avoid filling an open area with extra claims or decorative cards.

## Elevation & Depth

The landing page uses flat color fields and photography. Soft shadows are reserved for actionable controls, menus, and the quote form. The hero photo fades into the mint field rather than sitting in a bordered card.

## Shapes

Action controls have friendly rounded corners near 20px; panels use corners near 25px. Lines are light and functional. The route illustrations echo the rounded logo without becoming a second brand mark.

## Components

**Primary button:** Solid action green with white text and a large touch target. The hero version carries an icon and an arrow. Hover changes its position slightly; keyboard focus remains outlined.

**Light button:** Mint fill with deep green text, used on the dark closing section.

**Navigation:** Plain text links with a clear active underline on the first section. The quote lookup uses an outlined button. On mobile, a native `details` menu exposes the same destinations.

**FAQ:** Native `details` rows with thin dividers and a plus mark. Answers remain concise.

**Quote form and lookup:** Existing form behavior is retained; inputs remain visibly labeled and sized for touch. Feedback is shown in text with a live region.

## Do's and Don'ts

### Do:

- **Do** keep the existing PetWay logo and the mint and green palette.
- **Do** use real service imagery and the route illustration only where it helps explain a journey.
- **Do** preserve the distinction between getting a quote and reserving a trip.
- **Do** leave enough open space that each message can be read at a glance.

### Don't:

- **Don't** invent testimonials, safety certifications, or claims about the vehicle.
- **Don't** add decorative cards to sections that work as open columns.
- **Don't** hide the primary quote action below the first viewport.
