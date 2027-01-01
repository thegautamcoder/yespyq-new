// Settings that come from outside accounts. Empty = that feature stays hidden.
/** Google sign-in: the "OAuth client ID" (Web application) from Google Cloud Console, with https://yespyq.com as an authorised JavaScript origin. */
export const GOOGLE_CLIENT_ID = '';
/** Address of the API in /server. Empty = live counts, the students' board and sign-in sync stay hidden. */
export const API_URL = '';
/** The pass. Shown only when API_URL is set AND PASS_UNLOCKS names what a buyer gets: nobody is asked to pay for an unnamed thing. */
export const PASS_NAME = 'YesPYQ Pass';
export const PASS_UNLOCKS: string[] = [];
/** Visits on which the pass is offered once. It can always be closed. */
export const PASS_ASK_ON_VISITS = [2, 3];
/** Public contact address. Empty = no Contact page and no link to it. Use a site address, not a personal one. */
export const CONTACT_EMAIL = '';
