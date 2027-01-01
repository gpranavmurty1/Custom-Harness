# Personas: Food Delivery App

A persona is a short description of a typical person who uses the app. These three come from `requirements.md` and your answers in `user-stories-questions.md`. Nobody has interviewed real customers, riders or staff, so points marked "assumed" need checking with the restaurant.

## At a Glance

| Persona | Uses | Priority | Why |
|---|---|---|---|
| Customer | Their own phone | 1 | No orders means no success |
| Administrator | A computer at the restaurant | 2 | Every order depends on them |
| Rider | Their own phone | 3 | Completes the order and collects the cash |

## P1. Customer: a Regular of the Restaurant

- **Who:** someone who already likes the food. They may be ordering for a family, from an office or as a student. No single group stands out (Q6).
- **Goals:** order without a phone call, pay in cash, and know when the food is coming.
- **Frustrations today:** they have to phone or walk in, and some have no card or online payment.
- **Context:** on a phone, perhaps with a weak connection. They order as a guest and do not want an account.
- **What this means for the app:** few steps, clear prices, and plain messages when something goes wrong. It should suit a small lunch order and a large family one equally.

## P2. Administrator: Whoever the Restaurant Gives the Role

- **Who:** a person the restaurant will assign, not chosen yet (Q5). Assumed not to be technical.
- **Goals:** miss no order, get each one to the kitchen and a rider, and stay in control on a busy evening.
- **Frustrations expected:** being called away from the computer, entering orders in the till by hand, and customers who do not pay.
- **Context:** at a computer that stays on during opening hours, and may step away from it (assumed). More than one person can hold the role, each with their own sign-in.
- **What this means for the app:** new orders must be impossible to miss, and the next thing to do must be obvious.

## P3. Rider: Delivers and Collects Cash

- **Who:** a person who delivers for the restaurant, using their own smartphone (Q9 in Requirements Analysis).
- **Goals:** know where to go and how much to collect, and hand over the right amount.
- **Frustrations expected:** customers who do not answer, weak signal, and small buttons used outdoors (assumed).
- **Context:** on the move, with one hand free. The administrator tells them about each delivery directly.
- **What this means for the app:** one large button for each step, and no doubt about whether it was saved.

## How They Depend on Each Other

```text
Customer --- places an order ---> Administrator
Administrator --- assigns it ---> Rider
Rider --- delivers, takes cash --> Customer
Rider --- hands over cash -------> Administrator (outside the app)
```

The administrator is the link between the other two. If they miss an order, both the customer and the rider wait.

## People Without Their Own Persona

- **Kitchen staff** do not use the app. The administrator tells them about each order.
- **The restaurant's owner** may take the administrator role, but has no separate access.
- **The product owner** needs the count of delivered and paid orders. The administrator can get it (US5.10).
