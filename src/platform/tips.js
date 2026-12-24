// Tips to the maker. Both stores want these paid through them, so there are none on the website. The
// store apps will fill in `shop`; see docs/phone-apps.md. A tip gives nothing in return but thanks.
//
// A shop has `prices()`, which gives the price of each of TIPS as the store words it, and `give(i)`,
// which gives true once paid and false if the player thought better of it.
const pretend = {
  prices: async () => ['$1.99', '$4.99', '$9.99'],
  give: async () => true,
};

// On the dev server with ?debug, to see how it looks. No money is involved.
const trying = import.meta.env.DEV && new URLSearchParams(window.location.search).has('debug');

export const shop = trying ? pretend : null;
