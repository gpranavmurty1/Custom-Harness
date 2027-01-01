/** What pages and program agree on besides the shapes: headers, versions and waiting times. */

/** Raised with each release of the pages. */
export const PAGE_VERSION = 1;
/** Raised only when a release changes or removes something that pages use (BR4.13). */
export const OLDEST_PAGE_VERSION = 1;

export const HEADERS = {
  pageVersion: 'x-page-version',
  viewingKey: 'x-viewing-key',
  /** The fingerprint of the answer that the page is showing. Also sent with every answer. */
  fingerprint: 'x-fingerprint',
  /** Seconds between the last two answers that this page received while it was visible. */
  answerGap: 'x-answer-gap',
} as const;

export const SECONDS = {
  /** How often an open page asks again. */
  refresh: 8,
  /** Up to this much is added at random, so that pages do not all ask together. */
  refreshSpread: 0.5,
  /** A refresh is given up after this. */
  refreshTimeout: 6,
  /** After this long without an answer, the page says that it may be out of date (BR4.4). */
  outOfDate: 30,
  /** How long a page waits for an answer to an order or an action (BR4.12). */
  actionTimeout: 10,
  /** The program never works on a request for longer than this (NFR1.4). */
  requestLimit: 8,
  /** The longest gap between two answers that still keeps a page fresh (R-15). */
  freshGap: 12,
} as const;

/** At most this many orders are sent at once. The answer says when there are more. */
export const MOST_ORDERS_IN_A_LIST = 200;

/** 256 random bits, written with letters, digits, - and _ (NFR7.4). */
export const KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/;
