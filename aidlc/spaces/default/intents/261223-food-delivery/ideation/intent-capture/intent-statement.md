# Intent Statement: Food Delivery App

## Problem Statement

The restaurant's customers have no easy way to order online today; for example, they phone or walk in. Customers without cards or online payment are also left out, so cash on delivery is a main draw. [Q2]

The app will let customers browse the menu, add items to a cart, manage the cart, check out, pay in cash when the food is delivered, and track the status of their order. [desc]

## Target Customer

- **Main customers:** existing regulars of one restaurant that is already operating and sells from a single menu. [Q1] [Q3]
- **How they benefit:** they can order online without needing a card or online payment, and can see the status of their order. [desc] [Q2]

## Success Metrics

| Measure | Target | When | Source |
|---|---|---|---|
| Orders placed through the app | 50 | In the first month of launch | [Q5] [Q9] |

## Initiative Trigger

An existing business wants to grow or cut costs. [Q4]

## Initial Scope Signal

**Workflow-selected scope:** `feature` (workflow-selected). [scope]

### In the first version

- Browsing the menu, adding to and managing a cart, checkout with cash on delivery, and order status tracking. [desc]
- Access for delivery riders, to mark orders as picked up, delivered and paid in cash. [Q6]
- Access for an administrator, to manage the menu, prices and orders. [Q6]
- Automatic order acceptance. Customers see no kitchen steps in order tracking. [Q10]

### Left out of the first version

- Online or card payment. [Q7]
- Live map tracking of the rider; tracking uses order status steps only. [Q7]
- Ratings, reviews, promotions and loyalty rewards. [Q7]
- Scheduled or advance orders. [Q7]

## Assumptions & Open Questions

- Open question: how the kitchen learns about a new order. Orders are accepted automatically and kitchen staff have no access of their own, so another way is needed. To be settled in Requirements Analysis. [assumption]
