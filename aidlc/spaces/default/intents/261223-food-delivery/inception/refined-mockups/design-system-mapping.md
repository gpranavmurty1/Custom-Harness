# Design System Mapping: Food Delivery App

Which ready-made parts, colours and text sizes the screens in `mockups.md` use. It follows `wireframes.md`, `user-flow.md`, `stories.md`, `requirements.md` and the answers in `refined-mockups-questions.md`.

## The Choice

The app uses **Material 3**, Google's design system, in warm colours (Q2a, Q2b).

| Option | Why it was or was not chosen |
|---|---|
| **Material 3** (chosen) | The widest set of ready-made parts, with detailed accessibility guidance. Already available in the Figma file |
| Simple Design System | Plainer, but has fewer parts, so the designer would draw more |
| Drawing our own | Full freedom, but the most work, and every part needs its own accessibility checks |

**Limits:** Material 3 can look like a Google app, so the colours, photos and wording carry the restaurant's character. This choice covers the design only. The developers choose matching code parts later, and those need to be free to use.

The senior designer proposes the final look, and the product owner approves it (Q8). Until then, treat the values below as a starting point.

## Colours

They are saved in Figma as "Warm theme", so changing one there updates every drawing.

| Name | Value | Used for |
|---|---|---|
| background | #FFF8EE cream | Page |
| surface | #FFFFFF white | Cards |
| panel | #F6EADB sand | Text fields, sold-out photos |
| primary | #9B1C1C deep red | Top bar, main buttons, links |
| on-primary | #FFFFFF white | Text on deep red |
| accent | #F2A72E saffron | New order banner, chosen tab. Dark text only |
| accent-soft | #FFE3B3 pale saffron | Things to notice, photo panels |
| text | #2B1A12 dark brown | Main text |
| muted | #5E4A3F brown | Supporting text |
| outline | #8A7265 | Edges of fields and buttons |
| line | #E6D5C3 | Decorative lines only |
| success, success-soft | #1E6B34, #E3F2E1 | Finished steps, "Open now", "Available" |
| error, error-soft | #8C1D18, #FFDAD4 | Problems and failed orders |
| focus (not in Figma yet) | #1A4FA3 blue | Outline around whatever the keyboard has selected |

**Deep red and error red look alike.** An error is therefore never shown by colour alone. It always has words and a pale red card or a message under the field.

Contrast results are in `accessibility-checklist.md`.

## Text

Roboto, Material 3's usual typeface. It is free to use and includes the ₹ sign.

| Style | Size and line height | Weight | Used for |
|---|---|---|---|
| Headline | 28 / 36 | Medium | Page title, order number |
| Title | 20 / 28 | Medium | Sections, totals |
| Subtitle | 16 / 24 | Medium | Dish names, order numbers in lists |
| Body | 16 / 24 | Regular | Main text |
| Small | 14 / 20 | Regular | Hints and supporting text |
| Label | 14 / 20 | Medium | Buttons and menus |

Field labels use Material 3's own 12 pixel size. Nothing is smaller.

## Spacing and Shape

- Steps of 4 pixels: 4, 8, 12, 16, 20, 24 and 40.
- 16 pixels at the sides on a phone, and 40 on a computer.
- Cards have 12 pixel corners, and pop-ups have 28.
- Everything that can be pressed is at least 48 by 48 pixels, including the space around it.

## Which Part Is Used Where

| Need | Material 3 part | Used on |
|---|---|---|
| Main action | Filled button | Every screen with a main action |
| Second action | Outlined button | Open, Call, Sold out, Cancel order |
| Quiet action | Text button | Remove, Edit, Back to the menu |
| Typing | Filled text field | C4, C6, A2, A4 to A8, S1 |
| Choosing from a list | Menu with text field | Rider, dish group, role. Drawn as a plain field |
| Yes or no | Checkbox | C4 consent, A2 marks, A4 days |
| One of two | Radio button | R3 reason |
| Confirming | Basic dialog | The pop-ups in `interaction-spec.md`. Drawn by hand to fit the content |
| Page loading | None drawn | An outline of the page |

## Parts Made for This App

Material 3 has no match for these. All use the colours and text styles above.

| Part | Why it is needed | In Figma |
|---|---|---|
| Dish card, with in-cart and sold-out versions | Photo, price and quantity in one place | Reusable part |
| New order banner | Must stay until the administrator responds | Reusable part |
| Order steps | Four steps with times | Drawn on C5 |
| Order row | Built for the administrator's working order | Drawn on A1 |
| Top bar and administrator menu | Material 3 has these, but a plain website menu suits a computer better | Drawn on each screen |

## Words

The same words are used everywhere, because they appear in the stories and on the buttons.

| Use | Not |
|---|---|
| Pay in cash, cash to collect | COD, amount due |
| Not delivered | Failed, returned |
| Tell the kitchen, kitchen told | Confirm, accept |
| Cancel order, keep order | Yes, no |

## For the Senior Designer

| Point | Why |
|---|---|
| Check the colours, photos and overall character | They are a starting point, not a finished brand |
| Make the order steps, order row and menus reusable parts | Each is drawn separately for now |
| Add the blue focus outline, and pressed, selected and switched-off versions | They are described, but not drawn |
| Draw the states listed in `mockups.md` that are not marked "drawn" | Only the most important ones are drawn |
| Draw the screens at tablet and computer widths | The drawings show one width for each kind of user |

These are not needed for the product owner's approval. They are needed before the matching screens are built.
