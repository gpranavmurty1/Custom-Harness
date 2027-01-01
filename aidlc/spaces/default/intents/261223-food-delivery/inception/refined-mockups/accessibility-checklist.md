# Accessibility Checklist: Food Delivery App

Accessibility means that people can use the app whatever their eyesight, hearing, movement or phone. The target is **WCAG 2.1 level AA**, a widely used standard (NFR10 in `requirements.md`). This list covers the screens in `mockups.md`, which build on `wireframes.md`, `user-flow.md` and `stories.md`.

**What has been checked so far:** the colour contrast, by calculation. Everything else can be tested only once the screens are built.

## Colour Contrast

Normal text needs at least 4.5 to 1. Edges of fields and buttons need at least 3 to 1.

| Pair | Result | Needed | Pass |
|---|---|---|---|
| Main text on cream | 15.8 | 4.5 | Yes |
| Supporting text on cream | 7.9 | 4.5 | Yes |
| Supporting text on sand | 7.0 | 4.5 | Yes |
| White on deep red | 8.2 | 4.5 | Yes |
| Deep red on cream | 7.7 | 4.5 | Yes |
| Dark text on saffron | 8.2 | 4.5 | Yes |
| Error text on pale red | 7.0 | 4.5 | Yes |
| Green text on cream | 6.2 | 4.5 | Yes |
| Field and button edges on cream | 4.3 | 3 | Yes |
| Field edges on sand | 3.8 | 3 | Yes |
| Blue focus outline on cream | 7.4 | 3 | Yes |
| **White on saffron** | 2.0 | 4.5 | **No: never use it** |
| **Blue focus outline directly on deep red** | 1.0 | 3 | **No:** leave a 2 pixel cream gap between a red button and its outline. On the red bar, use a white outline |

## Checks for Every Screen

| Check | How to test |
|---|---|
| Everything works with a keyboard alone, in a sensible order | Put the mouse away and complete each journey |
| Whatever the keyboard has selected has a clear outline, at least 2 pixels wide | Press Tab through each page |
| "Skip to content" is the first thing the keyboard reaches | Press Tab once |
| One main heading on each page, with the others in order | Screen reader's list of headings |
| Every button and field has a clear spoken name | Screen reader |
| Meaning never depends on colour alone | View in greyscale |
| Everything that can be pressed is at least 48 by 48 pixels | Measure it |
| Text can be made twice as large, and the page zoomed to 4 times, without losing anything or scrolling sideways | Browser zoom |
| Moving parts stop when the device asks for less motion | Device setting |
| The page is marked as English | Automatic check |
| Pop-ups keep the keyboard inside, close with Escape and return to the button that opened them | Keyboard |

## Checks by Screen

| Screen | What matters most |
|---|---|
| C1 Welcome | "Open now" and results of past orders are in words, not only in colour |
| C2 Menu | Photos have a short description. Dish types are links to headings. The bottom bar never covers the selected item |
| C3 Cart | A new quantity and total are read aloud |
| C4 Checkout | Labels are always visible. Errors are in words and linked to the field. The phone can fill in the name, number and address |
| C5 Order status | Steps are a list, and a new step is read aloud without interrupting |
| C6 Find my order | The wait after too many tries is given in words |
| A1 Orders | A new order is announced in words as well as by sound, for people who cannot hear it. Rows that move do not lose the keyboard's place |
| A2 Order details | "Cancel order" is kept apart from the other buttons |
| A3, A5 Menu and dish | Each button names its dish. The form reminds the administrator that the dish's name is used to describe its photo |
| A4 Hours and area | Each time field names its day, such as "Monday, opens" |
| A6 Staff | Each button names the person |
| A7 Reports | The count is read aloud when it changes |
| A8 Blocked numbers | Each "Unblock" names its number |
| R1, R2 Deliveries | Readable outdoors, with large text and strong contrast |
| R3 Not delivered | The two reasons are one group, with "What happened?" as its name |
| S1 Sign-in | Password managers and pasting work. The password can be shown |

## Sound and Time

- The new order sound repeats until the order is seen. WCAG requires a way to stop sound that lasts more than 3 seconds. "I have seen it" does that, one order at a time.
- With several new orders, the sound carries on until all are seen (FR5.1). A **"Quiet for 1 minute"** button would help people who use a screen reader, because the sound can drown out its voice. It is not in the stories, so it needs the product owner's agreement.
- No page asks the customer to finish within a time limit.
- Staff stay signed in for at least 12 hours. When it ends, the page says so.

## How It Will Be Tested

| Test | When | Who |
|---|---|---|
| Automatic accessibility check | On every pull request, as part of the checks in `team-practices.md` | Computer |
| Keyboard and zoom | When each screen is built | Its developer |
| Screen reader: TalkBack on Android, VoiceOver on iPhone, and one on a computer | When each journey is finished | A developer who did not build it |
| Greyscale and outdoor reading | Before launch | Senior designer |

Automatic checks find only some of the problems, so the manual ones cannot be skipped.

## Open Points

| Point | Who | Needed by |
|---|---|---|
| Whether to add "Quiet for 1 minute" for the new order sound | Product owner | Functional Design |
| Nobody with a disability has tried the screens yet | Product owner and senior designer | Before launch, if possible |
